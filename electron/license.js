const crypto = require('crypto')
const fs     = require('fs')
const path   = require('path')
const os     = require('os')

// Licencat nënshkruhen me Ed25519. Programi ka VETËM çelësin publik:
// me të mund të verifikohet një licencë, por jo të krijohet një e re.
// Çelësi privat ruhet jashtë projektit (te %USERPROFILE%\.cafepos-license\private.pem)
// dhe përdoret vetëm nga tools/generate-license.js.
const PUBLIC_KEY = crypto.createPublicKey(`-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAo5Mj0pzLdypHuoE4UpgvKQQJ/lGasOIsRAAgKmvcg7g=
-----END PUBLIC KEY-----`)

const KEY_PREFIX = 'CP2|'
const SIG_LEN    = 64
const B32        = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const LIFETIME   = '9999-12-31'   // licencë pa afat

// Licencat e vjetra (para Ed25519) vazhdojnë të punojnë deri në skadimin e tyre,
// që klientët ekzistues të mos kenë nevojë për çelës të ri kur përditësojnë.
// Sekreti i vjetër dihet, prandaj pranohen VETËM ato që skadojnë deri në këtë datë:
const LEGACY_SECRET     = 'CAFEPOS-SECRET-2024-XK91'
const LEGACY_MAX_EXPIRY = '2028-12-31'

// Use os.homedir() so it works both in dev and packaged .exe
function getLicensePath() {
  const dir = path.join(os.homedir(), 'AppData', 'Roaming', 'CaféPOS')
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  return path.join(dir, 'license.json')
}

// ── Base32 (vetëm A–Z dhe 2–7, i sigurt edhe kur fusha i kthen shkronjat në të mëdha) ──
function base32Encode(buf) {
  let bits = 0, value = 0, out = ''
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5 }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

function base32Decode(str) {
  let bits = 0, value = 0
  const out = []
  for (const ch of str) {
    const idx = B32.indexOf(ch)
    if (idx < 0) throw new Error('Invalid character in key')
    value = (value << 5) | idx; bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8 }
  }
  return Buffer.from(out)
}

function formatKey(raw) { return raw.match(/.{1,5}/g).join('-') }

// ── Kontrollo datën e skadimit ─────────────────────────────────────
function expiryResult(customerName, expiryDate) {
  if (expiryDate === LIFETIME) {
    return { valid: true, customer: customerName, expiry: expiryDate, lifetime: true, daysLeft: 99999 }
  }
  const [y, m, d] = expiryDate.split('-').map(Number)
  const expiry = new Date(y, m - 1, d, 23, 59, 59, 999)   // deri në fund të ditës, ora lokale
  const today  = new Date()

  if (today > expiry) {
    return {
      valid:    false,
      expired:  true,
      reason:   'License expired on ' + expiryDate,
      customer: customerName,
      expiry:   expiryDate
    }
  }
  const daysLeft = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24))
  return { valid: true, customer: customerName, expiry: expiryDate, daysLeft }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

// ── Çelës i ri (Ed25519, base32) ───────────────────────────────────
function validateSignedKey(clean) {
  let bytes
  // 0/1/8 nuk janë në base32: zakonisht janë O/I/B të shkruara gabim
  const b32 = clean.replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B')
  try { bytes = base32Decode(b32) } catch(e) { return null }
  if (bytes.length <= SIG_LEN) return null

  const payload = bytes.subarray(0, bytes.length - SIG_LEN)
  const sig     = bytes.subarray(bytes.length - SIG_LEN)
  if (!crypto.verify(null, payload, PUBLIC_KEY, sig)) return null

  const data = payload.toString('utf8')
  if (!data.startsWith(KEY_PREFIX)) return null
  const [customerName, expiryDate] = data.slice(KEY_PREFIX.length).split('|')
  if (!customerName || !DATE_RE.test(expiryDate || '')) return null
  return expiryResult(customerName, expiryDate)
}

// ── Çelës i vjetër (HMAC, hex) ─────────────────────────────────────
function validateLegacyKey(clean) {
  if (clean.length <= 16 || !/^[0-9A-F]+$/.test(clean)) return null
  const sig  = clean.slice(-16)
  const data = Buffer.from(clean.slice(0, -16), 'hex').toString('utf8')
  const [customerName, expiryDate] = data.split('|')
  if (!customerName || !DATE_RE.test(expiryDate || '')) return null

  const expected = crypto.createHmac('sha256', LEGACY_SECRET).update(data).digest('hex').slice(0, 16).toUpperCase()
  if (sig !== expected) return null
  if (expiryDate > LEGACY_MAX_EXPIRY) return null
  return expiryResult(customerName, expiryDate)
}

