// Kuponi për printer termik (ESC/POS), i përbashkët për PC-në (USB/Windows)
// dhe tabletin (Bluetooth). Kthen bajtet që i dërgohen printerit.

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

export function buildReceiptEscPos(data, settings) {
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
  return Uint8Array.from(buf)
}
