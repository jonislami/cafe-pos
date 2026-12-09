// Serveri për tabletët: tabletët në të njëjtin WiFi lidhen me PC-në dhe
// përdorin të njëjtën databazë dhe printer. Çdo kërkesë kërkon kodin e lidhjes
// (6 shifra) që shfaqet te Admin → Cilësimet → Tabletët.
const http   = require('http')
const fs     = require('fs')
const path   = require('path')
const os     = require('os')
const crypto = require('crypto')

const PORT = 3939
const CODE_KEY = 'tablet_code'

// Këto nuk lejohen nga tableti. Licenca mund të aktivizohet edhe nga tableti
// (vlen për PC-në), sepse pranohet vetëm një çelës i nënshkruar saktë.
const BLOCKED = new Set([
  'server:info', 'server:newCode', 'db:query', 'db:run', 'db:get',
  'backup:info', 'backup:now', 'backup:chooseFolder', 'backup:clearFolder', 'backup:openFolder', 'backup:restore',
])

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.wasm': 'application/wasm', '.json': 'application/json', '.woff2': 'font/woff2',
}

let server  = null
let started = false
const failures = new Map()   // ip -> { count, until }

function getCode(db) {
  let row = db.get('SELECT value FROM settings WHERE key = ?', [CODE_KEY])
  if (!row || !/^\d{6}$/.test(row.value)) return newCode(db)
  return row.value
}

function newCode(db) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0')
  db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [CODE_KEY, code])
  return code
}

function localAddresses() {
  const out = []
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) out.push(a.address)
    }
  }
  return out
}

function info(db) {
  return { running: started, port: PORT, code: getCode(db), addresses: localAddresses() }
}

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, X-Cafepos-Code',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Cache-Control': 'no-store',
  })
  res.end(type === 'application/json' ? JSON.stringify(body) : body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', c => {
      size += c.length
      if (size > 5 * 1024 * 1024) { reject(new Error('too large')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function checkCode(req, db) {
  const ip  = req.socket.remoteAddress
  const now = Date.now()
  const f   = failures.get(ip)
  if (f && f.until > now) return 'blocked'

  const given = String(req.headers['x-cafepos-code'] || '')
  const code  = getCode(db)
  const ok = given.length === code.length &&
             crypto.timingSafeEqual(Buffer.from(given), Buffer.from(code))
  if (ok) { failures.delete(ip); return 'ok' }

  const count = (f?.count || 0) + 1
  // pas 5 provave të gabuara, blloko 1 minutë
  failures.set(ip, { count, until: count >= 5 ? now + 60_000 : 0 })
  return 'bad'
}

function serveStatic(res, dirs, urlPath) {
  const dir = dirs.find(d => fs.existsSync(path.join(d, 'index.html')))
  if (!dir) return send(res, 404, 'Not found', 'text/plain')
  let rel = decodeURIComponent(urlPath.split('?')[0])
  if (rel === '/' || rel === '') rel = '/index.html'
  const file = path.normalize(path.join(dir, rel))
  if (!file.startsWith(path.normalize(dir))) return send(res, 403, 'Forbidden', 'text/plain')
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Not found', 'text/plain')
    send(res, 200, data, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream')
  })
}

function start({ handlers, db, getSender, staticDirs, version }) {
  if (server) return
  server = http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return send(res, 204, '', 'text/plain')

      if (req.url === '/api/ping') {
        let cafe = 'CaféPOS'
        try { cafe = db.get(`SELECT value FROM settings WHERE key = 'cafe_name'`)?.value || cafe } catch(e) {}
        return send(res, 200, { app: 'cafepos', version, cafe })
      }

      if (req.url === '/api/invoke' && req.method === 'POST') {
        const auth = checkCode(req, db)
        if (auth === 'blocked') return send(res, 429, { error: 'Shumë prova të gabuara. Provo pas 1 minute.' })
        if (auth !== 'ok')      return send(res, 401, { error: 'Kodi i lidhjes është i gabuar' })

        const { channel, args } = JSON.parse(await readBody(req) || '{}')
        const fn = handlers[channel]
        if (!fn || BLOCKED.has(channel)) return send(res, 404, { error: 'Unknown action: ' + channel })

        const event = { sender: getSender(), remote: true }
        try {
          const result = await fn(event, ...(Array.isArray(args) ? args : []))
          return send(res, 200, { result: result === undefined ? null : result })
        } catch(e) {
          return send(res, 200, { error: e.message || String(e) })
        }
      }

      if (req.method === 'GET') return serveStatic(res, staticDirs || [], req.url)
      send(res, 404, { error: 'Not found' })
    } catch(e) {
      send(res, 500, { error: e.message })
    }
  })

  server.on('error', e => { started = false; console.error('Tablet server error:', e.message) })
  server.listen(PORT, '0.0.0.0', () => {
    started = true
    console.log(`Tablet server listening on port ${PORT}`, localAddresses())
  })
}

module.exports = { start, info, newCode, PORT }
