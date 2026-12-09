// Licenca për tabletin e pavarur — i njëjti format çelësi (Ed25519) si në PC
// (electron/license.js). Programi ka vetëm çelësin publik.
import { ed25519 } from '@noble/curves/ed25519.js'
import { hmac } from '@noble/hashes/hmac.js'
import { sha256 } from '@noble/hashes/sha2.js'

// Çelësi publik nga electron/license.js (SPKI DER; 32 bajtet e fundit janë çelësi)
const PUBLIC_KEY_SPKI = 'MCowBQYDK2VwAyEAo5Mj0pzLdypHuoE4UpgvKQQJ/lGasOIsRAAgKmvcg7g='
const PUBLIC_KEY = Uint8Array.from(atob(PUBLIC_KEY_SPKI), c => c.charCodeAt(0)).slice(-32)

const KEY_PREFIX = 'CP2|'
const SIG_LEN    = 64
const B32        = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const LIFETIME   = '9999-12-31'
const DATE_RE    = /^\d{4}-\d{2}-\d{2}$/
const STORE_KEY  = 'cafepos_license'

// Licencat e vjetra (HMAC) — njësoj si në electron/license.js
const LEGACY_SECRET     = 'CAFEPOS-SECRET-2024-XK91'
const LEGACY_MAX_EXPIRY = '2028-12-31'

function base32Decode(str) {
  let bits = 0, value = 0
  const out = []
  for (const ch of str) {
    const idx = B32.indexOf(ch)
    if (idx < 0) throw new Error('Invalid character in key')
    value = (value << 5) | idx; bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8 }
  }
  return Uint8Array.from(out)
}

function expiryResult(customerName, expiryDate) {
  if (expiryDate === LIFETIME) {
    return { valid: true, customer: customerName, expiry: expiryDate, lifetime: true, daysLeft: 99999 }
  }
  const [y, m, d] = expiryDate.split('-').map(Number)
  const expiry = new Date(y, m - 1, d, 23, 59, 59, 999)
  const today  = new Date()
  if (today > expiry) {
    return { valid: false, expired: true, reason: 'License expired on ' + expiryDate, customer: customerName, expiry: expiryDate }
  }
  const daysLeft = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24))
  return { valid: true, customer: customerName, expiry: expiryDate, daysLeft }
}

function validateSignedKey(clean) {
  let bytes
  // 0/1/8 nuk janë në base32: zakonisht janë O/I/B të shkruara gabim
  const b32 = clean.replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B')
  try { bytes = base32Decode(b32) } catch(e) { return null }
  if (bytes.length <= SIG_LEN) return null
  const payload = bytes.subarray(0, bytes.length - SIG_LEN)
  const sig     = bytes.subarray(bytes.length - SIG_LEN)
  if (!ed25519.verify(sig, payload, PUBLIC_KEY)) return null
  const data = new TextDecoder().decode(payload)
  if (!data.startsWith(KEY_PREFIX)) return null
  const [customerName, expiryDate] = data.slice(KEY_PREFIX.length).split('|')
  if (!customerName || !DATE_RE.test(expiryDate || '')) return null
  return expiryResult(customerName, expiryDate)
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16)
  return out
}
const toHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('')

function validateLegacyKey(clean) {
  if (clean.length <= 16 || !/^[0-9A-F]+$/.test(clean)) return null
  const body = clean.slice(0, -16)
  if (body.length % 2) return null
  const sig  = clean.slice(-16)
  const raw  = hexToBytes(body)
  const data = new TextDecoder().decode(raw)
  const [customerName, expiryDate] = data.split('|')
  if (!customerName || !DATE_RE.test(expiryDate || '')) return null
  const enc = new TextEncoder()
  const expected = toHex(hmac(sha256, enc.encode(LEGACY_SECRET), enc.encode(data))).slice(0, 16).toUpperCase()
  if (sig !== expected) return null
  if (expiryDate > LEGACY_MAX_EXPIRY) return null
  return expiryResult(customerName, expiryDate)
}

export function validateKey(keyStr) {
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

// ── Licencat e ndaluara (njësoj si electron/license.js) ─────────────
const REVOKED_URL = 'https://raw.githubusercontent.com/jonislami/cafe-pos/main/licenses/revoked.json'
const REVOKED_KEY = 'cafepos_revoked'

const toHexStr = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
function keyHash(keyStr) {
  const clean = String(keyStr || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return toHexStr(sha256(new TextEncoder().encode(clean)))
}

// Teksti që nënshkruhet nga paneli i licencave (njësoj si electron/license.js)
function listMessage(revoked, expiry) {
  return 'CPLIST1\n' + [...revoked].sort().join(',') + '\n' +
    Object.keys(expiry).sort().map(h => h + '=' + expiry[h]).join(',')
}

function verifyList(revoked, expiry, sig) {
  try {
    if (!sig) return false
    const sigBytes = Uint8Array.from(atob(sig), c => c.charCodeAt(0))
    return ed25519.verify(sigBytes, new TextEncoder().encode(listMessage(revoked, expiry)), PUBLIC_KEY)
  } catch(e) { return false }
}

// { revoked:Set, expiry:{hash:date}, signed:bool }
// (versionet e vjetra ruanin vetëm listën e ndalimeve si varg)
function loadList() {
  try {
    const raw = JSON.parse(localStorage.getItem(REVOKED_KEY) || '[]')
    const data = Array.isArray(raw) ? { revoked: raw } : raw
    const revoked = Array.isArray(data.revoked) ? data.revoked : []
    const expiry  = data.expiry && typeof data.expiry === 'object' ? data.expiry : {}
    return { revoked: new Set(revoked), expiry, signed: verifyList(revoked, expiry, data.sig) }
  } catch(e) { return { revoked: new Set(), expiry: {}, signed: false } }
}

export async function refreshRevoked() {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(REVOKED_URL + '?t=' + Date.now(), { signal: ctrl.signal, cache: 'no-store' })
    clearTimeout(t)
    if (!res.ok) return false
    const data = await res.json()
    if (!Array.isArray(data.revoked)) return false
    localStorage.setItem(REVOKED_KEY, JSON.stringify({ revoked: data.revoked, expiry: data.expiry || {}, sig: data.sig || null }))
    // njofto programin që ta rikontrollojë licencën menjëherë
    window.dispatchEvent(new CustomEvent('cafepos-license-changed'))
    return true
  } catch(e) { return false }
}

// Ndalimi dhe afati i ndryshuar nga ofruesi (pa çelës të ri).
// Zgjatja pranohet vetëm nga lista e nënshkruar; shkurtimi pranohet gjithmonë.
function applyRevocation(keyStr, result) {
  if (!result.customer) return result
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

export function saveLicense(keyStr) {
  const key = String(keyStr || '').trim()
  const result = applyRevocation(key, validateKey(key))
  if (result.revoked) return result
  if (!result.valid && !result.expired) return result
  localStorage.setItem(STORE_KEY, JSON.stringify({
    key, customer: result.customer, expiry: result.expiry, activated: new Date().toISOString(),
  }))
  return result
}

export function getLicenseInfo() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || 'null') } catch(e) { return null }
}

export function checkLicense() {
  const saved = getLicenseInfo()
  if (!saved?.key) return { valid: false, reason: 'No license found' }
  return applyRevocation(saved.key, validateKey(saved.key))
}
