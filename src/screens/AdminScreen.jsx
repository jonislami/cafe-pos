import { useState, useEffect } from 'react'
import { AVATAR_COLORS, avatarColor, C } from '../theme'
import { useWidth } from '../platform/fit'
import { eur, hhmm, dateTime } from '../format'
import Icon from '../ui/Icon'
import { useLang } from '../lang/LangContext'
import { getMode, connectedToTablet } from '../platform'
import { hasBluetooth, getBtConfig, saveBtConfig, listPairedPrinters, printBluetooth, TEST_RECEIPT } from '../platform/bluetooth'
import { setPhoneServerEnabled } from '../platform/phoneServer'

const api = (fn, ...args) => {
  if (!window.electronAPI) return Promise.resolve(null)
  return window.electronAPI[fn](...args)
}

const todayStr    = () => new Date().toISOString().split('T')[0]
const weekAgoStr  = () => { const d=new Date(); d.setDate(d.getDate()-7);  return d.toISOString().split('T')[0] }
const monthAgoStr = () => { const d=new Date(); d.setDate(d.getDate()-30); return d.toISOString().split('T')[0] }


export default function AdminScreen({ user, onLogout }) {
  const t = useLang()
  const width = useWidth()
  const [tab,      setTab]      = useState('Dashboard')
  const [lowStock, setLowStock] = useState([])
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('cafepos_nav_collapsed') === '1')
  const [menuOpen, setMenuOpen] = useState(false)
  const [now, setNow] = useState(new Date())
  const wide = width >= 1024

  useEffect(() => {
    api('getLowStock').then(s=>s&&setLowStock(s)).catch(()=>{})
    const iv = setInterval(() => api('getLowStock').then(s=>s&&setLowStock(s)).catch(()=>{}), 30000)
    const clock = setInterval(() => setNow(new Date()), 15000)
    return () => { clearInterval(iv); clearInterval(clock) }
  }, [])

  const TABS = [
    { id:'Dashboard', label:t.dashboard    || 'Pasqyra' },
    { id:'Products',  label:t.products     || 'Produktet' },
    { id:'Variants',  label:t.variantsTab  || 'Variantet' },
    { id:'Stock',     label:t.stockTab     || 'Stoku', badge:lowStock.length||null },
    { id:'Purchases', label:t.purchasesTab || 'Blerjet' },
    { id:'Employees', label:t.employees    || 'Punonjësit' },
    { id:'Tables',    label:t.tablesMgmt   || 'Tavolinat' },
    { id:'Reports',   label:t.reports      || 'Raportet' },
    { id:'HappyHour', label:t.happyHourTab || 'Ofertat sipas orarit' },
    { id:'Settings',  label:t.settings     || 'Cilësimet' },
  ]
  const current = TABS.find(x => x.id === tab)

  function go(id) { setTab(id); setMenuOpen(false) }
  function toggleCollapsed() {
    setCollapsed(c => { localStorage.setItem('cafepos_nav_collapsed', c ? '0' : '1'); return !c })
  }

  const initials = user.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()
  const showLabels = !wide || !collapsed

  const navList = (
    <nav aria-label={t.menu || 'Menu'} style={{ display:'flex', flexDirection:'column', gap:2, padding:'8px' }}>
      {TABS.map(tb => {
        const on = tab === tb.id
        return (
          <button key={tb.id} onClick={() => go(tb.id)} title={showLabels ? undefined : tb.label} aria-current={on ? 'page' : undefined} style={{
            display:'flex', alignItems:'center', gap:10, minHeight:44, padding: showLabels ? '0 12px' : 0,
            justifyContent: showLabels ? 'flex-start' : 'center', borderRadius:10, border:'none', textAlign:'left',
            background: on ? C.primarySoft : 'transparent', color: on ? C.primary : C.text,
            fontSize:14, fontWeight: on ? 700 : 500, fontFamily:'inherit', cursor:'pointer', position:'relative'
          }}>
            {showLabels ? <span style={{ flex:1 }}>{tb.label}</span> : <span style={{ fontSize:15, fontWeight:700 }}>{tb.label.slice(0,2)}</span>}
            {tb.badge ? <span className="num" style={{ background:C.danger, color:'#fff', fontSize:11, fontWeight:700, minWidth:20, height:20, padding:'0 6px', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', ...(showLabels ? {} : { position:'absolute', top:2, right:2 }) }}>{tb.badge}</span> : null}
          </button>
        )
      })}
    </nav>
  )

  return (
    <div className="adm" style={{ display:'flex', height:'var(--app-h, 100vh)', overflow:'hidden', fontFamily:'var(--font-ui)', background:C.bg, color:C.text }}>
      <style>{`
        * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
        .touch { user-select:none; }
        .touch:active:not(:disabled) { transform:scale(0.98); }
        input, select, textarea { font-family:inherit; }
      `}</style>

      {/* Menyja anësore (PC), mund të ngushtohet */}
      {wide && (
        <aside style={{ width: collapsed ? 72 : 236, background:C.surface, borderRight:`1px solid ${C.line}`, display:'flex', flexDirection:'column', flexShrink:0, transition:'width .15s' }}>
          <div style={{ display:'flex', alignItems:'center', gap:10, padding: collapsed ? '14px 0' : '14px 16px', justifyContent: collapsed ? 'center' : 'flex-start', borderBottom:`1px solid ${C.line}`, minHeight:64 }}>
            <div style={{ width:36, height:36, borderRadius:10, background:C.primary, color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, fontWeight:700, flexShrink:0 }}>C</div>
            {!collapsed && <div style={{ fontSize:16, fontWeight:700 }}>CaféPOS</div>}
          </div>
          <div style={{ flex:1, overflowY:'auto' }}>{navList}</div>
          <div style={{ borderTop:`1px solid ${C.line}`, padding:8, display:'flex', flexDirection:'column', gap:2 }}>
            <button onClick={toggleCollapsed} aria-label={collapsed ? (t.expandMenu || 'Zgjero menunë') : (t.collapseMenu || 'Ngushto menunë')} style={{ display:'flex', alignItems:'center', gap:10, minHeight:44, padding: collapsed ? 0 : '0 12px', justifyContent: collapsed ? 'center' : 'flex-start', border:'none', borderRadius:10, background:'transparent', color:C.text2, fontSize:14, fontFamily:'inherit', cursor:'pointer' }}>
              <Icon name={collapsed ? 'expand' : 'collapse'} size={18}/>{!collapsed && (t.collapseMenu || 'Ngushto menunë')}
            </button>
          </div>
        </aside>
      )}

      <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0 }}>
        {/* Shiriti i sipërm */}
        <header style={{ minHeight:64, background:C.surface, borderBottom:`1px solid ${C.line}`, display:'flex', alignItems:'center', gap:10, padding: wide ? '0 24px' : '0 12px', flexShrink:0 }}>
          {!wide && (
            <button onClick={() => setMenuOpen(true)} style={{ display:'flex', alignItems:'center', gap:8, minHeight:44, padding:'0 14px', borderRadius:10, border:`1px solid ${C.line}`, background:C.surface, color:C.text, fontSize:14, fontWeight:600, fontFamily:'inherit', cursor:'pointer' }}>
              <Icon name="menu" size={18}/>{t.menu || 'Menu'}
              {lowStock.length > 0 && <span style={{ width:8, height:8, borderRadius:'50%', background:C.danger }}/>}
            </button>
          )}
          <h1 style={{ flex:1, minWidth:0, margin:0, fontSize: wide ? 20 : 17, fontWeight:700, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{current?.label}</h1>
          {lowStock.length > 0 && width >= 700 && (
            <button onClick={() => go('Stock')} style={{ display:'flex', alignItems:'center', gap:8, minHeight:40, padding:'0 12px', borderRadius:10, border:`1px solid ${C.line}`, background:C.surface, color:C.danger, fontSize:13, fontWeight:600, fontFamily:'inherit', cursor:'pointer' }}>
              <span style={{ width:8, height:8, borderRadius:'50%', background:C.danger }}/>
              {(t.needRestock || '{n} artikuj për furnizim').replace('{n}', lowStock.length)}
            </button>
          )}
          {width >= 700 && <div className="num" style={{ fontSize:14, color:C.text2 }}>{hhmm(now)}</div>}
          {width >= 700 && (
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <div style={{ width:32, height:32, borderRadius:8, background:avatarColor(user.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, color:'#fff' }}>{initials}</div>
              <span style={{ fontSize:14, fontWeight:600 }}>{user.name.split(' ')[0]}</span>
            </div>
          )}
          <button onClick={onLogout} style={{ display:'flex', alignItems:'center', gap:6, minHeight:44, padding:'0 12px', borderRadius:10, border:`1px solid ${C.line}`, background:C.surface, color:C.text, fontSize:14, fontWeight:600, fontFamily:'inherit', cursor:'pointer' }}>
            <Icon name="logout" size={18}/>{width >= 420 && (t.signOut || 'Dil')}
          </button>
        </header>

        <main style={{ flex:1, overflowY:'auto', overflowX:'hidden' }}>
          {tab==='Dashboard' && <Dashboard t={t} />}
          {tab==='Products'  && <Products  t={t} />}
          {tab==='Stock'     && <Stock     t={t} lowStock={lowStock} />}
          {tab==='Employees' && <Employees t={t} />}
          {tab==='Tables'    && <TablesTab t={t} />}
          {tab==='Reports'   && <Reports   t={t} />}
          {tab==='HappyHour' && <HappyHour t={t} />}
          {tab==='Variants'  && <Variants  t={t} />}
          {tab==='Purchases' && <Purchases t={t} />}
          {tab==='Settings'  && <Settings  t={t} />}
        </main>
      </div>

      {/* Menyja si panel (tablet/telefon) */}
      {!wide && menuOpen && (
        <div onClick={e => { if (e.target === e.currentTarget) setMenuOpen(false) }} style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', zIndex:300 }}>
          <div style={{ width:'min(300px, 86vw)', height:'100%', background:C.surface, display:'flex', flexDirection:'column', boxShadow:'8px 0 24px rgba(32,42,48,0.15)' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 8px 10px 16px', borderBottom:`1px solid ${C.line}`, minHeight:64 }}>
              <div style={{ width:36, height:36, borderRadius:10, background:C.primary, color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, fontWeight:700 }}>C</div>
              <div style={{ flex:1, fontSize:16, fontWeight:700 }}>{t.menu || 'Menu'}</div>
              <button onClick={() => setMenuOpen(false)} aria-label={t.close || 'Mbyll'} style={{ width:44, height:44, border:'none', background:'transparent', color:C.text2, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}><Icon name="close"/></button>
            </div>
            <div style={{ flex:1, overflowY:'auto' }}>{navList}</div>
            <div style={{ padding:'12px 16px', borderTop:`1px solid ${C.line}`, fontSize:14, color:C.text2 }}>{user.name}</div>
          </div>
        </div>
      )}

      <ConfirmHost />
    </div>
  )
}

// ── Të përbashkëta ───────────────────────────────────────────────

const card = { background:C.surface, border:`1px solid ${C.line}`, borderRadius:14 }

const inp = {
  width:'100%', minHeight:44, padding:'10px 12px',
  background:C.surface, border:`1px solid ${C.line}`,
  borderRadius:10, color:C.text, fontSize:15,
  boxSizing:'border-box', fontFamily:'inherit'
}

const lbl = {
  fontSize:13, fontWeight:600, color:C.text2,
  display:'block', marginBottom:6
}

function Btn({ children, variant='primary', onClick, style={}, disabled, type='button' }) {
  const v = {
    primary:   { background:C.primary, color:'#fff',     border:`1px solid ${C.primary}` },
    secondary: { background:C.surface, color:C.text,     border:`1px solid ${C.line}` },
    danger:    { background:C.surface, color:C.danger,   border:`1px solid ${C.line}` },
    success:   { background:C.surface, color:C.success,  border:`1px solid ${C.line}` },
  }
  return (
    <button type={type} className="touch" onClick={onClick} disabled={disabled} style={{ minHeight:44, padding:'0 18px', borderRadius:10, fontSize:14, fontWeight:600, cursor: disabled ? 'default' : 'pointer', fontFamily:'inherit', opacity: disabled ? 0.5 : 1, ...v[variant], ...style }}>
      {children}
    </button>
  )
}

function TRow({ children }) { return <tr style={{ borderBottom:`1px solid ${C.lineSoft}` }}>{children}</tr> }

function THead({ cols }) {
  return (
    <thead>
      <tr style={{ borderBottom:`1px solid ${C.line}` }}>
        {cols.map((h,i) => (
          <th key={i} style={{ padding:'10px 16px', textAlign:'left', fontSize:13, fontWeight:600, color:C.text2, whiteSpace:'nowrap', background:C.bg }}>{h}</th>
        ))}
      </tr>
    </thead>
  )
}

// Titulli i modulit shfaqet në shiritin e sipërm; këtu mbeten veprimet kryesore
function SectionHeader({ title, action, sub }) {
  if (!action && !sub) return null
  return (
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:12, flexWrap:'wrap', marginBottom:16 }}>
      <div style={{ fontSize:14, color:C.text2 }}>{sub}</div>
      {action}
    </div>
  )
}

// Titulli i një karte me periudhën pranë tij
function CardTitle({ title, period, right }) {
  return (
    <div style={{ display:'flex', alignItems:'baseline', gap:8, flexWrap:'wrap', padding:'14px 16px', borderBottom:`1px solid ${C.lineSoft}` }}>
      <span style={{ fontSize:15, fontWeight:700, color:C.text }}>{title}</span>
      {period && <span style={{ fontSize:13, color:C.text2 }}>{period}</span>}
      {right && <span style={{ marginLeft:'auto', fontSize:13, color:C.text2 }}>{right}</span>}
    </div>
  )
}

// Rreshti i listës (telefon): emri majtas, vlera djathtas, prekja hap detajet
function ListRow({ title, sub, value, valueSub, status, onClick, menu }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:8, borderBottom:`1px solid ${C.lineSoft}` }}>
      <button onClick={onClick} disabled={!onClick} style={{ flex:1, minWidth:0, display:'flex', alignItems:'center', gap:12, minHeight:60, padding:'8px 0 8px 16px', border:'none', background:'transparent', textAlign:'left', fontFamily:'inherit', cursor: onClick ? 'pointer' : 'default', color:C.text }}>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:15, fontWeight:600, overflowWrap:'anywhere' }}>{title}</div>
          {(sub || status) && (
            <div style={{ fontSize:13, color:C.text2, display:'flex', alignItems:'center', gap:6, marginTop:2, flexWrap:'wrap' }}>
              {status && <><span style={{ width:8, height:8, borderRadius:'50%', background:status.color }}/><span style={{ color:status.color, fontWeight:600 }}>{status.label}</span></>}
              {status && sub && <span>·</span>}
              {sub}
            </div>
          )}
        </div>
        {value !== undefined && (
          <div style={{ textAlign:'right', flexShrink:0 }}>
            <div className="num" style={{ fontSize:15, fontWeight:700 }}>{value}</div>
            {valueSub && <div className="num" style={{ fontSize:12, color:C.text2 }}>{valueSub}</div>}
          </div>
        )}
      </button>
      {menu ? <RowMenu items={menu}/> : <div style={{ width:8 }}/>}
    </div>
  )
}

