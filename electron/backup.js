// Backup automatik i databazës (vetëm në PC).
//  - Në nisje: kopje e skedarit para se programi ta prekë (një herë në ditë)
//  - Çdo orë: kopje nëse ka pasur ndryshime
//  - Në mbyllje: kopje e fundit
// Kopjet ruhen në AppData\Roaming\CaféPOS\backups dhe,
// nëse është zgjedhur, edhe në një dosje tjetër (USB, Google Drive, OneDrive...).
const path = require('path')
const fs   = require('fs')
const os   = require('os')

const BASE   = path.join(os.homedir(), 'AppData', 'Roaming', 'CaféPOS')
const LOCAL  = path.join(BASE, 'backups')
const CONFIG = path.join(BASE, 'backup.json')
// Mbahen: të gjitha kopjet e 3 ditëve të fundit + një kopje (e fundit) për çdo ditë deri në 60 ditë
const KEEP_ALL_DAYS = 3
const KEEP_DAILY    = 60
const PREFIX = 'cafepos-'

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')) } catch(e) { return {} }
}
function writeConfig(cfg) {
  fs.mkdirSync(BASE, { recursive: true })
  fs.writeFileSync(CONFIG, JSON.stringify(cfg, null, 2))
}

function stamp(d = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
}
function today() { return stamp().slice(0, 10) }

function listIn(dir) {
  try {
    return fs.readdirSync(dir)
      .filter(f => f.startsWith(PREFIX) && f.endsWith('.db'))
      .map(f => {
        const st = fs.statSync(path.join(dir, f))
        return { name: f, size: st.size, time: st.mtimeMs }
      })
      .sort((a, b) => b.name.localeCompare(a.name))
  } catch(e) { return [] }
}

function prune(dir) {
  const days = []                      // ditët, nga më e reja
  const keep = new Set()
  for (const f of listIn(dir)) {       // renditur nga më e reja
    const day = f.name.slice(PREFIX.length, PREFIX.length + 10)
    if (!days.includes(day)) {
      days.push(day)
      if (days.length <= KEEP_DAILY) keep.add(f.name)   // e fundit e ditës
    }
    if (days.indexOf(day) < KEEP_ALL_DAYS) keep.add(f.name)
  }
  for (const f of listIn(dir)) {
    if (!keep.has(f.name)) { try { fs.unlinkSync(path.join(dir, f.name)) } catch(e) {} }
  }
}

// Shkruan kopjen në dosjen lokale dhe në dosjen e zgjedhur (nëse ka)
function write(bytes, reason) {
  const name = `${PREFIX}${stamp()}${reason ? '-' + reason : ''}.db`
  fs.mkdirSync(LOCAL, { recursive: true })
  fs.writeFileSync(path.join(LOCAL, name), bytes)
  prune(LOCAL)

  const cfg = readConfig()
  let extraError = null
  if (cfg.folder) {
    try {
      fs.mkdirSync(cfg.folder, { recursive: true })
      fs.writeFileSync(path.join(cfg.folder, name), bytes)
      prune(cfg.folder)
    } catch(e) {
      extraError = e.message
    }
  }
  writeConfig({ ...cfg, lastBackup: Date.now(), lastName: name, lastExtraError: extraError })
  return { name, extraError }
}

// Para hapjes së databazës: kopje e skedarit siç është në disk (një herë në ditë)
function beforeOpen(dbFile) {
  try {
    if (!fs.existsSync(dbFile)) return
    if (listIn(LOCAL).some(f => f.name.startsWith(PREFIX + today()))) return
    write(fs.readFileSync(dbFile), 'nisje')
  } catch(e) {
    console.error('Startup backup failed:', e)
  }
}

let lastHash = null
function quickHash(buf) {
  // mjafton për të ditur nëse ka ndryshuar diçka
  let h = 0
  for (let i = 0; i < buf.length; i += 97) h = (h * 31 + buf[i]) | 0
  return `${buf.length}:${h}`
}

// Kopje nga databaza në memorie; kalohet nëse nuk ka ndryshime (përveç kur force)
function backupNow(exportBytes, { force = false, reason = '' } = {}) {
  const bytes = Buffer.from(exportBytes())
  const h = quickHash(bytes)
  if (!force && h === lastHash) return { skipped: true }
  lastHash = h
  return write(bytes, reason)
}

function startSchedule(exportBytes) {
  // kujto gjendjen e nisjes, që kopja e parë e orës të bëhet vetëm pas ndryshimeve
  try { lastHash = quickHash(Buffer.from(exportBytes())) } catch(e) {}
  setInterval(() => {
    try { backupNow(exportBytes) } catch(e) { console.error('Hourly backup failed:', e) }
  }, 60 * 60 * 1000)
}

function info() {
  const cfg = readConfig()
  return {
    localFolder: LOCAL,
    folder:      cfg.folder || '',
    lastBackup:  cfg.lastBackup || null,
    lastExtraError: cfg.lastExtraError || null,
    backups:     listIn(LOCAL).map(f => ({ name: f.name, size: f.size, time: f.time })),
  }
}

function setFolder(folder) {
  writeConfig({ ...readConfig(), folder: folder || '', lastExtraError: null })
}

// Kthen bytes të një kopjeje (vetëm emra nga lista, pa shtigje)
function readBackup(name) {
  if (!listIn(LOCAL).some(f => f.name === name)) throw new Error('Kopja nuk u gjet')
  return fs.readFileSync(path.join(LOCAL, name))
}

module.exports = { beforeOpen, backupNow, startSchedule, info, setFolder, readBackup, LOCAL }
