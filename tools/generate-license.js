#!/usr/bin/env node
// Krijon një çelës licence për një klient.
// Përdorimi:
//   node tools/generate-license.js "Emri i Klientit"            → 1 vit nga sot
//   node tools/generate-license.js "Emri i Klientit" 2           → 2 vjet
//   node tools/generate-license.js "Emri i Klientit" 2027-12-31  → deri në një datë të caktuar
//   node tools/generate-license.js "Emri i Klientit" pa-afat     → licencë pa afat (përgjithmonë)
//
// Nënshkruan me çelësin privat Ed25519 që ruhet JASHTË projektit:
//   %USERPROFILE%\.cafepos-license\private.pem
// (ose në shtegun e dhënë me variablin CAFEPOS_PRIVATE_KEY).
// Ruaje një kopje rezervë të atij skedari (USB etj.). Nëse humbet, nuk mund të
// krijosh më licenca për këtë version të programit. Mos e fut kurrë në git.

const crypto = require('crypto')
const fs     = require('fs')
const path   = require('path')
const os     = require('os')
const { validateKey, base32Encode, formatKey, KEY_PREFIX, LIFETIME } = require('../electron/license')

const keyPath = process.env.CAFEPOS_PRIVATE_KEY || path.join(os.homedir(), '.cafepos-license', 'private.pem')
if (!fs.existsSync(keyPath)) {
  console.error(`Nuk u gjet çelësi privat: ${keyPath}`)
  console.error('Pa të nuk mund të krijohen licenca. Rikthe skedarin nga kopja rezervë.')
  process.exit(1)
}
const privateKey = crypto.createPrivateKey(fs.readFileSync(keyPath))

function generateKey(customerName, expiryDate) {
  const payload = Buffer.from(KEY_PREFIX + customerName + '|' + expiryDate, 'utf8')
  const sig     = crypto.sign(null, payload, privateKey)
  return formatKey(base32Encode(Buffer.concat([payload, sig])))
}

const [customer, arg] = process.argv.slice(2)

if (!customer || !customer.trim()) {
  console.log('Përdorimi: node tools/generate-license.js "Emri i Klientit" [vite | YYYY-MM-DD | pa-afat]')
  process.exit(1)
}
if (customer.includes('|')) {
  console.error('Emri nuk mund të përmbajë karakterin "|"')
  process.exit(1)
}

function pad(n) { return String(n).padStart(2, '0') }
function fmt(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

let expiry
if (arg && /^(pa-?afat|perjetshme|forever|lifetime)$/i.test(arg)) {
  expiry = LIFETIME
} else if (arg && /^\d{4}-\d{2}-\d{2}$/.test(arg)) {
  expiry = arg
} else {
  const years = arg ? Number(arg) : 1
  if (!Number.isFinite(years) || years <= 0) {
    console.error('Numri i viteve duhet të jetë më i madh se 0, ose jep një datë YYYY-MM-DD')
    process.exit(1)
  }
  const d = new Date()
  d.setFullYear(d.getFullYear() + Math.floor(years))
  d.setMonth(d.getMonth() + Math.round((years % 1) * 12))
  expiry = fmt(d)
}

const key   = generateKey(customer.trim(), expiry)
const check = validateKey(key)
if (!check.valid) {
  console.error('Gabim: çelësi i krijuar nuk u verifikua:', check.reason)
  process.exit(1)
}

console.log('')
console.log(`Klienti:  ${check.customer}`)
console.log(check.lifetime ? 'Skadon:   kurrë (pa afat)' : `Skadon:   ${check.expiry}  (${check.daysLeft} ditë)`)
console.log('')
console.log('Çelësi i licencës:')
console.log(key)
console.log('')
