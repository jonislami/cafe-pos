#!/usr/bin/env node
// Paneli i licencave: menaxhimi i klientëve, krijimi i çelësave, zgjatja dhe ndalimi.
// Nisja:  npm run licenses   (hapet vetë në shfletues)
//
// Punon VETËM në këtë kompjuter (127.0.0.1). Të dhënat e klientëve ruhen te
//   %USERPROFILE%\.cafepos-license\clients.json
// pranë çelësit privat — jashtë projektit, kurrë në git.
// Në internet shkon vetëm lista e çelësave të ndaluar (licenses/revoked.json në
// GitHub), që përmban vetëm SHA-256 të çelësave, pa emra klientësh.

const http   = require('http')
const crypto = require('crypto')
const fs     = require('fs')
const path   = require('path')
const os     = require('os')
const { execFile, exec } = require('child_process')
const { validateKey, keyHash, base32Encode, formatKey, listMessage, KEY_PREFIX, LIFETIME } = require('../../electron/license')

const REPO         = 'jonislami/cafe-pos'
const REVOKED_PATH = 'licenses/revoked.json'
const PORT         = Number(process.env.CAFEPOS_LM_PORT) || 3940

const DIR       = process.env.CAFEPOS_LICENSE_DIR || path.join(os.homedir(), '.cafepos-license')
const KEY_PATH  = process.env.CAFEPOS_PRIVATE_KEY || path.join(DIR, 'private.pem')
const DATA_PATH = path.join(DIR, 'clients.json')

let privateKey = null
let port = PORT
const TOKEN = crypto.randomBytes(16).toString('hex')

// ── Të dhënat ──────────────────────────────────────────────────────
function load() {
  try { return JSON.parse(fs.readFileSync(DATA_PATH, 'utf8')) }
  catch(e) { return { nextId: 1, clients: [], published: [] } }
}

function save(data) {
  // kopje rezervë e versionit të mëparshëm, për çdo rast
  if (fs.existsSync(DATA_PATH)) fs.copyFileSync(DATA_PATH, DATA_PATH + '.bak')
  const tmp = DATA_PATH + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2))
  fs.renameSync(tmp, DATA_PATH)
}

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function addMonths(dateStr, months) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const target = new Date(y, m - 1 + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(d, lastDay))
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`
}

function signKey(customerName, expiryDate) {
  const payload = Buffer.from(KEY_PREFIX + customerName + '|' + expiryDate, 'utf8')
  const sig = crypto.sign(null, payload, privateKey)
  const key = formatKey(base32Encode(Buffer.concat([payload, sig])))
  if (!validateKey(key).valid && expiryDate >= today()) throw new Error('Çelësi i krijuar nuk u verifikua')
  return key
}

// Emri në çelës: emri i klientit + numri, që dy klientë me të njëjtin emër
// të mos marrin kurrë të njëjtin çelës (ndalimi i njërit nuk prek tjetrin)
function keyName(c) {
  return `${c.name} #${c.id}`
}

function currentKey(c) {
  return c.keys[c.keys.length - 1] || null
}

// Afati që vlen: i ndryshuar nga paneli (online) ose ai brenda çelësit
function effectiveExpiry(c) {
  return c.expiryOverride || currentKey(c)?.expiry || null
}

function resolveExpiry(body, from) {
  if (body.lifetime) return LIFETIME
  if (body.date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date)) throw new Error('Data duhet të jetë VVVV-MM-DD')
    return body.date
  }
  const months = Number(body.months)
  if (!Number.isFinite(months) || months <= 0 || months > 120) throw new Error('Numri i muajve nuk është i saktë')
  return addMonths(from, months)
}

function issueKey(c, expiry, note) {
  const key = signKey(keyName(c), expiry)
  c.keys.push({ key, expiry, issued: new Date().toISOString(), note: note || '' })
  return key
}

// Lista e ndalimeve: të gjithë çelësat e klientëve të ndaluar
function revokedHashes(data) {
  const set = new Set()
  for (const c of data.clients) {
    if (c.stopped) for (const k of c.keys) set.add(keyHash(k.key))
  }
  for (const h of data.extraRevoked || []) set.add(h)
  return [...set].sort()
}

