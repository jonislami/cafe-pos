// Zgjedh si punon programi:
//   electron — PC (Windows), window.electronAPI vjen nga preload.js
//   remote   — tablet i lidhur me PC-në me WiFi
//   local    — tablet i pavarur me databazën e vet
//   setup    — tableti ende nuk është konfiguruar
import { createRemoteAPI, DEFAULT_PORT } from './remote'
import { wrapPrinting } from './bluetooth'

const CONFIG_KEY = 'cafepos_device'

export function getDeviceConfig() {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null') } catch(e) { return null }
}

export function saveDeviceConfig(cfg) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg))
}

export function resetDeviceConfig() {
  localStorage.removeItem(CONFIG_KEY)
}

// Faqja hapet direkt nga PC-ja (p.sh. http://192.168.1.10:3939 në Chrome)
export function servedFromPc() {
  return location.protocol.startsWith('http') && location.port === String(DEFAULT_PORT)
}

let mode = null
export function getMode() { return mode }

// I lidhur me tabletin e banakut (jo me PC-në)?
export function connectedToTablet() {
  const cfg = getDeviceConfig()
  return mode === 'remote' && cfg?.host === 'tablet'
}

export async function initPlatform() {
  if (window.electronAPI) return (mode = 'electron')

  const cfg = getDeviceConfig()
  if (cfg?.mode === 'remote' && cfg.url && cfg.code) {
    window.electronAPI = wrapPrinting(createRemoteAPI(cfg.url, cfg.code), 'remote')
    return (mode = 'remote')
  }
  if (cfg?.mode === 'local') {
    const { createLocalAPI } = await import('./local')
    window.electronAPI = wrapPrinting(await createLocalAPI(), 'local')
    return (mode = 'local')
  }
  return (mode = 'setup')
}
