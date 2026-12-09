// Tableti i pavarur si "kompjuter" për telefonat e kamarierëve.
// Serveri HTTP është në Android (PhoneServerPlugin.java); këtu i përgjigjemi
// kërkesave me të njëjtat rregulla si serveri i PC-së (electron/server.js):
// kodi i lidhjes me 6 shifra, bllokim pas 5 provave të gabuara, dhe disa
// veprime që nuk lejohen nga telefoni.
import { Capacitor, registerPlugin } from '@capacitor/core'

const PhoneServer = registerPlugin('PhoneServer')

export const PORT = 3939
const CODE_KEY = 'tablet_code'
const ENABLED_KEY = 'cafepos_phone_server'

const BLOCKED = new Set([
  'server:info', 'server:newCode', 'db:query', 'db:run', 'db:get',
  'backup:info', 'backup:now', 'backup:chooseFolder', 'backup:clearFolder', 'backup:openFolder', 'backup:restore',
  'print:list', 'print:test',
])

export function phoneServerAvailable() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export function isPhoneServerEnabled() {
  return localStorage.getItem(ENABLED_KEY) === '1'
}

let ctx = null          // { handlers, db }
let listener = null
let state = { running: false, port: PORT, addresses: [] }
let lastError = ''
const failures = new Map()   // ip -> { count, until }

function randomCode() {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return String(a[0] % 1000000).padStart(6, '0')
}

function getCode() {
  const row = ctx.db.get('SELECT value FROM settings WHERE key = ?', [CODE_KEY])
  if (!row || !/^\d{6}$/.test(row.value)) return newCode()
  return row.value
}

function newCode() {
  const code = randomCode()
  ctx.db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [CODE_KEY, code])
  return code
}

function checkCode(ip, given) {
  const now = Date.now()
  const f = failures.get(ip)
  if (f && f.until > now) return 'blocked'
  if (String(given || '') === getCode()) { failures.delete(ip); return 'ok' }
  const count = (f?.count || 0) + 1
  failures.set(ip, { count, until: count >= 5 ? now + 60_000 : 0 })
  return 'bad'
}

async function answer(req) {
  const { path, method, code, body, ip } = req

  if (path === '/api/ping') {
    let cafe = 'CaféPOS'
    try { cafe = ctx.db.get(`SELECT value FROM settings WHERE key = 'cafe_name'`)?.value || cafe } catch(e) {}
    const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''
    return [200, { app: 'cafepos', version, cafe, host: 'tablet' }]
  }

  if (path === '/api/invoke' && method === 'POST') {
    const auth = checkCode(ip, code)
    if (auth === 'blocked') return [429, { error: 'Shumë prova të gabuara. Provo pas 1 minute.' }]
    if (auth !== 'ok')      return [401, { error: 'Kodi i lidhjes është i gabuar' }]

    let parsed = {}
    try { parsed = JSON.parse(body || '{}') } catch(e) { return [400, { error: 'Kërkesë e gabuar' }] }
    const { channel, args } = parsed
    const fn = ctx.handlers[channel]
    if (!fn || BLOCKED.has(channel)) return [404, { error: 'Unknown action: ' + channel }]
    try {
      const result = await fn({ remote: true }, ...(Array.isArray(args) ? args : []))
      return [200, { result: result === undefined ? null : result }]
    } catch(e) {
      return [200, { error: e?.message || String(e) }]
    }
  }

  return [404, { error: 'Not found' }]
}

async function onRequest(req) {
  let status = 500, payload = { error: 'Gabim në tablet' }
  try { [status, payload] = await answer(req) } catch(e) { payload = { error: e?.message || String(e) } }
  try {
    await PhoneServer.respond({ id: req.id, status, body: JSON.stringify(payload) })
  } catch(e) { console.error('PhoneServer.respond', e) }
}

async function refresh() {
  try { state = await PhoneServer.info() } catch(e) {}
  return state
}

async function start() {
  if (!listener) listener = await PhoneServer.addListener('request', onRequest)
  try {
    state = await PhoneServer.start({ port: PORT })
    lastError = ''
  } catch(e) {
    lastError = e?.message || String(e)
    state = { running: false, port: PORT, addresses: [] }
  }
  return state
}

async function stop() {
  try { state = await PhoneServer.stop() } catch(e) {}
  return state
}

// Thirret nga createLocalAPI: regjistron veprimet server:* dhe nis serverin
// nëse ishte i ndezur herën e fundit.
export function installPhoneServer(ipc, handlers, db) {
  ctx = { handlers, db }
  const available = phoneServerAvailable()

  const infoNow = async () => {
    if (!available) return null
    const s = await refresh()
    return {
      local: true,
      enabled: isPhoneServerEnabled(),
      running: !!s.running,
      port: s.port || PORT,
      addresses: s.addresses || [],
      code: getCode(),
      error: lastError,
    }
  }

  ipc.handle('server:info',    () => infoNow())
  ipc.handle('server:newCode', () => { if (available) newCode(); return infoNow() })

  if (available && isPhoneServerEnabled()) start()
  // adresa mund të ndryshojë kur ndërrohet WiFi-ja; rinise kur kthehet aplikacioni
  if (available) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && isPhoneServerEnabled()) start()
    })
  }
}

// Çelësi te Cilësimet → Telefonat e kamarierëve
export async function setPhoneServerEnabled(on) {
  if (!phoneServerAvailable()) return null
  if (on) { localStorage.setItem(ENABLED_KEY, '1'); await start() }
  else    { localStorage.removeItem(ENABLED_KEY);  await stop() }
  return state
}
