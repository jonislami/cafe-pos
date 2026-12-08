const { app, BrowserWindow, ipcMain } = require('electron')
const path    = require('path')
const fs      = require('fs')
const db      = require('./database/db')
const license = require('./license')
const { registerHandlers, closeStaleOrders } = require('./core/handlers.mjs')
const tabletServer = require('./server')

// Çdo veprim regjistrohet si për dritaren e PC-së (IPC) ashtu edhe për tabletët (HTTP)
const handlers = {}
const ipc = {
  handle(channel, fn) {
    handlers[channel] = fn
    ipcMain.handle(channel, fn)
  }
}
let mainWindow = null

const isDev = process.env.NODE_ENV === 'development'

function createWindow() {
  const win = mainWindow = new BrowserWindow({
    width:     1280,
    height:    800,
    minWidth:  1024,
    minHeight: 700,
    webPreferences: {
      preload:          path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration:  false,
    },
    backgroundColor: '#f1f5f9',
    autoHideMenuBar: true,
  })

  if (isDev) {
    win.loadURL('http://localhost:5173')
    win.webContents.openDevTools()
  } else {
    const tryPaths = [
      path.join(app.getAppPath(), 'dist/en/index.html'),
      path.join(app.getAppPath(), 'dist/sq/index.html'),
      path.join(app.getAppPath(), 'dist/renderer/index.html'),
      path.join(__dirname, '../dist/en/index.html'),
      path.join(__dirname, '../dist/sq/index.html'),
      path.join(__dirname, '../dist/renderer/index.html'),
    ]
    let found = false
    for (const p of tryPaths) {
      if (fs.existsSync(p)) { win.loadFile(p); found = true; break }
    }
    if (!found) {
      win.loadURL('data:text/html,<h2>Error: index.html not found</h2><p>' + app.getAppPath() + '</p>')
    }
  }
}

