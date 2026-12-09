const path = require('path')
const fs   = require('fs')
const os   = require('os')
const { createDatabase } = require('../core/database.mjs')
const backup = require('../backup')

let api

function dbPath() {
  return path.join(os.homedir(), 'AppData', 'Roaming', 'CaféPOS', 'cafepos.db')
}

function persist(bytes) {
  const file = dbPath()
  const dir  = path.dirname(file)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(file, Buffer.from(bytes))
}

async function initialize() {
  const initSqlJs = require('sql.js')
  const SQL  = await initSqlJs()
  const file = dbPath()
  // kopje e skedarit para se programi ta prekë (riparime, migrime)
  backup.beforeOpen(file)
  const bytes = fs.existsSync(file) ? fs.readFileSync(file) : null
  api = createDatabase(SQL, bytes, persist)
}

module.exports = {
  initialize,
  run:          (...a) => api.run(...a),
  runBatch:     (...a) => api.runBatch(...a),
  query:        (...a) => api.query(...a),
  get:          (...a) => api.get(...a),
  saveDatabase: ()     => api.saveDatabase(),
  exportBytes:  ()     => api.exportBytes(),
  dbPath,
}
