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

// ── Save license ───────────────────────────────────────────────────
function saveLicense(keyStr) {
  const result = validateKey(keyStr.trim())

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
    return validateKey(saved.key)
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

module.exports = { validateKey, saveLicense, checkLicense, getLicenseInfo, base32Encode, formatKey, KEY_PREFIX, LIFETIME }