// Menuja e rreshtit (⋯): veprimet e tjera, përfshirë fshirjen me konfirmim
function RowMenu({ items, label }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ position:'relative', flexShrink:0 }}>
      <button onClick={() => setOpen(o => !o)} aria-label={label || 'Veprime'} aria-expanded={open} style={{ width:44, height:44, border:'none', borderRadius:10, background: open ? C.hover : 'transparent', color:C.text2, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
        <Icon name="more" size={20}/>
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position:'fixed', inset:0, zIndex:40 }}/>
          <div role="menu" style={{ position:'absolute', right:4, top:44, zIndex:41, minWidth:190, background:C.surface, border:`1px solid ${C.line}`, borderRadius:12, boxShadow:'0 8px 24px rgba(32,42,48,0.14)', padding:4 }}>
            {items.filter(Boolean).map(it => (
              <button key={it.label} role="menuitem" onClick={() => { setOpen(false); it.onClick() }} style={{ width:'100%', minHeight:44, padding:'0 12px', border:'none', borderRadius:8, background:'transparent', textAlign:'left', fontSize:14, fontWeight:500, fontFamily:'inherit', cursor:'pointer', color: it.danger ? C.danger : C.text }}>
                {it.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// Konfirmimi (në vend të window.confirm): await askConfirm({ title, message, ok })
let confirmSetter = null
function askConfirm(opts) {
  return new Promise(resolve => {
    if (!confirmSetter) { resolve(window.confirm(opts.message || opts.title)); return }
    confirmSetter({ ...opts, resolve })
  })
}
function ConfirmHost() {
  const [c, setC] = useState(null)
  useEffect(() => { confirmSetter = setC; return () => { confirmSetter = null } }, [])
  if (!c) return null
  const done = v => { c.resolve(v); setC(null) }
  return (
    <div onClick={e => { if (e.target === e.currentTarget) done(false) }} style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', zIndex:400, display:'flex', alignItems:'center', justifyContent:'center', padding:16 }}>
      <div role="alertdialog" aria-modal="true" style={{ background:C.surface, borderRadius:16, padding:'22px 20px', width:'100%', maxWidth:400, boxShadow:'0 12px 32px rgba(32,42,48,0.18)' }}>
        <div style={{ fontSize:18, fontWeight:700, color:C.text, marginBottom:8 }}>{c.title}</div>
        {c.message && <div style={{ fontSize:15, color:C.text2, lineHeight:1.5, marginBottom:20 }}>{c.message}</div>}
        <div style={{ display:'flex', gap:10 }}>
          <Btn variant="secondary" onClick={() => done(false)} style={{ flex:1 }}>{c.cancel || 'Anulo'}</Btn>
          <Btn onClick={() => done(true)} style={{ flex:1, ...(c.danger === false ? {} : { background:C.danger, borderColor:C.danger }) }}>{c.ok || 'Po'}</Btn>
        </div>
      </div>
    </div>
  )
}

// Butonat Ruaj / Anulo mbeten të dukshëm edhe kur formulari është i gjatë
function FormActions({ children }) {
  return (
    <div style={{ position:'sticky', bottom:0, zIndex:5, display:'flex', gap:10, flexWrap:'wrap', marginTop:20, padding:'12px 0', background:C.surface, borderTop:`1px solid ${C.lineSoft}` }}>
      {children}
    </div>
  )
}

const isoDate = d => String(d || '').split('-').reverse().join('.')
const unitDecimals = u => (u === 'kg' || u === 'L' || u === 'g' || u === 'ml') ? 2 : 0
const unitLabel = (u, t) => u === 'units' || !u ? (t.unitPieces || 'copë') : u
const fmtQty = (n, u) => Number(n || 0).toFixed(unitDecimals(u)).replace('.', ',')

// ── Grafikët ──────────────────────────────────────────────────────

function BarChart({ data, valueKey='revenue', labelKey='date', color=C.primary, height=150, money=true }) {
  if (!data || !data.length) return <div style={{ height, display:'flex', alignItems:'center', justifyContent:'center', color:C.muted, fontSize:14 }}>Ende nuk ka të dhëna</div>
  const max = Math.max(...data.map(d=>Number(d[valueKey])||0), 1)
  const fmtLabel = v => {
    const s = String(v)
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(8,10) + '.' + s.slice(5,7)
    if (/^\d{1,2}$/.test(s)) return s.padStart(2,'0') + ':00'
    return s.slice(-5)
  }
  const few = data.length <= 3
  return (
    <div style={{ display:'flex', alignItems:'flex-end', justifyContent: few ? 'center' : 'stretch', gap: few ? 24 : 4, height, padding:'0 4px' }}>
      {data.map((d,i) => {
        const val = Number(d[valueKey])||0
        const h   = Math.max(3, Math.round((val/max)*(height-40)))
        return (
          <div key={i} style={{ flex: few ? '0 0 auto' : 1, width: few ? 72 : 'auto', minWidth:0, display:'flex', flexDirection:'column', alignItems:'center', gap:4 }}>
            {(few || data.length <= 12) && val > 0 && <div className="num" style={{ fontSize:12, color:C.text, fontWeight:600, whiteSpace:'nowrap' }}>{money ? eur(val) : val}</div>}
            <div title={`${fmtLabel(d[labelKey])}: ${money ? eur(val) : val}`} style={{ width:'100%', maxWidth:48, height:h, background:color, borderRadius:'4px 4px 0 0' }}/>
            <div className="num" style={{ fontSize:11, color:C.text2, whiteSpace:'nowrap', overflow:'hidden', maxWidth:'100%', textAlign:'center' }}>{fmtLabel(d[labelKey])}</div>
          </div>
        )
      })}
    </div>
  )
}

// Renditja sipas të ardhurave: emri, shiriti dhe shuma e saktë
function PieChart({ data, limit=7 }) {
  if (!data || !data.length) return <div style={{ padding:'24px 0', textAlign:'center', color:C.muted, fontSize:14 }}>Ende nuk ka të dhëna</div>
  const rows = [...data].sort((a, b) => Number(b.total_revenue || 0) - Number(a.total_revenue || 0)).slice(0, limit)
  const max = Math.max(...rows.map(d => Number(d.total_revenue||0)), 1)
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
      {rows.map((d,i) => (
        <div key={i}>
          <div style={{ display:'flex', justifyContent:'space-between', gap:12, fontSize:14, marginBottom:4 }}>
            <span style={{ color:C.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{d.name}</span>
            <span className="num" style={{ fontWeight:700, color:C.text, whiteSpace:'nowrap' }}>{eur(d.total_revenue)}</span>
          </div>
          <div style={{ height:8, borderRadius:4, background:C.lineSoft }}>
            <div style={{ height:8, borderRadius:4, background:C.primary, width:`${Math.max(2, (Number(d.total_revenue||0)/max)*100)}%` }}/>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Dashboard ─────────────────────────────────────────────────────

function Dashboard({ t }) {
  const [stats,    setStats]    = useState({ total_orders:0, total_revenue:0, avg_order:0 })
  const [hourly,   setHourly]   = useState([])
  const [daily,    setDaily]    = useState([])
  const [products, setProducts] = useState([])

  useEffect(() => {
    const td=todayStr(), m=monthAgoStr()
    api('getOrderStats').then(s=>s&&setStats(s)).catch(()=>{})
    api('getReportHourly',  td   ).then(d=>d&&setHourly(d)  ).catch(()=>{})
    api('getReportDaily',   m, td).then(d=>d&&setDaily(d)   ).catch(()=>{})
    api('getReportProducts',m, td).then(d=>d&&setProducts(d)).catch(()=>{})
  }, [])

  return (
    <div style={{ padding:'var(--pad)', display:'flex', flexDirection:'column', gap:16 }}>
      <div style={{ fontSize:13, color:C.text2 }}>{t.periodToday || 'Sot'}</div>
      <div className="g3" style={{ gap:12 }}>
        {[
          { label:t.todayRevenue || 'Të ardhurat',      value:eur(stats.total_revenue) },
          { label:t.ordersToday  || 'Porositë',         value:stats.total_orders },
          { label:t.avgOrder     || 'Mesatarja për porosi', value:eur(stats.avg_order) },
        ].map(x => (
          <div key={x.label} style={{ ...card, padding:'16px 18px' }}>
            <div style={{ fontSize:13, fontWeight:600, color:C.text2, marginBottom:6 }}>{x.label}</div>
            <div className="num" style={{ fontSize:28, fontWeight:700, color:C.text }}>{x.value}</div>
          </div>
        ))}
      </div>
      <div className="g2" style={{ gap:12 }}>
        <div style={card}>
          <CardTitle title={t.hourlySales || 'Shitjet sipas orës'} period={t.periodToday || 'Sot'} />
          <div style={{ padding:16 }}><BarChart data={hourly} valueKey="revenue" labelKey="hour" /></div>
        </div>
        <div style={card}>
          <CardTitle title={t.dailyRevenue || 'Të ardhurat ditore'} period={t.last30 || '30 ditët e fundit'} />
          <div style={{ padding:16 }}><BarChart data={daily} valueKey="revenue" labelKey="date" /></div>
        </div>
      </div>
      <div className="g2" style={{ gap:12 }}>
        <div style={card}>
          <CardTitle title={t.revenueByProduct || 'Të ardhurat sipas produktit'} period={t.last30 || '30 ditët e fundit'} />
          <div style={{ padding:16 }}><PieChart data={products} /></div>
        </div>
        <div style={{ ...card, overflow:'hidden' }}>
          <CardTitle title={t.topProducts || 'Produktet më të shitura'} period={t.last30 || '30 ditët e fundit'} />
          <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse' }}>
            <THead cols={[t.name || 'Produkti', t.sold || 'Sasia', t.revenue || 'Të ardhurat']} />
            <tbody>
              {products.slice(0,5).map(p => (
                <TRow key={p.name}>
                  <td style={{ padding:'12px 16px', fontSize:14, fontWeight:600 }}>{p.name}</td>
                  <td className="num" style={{ padding:'12px 16px', fontSize:14, color:C.text2 }}>{p.total_sold}</td>
                  <td className="num" style={{ padding:'12px 16px', fontSize:14, fontWeight:700 }}>{eur(p.total_revenue)}</td>
                </TRow>
              ))}
              {!products.length && <tr><td colSpan={3} style={{ padding:24, textAlign:'center', color:C.muted, fontSize:14 }}>{t.noDataYet || 'Ende nuk ka të dhëna'}</td></tr>}
            </tbody>
          </table></div>
        </div>
      </div>
      <RecentOrders t={t} />
    </div>
  )
}

function RecentOrders({ t }) {
  const [orders, setOrders] = useState([])
  useEffect(() => { api('getTodayOrders').then(o=>o&&setOrders(o)).catch(()=>{}) }, [])
  return (
    <div style={{ ...card, overflow:'hidden' }}>
      <CardTitle title={t.recentOrders || 'Porositë e fundit'} period={t.periodToday || 'Sot'} right={`${orders.length} ${t.ordersWord || 'porosi'}`} />
      {!orders.length ? (
        <div style={{ padding:24, textAlign:'center', color:C.muted, fontSize:14 }}>{t.noOrdersYet || 'Ende nuk ka porosi'}</div>
      ) : (
        <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse' }}>
          <THead cols={[t.time || 'Ora', t.tableCol || 'Tavolina', t.waiterCol || 'Kamarieri', t.totalCol || 'Totali']} />
          <tbody>
            {orders.slice(0,8).map(o => (
              <TRow key={o.id}>
                <td className="num" style={{ padding:'12px 16px', fontSize:14, color:C.text2 }}>{hhmm(o.created_at)}</td>
                <td style={{ padding:'12px 16px', fontSize:14, fontWeight:600 }}>{o.table_name || t.toGoLabel || 'Me vete'}</td>
                <td style={{ padding:'12px 16px', fontSize:14, color:C.text2 }}>{o.waiter_name || '—'}</td>
                <td className="num" style={{ padding:'12px 16px', fontSize:15, fontWeight:700 }}>{eur(o.total)}</td>
              </TRow>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  )
}

// ── Products ──────────────────────────────────────────────────────

function Products({ t }) {
  const [items,     setItems]     = useState([])
  const [showForm,  setShowForm]  = useState(false)
  const [editId,    setEditId]    = useState(null)
  const [search,    setSearch]    = useState('')
  const [filterCat, setFilterCat] = useState('all')
  const [sorting,   setSorting]   = useState(false)
  const [form, setForm] = useState({ name:'', category:'coffee', price:'', stock:'', stock_unit:'units', stock_min:'10', icon:'' })

  useEffect(() => { load() }, [])

  async function load() {
    try {
      const p = await api('getProducts')
      if (p) setItems(p)
    } catch(e) {}
  }

  async function handleSubmit() {
    if (!form.name || !form.price) return
    const p = { ...form, price:parseFloat(form.price), stock:parseFloat(form.stock)||0, stock_min:parseFloat(form.stock_min)||10 }
    if (editId) await api('updateProduct', { ...p, id:editId })
    else        await api('addProduct', p)
    cancel(); load()
  }

  async function handleDelete(i) {
    const ok = await askConfirm({ title:(t.deleteProductQ || 'Të fshihet “{name}”?').replace('{name}', i.name), message:t.deleteProductMsg || 'Produkti hiqet nga lista e shitjes.', ok:t.delete || 'Fshi' })
    if (ok) { await api('deleteProduct', i.id); load() }
  }

  function startEdit(i) {
    setEditId(i.id)
    setForm({ name:i.name, category:i.category, price:i.price.toString(), stock:i.stock.toString(), stock_unit:i.stock_unit||'units', stock_min:(i.stock_min||10).toString(), icon:i.icon||'' })
    setShowForm(true)
  }

  function cancel() {
    setEditId(null); setShowForm(false)
    setForm({ name:'', category:'coffee', price:'', stock:'', stock_unit:'units', stock_min:'10', icon:'' })
  }

  // Lëviz produktin para/pas fqinjit të tij në listën që shihet (dir = -1 / +1)
  async function move(item, dir) {
    const idx = filtered.findIndex(x => x.id === item.id)
    const other = filtered[idx + dir]
    if (!other) return
    const next = [...items]
    const a = next.findIndex(x => x.id === item.id)
    const b = next.findIndex(x => x.id === other.id)
    ;[next[a], next[b]] = [next[b], next[a]]
    setItems(next)
    try { await api('reorderProducts', next.map(x => x.id)) } catch(e) { load() }
  }

  const cats     = ['all','coffee','drinks','food','alcohol','desserts']
  const filtered = items
    .filter(i => filterCat==='all' || i.category===filterCat)
    .filter(i => !search || i.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div style={{ padding:'var(--pad)' }}>
      <SectionHeader title={t.products||'Products'} action={!showForm && (
        <div style={{ display:'flex', gap:10 }}>
          <Btn variant={sorting ? undefined : 'secondary'} onClick={() => setSorting(s => !s)}>
            {sorting ? (t.doneSorting || 'Mbaro renditjen') : (t.sortProducts || 'Ndrysho renditjen')}
          </Btn>
          {!sorting && <Btn onClick={() => setShowForm(true)}>{t.addProduct||'+ Add Product'}</Btn>}
        </div>
      )} />

      {sorting && (
        <div style={{ ...card, padding:'12px 16px', marginBottom:16, background:'#E5EFEF', border:'1px solid #BFD6D7', fontSize:13, color:'#174B4D' }}>
          {t.sortHint2 || 'Përdorni ▲ ▼ për të ndryshuar radhën. E njëjta radhë shfaqet te kamarieri dhe ruhet vetë.'}
        </div>
      )}

      <div style={{ display:'flex', gap:10, alignItems:'center', flexWrap:'wrap', marginBottom:20 }}>
        <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={t.searchProducts||'Kërko produktin'} aria-label={t.searchProducts||'Kërko produktin'} style={{ ...inp, flex:'1 1 220px', maxWidth:320 }} />
        <div className="chips" style={{ display:'flex', gap:6, overflowX:'auto', maxWidth:'100%' }}>
          {cats.map(c => (
            <button key={c} className="touch" onClick={() => setFilterCat(c)} style={{ padding:'12px 18px', borderRadius:10, cursor:'pointer', border:filterCat===c?'1px solid #202A30':'1px solid #DCE2E4', background:filterCat===c?'#216568':'#fff', color:filterCat===c?'#fff':'#52616A', fontSize:13, fontWeight:600, whiteSpace:'nowrap', flexShrink:0, fontFamily:'inherit' }}>
              {c==='all'?(t.all||'All'):(t[c]||c)}
            </button>
          ))}
        </div>
      </div>

      {showForm && (
        <div style={{ ...card, padding:26, marginBottom:20 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'#202A30', marginBottom:20 }}>{editId?(t.editProduct||'Edit'):(t.newProduct||'New Product')}</div>
          <div className="g3" style={{ gap:16 }}>
            <div><span style={lbl}>{t.productName||'Name'}</span><input style={inp} value={form.name} placeholder="p.sh. Espresso" onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
            <div><span style={lbl}>{t.category||'Category'}</span><select style={inp} value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>{['coffee','drinks','food','alcohol','desserts'].map(c=><option key={c} value={c}>{t[c]||c}</option>)}</select></div>
            <div><span style={lbl}>{t.price||'Çmimi (€)'}</span><input style={inp} type="number" inputMode="decimal" step="0.10" value={form.price} placeholder="0.00" onChange={e=>setForm(f=>({...f,price:e.target.value}))} /></div>
            <div><span style={lbl}>{t.stock||'Stock'}</span><input style={inp} type="number" step="0.001" value={form.stock} placeholder="0" onChange={e=>setForm(f=>({...f,stock:e.target.value}))} /></div>
            <div><span style={lbl}>{t.unit||'Unit'}</span><select style={inp} value={form.stock_unit} onChange={e=>setForm(f=>({...f,stock_unit:e.target.value}))}><option value="units">{t.units||'Units'}</option><option value="kg">kg</option><option value="g">g</option><option value="L">L</option><option value="ml">ml</option></select></div>
            <div><span style={lbl}>{t.lowStockBelow||'Low Alert'}</span><input style={inp} type="number" step="0.1" value={form.stock_min} placeholder="10" onChange={e=>setForm(f=>({...f,stock_min:e.target.value}))} /></div>
          </div>
          <FormActions>
            <Btn onClick={handleSubmit}>{editId?(t.update||'Update'):(t.save||'Save')}</Btn>
            <Btn variant="secondary" onClick={cancel}>{t.cancel||'Cancel'}</Btn>
          </FormActions>
        </div>
      )}

      <div style={{ ...card, overflow:'hidden' }}>
        {!filtered.length ? (
          <div style={{ padding:32, textAlign:'center', color:C.muted, fontSize:15 }}>{t.noProducts || 'Nuk ka produkte'}</div>
        ) : filtered.map((i, pos) => {
          const isLow = Number(i.stock) <= Number(i.stock_min||10)
          if (sorting) return (
            <div key={i.id} style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 8px 6px 16px', borderBottom:`1px solid ${C.lineSoft}` }}>
              <span className="num" style={{ width:28, color:C.text2, fontSize:14 }}>{pos + 1}</span>
              <span style={{ flex:1, fontSize:15, fontWeight:600 }}>{i.name}</span>
              <Btn variant="secondary" disabled={pos === 0} onClick={() => move(i, -1)} style={{ width:44, padding:0 }} >▲</Btn>
              <Btn variant="secondary" disabled={pos === filtered.length - 1} onClick={() => move(i, 1)} style={{ width:44, padding:0 }}>▼</Btn>
            </div>
          )
          return (
            <ListRow key={i.id}
              title={i.name}
              sub={t[i.category] || i.category}
              status={isLow ? { color:C.danger, label:t.needsRestock || 'Për furnizim' } : null}
              value={eur(i.price)}
              valueSub={`${fmtQty(i.stock, i.stock_unit)} ${unitLabel(i.stock_unit, t)}`}
              onClick={() => startEdit(i)}
              menu={[
                { label:t.edit || 'Ndrysho', onClick:() => startEdit(i) },
                { label:t.delete || 'Fshi', danger:true, onClick:() => handleDelete(i) },
              ]}
            />
          )
        })}
      </div>
    </div>
  )
}

// ── Stock ─────────────────────────────────────────────────────────

function Stock({ t, lowStock }) {
  const narrow = useWidth() < 760
  const [items, setItems]         = useState([])
  const [adjustId, setAdjustId]   = useState(null)
  const [adjustQty, setAdjustQty] = useState('')

  useEffect(() => { load() }, [])
  async function load() { try { const p=await api('getProducts'); if(p) setItems([...p].sort((a,b)=>Number(a.stock)-Number(b.stock))) } catch(e) {} }

  async function handleAdjust() {
    if (!adjustId || adjustQty==='') return
    await api('updateStock', adjustId, parseFloat(adjustQty))
    setAdjustId(null); setAdjustQty(''); load()
  }

  return (
    <div style={{ padding:'var(--pad)' }}>
      <SectionHeader title={t.stockTab||'Stock'} />
      {lowStock.length > 0 && (
        <div style={{ ...card, padding:20, marginBottom:20, border:'1px solid #F0CFC7', background:'#fdf6f3' }}>
          <div style={{ fontSize:14, fontWeight:700, color:'#B3402A', marginBottom:12 }}>{t.lowStockAlerts||'Low Stock Alerts'} — {lowStock.length}</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            {lowStock.map(p => (
              <div key={p.id} style={{ background:'#fff', borderRadius:8, padding:'8px 14px', border:'1px solid #F0CFC7', fontSize:13, color:'#B3402A', fontWeight:600 }}>
                {p.name}: {fmtQty(p.stock, p.stock_unit)} {unitLabel(p.stock_unit, t)}
              </div>
            ))}
          </div>
        </div>
      )}
      {adjustId && (
        <div style={{ ...card, padding:22, marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:700, color:'#202A30', marginBottom:14 }}>{t.adjustStock||'Adjust'} — {items.find(i=>i.id===adjustId)?.name}</div>
          <div style={{ display:'flex', gap:12, alignItems:'flex-end' }}>
            <div style={{ flex:1, maxWidth:260 }}>
              <span style={lbl}>{t.adjustQtyHint||'Quantity (+ add, - remove)'}</span>
              <input style={inp} type="number" step="0.001" value={adjustQty} placeholder="p.sh. 5 ose -2" onChange={e=>setAdjustQty(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleAdjust()} />
            </div>
            <Btn onClick={handleAdjust}>{t.apply||'Apply'}</Btn>
            <Btn variant="secondary" onClick={() => { setAdjustId(null); setAdjustQty('') }}>{t.cancel||'Cancel'}</Btn>
          </div>
        </div>
      )}
      <div style={{ ...card, overflow:'hidden' }}>
        {!items.length ? (
          <div style={{ padding:28, textAlign:'center', color:C.muted, fontSize:14 }}>{t.noStockYet || 'Nuk ka produkte'}</div>
        ) : narrow ? items.map(i => {
          const isLow = Number(i.stock) <= Number(i.stock_min||10)
          return (
            <ListRow key={i.id}
              title={i.name}
              status={isLow ? { color:C.danger, label:t.needsRestock || 'Për furnizim' } : { color:C.success, label:t.statusOK || 'Në rregull' }}
              sub={`${t.minimum || 'Minimumi'} ${fmtQty(i.stock_min||10, i.stock_unit)}`}
              value={`${fmtQty(i.stock, i.stock_unit)} ${unitLabel(i.stock_unit, t)}`}
              onClick={() => { setAdjustId(i.id); setAdjustQty('') }}
            />
          )
        }) : (
          <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse' }}>
            <THead cols={[t.name || 'Produkti', t.category || 'Kategoria', t.status || 'Statusi', t.minimum || 'Minimumi', t.stock || 'Sasia', '']} />
            <tbody>
              {items.map(i => {
                const isLow = Number(i.stock) <= Number(i.stock_min||10)
                return (
                  <tr key={i.id} style={{ borderBottom:`1px solid ${C.lineSoft}`, background: isLow ? C.dangerSoft : 'transparent' }}>
                    <td style={{ padding:'10px 16px', fontSize:14, fontWeight:600 }}>{i.name}</td>
                    <td style={{ padding:'10px 16px', fontSize:14, color:C.text2 }}>{t[i.category] || i.category}</td>
                    <td style={{ padding:'10px 16px', fontSize:14 }}>
                      <span style={{ display:'inline-flex', alignItems:'center', gap:6, color: isLow ? C.danger : C.success, fontWeight:600 }}>
                        <span style={{ width:8, height:8, borderRadius:'50%', background: isLow ? C.danger : C.success }}/>
                        {isLow ? (t.needsRestock || 'Për furnizim') : (t.statusOK || 'Në rregull')}
                      </span>
                    </td>
                    <td className="num" style={{ padding:'10px 16px', fontSize:14, color:C.text2 }}>{fmtQty(i.stock_min||10, i.stock_unit)} {unitLabel(i.stock_unit, t)}</td>
                    <td className="num" style={{ padding:'10px 16px', fontSize:15, fontWeight:700 }}>{fmtQty(i.stock, i.stock_unit)} {unitLabel(i.stock_unit, t)}</td>
                    <td style={{ padding:'6px 12px' }}>
                      <Btn variant="secondary" onClick={() => { setAdjustId(i.id); setAdjustQty('') }}>{t.adjust || 'Ndrysho sasinë'}</Btn>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
        )}
      </div>
    </div>
  )
}

// ── Employees ─────────────────────────────────────────────────────

function Employees({ t }) {
  const [emps, setEmps]         = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId]     = useState(null)
  const [form, setForm] = useState({ name:'', role:'waiter', card_uid:'', pin:'', status:'active', shift_start:'08:00', shift_end:'16:00', avatar_color:'#216568' })

  useEffect(() => { load() }, [])
  async function load() { try { const d=await api('getEmployees'); if(d) setEmps(d) } catch(e) {} }

  async function handleSubmit() {
    if (!form.name) return
    if (editId) await api('updateEmployee', { ...form, id:editId })
    else        await api('addEmployee', form)
    cancel(); load()
  }

  function startEdit(e) {
    setEditId(e.id)
    setForm({ name:e.name, role:e.role, card_uid:e.card_uid||'', pin:e.pin||'', status:e.status, shift_start:e.shift_start||'08:00', shift_end:e.shift_end||'16:00', avatar_color:avatarColor(e.avatar_color) })
    setShowForm(true)
  }

  function cancel() {
    setEditId(null); setShowForm(false)
    setForm({ name:'', role:'waiter', card_uid:'', pin:'', status:'active', shift_start:'08:00', shift_end:'16:00', avatar_color:'#216568' })
  }

  return (
    <div style={{ padding:'var(--pad)' }}>
      <SectionHeader title={t.employees||'Employees'} action={!showForm && <Btn onClick={() => setShowForm(true)}>{t.addStaff||'+ Add Staff'}</Btn>} />

      {showForm && (
        <div style={{ ...card, padding:26, marginBottom:20 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'#202A30', marginBottom:20 }}>{editId?(t.editEmployee||'Edit'):(t.newEmployee||'New Employee')}</div>
          <div style={{ marginBottom:20 }}>
            <span style={lbl}>{t.avatarColor||'Color'}</span>
            <div style={{ display:'flex', gap:10 }}>
              {AVATAR_COLORS.map(c => (
                <div key={c} className="touch" onClick={() => setForm(f=>({...f,avatar_color:c}))} style={{ width:38, height:38, borderRadius:9, background:c, cursor:'pointer', border:form.avatar_color===c?'3px solid #202A30':'3px solid transparent', display:'flex', alignItems:'center', justifyContent:'center', transition:'all .15s' }}>
                  {form.avatar_color===c && <span style={{ color:'#fff', fontSize:16, fontWeight:700 }}>✓</span>}
                </div>
              ))}
            </div>
          </div>
          <div className="g2" style={{ gap:16 }}>
            <div><span style={lbl}>{t.fullName||'Full Name'}</span><input style={inp} value={form.name} placeholder="p.sh. Arta Hoxha" onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
            <div><span style={lbl}>{t.role||'Role'}</span><select style={inp} value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))}><option value="waiter">{t.waiterRole||'Waiter'}</option><option value="admin">{t.adminRole||'Admin'}</option><option value="bartender">{t.bartender||'Bartender'}</option></select></div>
            <div><span style={lbl}>{t.pinCode||'PIN'}</span><input style={inp} type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={form.pin} placeholder={t.pinPlaceholder||'4 digit PIN'} onChange={e=>setForm(f=>({...f,pin:e.target.value}))} /></div>
            <div><span style={lbl}>{t.rfidCard||'RFID'}</span><input style={inp} value={form.card_uid} placeholder={t.rfidPlaceholder||'Add when card arrives'} onChange={e=>setForm(f=>({...f,card_uid:e.target.value}))} /></div>
            <div><span style={lbl}>{t.shiftStart||'Fillimi i turnit'}</span><input style={inp} type="text" inputMode="numeric" maxLength={5} pattern="[0-2][0-9]:[0-5][0-9]" placeholder="08:00" value={form.shift_start} onChange={e=>setForm(f=>({...f,shift_start:e.target.value}))} /></div>
            <div><span style={lbl}>{t.shiftEnd||'Mbarimi i turnit'}</span><input style={inp} type="text" inputMode="numeric" maxLength={5} pattern="[0-2][0-9]:[0-5][0-9]" placeholder="08:00" value={form.shift_end} onChange={e=>setForm(f=>({...f,shift_end:e.target.value}))} /></div>
            <div><span style={lbl}>{t.status||'Status'}</span><select style={inp} value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option value="active">{t.active||'Active'}</option><option value="inactive">{t.inactive||'Inactive'}</option></select></div>
          </div>
          <FormActions>
            <Btn onClick={handleSubmit}>{editId?(t.update||'Update'):(t.save||'Save')}</Btn>
            <Btn variant="secondary" onClick={cancel}>{t.cancel||'Cancel'}</Btn>
          </FormActions>
        </div>
      )}

      <div style={{ ...card, overflow:'hidden' }}>
        {!emps.length ? (
          <div style={{ padding:32, textAlign:'center', color:C.muted, fontSize:15 }}>{t.noEmployees || 'Nuk ka punonjës'}</div>
        ) : emps.map(e => (
          <ListRow key={e.id}
            title={e.name}
            status={e.status === 'active' ? { color:C.success, label:t.active || 'Aktiv' } : { color:C.muted, label:t.inactive || 'Joaktiv' }}
            sub={`${t[e.role+'Role'] || e.role} · ${t.shift || 'Turni'} ${e.shift_start || '08:00'}–${e.shift_end || '16:00'} · PIN ${e.pin ? '••••' : (t.noCard || 'pa vendosur')}`}
            onClick={() => startEdit(e)}
            menu={[
              { label:t.editEmp || 'Ndrysho', onClick:() => startEdit(e) },
              { label:t.delete || 'Fshi', danger:true, onClick: async () => {
                const ok = await askConfirm({ title:(t.deleteEmpQ || 'Të fshihet {name}?').replace('{name}', e.name), message:t.deleteEmpMsg || 'Punonjësi nuk do të mund të hyjë më. Shitjet e kaluara mbeten në raporte.', ok:t.delete || 'Fshi' })
                if (ok) { await api('deleteEmployee', e.id); load() }
              }},
            ]}
          />
        ))}
      </div>
    </div>
  )
}

// ── Tables ────────────────────────────────────────────────────────

function TablesTab({ t }) {
  const [tables, setTables]     = useState([])
  const [newName, setNewName]   = useState('')
  const [showForm, setShowForm] = useState(false)

  useEffect(() => { load() }, [])
  async function load() { try { const d=await api('getTables'); if(d) setTables(d) } catch(e) {} }
  async function handleAdd() {
    if (!newName.trim()) return
    await api('addTable', newName.trim()); setNewName(''); setShowForm(false); load()
  }

  return (
    <div style={{ padding:'var(--pad)' }}>
      <SectionHeader title={t.tablesMgmt||'Tables'} action={!showForm && <Btn onClick={() => setShowForm(true)}>{t.addTable||'+ Add Table'}</Btn>} />
      {showForm && (
        <div style={{ ...card, padding:16, display:'flex', gap:10, alignItems:'flex-end', flexWrap:'wrap', maxWidth:520, marginBottom:16 }}>
          <div style={{ flex:'1 1 220px' }}>
            <label style={lbl}>{t.tableName||'Emri i tavolinës'}</label>
            <input style={inp} value={newName} placeholder={t.tableExample||'e.g. Table 11'} onChange={e=>setNewName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleAdd()} />
          </div>
          <Btn onClick={handleAdd}>{t.add||'Add'}</Btn>
          <Btn variant="secondary" onClick={() => setShowForm(false)}>{t.cancel||'Cancel'}</Btn>
        </div>
      )}
      <div style={{ ...card, overflow:'hidden', maxWidth:720 }}>
        {!tables.length ? (
          <div style={{ padding:32, textAlign:'center', color:C.muted, fontSize:15 }}>{t.noTables || 'Nuk ka tavolina'}</div>
        ) : tables.map(tb => (
          <ListRow key={tb.id}
            title={tb.name}
            status={{ color:C.success, label:t.activeStatus || 'Aktive' }}
            menu={[
              { label:t.removeTable || 'Hiq tavolinën', danger:true, onClick: async () => {
                const ok = await askConfirm({ title:(t.removeTableQ || 'Të hiqet {name}?').replace('{name}', tb.name), message:t.removeTableMsg || 'Tavolina nuk do të shfaqet më te kamarierët.', ok:t.removeTable || 'Hiq tavolinën' })
                if (ok) { await api('deleteTable', tb.id); load() }
              }},
            ]}
          />
        ))}
      </div>
    </div>
  )
}

// ── Reports (now includes Wallets + Shift data + Day Closings) ────

function Reports({ t }) {
  const [period,   setPeriod]   = useState('today')
  const [from,     setFrom]     = useState(todayStr())
  const [to,       setTo]       = useState(todayStr())
  const [stats,    setStats]    = useState({ total_orders:0, total_revenue:0, avg_order:0 })
  const [orders,   setOrders]   = useState([])
  const [waiters,  setWaiters]  = useState([])
  const [products, setProducts] = useState([])
  const [daily,    setDaily]    = useState([])
  const [wallets,  setWallets]  = useState([])
  const [selEmp,   setSelEmp]   = useState(null)
  const [empProducts, setEmpProducts] = useState([])

  useEffect(() => { loadReports() }, [from, to])

  useEffect(() => {
    api('getWaiterWallets').then(w=>w&&setWallets(w)).catch(()=>{})
    const iv = setInterval(() => api('getWaiterWallets').then(w=>w&&setWallets(w)).catch(()=>{}), 15000)
    return () => clearInterval(iv)
  }, [])

  useEffect(() => {
    if (!selEmp) { setEmpProducts([]); return }
    api('getWaiterProducts', selEmp.id, from, to).then(p=>p&&setEmpProducts(p)).catch(()=>{})
  }, [selEmp, from, to])

  function setPeriodRange(p) {
    setPeriod(p)
    const td=todayStr()
    if      (p==='today') { setFrom(td);           setTo(td) }
    else if (p==='week')  { setFrom(weekAgoStr());  setTo(td) }
    else if (p==='month') { setFrom(monthAgoStr()); setTo(td) }
  }

  async function loadReports() {
    try {
      const [o,w,p,d] = await Promise.all([
        api('getReportRange',    from, to),
        api('getReportWaiter',   from, to),
        api('getReportProducts', from, to),
        api('getReportDaily',    from, to),
      ])
      if (o) { setOrders(o); const rev=o.reduce((s,x)=>s+Number(x.total),0); setStats({ total_orders:o.length, total_revenue:rev, avg_order:o.length?rev/o.length:0 }) }
      if (w) setWaiters(w)
      if (p) setProducts(p)
      if (d) setDaily(d)
    } catch(e) {}
  }

  const PERIODS = [
    { key:'today', label:t.periodToday ||'Today'  },
    { key:'week',  label:t.periodWeek  ||'Week'   },
    { key:'month', label:t.periodMonth ||'Month'  },
    { key:'custom',label:t.periodCustom||'Custom' },
  ]

  return (
    <div style={{ padding:'var(--pad)', display:'flex', flexDirection:'column', gap:20 }}>
      <SectionHeader title={t.reports||'Reports'} />

      {/* Period selector */}
      <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
        {PERIODS.map(p => (
          <button key={p.key} className="touch" onClick={() => setPeriodRange(p.key)} style={{ padding:'12px 22px', borderRadius:10, cursor:'pointer', border:period===p.key?'1px solid #202A30':'1px solid #DCE2E4', background:period===p.key?'#216568':'#fff', color:period===p.key?'#fff':'#52616A', fontSize:14, fontWeight:600, whiteSpace:'nowrap', flexShrink:0, fontFamily:'inherit' }}>
            {p.label}
          </button>
        ))}
        {period==='custom' && (
          <>
            <input type="date" value={from} onChange={e=>setFrom(e.target.value)} style={{ ...inp, width:'auto' }} />
            <span style={{ color:'#6B7A82' }}>→</span>
            <input type="date" value={to}   onChange={e=>setTo(e.target.value)}   style={{ ...inp, width:'auto' }} />
            <Btn onClick={loadReports} style={{ padding:'12px 20px' }}>{t.apply||'Load'}</Btn>
          </>
        )}
        <div className="num" style={{ marginLeft:'auto', fontSize:14, color:'#52616A' }}>{from===to?isoDate(from):`${isoDate(from)} – ${isoDate(to)}`}</div>
      </div>

      {/* Overview stats */}
      <div className="g3" style={{ gap:14 }}>
        {[
          { label:t.revenue||'Revenue', value:`${eur(Number(stats.total_revenue))}`, sub:t.paidOnly||'Paid only' },
          { label:t.orders ||'Orders',  value:stats.total_orders,                           sub:t.completed||'Completed' },
          { label:t.average||'Average', value:`${eur(Number(stats.avg_order))}`,     sub:t.perTransaction||'Per order' },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding:'20px 24px' }}>
            <div style={{ fontSize:13, fontWeight:600, color:'#52616A', marginBottom:10 }}>{s.label}</div>
            <div className="num" style={{ fontSize:28, fontWeight:600, color:'#202A30', marginBottom:4 }}>{s.value}</div>
            <div style={{ fontSize:12, color:'#6B7A82' }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Revenue chart */}
      <div style={{ ...card, padding:'22px 24px' }}>
        <div style={{ fontSize:14, fontWeight:700, color:'#202A30', marginBottom:16 }}>{t.revenueByDay||'Revenue by Day'}</div>
        <BarChart data={daily} valueKey="revenue" labelKey="date" color="#202A30" height={140} />
      </div>

      {/* Waiter Wallets — live cash status */}
      <div style={{ ...card, overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid #EEF1F2', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <span style={{ fontSize:14, fontWeight:700, color:'#202A30' }}>Kuletat e Kamarierëve — Sot</span>
          <span style={{ fontSize:12, color:'#6B7A82' }}>Live · 15s</span>
        </div>
        {!wallets.length ? (
          <div style={{ padding:28, textAlign:'center', color:'#6B7A82', fontSize:14 }}>Asnjë kamarier aktiv</div>
        ) : (
          <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse'  }}>
            <THead cols={['Kamarieri','Porosi','Fond Fillestar','Shitje Cash','Kuletë Aktuale','Status']} />
            <tbody>
              {wallets.map(w => (
                <TRow key={w.id}>
                  <td style={{ padding:'14px 20px' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <div style={{ width:34, height:34, borderRadius:9, background:avatarColor(w.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, color:'#fff', flexShrink:0 }}>
                        {w.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}
                      </div>
                      <span style={{ fontSize:14, fontWeight:600, color:'#202A30' }}>{w.name}</span>
                    </div>
                  </td>
                  <td style={{ padding:'14px 20px', fontSize:14, color:'#52616A' }}>{w.total_orders}</td>
                  <td style={{ padding:'14px 20px', fontSize:14, color:'#52616A' }}>{eur(Number(w.starting_cash))}</td>
                  <td style={{ padding:'14px 20px', fontSize:14, fontWeight:600, color:'#2E7D4F' }}>{eur(Number(w.cash_collected))}</td>
                  <td style={{ padding:'14px 20px' }}>
                    <span style={{ background:'#EAF4EE', border:'1px solid #C3DFCC', borderRadius:8, padding:'6px 14px', fontSize:15, fontWeight:700, color:'#2E7D4F' }}>
                      {eur(Number(w.current_wallet))}
                    </span>
                  </td>
                  <td style={{ padding:'14px 20px' }}>
                    {w.is_closed ? (
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <span style={{ background:'#FBF3E3', border:'1px solid #EBD3A5', color:'#946010', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:20 }}>Mbyllur</span>
                        <button className="touch" onClick={async () => {
                          if (!await askConfirm({ title:`Të rihapet dita për ${w.name}?`, ok:'Rihap ditën', danger:false })) return
                          await api('reopenDay', w.id)
                          const fresh = await api('getWaiterWallets').catch(()=>null)
                          if (fresh) setWallets(fresh)
                        }} style={{ background:'#216568', border:'none', color:'#fff', fontSize:11, fontWeight:700, padding:'5px 10px', borderRadius:8, cursor:'pointer', fontFamily:'inherit' }}>Rihap</button>
                      </div>
                    ) : w.has_started ? (
                      <span style={{ background:'#EAF4EE', border:'1px solid #C3DFCC', color:'#2E7D4F', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:20 }}>Aktiv</span>
                    ) : (
                      <span style={{ background:'#EEF1F2', border:'1px solid #DCE2E4', color:'#6B7A82', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:20 }}>Pa filluar</span>
                    )}
                  </td>
                </TRow>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      {/* Waiter Performance + Pie */}
      <div className="g2" style={{ gap:16 }}>
        <div style={{ ...card, overflow:'hidden' }}>
          <div style={{ padding:'16px 20px', borderBottom:'1px solid #EEF1F2', fontSize:14, fontWeight:700, color:'#202A30' }}>{t.waiterPerformance||'Waiter Performance'}</div>
          <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse'  }}>
            <THead cols={[t.waiterCol||'Waiter', t.orders||'Orders', t.revenue||'Revenue', t.average||'Avg']} />
            <tbody>
              {!waiters.length ? (
                <tr><td colSpan={4} style={{ padding:28, textAlign:'center', color:'#6B7A82', fontSize:14 }}>{t.noDataPeriod||'No data'}</td></tr>
              ) : waiters.map((w,i) => (
                <TRow key={w.name}>
                  <td style={{ padding:'14px 20px', cursor:'pointer' }} onClick={() => setSelEmp(wallets.find(x=>x.name===w.name)||null)}>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <div style={{ width:34, height:34, borderRadius:9, background:avatarColor(w.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, color:'#fff', flexShrink:0 }}>
                        {w.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}
                      </div>
                      <div>
                        <div style={{ fontSize:14, fontWeight:600, color:'#202A30' }}>{w.name}</div>
                        {i===0 && <div style={{ fontSize:10, color:'#946010', fontWeight:700 }}>{t.topSeller||'TOP SELLER'}</div>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding:'14px 20px', fontSize:14, color:'#52616A' }}>{w.total_orders}</td>
                  <td style={{ padding:'14px 20px', fontSize:14, fontWeight:700, color:'#202A30' }}>{eur(Number(w.total_revenue))}</td>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#52616A' }}>{eur(Number(w.avg_order))}</td>
                </TRow>
              ))}
            </tbody>
          </table></div>
          <div style={{ padding:'10px 20px', fontSize:12, color:'#6B7A82', borderTop:'1px solid #EEF1F2' }}>
            Kliko emrin për të parë produktet e shitura
          </div>
        </div>
        <div style={{ ...card, padding:'22px 24px' }}>
          <div style={{ fontSize:14, fontWeight:700, color:'#202A30', marginBottom:16 }}>{t.topProducts||'Top Products'}</div>
          <PieChart data={products} />
        </div>
      </div>

      {/* Selected employee products */}
      {selEmp && (
        <div style={{ ...card, overflow:'hidden', border:'2px solid #202A30' }}>
          <div style={{ padding:'16px 20px', borderBottom:'1px solid #EEF1F2', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:32, height:32, borderRadius:8, background:avatarColor(selEmp.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, color:'#fff' }}>
                {selEmp.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}
              </div>
              <span style={{ fontSize:14, fontWeight:700, color:'#202A30' }}>Produktet e Shitura — {selEmp.name}</span>
            </div>
            <button className="touch" onClick={() => setSelEmp(null)} style={{ width:28, height:28, borderRadius:8, background:'#EEF1F2', border:'none', cursor:'pointer', fontSize:14, color:'#52616A', display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
          </div>
          {!empProducts.length ? (
            <div style={{ padding:28, textAlign:'center', color:'#6B7A82', fontSize:14 }}>Asnjë shitje në këtë periudhë</div>
          ) : (
            <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse'  }}>
              <THead cols={['Produkti','Sasia e Shitur','Porosi','Të Ardhura']} />
              <tbody>
                {empProducts.map(p => (
                  <TRow key={p.name}>
                    <td style={{ padding:'12px 20px', fontSize:14, fontWeight:600, color:'#202A30' }}>{p.name}</td>
                    <td style={{ padding:'12px 20px', fontSize:14, color:'#52616A' }}>{p.qty}</td>
                    <td style={{ padding:'12px 20px', fontSize:14, color:'#52616A' }}>{p.order_count}</td>
                    <td style={{ padding:'12px 20px', fontSize:14, fontWeight:700, color:'#202A30' }}>{eur(Number(p.revenue))}</td>
                  </TRow>
                ))}
              </tbody>
            </table></div>
          )}
        </div>
      )}

      {/* All orders */}
      <div style={{ ...card, overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid #EEF1F2', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <span style={{ fontSize:14, fontWeight:700, color:'#202A30' }}>{t.allOrders||'All Orders'} ({orders.length})</span>
          <span style={{ fontSize:13, color:'#6B7A82' }}>{t.totalRevenue||'Total:'} {eur(Number(stats.total_revenue))}</span>
        </div>
        {!orders.length ? (
          <div style={{ padding:28, textAlign:'center', color:'#6B7A82', fontSize:14 }}>{t.noOrdersPeriod||'No orders'}</div>
        ) : (
          <div style={{ maxHeight:320, overflowY:'auto' }}>
            <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse'  }}>
              <THead cols={[t.time||'Time', t.tableCol||'Table', t.waiterCol||'Waiter', t.totalCol||'Total']} />
              <tbody>
                {orders.map(o => (
                  <TRow key={o.id}>
                    <td style={{ padding:'12px 20px', fontSize:12, color:'#6B7A82', fontFamily:'monospace' }}>
                      {dateTime(o.created_at).slice(0,5)} {hhmm(o.created_at)}
                    </td>
                    <td style={{ padding:'12px 20px', fontSize:14, fontWeight:600, color:'#202A30' }}>{o.table_name||(o.is_togo?t.toGoLabel||'To Go':'—')}</td>
                    <td style={{ padding:'12px 20px', fontSize:14, color:'#52616A' }}>{o.waiter_name||'—'}</td>
                    <td style={{ padding:'12px 20px', fontSize:15, fontWeight:700, color:'#202A30' }}>{eur(Number(o.total))}</td>
                  </TRow>
                ))}
              </tbody>
            </table></div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Happy Hour ────────────────────────────────────────────────────

function HappyHour({ t }) {
  const [hours, setHours]       = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name:'Happy Hour', start_time:'16:00', end_time:'19:00', discount:'20', days:'1,2,3,4,5,6,7' })

  useEffect(() => { load() }, [])
  async function load() { try { const d=await api('getHappyHours'); if(d) setHours(d) } catch(e) {} }

  async function handleAdd() {
    if (!form.name || !form.discount) return
    await api('addHappyHour', form)
    setShowForm(false)
    setForm({ name:'Happy Hour', start_time:'16:00', end_time:'19:00', discount:'20', days:'1,2,3,4,5,6,7' })
    load()
  }

  const DAY_NAMES = ['','Mon','Tue','Wed','Thu','Fri','Sat','Sun']

  return (
    <div style={{ padding:'var(--pad)' }}>
      <SectionHeader title={t.happyHourTab||'Happy Hour'} action={!showForm && <Btn onClick={() => setShowForm(true)}>{t.addHappyHour||'+ Add'}</Btn>} />
      {showForm && (
        <div style={{ ...card, padding:26, marginBottom:20 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'#202A30', marginBottom:20 }}>{t.newHappyHour||'New Happy Hour'}</div>
          <div className="g2" style={{ gap:16 }}>
            <div><span style={lbl}>{t.hhName||'Name'}</span><input style={inp} value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
            <div><span style={lbl}>{t.hhDiscount||'Discount %'}</span><input style={inp} type="number" value={form.discount} onChange={e=>setForm(f=>({...f,discount:e.target.value}))} /></div>
            <div><span style={lbl}>{t.hhStart||'Start'}</span><input style={inp} type="text" inputMode="numeric" maxLength={5} pattern="[0-2][0-9]:[0-5][0-9]" placeholder="08:00" value={form.start_time} onChange={e=>setForm(f=>({...f,start_time:e.target.value}))} /></div>
            <div><span style={lbl}>{t.hhEnd||'End'}</span><input style={inp} type="text" inputMode="numeric" maxLength={5} pattern="[0-2][0-9]:[0-5][0-9]" placeholder="08:00" value={form.end_time} onChange={e=>setForm(f=>({...f,end_time:e.target.value}))} /></div>
          </div>
          <div style={{ marginTop:16 }}>
            <span style={lbl}>{t.hhDays||'Days'}</span>
            <div style={{ display:'flex', gap:8 }}>
              {[1,2,3,4,5,6,7].map(d => {
                const active = form.days.split(',').map(Number).includes(d)
                return (
                  <button key={d} className="touch" onClick={() => {
                    const days=form.days.split(',').map(Number)
                    const next=active?days.filter(x=>x!==d):[...days,d]
                    setForm(f=>({...f,days:next.sort().join(',')}))
                  }} style={{ width:48, height:48, borderRadius:10, border:`1px solid ${active?'#202A30':'#DCE2E4'}`, cursor:'pointer', background:active?'#216568':'#fff', color:active?'#fff':'#52616A', fontSize:12, fontWeight:600, fontFamily:'inherit' }}>
                    {DAY_NAMES[d]}
                  </button>
                )
              })}
            </div>
          </div>
          <FormActions>
            <Btn onClick={handleAdd}>{t.hhSave||'Save'}</Btn>
            <Btn variant="secondary" onClick={() => setShowForm(false)}>{t.cancel||'Cancel'}</Btn>
          </FormActions>
        </div>
      )}
      <div className="gauto" style={{ gap:14 }}>
        {!hours.length ? (
          <div style={{ gridColumn:'1/-1', ...card, padding:40, textAlign:'center', color:'#6B7A82', fontSize:15 }}>{t.noHappyHours||'No happy hours'}</div>
        ) : hours.map(h => {
          const now=new Date(), time=now.toTimeString().slice(0,5), day=now.getDay()||7
          const isActive = h.active && h.days.split(',').map(Number).includes(day) && time>=h.start_time && time<=h.end_time
          return (
            <div key={h.id} style={{ ...card, padding:20, background:isActive?'#FBF3E3':'#fff' }}>
              {isActive && <div style={{ display:'inline-block', fontSize:10, fontWeight:700, color:'#946010', background:'#FBF3E3', border:'1px solid #EBD3A5', borderRadius:6, padding:'3px 8px', marginBottom:10 }}>{t.hhActiveNow||'Active Now'}</div>}
              <div style={{ fontSize:17, fontWeight:700, color:'#202A30', marginBottom:4 }}>{h.name}</div>
              <div className="num" style={{ fontSize:28, fontWeight:600, color:'#202A30', marginBottom:10 }}>-{h.discount}%</div>
              <div style={{ fontSize:13, color:'#52616A', marginBottom:4 }}>{h.start_time} – {h.end_time}</div>
              <div style={{ fontSize:12, color:'#6B7A82', marginBottom:18 }}>{h.days.split(',').map(d=>DAY_NAMES[Number(d)]).join(', ')}</div>
              <div style={{ display:'flex', gap:8 }}>
                <button className="touch" onClick={async()=>{ await api('toggleHappyHour',h.id,!h.active); load() }} style={{ flex:1, padding:'11px', borderRadius:10, cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight:600, border:'1px solid #DCE2E4', background:h.active?'#FBEDEA':'#EAF4EE', color:h.active?'#B3402A':'#2E7D4F' }}>
                  {h.active?(t.hhDisable||'Disable'):(t.hhEnable||'Enable')}
                </button>
                <button className="touch" onClick={async()=>{ if(await askConfirm({ title:t.hhDeleteConfirm || 'Të fshihet kjo ofertë?', ok:t.delete || 'Fshi' })){ await api('deleteHappyHour',h.id); load() } }} style={{ padding:'11px 16px', borderRadius:10, border:'1px solid #F0CFC7', background:'#fff', color:'#B3402A', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:'inherit' }}>
                  {t.hhDelete||'Delete'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Variants ──────────────────────────────────────────────────────

function Variants({ t }) {
  const [products, setProducts] = useState([])
  const [variants, setVariants] = useState([])
  const [selProd,  setSelProd]  = useState(null)
  const [form, setForm] = useState({ name:'', price_diff:'0' })

  useEffect(() => {
    api('getProducts').then(p=>p&&setProducts(p)).catch(()=>{})
    api('getAllVariants').then(v=>v&&setVariants(v)).catch(()=>{})
  }, [])

  async function handleAdd() {
    if (!selProd || !form.name) return
    await api('addVariant', { productId:selProd.id, name:form.name, priceDiff:parseFloat(form.price_diff)||0 })
    setForm({ name:'', price_diff:'0' })
    api('getAllVariants').then(v=>v&&setVariants(v))
  }

  const grouped = variants.reduce((acc,v) => {
    if (!acc[v.product_name]) acc[v.product_name]=[]
    acc[v.product_name].push(v)
    return acc
  }, {})

  return (
    <div style={{ padding:'var(--pad)' }}>
      <SectionHeader title={t.variantsTab||'Variants'} />
      <div style={{ ...card, padding:24, marginBottom:20 }}>
        <div className="g4a" style={{ gap:14, alignItems:'flex-end' }}>
          <div><span style={lbl}>{t.selectProduct||'Product'}</span><select style={inp} value={selProd?.id||''} onChange={e=>setSelProd(products.find(p=>p.id===Number(e.target.value)))}><option value="">{t.selectProduct||'Select...'}</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div><span style={lbl}>{t.variantName||'Variant Name'}</span><input style={inp} value={form.name} placeholder={t.variantExample||'e.g. Double, Large'} onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
          <div><span style={lbl}>{t.priceDiff||'Price Diff (€)'}</span><input style={inp} type="number" step="0.10" value={form.price_diff} placeholder="0.00" onChange={e=>setForm(f=>({...f,price_diff:e.target.value}))} /></div>
          <Btn onClick={handleAdd} style={{ whiteSpace:'nowrap' }}>{t.addVariantBtn||'Add'}</Btn>
        </div>
      </div>
      {!Object.keys(grouped).length ? (
        <div style={{ ...card, padding:40, textAlign:'center', color:'#6B7A82', fontSize:15 }}>{t.noVariants||'No variants yet.'}</div>
      ) : Object.entries(grouped).map(([productName,vars]) => (
        <div key={productName} style={{ ...card, overflow:'hidden', marginBottom:12 }}>
          <div style={{ padding:'14px 20px', borderBottom:'1px solid #EEF1F2', fontSize:14, fontWeight:700, color:'#202A30' }}>{productName}</div>
          <div style={{ padding:14, display:'flex', gap:8, flexWrap:'wrap' }}>
            {vars.map(v => (
              <div key={v.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 16px', background:'#F5F6F7', borderRadius:10, border:'1px solid #DCE2E4' }}>
                <span style={{ fontSize:14, fontWeight:600, color:'#202A30' }}>{v.name}</span>
                {v.price_diff!==0 && <span style={{ fontSize:12, color:v.price_diff>0?'#2E7D4F':'#B3402A', fontWeight:600 }}>{v.price_diff>0?'+':''}{eur(Number(v.price_diff))}</span>}
                <button className="touch" aria-label={`${t.delete||'Fshi'} ${v.name}`} onClick={async()=>{ if (!await askConfirm({ title:`Të fshihet varianti “${v.name}”?`, ok:t.delete||'Fshi' })) return; await api('deleteVariant',v.id); api('getAllVariants').then(vv=>vv&&setVariants(vv)) }} style={{ width:44, height:44, borderRadius:10, background:'#FBEDEA', border:'1px solid #F0CFC7', color:'#B3402A', cursor:'pointer', fontSize:14, display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Purchases ─────────────────────────────────────────────────────

function Purchases({ t }) {
  const [invoices,  setInvoices]  = useState([])
  const [products,  setProducts]  = useState([])
  const [showForm,  setShowForm]  = useState(false)
  const [viewData,  setViewData]  = useState(null)
  const [summary,   setSummary]   = useState({ total_invoices:0, total_spent:0, total_suppliers:0 })

  const [form, setForm] = useState({
    supplier:'', date:todayStr(), note:'',
    items:[{ product_id:'', product_name:'', quantity:'', unit:'units', unit_price:'', total:'' }]
  })

  useEffect(() => {
    load()
    api('getProducts').then(p=>p&&setProducts(p)).catch(()=>{})
    api('getPurchaseSummary', monthAgoStr(), todayStr()).then(s=>s&&setSummary(s)).catch(()=>{})
  }, [])

  async function load() { try { const d=await api('getPurchases'); if(d) setInvoices(d) } catch(e) {} }

  async function loadView(id) {
    try { const d=await api('getPurchase',id); if(d) setViewData(d) } catch(e) {}
  }

  function updateItem(index, field, value) {
    const items = [...form.items]
    items[index] = { ...items[index], [field]:value }
    if (field==='quantity' || field==='unit_price') {
      const qty   = field==='quantity'   ? Number(value) : Number(items[index].quantity)
      const price = field==='unit_price' ? Number(value) : Number(items[index].unit_price)
      items[index].total = (qty*price).toFixed(2)
    }
    if (field==='product_id' && value) {
      const prod = products.find(p=>p.id===Number(value))
      if (prod) { items[index].product_name=prod.name; items[index].unit=prod.stock_unit||'units' }
    }
    setForm(f=>({ ...f, items }))
  }

  function addItem() { setForm(f=>({ ...f, items:[...f.items, { product_id:'', product_name:'', quantity:'', unit:'units', unit_price:'', total:'' }] })) }
  function removeItem(index) { setForm(f=>({ ...f, items:f.items.filter((_,i)=>i!==index) })) }

  async function handleSubmit() {
    if (!form.supplier || !form.date) return
    const validItems = form.items.filter(i=>i.product_name&&i.quantity&&i.unit_price)
    if (!validItems.length) return
    await api('addPurchase', {
      supplier:form.supplier, date:form.date, note:form.note,
      items:validItems.map(i=>({ product_id:i.product_id?Number(i.product_id):null, product_name:i.product_name, quantity:Number(i.quantity), unit:i.unit, unit_price:Number(i.unit_price), total:Number(i.total)||Number(i.quantity)*Number(i.unit_price) }))
    })
    setForm({ supplier:'', date:todayStr(), note:'', items:[{ product_id:'', product_name:'', quantity:'', unit:'units', unit_price:'', total:'' }] })
    setShowForm(false)
    load()
    api('getPurchaseSummary', monthAgoStr(), todayStr()).then(s=>s&&setSummary(s))
  }

  const formTotal = form.items.reduce((s,i)=>s+Number(i.total||0),0)

  return (
    <div style={{ padding:'var(--pad)' }}>
      <SectionHeader action={!showForm && <Btn onClick={() => setShowForm(true)}>Faturë e re</Btn>} />

      <div className="g3" style={{ gap:14, marginBottom:24 }}>
        {[
          { label:'Fatura (30 ditë)',    value:summary.total_invoices                               },
          { label:'Shpenzuar (30 ditë)', value:`${eur(Number(summary.total_spent||0))}`      },
          { label:'Furnitorë',           value:summary.total_suppliers                              },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding:'20px 24px' }}>
            <div style={{ fontSize:13, fontWeight:600, color:'#52616A', marginBottom:10 }}>{s.label}</div>
            <div className="num" style={{ fontSize:28, fontWeight:600, color:'#202A30' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {showForm && (
        <div style={{ ...card, padding:26, marginBottom:24 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'#202A30', marginBottom:20 }}>Faturë e Re Blerje</div>
          <div className="g3" style={{ gap:16, marginBottom:20 }}>
            <div><span style={lbl}>Furnitori</span><input style={inp} value={form.supplier} placeholder="p.sh. Lavazza, Coca-Cola..." onChange={e=>setForm(f=>({...f,supplier:e.target.value}))} /></div>
            <div><span style={lbl}>Data</span><input style={inp} type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))} /></div>
            <div><span style={lbl}>Shënim (opsional)</span><input style={inp} value={form.note} placeholder="p.sh. Nr. faturës 1234..." onChange={e=>setForm(f=>({...f,note:e.target.value}))} /></div>
          </div>
          <div style={{ marginBottom:16 }}>
            <span style={lbl}>Produktet</span>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {form.items.map((item,index) => (
                <div key={index} style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr auto', gap:10, alignItems:'flex-end' }}>
                  <div>
                    {index===0 && <span style={lbl}>Produkti</span>}
                    <select style={inp} value={item.product_id||''} onChange={e=>updateItem(index,'product_id',e.target.value)}>
                      <option value="">— Zgjedh produkt —</option>
                      {products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div>
                    {index===0 && <span style={lbl}>Sasia</span>}
                    <input style={inp} type="number" step="0.001" value={item.quantity} placeholder="0" onChange={e=>updateItem(index,'quantity',e.target.value)} />
                  </div>
                  <div>
                    {index===0 && <span style={lbl}>Njësia</span>}
                    <select style={inp} value={item.unit} onChange={e=>updateItem(index,'unit',e.target.value)}>
                      <option value="units">copë</option><option value="kg">kg</option><option value="g">g</option><option value="L">L</option><option value="ml">ml</option>
                    </select>
                  </div>
                  <div>
                    {index===0 && <span style={lbl}>Çmimi/njësi (€)</span>}
                    <input style={inp} type="number" step="0.01" value={item.unit_price} placeholder="0.00" onChange={e=>updateItem(index,'unit_price',e.target.value)} />
                  </div>
                  <div>
                    {index===0 && <span style={lbl}>Total (€)</span>}
                    <div style={{ ...inp, color:'#52616A', display:'flex', alignItems:'center' }}>{eur(Number(item.total||0))}</div>
                  </div>
                  <div style={{ paddingBottom:2 }}>
                    {index===0 && <span style={{ ...lbl, opacity:0 }}>X</span>}
                    {form.items.length > 1 && (
                      <button className="touch" onClick={() => removeItem(index)} style={{ width:42, height:50, background:'#FBEDEA', border:'1px solid #F0CFC7', borderRadius:10, color:'#B3402A', cursor:'pointer', fontSize:18, display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <button className="touch" onClick={addItem} style={{ marginTop:10, padding:'10px 18px', background:'#F5F6F7', border:'1px dashed #DCE2E4', borderRadius:10, color:'#52616A', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:'inherit' }}>
              + Shto produkt tjetër
            </button>
          </div>
          <div style={{ display:'flex', justifyContent:'flex-end', alignItems:'center', gap:16, padding:'14px 0', borderTop:'1px solid #EEF1F2', marginBottom:16 }}>
            <span style={{ fontSize:14, color:'#6B7A82', fontWeight:600 }}>Total</span>
            <span className="num" style={{ fontSize:28, fontWeight:600, color:'#202A30' }}>{eur(formTotal)}</span>
          </div>
          <div style={{ display:'flex', gap:12 }}>
            <Btn onClick={handleSubmit}>Ruaj Faturën</Btn>
            <Btn variant="secondary" onClick={() => setShowForm(false)}>Anulo</Btn>
          </div>
        </div>
      )}

      <div style={{ ...card, overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid #EEF1F2', fontSize:14, fontWeight:700, color:'#202A30' }}>Faturat e Blerjes</div>
        {!invoices.length ? (
          <div style={{ padding:40, textAlign:'center', color:'#6B7A82', fontSize:15 }}>Asnjë faturë blerje ende</div>
        ) : (
          <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse'  }}>
            <THead cols={['Data','Furnitori','Artikuj','Total','Shënim','']} />
            <tbody>
              {invoices.map(inv => (
                <TRow key={inv.id}>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#6B7A82', fontFamily:'monospace' }}>{inv.date}</td>
                  <td style={{ padding:'14px 20px', fontSize:15, fontWeight:600, color:'#202A30' }}>{inv.supplier}</td>
                  <td style={{ padding:'14px 20px', fontSize:14, color:'#52616A' }}>{inv.item_count} produkt{inv.item_count!==1?'e':''}</td>
                  <td style={{ padding:'14px 20px', fontSize:15, fontWeight:700, color:'#202A30' }}>{eur(Number(inv.total))}</td>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#6B7A82' }}>{inv.note||'—'}</td>
                  <td style={{ padding:'14px 20px' }}>
                    <div style={{ display:'flex', gap:8 }}>
                      <Btn variant="secondary" onClick={() => loadView(inv.id)} style={{ padding:'8px 14px', fontSize:13 }}>Shiko</Btn>
                      <Btn variant="danger" onClick={async()=>{ if(await askConfirm({ title:'Të fshihet fatura?', message:'Sasitë e saj hiqen nga stoku.', ok:'Fshi' })){ await api('deletePurchase',inv.id); load() } }} style={{ padding:'8px 14px', fontSize:13 }}>Fshi</Btn>
                    </div>
                  </td>
                </TRow>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      {viewData && (
        <div style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', backdropFilter:'blur(8px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
          <div style={{ background:'#fff', borderRadius:20, padding:'28px 26px', width:'100%', maxWidth:600, boxShadow:'0 12px 32px rgba(32,42,48,0.18)', maxHeight:'85vh', overflowY:'auto' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:20 }}>
              <div>
                <div style={{ fontSize:18, fontWeight:700, color:'#202A30', marginBottom:4 }}>Faturë Blerje — {viewData.supplier}</div>
                <div style={{ fontSize:13, color:'#6B7A82' }}>{viewData.date}{viewData.note?` · ${viewData.note}`:''}</div>
              </div>
              <button className="touch" onClick={() => setViewData(null)} style={{ width:32, height:32, borderRadius:8, background:'#EEF1F2', border:'none', cursor:'pointer', fontSize:16, color:'#52616A', display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
            </div>
            <div className="tscroll"><table style={{ width:'100%', borderCollapse:'collapse', marginBottom:20  }}>
              <THead cols={['Produkti','Sasia','Njësia','Çmimi/Njësi','Total']} />
              <tbody>
                {viewData.items?.map((item,i) => (
                  <TRow key={i}>
                    <td style={{ padding:'12px 16px', fontSize:14, fontWeight:600, color:'#202A30' }}>{item.product_name}</td>
                    <td style={{ padding:'12px 16px', fontSize:14, color:'#52616A' }}>{item.quantity}</td>
                    <td style={{ padding:'12px 16px', fontSize:14, color:'#52616A' }}>{item.unit}</td>
                    <td style={{ padding:'12px 16px', fontSize:14, color:'#52616A' }}>{eur(Number(item.unit_price))}</td>
                    <td style={{ padding:'12px 16px', fontSize:14, fontWeight:700, color:'#202A30' }}>{eur(Number(item.total))}</td>
                  </TRow>
                ))}
              </tbody>
            </table></div>
            <div style={{ display:'flex', justifyContent:'flex-end', padding:'14px 0', borderTop:'2px solid #202A30' }}>
              <div style={{ display:'flex', gap:16, alignItems:'center' }}>
                <span style={{ fontSize:14, color:'#6B7A82', fontWeight:600 }}>Total</span>
                <span className="display" style={{ fontSize:28, fontWeight:600, color:'#202A30' }}>{eur(Number(viewData.total))}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Settings ──────────────────────────────────────────────────────

function Settings({ t }) {
  const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0'
  const [form, setForm] = useState({ cafe_name:'', address:'', vat:'0', footer:'Thank you!', currency:'€', receipt_lang:'en' })
  const [saved, setSaved] = useState(false)
  const [printers, setPrinters] = useState([])
  const [testMsg,  setTestMsg]  = useState(null)
  const [server,   setServer]   = useState(null)

  useEffect(() => {
    api('getSettings').then(s=>{ if(s) setForm(f=>({...f,...s})) }).catch(()=>{})
    api('getPrinters').then(p=>{ if(Array.isArray(p)) setPrinters(p) }).catch(()=>{})
    api('getServerInfo').then(i=>setServer(i||null)).catch(()=>{})
  }, [])

  async function handleNewCode() {
    if (!confirm(t.tabletsNewCodeConfirm || 'Create a new code? Connected tablets will need the new code.')) return
    await api('newServerCode').catch(()=>{})
    api('getServerInfo').then(i=>setServer(i||null)).catch(()=>{})
  }

  async function handleTestPrint() {
    setTestMsg({ ok:null, text:'Duke printuar...' })
    // ruaj fillimisht që testi të përdorë printerin/gjerësinë e zgjedhur
    await api('setAllSettings', form)
    const r = await api('printTest', form.printer_name || '').catch(e=>({ success:false, error:e?.message }))
    if (r?.success) setTestMsg({ ok:true,  text:`U printua në: ${r.printer}` })
    else            setTestMsg({ ok:false, text:`Gabim: ${r?.error || 'printimi dështoi'}` })
  }

  async function handleSave() {
    await api('setAllSettings', form)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const fields = [
    { label:t.businessName      ||'Business Name',  key:'cafe_name', placeholder:'My Café',      type:'text'   },
    { label:t.address           ||'Address',         key:'address',   placeholder:'Street, City', type:'text'   },
    { label:t.vatNumber         ||'VAT / Tax %',     key:'vat',       placeholder:'0',            type:'number' },
    { label:t.currencySymbol    ||'Currency',        key:'currency',  placeholder:'€',            type:'text'   },
    { label:t.receiptFooterLabel||'Receipt Footer',  key:'footer',    placeholder:'Thank you!',   type:'text'   },
  ]

  return (
    <div style={{ padding:'var(--pad)' }}>
      <SectionHeader title={t.settings||'Settings'} />
      <div style={{ maxWidth:580, display:'flex', flexDirection:'column', gap:14 }}>
        <div style={{ ...card, padding:26 }}>
          <div style={{ fontSize:15, fontWeight:700, color:'#202A30', marginBottom:22 }}>{t.cafeConfig||'Café Configuration'}</div>
          <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
            {fields.map(f => (
              <div key={f.key}>
                <span style={lbl}>{f.label}</span>
                <input style={inp} type={f.type} value={form[f.key]||''} placeholder={f.placeholder} onChange={e=>setForm(p=>({...p,[f.key]:e.target.value}))} />
              </div>
            ))}
            <div>
              <span style={lbl}>{t.receiptLang||'Receipt Language'}</span>
              <select style={inp} value={form.receipt_lang||'en'} onChange={e=>setForm(p=>({...p,receipt_lang:e.target.value}))}>
                <option value="en">{t.langEN||'English'}</option>
                <option value="sq">{t.langSQ||'Albanian'}</option>
                <option value="it">{t.langIT||'Italian'}</option>
                <option value="de">{t.langDE||'German'}</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop:22, paddingTop:20, borderTop:'1px solid #EEF1F2' }}>
            <Btn onClick={handleSave} style={{ padding:'14px 32px', fontSize:15, background:saved?'#2E7D4F':'#216568' }}>
              {saved?(t.saved||'Saved!'):(t.saveConfig||'Save Configuration')}
            </Btn>
          </div>
        </div>
        {hasBluetooth() && <TabletPrinterCard form={form} setForm={setForm} t={t} />}
        {getMode() !== 'local' && !connectedToTablet() && (
        <div style={{ ...card, padding:26 }}>
          <div style={{ fontSize:15, fontWeight:700, color:'#202A30', marginBottom:22 }}>
            {getMode() === 'remote' ? 'Printeri i kompjuterit (PC)' : (t.printer||'Printer')}
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
            <div>
              <span style={lbl}>{t.printer||'Printer'}</span>
              <select style={inp} value={form.printer_name||''} onChange={e=>setForm(p=>({...p,printer_name:e.target.value}))}>
                <option value="">— Printeri default i Windows —</option>
                {printers.map(p => (
                  <option key={p.name} value={p.name}>{p.name}{p.isDefault ? ' (default)' : ''}</option>
                ))}
              </select>
              {printers.length === 0 && (
                <div style={{ fontSize:12, color:'#A33A24', marginTop:6 }}>Nuk u gjet asnjë printer. Instaloni driver-in e printerit në Windows.</div>
              )}
            </div>
            <div>
              <span style={lbl}>Gjerësia e letrës</span>
              <select style={inp} value={String(form.paper_width||'58')} onChange={e=>setForm(p=>({...p,paper_width:e.target.value}))}>
                <option value="58">58 mm</option>
                <option value="80">80 mm</option>
              </select>
            </div>
            <div>
              <span style={lbl}>Mënyra e printimit</span>
              <select style={inp} value={form.print_mode||'raw'} onChange={e=>setForm(p=>({...p,print_mode:e.target.value}))}>
                <option value="raw">Direkt (ESC/POS) — për printerë termikë (Xprinter, Epson, POS-58/80)</option>
                <option value="driver">Përmes driver-it të Windows — për printerë të zakonshëm</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop:22, paddingTop:20, borderTop:'1px solid #EEF1F2', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
            <Btn onClick={handleTestPrint} style={{ padding:'14px 32px', fontSize:15, background:'#216568' }}>
              Printo test
            </Btn>
            {testMsg && (
              <span style={{ fontSize:13, fontWeight:600, color: testMsg.ok===null ? '#52616A' : testMsg.ok ? '#2E7D4F' : '#A33A24' }}>{testMsg.text}</span>
            )}
          </div>
        </div>
        )}
        {server && server.local && (
          <PhoneServerCard server={server} setServer={setServer} onNewCode={handleNewCode} />
        )}
        {server && !server.local && (
          <div style={{ ...card, padding:26 }}>
            <div style={{ fontSize:15, fontWeight:700, color:'#202A30', marginBottom:10 }}>{t.tabletsTitle||'Tablets'}</div>
            {server.running ? (
              <>
                <div style={{ fontSize:13, color:'#52616A', marginBottom:18, lineHeight:1.6 }}>
                  {t.tabletsDesc||'Android tablets on the same WiFi can connect to this computer. On the tablet choose “Connect to the computer” and enter:'}
                </div>
                <div style={{ display:'flex', gap:14, flexWrap:'wrap' }}>
                  <div style={{ flex:1, minWidth:200 }}>
                    <span style={lbl}>{t.tabletsAddress||'Address'}</span>
                    {(server.addresses.length ? server.addresses : ['—']).map(a => (
                      <div key={a} style={{ fontSize:20, fontWeight:700, color:'#202A30', fontFamily:'"DM Mono",monospace' }}>{a}</div>
                    ))}
                  </div>
                  <div style={{ flex:1, minWidth:160 }}>
                    <span style={lbl}>{t.tabletsCode||'Connection code'}</span>
                    <div style={{ fontSize:24, fontWeight:700, color:'#216568', letterSpacing:'0.2em', fontFamily:'"DM Mono",monospace' }}>{server.code}</div>
                  </div>
                </div>
                <div style={{ marginTop:18, paddingTop:16, borderTop:'1px solid #EEF1F2', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
                  <Btn onClick={handleNewCode} style={{ padding:'10px 20px', fontSize:13, background:'#52616A' }}>{t.tabletsNewCode||'New code'}</Btn>
                  <span style={{ fontSize:12, color:'#6B7A82' }}>{t.tabletsFirewall||'If a tablet cannot connect, allow CaféPOS in Windows Firewall (private network).'}</span>
                </div>
              </>
            ) : (
              <div style={{ fontSize:13, color:'#A33A24' }}>{t.tabletsOff||'The tablet server is not running (port 3939 may be in use).'}</div>
            )}
          </div>
        )}
        {getMode() === 'electron' && <BackupCard />}
        <div style={{ ...card, padding:'16px 20px', background:'#EAF4EE', border:'1px solid #C3DFCC' }}>
          <div style={{ fontSize:14, color:'#2E7D4F', fontWeight:600 }}>{t.dbConnected||'Database connected · Fully offline'}</div>
        </div>
        <div style={{ ...card, padding:'14px 20px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <span style={{ fontSize:14, color:'#6B7A82' }}>CaféPOS</span>
          <span style={{ fontSize:14, color:'#6B7A82', fontWeight:600 }}>v{version}</span>
        </div>
      </div>
    </div>
  )
}

// ── Tableti i pavarur si server për telefonat e kamarierëve ──────────
function PhoneServerCard({ server, setServer, onNewCode }) {
  const [busy, setBusy] = useState(false)
  const on = !!server.enabled

  async function toggle() {
    setBusy(true)
    try {
      await setPhoneServerEnabled(!on)
      const i = await api('getServerInfo').catch(() => null)
      if (i) setServer(i)
    } finally { setBusy(false) }
  }

  const mono = { fontFamily:'"DM Mono",ui-monospace,monospace' }
  return (
    <div style={{ ...card, padding:26 }}>
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:16, flexWrap:'wrap' }}>
        <div style={{ flex:'1 1 260px', minWidth:0 }}>
          <div style={{ fontSize:15, fontWeight:700, color:C.text, marginBottom:6 }}>Telefonat e kamarierëve</div>
          <div style={{ fontSize:13, color:C.text2, lineHeight:1.6 }}>
            Telefonat në të njëjtin WiFi lidhen me këtë tablet si me kompjuterin. Porositë ruhen këtu dhe printohen në printerin e tabletit.
          </div>
        </div>
        <button type="button" role="switch" aria-checked={on} onClick={toggle} disabled={busy}
          style={{ display:'flex', alignItems:'center', gap:10, minHeight:44, padding:'8px 14px', borderRadius:12,
            border:`1px solid ${on ? C.primary : C.line}`, background: on ? C.primarySoft : C.surface,
            color: on ? C.primary : C.text2, fontWeight:600, fontSize:14, cursor: busy ? 'default' : 'pointer', fontFamily:'inherit' }}>
          <span style={{ width:40, height:24, borderRadius:12, background: on ? C.primary : '#C5CED2', position:'relative', transition:'background .15s', flexShrink:0 }}>
            <span style={{ position:'absolute', top:3, left: on ? 19 : 3, width:18, height:18, borderRadius:'50%', background:'#fff', transition:'left .15s' }}/>
          </span>
          {on ? 'Ndezur' : 'Fikur'}
        </button>
      </div>

      {on && server.running && (
        <>
          <div style={{ fontSize:13, color:C.text2, margin:'18px 0 12px', lineHeight:1.6 }}>
            Te telefoni zgjidhni “Lidhu me kompjuterin” dhe shkruani:
          </div>
          <div style={{ display:'flex', gap:14, flexWrap:'wrap' }}>
            <div style={{ flex:1, minWidth:200 }}>
              <span style={lbl}>Adresa e tabletit</span>
              {(server.addresses.length ? server.addresses : ['—']).map(a => (
                <div key={a} style={{ fontSize:20, fontWeight:700, color:C.text, ...mono }}>{a}</div>
              ))}
            </div>
            <div style={{ flex:1, minWidth:160 }}>
              <span style={lbl}>Kodi i lidhjes</span>
              <div style={{ fontSize:24, fontWeight:700, color:C.primary, letterSpacing:'0.2em', ...mono }}>{server.code}</div>
            </div>
          </div>
          {!server.addresses.length && (
            <div style={{ marginTop:12, fontSize:13, color:C.warn }}>Tableti nuk është në WiFi. Lidheni me WiFi-n e lokalit ose ndizni hotspot-in e tabletit.</div>
          )}
          <div style={{ marginTop:18, paddingTop:16, borderTop:`1px solid ${C.lineSoft}`, display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
            <Btn onClick={onNewCode} style={{ padding:'10px 20px', fontSize:13, background:C.text2 }}>Kod i ri</Btn>
            <span style={{ fontSize:12, color:C.muted, lineHeight:1.5 }}>Mbajeni aplikacionin të hapur dhe tabletin në karikues. Kur aplikacioni mbyllet, telefonat shkëputen.</span>
          </div>
        </>
      )}
      {on && !server.running && (
        <div style={{ marginTop:16, fontSize:13, color:C.danger }}>
          Lidhja për telefonat nuk u nis{server.error ? `: ${server.error}` : '.'}
        </div>
      )}
    </div>
  )
}

// ── Backup i databazës (vetëm në PC) ────────────────────────────────
function fmtTime(ms) {
  if (!ms) return '—'
  const d = new Date(ms), p = n => String(n).padStart(2, '0')
  return `${p(d.getDate())}.${p(d.getMonth()+1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}
function backupLabel(name) {
  // cafepos-2026-12-09_14-05-00-nisje.db → 09.12.2026 14:05 · nisje
  const m = name.match(/^cafepos-(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-\d{2}(?:-(.+))?\.db$/)
  if (!m) return name
  const why = { nisje:'në nisje', mbyllje:'në mbyllje', manual:'me dorë', 'para-rikthimit':'para rikthimit' }[m[6]] || (m[6] ? m[6] : 'automatik')
  return `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]} · ${why}`
}

function BackupCard() {
  const [info, setInfo] = useState(null)
  const [msg,  setMsg]  = useState(null)
  const [sel,  setSel]  = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api('getBackupInfo').then(i => { setInfo(i || null); if (i?.backups?.[0] && !sel) setSel(i.backups[0].name) }).catch(()=>{})
  useEffect(() => { load() }, [])

  async function doNow() {
    setBusy(true); setMsg({ ok:null, text:'Duke ruajtur...' })
    const r = await api('backupNow').catch(e => ({ success:false, error:e?.message }))
    setBusy(false)
    if (!r?.success) setMsg({ ok:false, text:`Gabim: ${r?.error || 'backup dështoi'}` })
    else if (r.extraError) setMsg({ ok:false, text:`U ruajt në PC, por jo në dosjen e zgjedhur: ${r.extraError}` })
    else setMsg({ ok:true, text:'Kopja u ruajt ✓' })
    load()
  }
  async function chooseFolder() {
    const r = await api('chooseBackupFolder').catch(e => ({ success:false, error:e?.message }))
    if (r?.canceled) return
    if (r?.success) setMsg({ ok:true, text:'Dosja u zgjodh dhe kopja e parë u ruajt aty ✓' })
    else setMsg({ ok:false, text:`Nuk u ruajt në dosjen e zgjedhur: ${r?.error || ''}` })
    load()
  }
  async function clearFolder() {
    if (!confirm('Të mos ruhen më kopje në këtë dosje? Kopjet në PC vazhdojnë.')) return
    await api('clearBackupFolder'); load()
  }
  async function restore() {
    if (!sel) return
    if (!confirm(`Të rikthehet databaza nga kopja e\n${backupLabel(sel)}?\n\nGjithçka që është bërë pas kësaj kohe do të humbasë (gjendja e tanishme ruhet më parë si kopje "para rikthimit"). Programi do të rinisë.`)) return
    const r = await api('restoreBackup', sel).catch(e => ({ success:false, error:e?.message }))
    if (r?.success) setMsg({ ok:true, text:'Databaza u rikthye. Programi po riniset...' })
    else setMsg({ ok:false, text:`Gabim: ${r?.error || 'rikthimi dështoi'}` })
  }

  if (!info) return null
  return (
    <div style={{ ...card, padding:26 }}>
      <div style={{ fontSize:15, fontWeight:700, color:'#202A30', marginBottom:8 }}>💾 Backup i të dhënave</div>
      <div style={{ fontSize:12, color:'#52616A', marginBottom:18, lineHeight:1.6 }}>
        Programi ruan vetë një kopje të databazës kur hapet, çdo orë (nëse ka ndryshime) dhe kur mbyllet. Mbahen të gjitha kopjet e 3 ditëve të fundit dhe një kopje për çdo ditë deri në 2 muaj.
        Për siguri më të madhe zgjidhni edhe një dosje në USB ose në Google Drive / OneDrive, që kopjet të mos jenë vetëm në këtë kompjuter.
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
        <div>
          <span style={lbl}>Kopja e fundit</span>
          <div style={{ fontSize:15, fontWeight:700, color: info.lastBackup ? '#202A30' : '#A33A24' }}>
            {info.lastBackup ? fmtTime(info.lastBackup) : 'Ende asnjë kopje'}
          </div>
        </div>

        <div>
          <span style={lbl}>Dosja shtesë (USB / Google Drive / OneDrive)</span>
          {info.folder ? (
            <div style={{ display:'flex', gap:10, alignItems:'center', flexWrap:'wrap' }}>
              <div style={{ flex:1, minWidth:200, fontSize:13, fontFamily:'"DM Mono",monospace', color:'#202A30', wordBreak:'break-all' }}>{info.folder}</div>
              <Btn variant="secondary" onClick={() => api('openBackupFolder', 'extra')} style={{ padding:'8px 14px', fontSize:12 }}>Hap</Btn>
              <Btn variant="secondary" onClick={chooseFolder} style={{ padding:'8px 14px', fontSize:12 }}>Ndrysho</Btn>
              <Btn variant="secondary" onClick={clearFolder} style={{ padding:'8px 14px', fontSize:12 }}>Hiq</Btn>
            </div>
          ) : (
            <Btn variant="secondary" onClick={chooseFolder} style={{ padding:'10px 18px', fontSize:13 }}>Zgjidh dosjen…</Btn>
          )}
          {info.folder && info.lastExtraError && (
            <div style={{ fontSize:12, color:'#A33A24', marginTop:6 }}>Kopja e fundit nuk u ruajt në këtë dosje (ndoshta USB nuk është futur): {info.lastExtraError}</div>
          )}
        </div>

        <div>
          <span style={lbl}>Rikthe të dhënat nga një kopje</span>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
            <select style={{ ...inp, flex:1, minWidth:220 }} value={sel} onChange={e => setSel(e.target.value)}>
              {info.backups.length === 0 && <option value="">— Nuk ka kopje —</option>}
              {info.backups.map(b => (
                <option key={b.name} value={b.name}>{backupLabel(b.name)} ({Math.round(b.size/1024)} KB)</option>
              ))}
            </select>
            <Btn variant="danger" onClick={restore} style={{ padding:'10px 16px', fontSize:13 }}>Rikthe</Btn>
          </div>
        </div>
      </div>

      <div style={{ marginTop:22, paddingTop:20, borderTop:'1px solid #EEF1F2', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
        <Btn onClick={doNow} style={{ padding:'12px 24px', fontSize:14, opacity: busy ? 0.6 : 1 }}>Ruaj kopje tani</Btn>
        <Btn variant="secondary" onClick={() => api('openBackupFolder', 'local')} style={{ padding:'12px 18px', fontSize:13 }}>Hap dosjen e kopjeve</Btn>
        {msg && <span style={{ fontSize:13, fontWeight:600, color: msg.ok===null ? '#52616A' : msg.ok ? '#2E7D4F' : '#A33A24' }}>{msg.text}</span>}
      </div>
    </div>
  )
}

// ── Printeri Bluetooth i tabletit (vetëm në APK-në Android) ─────────
function TabletPrinterCard({ form, setForm, t }) {
  const isLocal = getMode() === 'local'
  const [cfg, setCfg]         = useState(() => getBtConfig() || { target: isLocal ? 'bluetooth' : 'pc' })
  const [devices, setDevices] = useState([])
  const [msg, setMsg]         = useState(null)
  const [busy, setBusy]       = useState(false)

  async function refresh() {
    setMsg(null)
    try {
      const list = await listPairedPrinters()
      setDevices(list)
      if (!list.length) setMsg({ ok:false, text:'Nuk ka pajisje të çiftuara. Çiftojeni printerin te Cilësimet e tabletit → Bluetooth (PIN zakonisht 0000 ose 1234).' })
    } catch(e) { setMsg({ ok:false, text: e?.message || String(e) }) }
  }
  useEffect(() => { refresh() }, [])

  function update(next) {
    const merged = { ...cfg, ...next }
    setCfg(merged); saveBtConfig(merged)
  }

  async function test() {
    if (!cfg.address) { setMsg({ ok:false, text:'Zgjidhni fillimisht printerin.' }); return }
    setBusy(true); setMsg({ ok:null, text:'Duke printuar...' })
    try {
      await api('setAllSettings', form)
      const r = await printBluetooth(cfg.address, { ...TEST_RECEIPT, datetime: dateTime() }, form)
      setMsg({ ok:true, text:`U printua në: ${r?.printer || cfg.name}` })
    } catch(e) { setMsg({ ok:false, text: e?.message || String(e) }) }
    finally { setBusy(false) }
  }

  const useBt = isLocal || cfg.target === 'bluetooth'
  return (
    <div style={{ ...card, padding:26 }}>
      <div style={{ fontSize:15, fontWeight:700, color:'#202A30', marginBottom:8 }}>🖨️ Printeri i tabletit (Bluetooth)</div>
      <div style={{ fontSize:12, color:'#52616A', marginBottom:18, lineHeight:1.6 }}>
        Ky cilësim vlen vetëm për këtë tablet. Printeri duhet të çiftohet më parë te Cilësimet e tabletit → Bluetooth.
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
        {!isLocal && (
          <div>
            <span style={lbl}>Kuponët e këtij tableti printohen në</span>
            <select style={inp} value={cfg.target || 'pc'} onChange={e => update({ target: e.target.value })}>
              <option value="pc">{connectedToTablet() ? 'Printerin e tabletit të banakut' : 'Printerin e kompjuterit (PC)'}</option>
              <option value="bluetooth">Printerin Bluetooth të tabletit</option>
            </select>
          </div>
        )}
        {useBt && (
          <>
            <div>
              <span style={lbl}>Printeri Bluetooth</span>
              <div style={{ display:'flex', gap:10 }}>
                <select style={{ ...inp, flex:1 }} value={cfg.address || ''} onChange={e => {
                  const d = devices.find(x => x.address === e.target.value)
                  update({ address: e.target.value, name: d?.name || '' })
                }}>
                  <option value="">— Zgjidhni printerin —</option>
                  {cfg.address && !devices.find(d => d.address === cfg.address) && (
                    <option value={cfg.address}>{cfg.name || cfg.address}</option>
                  )}
                  {devices.map(d => <option key={d.address} value={d.address}>{d.name} ({d.address})</option>)}
                </select>
                <Btn variant="secondary" onClick={refresh} style={{ padding:'12px 16px' }}>↻</Btn>
              </div>
            </div>
            <div>
              <span style={lbl}>Gjerësia e letrës</span>
              <select style={inp} value={String(form.paper_width||'58')} onChange={e=>setForm(p=>({...p,paper_width:e.target.value}))}>
                <option value="58">58 mm</option>
                <option value="80">80 mm</option>
              </select>
            </div>
          </>
        )}
      </div>
      {useBt && (
        <div style={{ marginTop:22, paddingTop:20, borderTop:'1px solid #EEF1F2', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
          <Btn onClick={test} style={{ padding:'14px 32px', fontSize:15, background:'#216568', opacity: busy ? 0.6 : 1 }}>Printo test</Btn>
          {msg && <span style={{ fontSize:13, fontWeight:600, color: msg.ok===null ? '#52616A' : msg.ok ? '#2E7D4F' : '#A33A24' }}>{msg.text}</span>}
        </div>
      )}
    </div>
  )
}
