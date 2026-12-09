// Formati shqip: shumat "14,50 €", ora "18:45"
export function eur(n) {
  const v = Number(n) || 0
  const s = Math.abs(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return (v < 0 ? '−' : '') + s + ' €'
}

export function hhmm(d = new Date()) {
  const x = d instanceof Date ? d : new Date(d)
  return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0')
}

export function dateTime(d = new Date()) {
  const x = d instanceof Date ? d : new Date(d)
  const p = n => String(n).padStart(2, '0')
  return `${p(x.getDate())}.${p(x.getMonth() + 1)}.${x.getFullYear()} ${hhmm(x)}`
}
