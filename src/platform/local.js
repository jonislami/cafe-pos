// Tableti i pavarur: databaza e vet (sql.js) e ruajtur në tablet (IndexedDB),
// me të njëjtën logjikë si PC-ja (electron/core).
import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import { createDatabase } from '../../electron/core/database.mjs'
import { registerHandlers, closeStaleOrders } from '../../electron/core/handlers.mjs'
import { CHANNELS } from './channels'
import * as license from './license-web'
import { installPhoneServer } from './phoneServer'
import { getBtConfig, printBluetooth, hasBluetooth } from './bluetooth'

const IDB_NAME = 'cafepos'
const IDB_STORE = 'files'
const DB_KEY = 'cafepos.db'

function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror   = () => reject(req.error)
  })
}

function idbGet(idb, key) {
  return new Promise((resolve, reject) => {
    const req = idb.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(key)
    req.onsuccess = () => resolve(req.result || null)
    req.onerror   = () => reject(req.error)
  })
}

function idbPut(idb, key, value) {
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror    = () => reject(tx.error)
  })
}

// Ruajtja: çdo ndryshim shkruhet menjëherë; nëse ka shkrim në vazhdim,
// ruhet vetëm versioni më i fundit pasi të mbarojë.
function makePersist(idb) {
  let pending = null, writing = false
  async function flush() {
    if (writing) return
    writing = true
    try {
      while (pending) {
        const bytes = pending; pending = null
        await idbPut(idb, DB_KEY, bytes)
      }
    } catch(e) {
      console.error('Ruajtja e databazës dështoi:', e)
    } finally { writing = false }
  }
  return bytes => { pending = bytes; flush() }
}

const NOT_SUPPORTED = 'Printimi nga tableti i pavarur nuk mbështetet ende'

export async function createLocalAPI() {
  try { await navigator.storage?.persist?.() } catch(e) {}

  const SQL   = await initSqlJs({ locateFile: () => wasmUrl })
  const idb   = await openIdb()
  const saved = await idbGet(idb, DB_KEY)
  const db    = createDatabase(SQL, saved ? new Uint8Array(saved) : null, makePersist(idb))

  try { closeStaleOrders(db) } catch(e) { console.error(e) }

  // Lista e licencave të ndaluara: tani dhe çdo 5 minuta (kur ka internet; skedar i vogël)
  license.refreshRevoked()
  setInterval(() => license.refreshRevoked(), 5 * 60 * 1000)
  // edhe kur aplikacioni rikthehet nga sfondi (Android nuk e rinis aplikacionin)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') license.refreshRevoked()
  })

  const handlers = {}
  const ipc = { handle: (channel, fn) => { handlers[channel] = fn } }
  registerHandlers(ipc, db)
  ipc.handle('license:check',    ()       => license.checkLicense())
  ipc.handle('license:activate', (_, key) => license.saveLicense(key))
  ipc.handle('license:info',     ()       => license.getLicenseInfo())
  // Printimi në printerin Bluetooth të tabletit. E përdorin edhe telefonat e
  // kamarierëve të lidhur me këtë tablet (porosia printohet te banaku).
  ipc.handle('print:receipt', async (_, data) => {
    if (!hasBluetooth()) return { success: false, error: NOT_SUPPORTED }
    const cfg = getBtConfig()
    if (!cfg?.address) return { success: false, error: 'Tableti nuk ka printer Bluetooth të zgjedhur (Admin → Cilësimet → Printeri i tabletit)' }
    try {
      const settings = (await handlers['settings:get']?.({ local: true })) || {}
      return await printBluetooth(cfg.address, data, settings)
    } catch(e) {
      return { success: false, error: e?.message || String(e) }
    }
  })
  ipc.handle('print:test',       ()       => ({ success: false, error: NOT_SUPPORTED }))
  ipc.handle('print:list',       ()       => [])
  installPhoneServer(ipc, handlers, db)

  const api = {}
  for (const [name, channel] of Object.entries(CHANNELS)) {
    const fn = handlers[channel]
    // si IPC: gjithmonë Promise, gabimet bëhen reject
    api[name] = async (...args) => {
      if (!fn) throw new Error('Unknown action: ' + channel)
      return fn({ local: true }, ...args)
    }
  }
  return api
}