// Afatet e ndryshuara: vlejnë për të gjithë çelësat e klientit
function expiryMap(data) {
  const map = {}
  for (const c of data.clients) {
    if (!c.expiryOverride) continue
    for (const k of c.keys) map[keyHash(k.key)] = c.expiryOverride
  }
  return map
}

function pendingPublish(data) {
  const msg = listMessage(revokedHashes(data), expiryMap(data))
  if (data.publishedMsg) return msg !== data.publishedMsg
  if (Object.keys(expiryMap(data)).length) return true
  // versioni i vjetër i panelit ruante vetëm ndalimet
  const now = revokedHashes(data)
  const pub = [...(data.published || [])].sort()
  return now.length !== pub.length || now.some((h, i) => h !== pub[i])
}

function view(data) {
  const t = today()
  return {
    pending: pendingPublish(data),
    lastPublished: data.lastPublished || null,
    clients: data.clients.map(c => {
      const k = currentKey(c)
      const expiry = effectiveExpiry(c)
      let status = 'active'
      if (c.stopped) status = 'stopped'
      else if (!expiry || expiry < t) status = 'expired'
      else if (expiry !== LIFETIME) {
        const days = Math.ceil((new Date(expiry) - new Date(t)) / 86400000)
        if (days <= 14) status = 'expiring'
      }
      const daysLeft = expiry && expiry !== LIFETIME
        ? Math.ceil((new Date(expiry) - new Date(t)) / 86400000) : null
      return { ...c, key: k?.key || '', expiry, keyExpiry: k?.expiry || null,
               changedOnline: !!c.expiryOverride && c.expiryOverride !== k?.expiry,
               status, daysLeft, lifetime: expiry === LIFETIME }
    }),
  }
}

// ── Publikimi i listës së ndalimeve në GitHub (përmes `gh`) ─────────
function gh(args, input) {
  return new Promise((resolve, reject) => {
    const p = execFile('gh', args, { windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message).trim()))
      else resolve(stdout)
    })
    if (input !== undefined) { p.stdin.write(input); p.stdin.end() }
  })
}

async function publish(data) {
  const hashes = revokedHashes(data)
  const expiry = expiryMap(data)
  const msg = listMessage(hashes, expiry)
  // nënshkrimi: programet pranojnë zgjatjen vetëm nga lista e nënshkruar me çelësin tonë
  const sig = crypto.sign(null, Buffer.from(msg, 'utf8'), privateKey).toString('base64')
  const done = () => {
    data.published = hashes; data.publishedMsg = msg
    data.lastPublished = new Date().toISOString(); save(data)
  }
  if (process.env.CAFEPOS_LM_DRY) {   // vetëm për prova: mos shkruaj në GitHub
    data.lastDryContent = { revoked: hashes, expiry, sig }
    return done()
  }
  const content = JSON.stringify({ revoked: hashes, expiry, sig }, null, 2) + '\n'

  let sha
  try {
    sha = JSON.parse(await gh(['api', `repos/${REPO}/contents/${REVOKED_PATH}`])).sha
  } catch(e) { sha = undefined }   // skedari s'ekziston ende

  const body = {
    message: `Licencat: përditëso listën (${hashes.length} ndalime, ${Object.keys(expiry).length} afate)`,
    content: Buffer.from(content).toString('base64'),
    ...(sha ? { sha } : {}),
  }
  await gh(['api', '-X', 'PUT', `repos/${REPO}/contents/${REVOKED_PATH}`, '--input', '-'], JSON.stringify(body))
  done()
}

// ── HTTP ───────────────────────────────────────────────────────────
function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body)
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let s = ''
    req.on('data', c => { s += c; if (s.length > 1e6) req.destroy() })
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}) } catch(e) { reject(new Error('JSON i pavlefshëm')) } })
    req.on('error', reject)
  })
}

