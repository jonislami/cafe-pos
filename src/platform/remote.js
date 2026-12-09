// Tableti i lidhur me PC-në: çdo veprim dërgohet me WiFi te serveri i PC-së.
import { CHANNELS } from './channels'

export const DEFAULT_PORT = 3939

export function normalizeAddress(input) {
  let s = String(input || '').trim().replace(/\/+$/, '')
  if (!s) return ''
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s
  const u = new URL(s)
  if (!u.port) u.port = String(DEFAULT_PORT)
  return u.origin
}

function withTimeout(ms) {
  const ctrl = new AbortController()
  const id = setTimeout(() => ctrl.abort(), ms)
  return { signal: ctrl.signal, done: () => clearTimeout(id) }
}

function emitConnection(ok) {
  window.dispatchEvent(new CustomEvent('cafepos-connection', { detail: { ok } }))
}

// Kontrollo nëse në këtë adresë është CaféPOS
export async function pingServer(baseUrl) {
  const t = withTimeout(4000)
  try {
    const res = await fetch(baseUrl + '/api/ping', { signal: t.signal })
    const data = await res.json()
    if (data?.app !== 'cafepos') throw new Error('not cafepos')
    return data
  } finally { t.done() }
}

export function createRemoteAPI(baseUrl, code) {
  async function invoke(channel, args) {
    const t = withTimeout(15000)
    let res
    try {
      res = await fetch(baseUrl + '/api/invoke', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'X-Cafepos-Code': code },
        body:    JSON.stringify({ channel, args }),
        signal:  t.signal,
      })
    } catch(e) {
      emitConnection(false)
      throw new Error('Nuk ka lidhje me kompjuterin ose tabletin e banakut')
    } finally { t.done() }

    emitConnection(true)
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) window.dispatchEvent(new CustomEvent('cafepos-badcode'))
    if (!res.ok || data.error) throw new Error(data.error || ('HTTP ' + res.status))
    return data.result
  }

  const api = {}
  for (const [name, channel] of Object.entries(CHANNELS)) {
    api[name] = (...args) => invoke(channel, args)
  }
  return api
}

// Provo adresën + kodin para se t'i ruash
export async function testConnection(baseUrl, code) {
  const info = await pingServer(baseUrl)
  await createRemoteAPI(baseUrl, code).getSettings()
  return info
}