// ── Validate key ───────────────────────────────────────────────────
function validateKey(keyStr) {
  try {
    // Mbaj vetëm shkronjat dhe shifrat: heq vizat (edhe ato "të veçanta" nga WhatsApp/Viber),
    // hapësirat dhe shenjat e padukshme që fut kopjimi ose tastiera e telefonit
    const clean = String(keyStr || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    return validateSignedKey(clean)
        || validateLegacyKey(clean)
        || { valid: false, reason: 'Invalid license key' }
  } catch(e) {
    return { valid: false, reason: 'Invalid license key' }
  }
}

// ── Licencat e ndaluara ────────────────────────────────────────────
// Lista mbahet në GitHub (licenses/revoked.json) nga paneli i licencave
// (npm run licenses). Përmban vetëm SHA-256 të çelësave, jo emra klientësh.
// Programi e shkarkon kur ka internet dhe ruan kopjen e fundit në disk,
// që ndalimi të vlejë edhe kur interneti mungon më vonë.
const REVOKED_URL = 'https://raw.githubusercontent.com/jonislami/cafe-pos/main/licenses/revoked.json'

function normalizeKey(keyStr) {
  return String(keyStr || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function keyHash(keyStr) {
  return crypto.createHash('sha256').update(normalizeKey(keyStr)).digest('hex')
}

function revokedCachePath() {
  return path.join(path.dirname(getLicensePath()), 'revoked.json')
}

// Teksti që nënshkruhet nga paneli i licencave (njësoj te license-web.js dhe paneli)
function listMessage(revoked, expiry) {
  return 'CPLIST1\n' + [...revoked].sort().join(',') + '\n' +
    Object.keys(expiry).sort().map(h => h + '=' + expiry[h]).join(',')
}

function verifyList(data) {
  try {
    if (!data.sig) return false
    return crypto.verify(null, Buffer.from(listMessage(data.revoked || [], data.expiry || {}), 'utf8'),
                         PUBLIC_KEY, Buffer.from(data.sig, 'base64'))
  } catch(e) { return false }
}

// { revoked:Set, expiry:{hash:date}, signed:bool }
function loadList() {
  try {
    const data = JSON.parse(fs.readFileSync(revokedCachePath(), 'utf8'))
    const expiry = data.expiry && typeof data.expiry === 'object' ? data.expiry : {}
    return {
      revoked: new Set(Array.isArray(data.revoked) ? data.revoked : []),
      expiry,
      signed: verifyList({ revoked: data.revoked || [], expiry, sig: data.sig }),
    }
  } catch(e) { return { revoked: new Set(), expiry: {}, signed: false } }
}

async function refreshRevoked() {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(REVOKED_URL + '?t=' + Date.now(), { signal: ctrl.signal, cache: 'no-store' })
    clearTimeout(t)
    if (!res.ok) return false
    const data = await res.json()
    if (!Array.isArray(data.revoked)) return false
    fs.writeFileSync(revokedCachePath(), JSON.stringify({
      revoked: data.revoked, expiry: data.expiry || {}, sig: data.sig || null, fetched: new Date().toISOString(),
    }))
    return true
  } catch(e) { return false }   // pa internet: mbetet kopja e fundit
}

// Ndalimi dhe afati i ndryshuar nga ofruesi (pa çelës të ri).
// Zgjatja pranohet vetëm nga lista e nënshkruar; shkurtimi pranohet gjithmonë.
function applyRevocation(keyStr, result) {
  if (!result.customer) return result          // çelës i pavlefshëm
  const list = loadList()
  const h = keyHash(keyStr)
  if (list.revoked.has(h)) {
    return { valid: false, revoked: true, reason: 'Licenca është ndaluar nga ofruesi', customer: result.customer, expiry: result.expiry }
  }
  const ov = list.expiry[h]
  if (ov && DATE_RE.test(ov) && ov !== result.expiry && (list.signed || ov < result.expiry)) {
    return { ...expiryResult(result.customer, ov), keyExpiry: result.expiry, changedOnline: true }
  }
  return result
}

// ── Save license ───────────────────────────────────────────────────
function saveLicense(keyStr) {
  const result = applyRevocation(keyStr, validateKey(keyStr.trim()))
  if (result.revoked) return result

  if (!result.valid && !result.expired) return result

  try {
    fs.writeFileSync(getLicensePath(), JSON.stringify({
      key:       keyStr.trim(),
      customer:  result.customer,
      expiry:    result.expiry,
      activated: new Date().toISOString()
    }, null, 2))
  } catch(e) {
    return { valid: false, reason: 'Could not save license: ' + e.message }
  }

  return result
}

// ── Check license ──────────────────────────────────────────────────
function checkLicense() {
  try {
    const filePath = getLicensePath()
    if (!fs.existsSync(filePath)) {
      return { valid: false, reason: 'No license found' }
    }
    const saved = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (!saved.key) {
      return { valid: false, reason: 'Invalid license file' }
    }
    return applyRevocation(saved.key, validateKey(saved.key))
  } catch(e) {
    return { valid: false, reason: 'License check failed: ' + e.message }
  }
}

// ── Get license info ───────────────────────────────────────────────
function getLicenseInfo() {
  try {
    const filePath = getLicensePath()
    if (!fs.existsSync(filePath)) return null
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch(e) { return null }
}

module.exports = { listMessage, validateKey, saveLicense, checkLicense, getLicenseInfo, refreshRevoked, keyHash, base32Encode, formatKey, KEY_PREFIX, LIFETIME }