app.whenReady().then(async () => {
  try {
    await db.initialize()

    // ── Auto-close any open orders from previous days ──────────────
    try {
      const n = closeStaleOrders(db)
      if (n > 0) console.log(`Auto-closed ${n} stale open orders from previous days`)
    } catch(e) {
      console.error('Auto-close stale orders failed:', e)
    }

    console.log('Database initialized successfully')
  } catch(e) {
    console.error('Database init failed:', e)
  }
  createWindow()

  try {
    tabletServer.start({
      handlers,
      db,
      getSender: () => mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : null,
      staticDirs: [
        path.join(app.getAppPath(), 'dist/sq'),
        path.join(app.getAppPath(), 'dist/en'),
        path.join(app.getAppPath(), 'dist/renderer'),
      ],
      version: app.getVersion(),
    })
  } catch(e) {
    console.error('Tablet server failed:', e)
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// ── License ────────────────────────────────────────────────────────

ipc.handle('license:check',    ()       => license.checkLicense())
ipc.handle('license:activate', (_, key) => license.saveLicense(key))
ipc.handle('license:info',     ()       => license.getLicenseInfo())

registerHandlers(ipc, db)

// ── Printing (Electron native — punon me çdo printer të instaluar në Windows) ──

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

function getPrintSettings() {
  try {
    const rows = db.query("SELECT key, value FROM settings WHERE key IN ('printer_name','paper_width','print_mode','currency','address')")
    const s = {}
    rows.forEach(r => { s[r.key] = r.value })
    return s
  } catch(e) { return {} }
}

function buildReceiptHtml(data, settings) {
  const cur    = settings.currency || '€'
  const paper  = Number(settings.paper_width) === 80 ? 80 : 58
  const width  = paper === 80 ? 72 : 48           // zona e printueshme në mm
  const money  = n => `${cur}${Number(n || 0).toFixed(2)}`
  const items  = Array.isArray(data.items) ? data.items : []

  const rows = items.map(i => {
    const name = `${Number(i.qty)}x ${i.name}${i.variant ? ' (' + i.variant + ')' : ''}`
    return `<tr><td class="l">${escHtml(name)}</td><td class="r">${money(Number(i.price) * Number(i.qty))}</td></tr>`
      + (i.note ? `<tr><td colspan="2" class="note">* ${escHtml(i.note)}</td></tr>` : '')
  }).join('')

  const discount = Number(data.totalDiscount) > 0 ? `
    <tr><td class="l">Nëntotal</td><td class="r">${money(data.subtotal)}</td></tr>
    <tr><td class="l">Zbritje</td><td class="r">-${money(data.totalDiscount)}</td></tr>` : ''

  const split = Number(data.splitCount) > 1
    ? `<div class="c">Ndarë ${Number(data.splitCount)} — ${money(data.splitAmount)} secili</div>` : ''

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { margin: 0; }
    * { margin:0; padding:0; box-sizing:border-box; }
    body { width:${width}mm; margin:0 auto; padding:2mm 0 6mm; font-family:'Courier New',monospace; font-size:${paper === 80 ? 12 : 11}px; color:#000; }
    .c { text-align:center; } .b { font-weight:bold; }
    .title { font-size:16px; font-weight:bold; text-align:center; margin-bottom:2px; }
    hr { border:0; border-top:1px dashed #000; margin:4px 0; }
    table { width:100%; border-collapse:collapse; }
    td { vertical-align:top; padding:1px 0; }
    .l { text-align:left; word-break:break-word; } .r { text-align:right; white-space:nowrap; padding-left:4px; }
    .note { font-size:10px; padding-left:8px; }
    .total td { font-size:15px; font-weight:bold; padding-top:2px; }
  </style></head><body>
    <div class="title">${escHtml(data.cafeName || 'CaféPOS')}</div>
    ${settings.address ? `<div class="c">${escHtml(settings.address)}</div>` : ''}
    ${data.tableName ? `<div class="c b">${escHtml(data.tableName)}</div>` : ''}
    <div class="c">${escHtml(data.datetime || '')}</div>
    ${data.waiterName ? `<div class="c">Kamarier: ${escHtml(data.waiterName)}</div>` : ''}
    <hr>
    <table>${rows}</table>
    <hr>
    <table>${discount}<tr class="total"><td class="l">TOTAL</td><td class="r">${money(data.total)}</td></tr></table>
    ${split}
    <hr>
    <div class="c">${escHtml(data.footer || 'Faleminderit!')}</div>
  </body></html>`
}

// ── RAW ESC/POS (default) — dërgon komanda direkt te printeri termik, pa driver ──
// Kjo shmang shkronjat e çrregullta që dalin kur driver-i i Windows nuk e
// interpreton mirë faqen grafike (p.sh. Xprinter XP-58/XP-80).

// PC850: shkronjat shqipe ë/ç kanë kod në këtë codepage
const CP850 = {
  'Ç':0x80,'ü':0x81,'é':0x82,'â':0x83,'ä':0x84,'à':0x85,'å':0x86,'ç':0x87,'ê':0x88,'ë':0x89,
  'è':0x8A,'ï':0x8B,'î':0x8C,'ì':0x8D,'Ä':0x8E,'Å':0x8F,'É':0x90,'ô':0x93,'ö':0x94,'ò':0x95,
  'û':0x96,'ù':0x97,'Ö':0x99,'Ü':0x9A,'á':0xA0,'í':0xA1,'ó':0xA2,'ú':0xA3,'ñ':0xA4,'Ñ':0xA5,
  'Ë':0xD3,'È':0xD4,'Í':0xD6,'Ó':0xE0,'Ú':0xE9,'Á':0xB5,'À':0xB7,'Â':0xB6,'Ê':0xD2,'ß':0xE1,
}

function encodeCp850(str) {
  const out = []
  for (const ch of String(str ?? '')) {
    const c = ch.codePointAt(0)
    if (c >= 0x20 && c < 0x7F) { out.push(c); continue }
    if (CP850[ch] !== undefined) { out.push(CP850[ch]); continue }
    if (ch === '€') { out.push(0x45, 0x55, 0x52); continue }           // "EUR"
    if (ch === '—' || ch === '–') { out.push(0x2D); continue }
    if (ch === '✓') { out.push(0x2B); continue }
    const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')   // heq theksat
    for (const b of base) { const bc = b.codePointAt(0); if (bc >= 0x20 && bc < 0x7F) out.push(bc) }
  }
  return out
}

function textLen(str) { return encodeCp850(str).length }

function buildReceiptEscPos(data, settings) {
  const cols  = Number(settings.paper_width) === 80 ? 48 : 32
  const cur   = (settings.currency || '€') === '€' ? 'EUR ' : (settings.currency || '')
  const money = n => `${cur}${Number(n || 0).toFixed(2)}`
  const items = Array.isArray(data.items) ? data.items : []
  const buf   = []
  const cmd   = (...b) => buf.push(...b)
  const text  = s => buf.push(...encodeCp850(s))
  const line  = (s = '') => { text(s); cmd(0x0A) }
  const sep   = () => line('-'.repeat(cols))
  const align = n => cmd(0x1B, 0x61, n)          // 0 majtas, 1 qendër, 2 djathtas
  const bold  = on => cmd(0x1B, 0x45, on ? 1 : 0)
  const size  = (w, h) => cmd(0x1D, 0x21, ((w - 1) << 4) | (h - 1))

  // rresht me tekst majtas dhe shumë djathtas; teksti i gjatë kalon në rresht tjetër
  const row = (left, right) => {
    const r = String(right)
    const maxLeft = Math.max(8, cols - textLen(r) - 1)
    let l = String(left)
    while (textLen(l) > maxLeft) {
      let cut = l.lastIndexOf(' ', maxLeft)
      if (cut <= 0) cut = maxLeft
      line(l.slice(0, cut))
      l = '   ' + l.slice(cut).trimStart()
    }
    line(l + ' '.repeat(Math.max(1, cols - textLen(l) - textLen(r))) + r)
  }

  cmd(0x1B, 0x40)               // init
  cmd(0x1B, 0x74, 0x02)         // codepage PC850
  align(1)
  bold(true); size(2, 2); line(data.cafeName || 'CafePOS'); size(1, 1); bold(false)
  if (settings.address) line(settings.address)
  if (data.tableName)  { bold(true); line(data.tableName); bold(false) }
  if (data.datetime)   line(data.datetime)
  if (data.waiterName) line(`Kamarier: ${data.waiterName}`)
  align(0)
  sep()
  for (const i of items) {
    const name = `${Number(i.qty)}x ${i.name}${i.variant ? ' (' + i.variant + ')' : ''}`
    row(name, money(Number(i.price) * Number(i.qty)))
    if (i.note) line(`   * ${i.note}`)
  }
  sep()
  if (Number(data.totalDiscount) > 0) {
    row('Nentotal', money(data.subtotal))
    row('Zbritje', '-' + money(data.totalDiscount))
    sep()
  }
  bold(true); size(1, 2); row('TOTAL', money(data.total)); size(1, 1); bold(false)
  if (Number(data.splitCount) > 1) {
    align(1); line(`Ndare ${Number(data.splitCount)} - ${money(data.splitAmount)} secili`); align(0)
  }
  sep()
  align(1); line(data.footer || 'Faleminderit!')
  cmd(0x0A, 0x0A, 0x0A, 0x0A)
  cmd(0x1D, 0x56, 0x42, 0x00)   // prerje e letrës (injorohet nëse s'ka prerëse)
  return Buffer.from(buf)
}

const RAW_PS1 = [
  'param([string]$Printer, [string]$Path)',
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -TypeDefinition @"',
  'using System;',
  'using System.Runtime.InteropServices;',
  'public class CafePosRaw {',
  '  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]',
  '  public class DOCINFO {',
  '    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;',
  '    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;',
  '    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;',
  '  }',
  '  [DllImport("winspool.drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]',
  '  public static extern bool OpenPrinter(string name, out IntPtr h, IntPtr d);',
  '  [DllImport("winspool.drv", SetLastError = true)] public static extern bool ClosePrinter(IntPtr h);',
  '  [DllImport("winspool.drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]',
  '  public static extern int StartDocPrinter(IntPtr h, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFO di);',
  '  [DllImport("winspool.drv", SetLastError = true)] public static extern bool EndDocPrinter(IntPtr h);',
  '  [DllImport("winspool.drv", SetLastError = true)] public static extern bool StartPagePrinter(IntPtr h);',
  '  [DllImport("winspool.drv", SetLastError = true)] public static extern bool EndPagePrinter(IntPtr h);',
  '  [DllImport("winspool.drv", SetLastError = true)] public static extern bool WritePrinter(IntPtr h, byte[] b, int n, out int w);',
  '  public static void Send(string name, byte[] data) {',
  '    IntPtr h;',
  '    if (!OpenPrinter(name, out h, IntPtr.Zero)) throw new Exception("OpenPrinter: " + Marshal.GetLastWin32Error());',
  '    try {',
  '      DOCINFO di = new DOCINFO(); di.pDocName = "CafePOS"; di.pDataType = "RAW";',
  '      if (StartDocPrinter(h, 1, di) == 0) throw new Exception("StartDocPrinter: " + Marshal.GetLastWin32Error());',
  '      try {',
  '        StartPagePrinter(h);',
  '        int w;',
  '        if (!WritePrinter(h, data, data.Length, out w)) throw new Exception("WritePrinter: " + Marshal.GetLastWin32Error());',
  '        EndPagePrinter(h);',
  '      } finally { EndDocPrinter(h); }',
  '    } finally { ClosePrinter(h); }',
  '  }',
  '}',
  '"@',
  '[CafePosRaw]::Send($Printer, [System.IO.File]::ReadAllBytes($Path))',
  '',
].join('\r\n')

function sendRaw(printerName, buffer) {
  const os = require('os')
  const { execFile } = require('child_process')
  const dir    = path.join(os.tmpdir(), 'cafepos-print')
  fs.mkdirSync(dir, { recursive: true })
  const script = path.join(dir, 'raw-print.ps1')
  if (!fs.existsSync(script) || fs.readFileSync(script, 'utf8') !== RAW_PS1) fs.writeFileSync(script, RAW_PS1, 'utf8')
  const file = path.join(dir, `receipt-${Date.now()}-${Math.random().toString(36).slice(2)}.bin`)
  fs.writeFileSync(file, buffer)
  return new Promise((resolve, reject) => {
    execFile('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-Printer', printerName, '-Path', file],
      { windowsHide: true, timeout: 30000 },
      (err, stdout, stderr) => {
        fs.unlink(file, () => {})
        if (err) reject(new Error(String(stderr || err.message || '').trim().split('\n')[0] || 'Printimi RAW dështoi'))
        else resolve()
      })
  })
}

// Zgjedh printerin: ai i ruajtur → default i Windows → i pari që s'është PDF/OneNote/XPS/Fax
function pickPrinter(printers, wanted) {
  if (wanted) { const p = printers.find(x => x.name === wanted); if (p) return p }
  const virtual = /pdf|onenote|xps|fax/i
  return printers.find(p => p.isDefault && !virtual.test(p.name))
      || printers.find(p => !virtual.test(p.name))
      || printers.find(p => p.isDefault)
      || printers[0]
}

async function printReceipt(sender, data, settings, printerOverride) {
  const printers = await sender.getPrintersAsync()
  if (!printers.length) throw new Error('Nuk u gjet asnjë printer i instaluar')
  const target = pickPrinter(printers, printerOverride || settings.printer_name)

  if ((settings.print_mode || 'raw') === 'driver') {
    return await printHtml(buildReceiptHtml(data, settings), target.name)
  }
  await sendRaw(target.name, buildReceiptEscPos(data, settings))
  return { success: true, printer: target.name, mode: 'raw' }
}

async function printHtml(html, deviceName) {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } })
  try {
    await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
    const printers = await win.webContents.getPrintersAsync()
    if (!printers.length) throw new Error('Nuk u gjet asnjë printer i instaluar')

    let target = deviceName && printers.find(p => p.name === deviceName)
    if (!target) target = printers.find(p => p.isDefault) || printers[0]

    await new Promise((resolve, reject) => {
      win.webContents.print({
        silent:          true,
        printBackground: true,
        deviceName:      target.name,
        margins:         { marginType: 'none' },
      }, (success, reason) => success ? resolve() : reject(new Error(reason || 'Printimi dështoi')))
    })
    return { success: true, printer: target.name }
  } finally {
    // jepi pak kohë spooler-it para mbylljes
    setTimeout(() => { if (!win.isDestroyed()) win.destroy() }, 1500)
  }
}

ipc.handle('print:receipt', async (event, data) => {
  try {
    return await printReceipt(event.sender, data || {}, getPrintSettings())
  } catch(e) {
    console.error('Print error:', e)
    return { success: false, error: e.message }
  }
})

ipc.handle('print:test', async (event, printerName) => {
  try {
    const settings = getPrintSettings()
    return await printReceipt(event.sender, {
      cafeName:   'TEST PRINT',
      datetime:   new Date().toLocaleString(),
      items:      [{ name: 'Espresso', qty: 2, price: 1.5 }, { name: 'Ujë', qty: 1, price: 1 }],
      subtotal:   4, totalDiscount: 0, total: 4,
      footer:     'Printeri funksionon ✓',
    }, settings, printerName)
  } catch(e) {
    return { success: false, error: e.message }
  }
})

// Lista e printerëve të instaluar
ipc.handle('server:info', () => tabletServer.info(db))
ipc.handle('server:newCode', () => tabletServer.newCode(db))

ipc.handle('print:list', async (event) => {
  try {
    const printers = await event.sender.getPrintersAsync()
    return printers.map(p => ({ name: p.name, isDefault: !!p.isDefault }))
  } catch(e) { return [] }
})