function cleanName(name) {
  const n = String(name || '').trim().replace(/\s+/g, ' ')
  if (!n) throw new Error('Shkruani emrin e klientit')
  if (n.includes('|') || n.includes('#')) throw new Error('Emri nuk mund të përmbajë "|" ose "#"')
  if (n.length > 60) throw new Error('Emri është shumë i gjatë')
  return n
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://127.0.0.1')

  // Vetëm nga ky kompjuter dhe me adresën tonë (mbrojtje nga faqe të tjera në shfletues)
  const host = String(req.headers.host || '')
  if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return send(res, 403, { error: 'Forbidden' })

  if (req.method === 'GET' && url.pathname === '/') {
    const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').replace('__TOKEN__', TOKEN)
    return send(res, 200, html, 'text/html; charset=utf-8')
  }

  if (!url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found' })
  // Mbrojtje: vetëm faqja jonë (me tokenin) mund të thërrasë API-në
  if (req.headers['x-token'] !== TOKEN) return send(res, 403, { error: 'Forbidden' })

  const data = load()
  const body = req.method === 'POST' ? await readJson(req) : {}
  const parts = url.pathname.split('/').filter(Boolean)   // ['api', ...]
  const find = id => {
    const c = data.clients.find(x => x.id === Number(id))
    if (!c) throw new Error('Klienti nuk u gjet')
    return c
  }

  // GET /api/state
  if (req.method === 'GET' && parts[1] === 'state') return send(res, 200, view(data))

  // GET /api/github — a mund të publikohen ndalimet nga ky kompjuter
  if (req.method === 'GET' && parts[1] === 'github') return send(res, 200, await githubStatus())

  // POST /api/clients — klient i ri + çelësi i parë
  if (req.method === 'POST' && parts[1] === 'clients' && parts.length === 2) {
    const c = {
      id: data.nextId++, name: cleanName(body.name), phone: String(body.phone || '').trim(),
      note: String(body.note || '').trim(), created: new Date().toISOString(), stopped: false, keys: [],
    }
    issueKey(c, resolveExpiry(body, today()), 'Çelësi i parë')
    data.clients.push(c)
    save(data)
    return send(res, 200, view(data))
  }

  // POST /api/import — shto klient nga një çelës ekzistues
  if (req.method === 'POST' && parts[1] === 'import') {
    const key = String(body.key || '').trim()
    const r = validateKey(key)
    if (!r.customer) return send(res, 400, { error: 'Çelësi nuk është i vlefshëm' })
    const c = {
      id: data.nextId++, name: cleanName(String(r.customer).replace(/\s*#\d+$/, '').replace(/[|#]/g, '')),
      phone: String(body.phone || '').trim(), note: String(body.note || '').trim(),
      created: new Date().toISOString(), stopped: false,
      keys: [{ key, expiry: r.expiry, issued: new Date().toISOString(), note: 'I importuar', imported: true }],
    }
    data.clients.push(c)
    save(data)
    return send(res, 200, view(data))
  }

  if (req.method === 'POST' && parts[1] === 'clients' && parts[2]) {
    const c = find(parts[2])
    const action = parts[3]

    if (action === 'extend') {
      // Ndryshimi i afatit (më gjatë ose më shkurt). Programi te klienti e merr
      // vetë nga interneti; çelës i ri krijohet vetëm kur kërkohet (klientë pa internet).
      const cur = effectiveExpiry(c)
      if (cur === LIFETIME && !body.date && !body.lifetime) throw new Error('Ky klient ka licencë pa afat. Zgjidhni "Datë tjetër…" për ta shkurtuar.')
      // zgjatja fillon nga skadimi aktual (nëse s'ka skaduar), përndryshe nga sot
      const from = cur && cur !== LIFETIME && cur > today() ? cur : today()
      const target = resolveExpiry(body, from)
      c.history = [...(c.history || []), { at: new Date().toISOString(), from: cur, to: target, newKey: !!body.newKey }]
      if (body.newKey) issueKey(c, target, body.months ? `+${body.months} muaj` : 'Ndryshim afati')
      // edhe me çelës të ri e mbajmë afatin online, që çelësat e vjetër të ndjekin të njëjtin afat
      c.expiryOverride = target
    } else if (action === 'edit') {
      if (body.name !== undefined && cleanName(body.name) !== c.name) {
        c.name = cleanName(body.name)
        // emri është brenda çelësit: krijo çelës të ri me emrin e ri, i njëjti afat
        const cur = currentKey(c)
        if (cur) issueKey(c, cur.expiry, 'Ndryshim emri')
      }
      if (body.phone !== undefined) c.phone = String(body.phone).trim()
      if (body.note !== undefined) c.note = String(body.note).trim()
    } else if (action === 'stop') {
      c.stopped = true
      c.stoppedAt = new Date().toISOString()
    } else if (action === 'resume') {
      c.stopped = false
      c.stoppedAt = null
    } else if (action === 'delete') {
      // çelësat e klientit të fshirë mbeten të ndaluar nëse ishte i ndaluar
      if (c.stopped) data.extraRevoked = [...new Set([...(data.extraRevoked || []), ...c.keys.map(k => keyHash(k.key))])]
      data.clients = data.clients.filter(x => x !== c)
    } else {
      return send(res, 404, { error: 'Veprim i panjohur' })
    }
    save(data)

    // ndalimi/rikthimi publikohen menjëherë
    let publishError = null
    if (action === 'stop' || action === 'resume' || action === 'extend') {
      try { await publish(data) } catch(e) { publishError = e.message }
    }
    return send(res, 200, { ...view(data), publishError })
  }

  // POST /api/publish
  if (req.method === 'POST' && parts[1] === 'publish') {
    await publish(data)
    return send(res, 200, view(data))
  }

  send(res, 404, { error: 'Not found' })
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(e => send(res, 400, { error: e.message || String(e) }))
})

// Nis panelin. listenPort 0 = çdo portë e lirë (programi desktop).
function start({ listenPort = PORT, open = false } = {}) {
  if (!fs.existsSync(KEY_PATH)) {
    return Promise.reject(new Error(`Nuk u gjet çelësi privat:
${KEY_PATH}

Pa të nuk mund të krijohen licenca. Rikthe skedarin nga kopja rezervë.`))
  }
  privateKey = crypto.createPrivateKey(fs.readFileSync(KEY_PATH))
  return new Promise((resolve, reject) => {
    server.once('error', e => reject(e.code === 'EADDRINUSE'
      ? new Error(`Porta ${listenPort} është e zënë: paneli ndoshta është hapur tashmë.`) : e))
    server.listen(listenPort, '127.0.0.1', () => {
      port = server.address().port
      const url = `http://127.0.0.1:${port}/`
      if (open) {
        if (process.platform === 'win32') exec(`start "" "${url}"`)
        else exec(`xdg-open "${url}" || open "${url}"`)
      }
      resolve(url)
    })
  })
}

// Kontrollon nëse `gh` është instaluar dhe i lidhur me GitHub (për ndalimet)
function githubStatus() {
  if (process.env.CAFEPOS_LM_DRY) return Promise.resolve({ ok: true })
  return gh(['auth', 'status']).then(() => ({ ok: true }), e => ({
    ok: false,
    error: /ENOENT|not recognized|not found/i.test(e.message)
      ? 'Programi "gh" (GitHub CLI) nuk është instaluar në këtë kompjuter.'
      : 'GitHub CLI nuk është i lidhur. Hapni terminalin dhe shkruani: gh auth login',
  }))
}

module.exports = { start, githubStatus, DATA_PATH }

if (require.main === module) {
  start({ open: !process.env.CAFEPOS_LM_NO_OPEN }).then(url => {
    console.log('')
    console.log('Paneli i licencave CaféPOS po punon.')
    console.log(`Hape në shfletues: ${url}`)
    console.log(`Të dhënat: ${DATA_PATH}`)
    console.log('Mbylle me Ctrl+C.')
  }, e => { console.error(e.message); process.exit(1) })
}
