// Printeri Bluetooth i tabletit (vetëm në APK-në Android).
// Zgjedhja e printerit ruhet në tablet (jo në databazë), sepse çdo tablet
// mund të ketë printerin e vet.
import { Capacitor, registerPlugin } from '@capacitor/core'
import { buildReceiptEscPos } from '../../electron/core/receipt.mjs'

const BluetoothPrinter = registerPlugin('BluetoothPrinter')
const KEY = 'cafepos_bt_printer'

export function hasBluetooth() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

// { address, name, target: 'bluetooth' | 'pc' }
export function getBtConfig() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch(e) { return null }
}
export function saveBtConfig(cfg) {
  if (cfg) localStorage.setItem(KEY, JSON.stringify(cfg))
  else localStorage.removeItem(KEY)
}

export async function listPairedPrinters() {
  const r = await BluetoothPrinter.listPaired()
  return r?.devices || []
}

function toBase64(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  }
  return btoa(s)
}

export async function printBluetooth(address, data, settings) {
  const bytes = buildReceiptEscPos(data || {}, settings || {})
  return BluetoothPrinter.print({ address, data: toBase64(bytes) })
}

export const TEST_RECEIPT = {
  cafeName:   'TEST PRINT',
  datetime:   new Date().toLocaleString(),
  items:      [{ name: 'Espresso', qty: 2, price: 1.5 }, { name: 'Ujë', qty: 1, price: 1 }],
  subtotal:   4, totalDiscount: 0, total: 4,
  footer:     'Printeri Bluetooth funksionon ✓',
}

// Zëvendëson printimin te API-ja e tabletit:
//  - tablet i pavarur: gjithmonë me Bluetooth
//  - tablet i lidhur: me Bluetooth nëse është zgjedhur, përndryshe në printerin e PC-së
export function wrapPrinting(api, mode) {
  if (!hasBluetooth()) return api
  const pcPrint = api.printReceipt

  async function receiptSettings() {
    try { return (await api.getSettings()) || {} } catch(e) { return {} }
  }

  api.printReceipt = async (data) => {
    const cfg = getBtConfig()
    const useBt = mode === 'local' || cfg?.target === 'bluetooth'
    if (!useBt) return pcPrint(data)
    if (!cfg?.address) {
      return { success: false, error: 'Zgjidhni printerin Bluetooth te Admin → Cilësimet → Printeri i tabletit' }
    }
    try {
      return await printBluetooth(cfg.address, data, await receiptSettings())
    } catch(e) {
      return { success: false, error: e?.message || String(e) }
    }
  }
  return api
}
