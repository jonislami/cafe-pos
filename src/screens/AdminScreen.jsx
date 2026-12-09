import { useState, useEffect } from 'react'
import { AVATAR_COLORS, avatarColor } from '../theme'
import { useLang } from '../lang/LangContext'
import { getMode } from '../platform'
import { hasBluetooth, getBtConfig, saveBtConfig, listPairedPrinters, printBluetooth, TEST_RECEIPT } from '../platform/bluetooth'

const api = (fn, ...args) => {
  if (!window.electronAPI) return Promise.resolve(null)
  return window.electronAPI[fn](...args)
}

const todayStr    = () => new Date().toISOString().split('T')[0]
const weekAgoStr  = () => { const d=new Date(); d.setDate(d.getDate()-7);  return d.toISOString().split('T')[0] }
const monthAgoStr = () => { const d=new Date(); d.setDate(d.getDate()-30); return d.toISOString().split('T')[0] }


export default function AdminScreen({ user, onLogout }) {
  const t = useLang()
  const [tab,      setTab]      = useState('Dashboard')
  const [lowStock, setLowStock] = useState([])

  useEffect(() => {
    api('getLowStock').then(s=>s&&setLowStock(s)).catch(()=>{})
    const iv = setInterval(() => api('getLowStock').then(s=>s&&setLowStock(s)).catch(()=>{}), 30000)
    return () => clearInterval(iv)
  }, [])

  const TABS = [
    { id:'Dashboard', label:t.dashboard    || 'Dashboard' },
    { id:'Products',  label:t.products     || 'Products'  },
    { id:'Stock',     label:t.stockTab     || 'Stock', badge:lowStock.length||null },
    { id:'Employees', label:t.employees    || 'Employees' },
    { id:'Tables',    label:t.tablesMgmt   || 'Tables'    },
    { id:'Reports',   label:t.reports      || 'Reports'   },
    { id:'HappyHour', label:t.happyHourTab || 'Happy Hour'},
    { id:'Variants',  label:t.variantsTab  || 'Variants'  },
    { id:'Purchases', label:'Blerjet'                     },
    { id:'Settings',  label:t.settings     || 'Settings'  },
  ]

  const initials = user.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'var(--app-h, 100vh)', overflow:'hidden', fontFamily:'var(--font-ui)', background:'#fbf7f1' }}>
      <style>{`
        * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
        .touch { transition:all .12s; user-select:none; }
        .touch:active { transform:scale(0.96) !important; opacity:0.85; }
        input, select, textarea { font-family:inherit; }
        ::-webkit-scrollbar { width:4px; }
        ::-webkit-scrollbar-thumb { background:#ece1d1; border-radius:4px; }
      `}</style>

      {/* Top bar */}
      <div style={{ background:'#fff', borderBottom:'1px solid #ece1d1', flexShrink:0, zIndex:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 28px', height:56, borderBottom:'1px solid #f5eee4' }}>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            <div style={{ width:34, height:34, background:'linear-gradient(135deg,#9a5b2a,#7c4720)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, fontWeight:600, color:'#fbf7f1', fontFamily:'var(--font-display)' }}>C</div>
            <div className="display" style={{ fontSize:19, fontWeight:600, color:'#2b1d14' }}>CaféPOS</div>
            <div style={{ width:1, height:20, background:'#ece1d1', margin:'0 4px' }}/>
            <div style={{ fontSize:13, color:'#a8957f', fontWeight:500 }}>{t.adminPanel||'Admin'}</div>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            {lowStock.length > 0 && (
              <button className="touch" onClick={() => setTab('Stock')} style={{ background:'#fcf1ec', border:'1px solid #f2d0c3', borderRadius:8, color:'#c2532f', cursor:'pointer', padding:'6px 14px', fontSize:12, fontWeight:700, fontFamily:'inherit', display:'flex', alignItems:'center', gap:6 }}>
                <div style={{ width:6, height:6, borderRadius:'50%', background:'#c2532f' }}/>
                {lowStock.length} {t.lowStock||'Low Stock'}
              </button>
            )}
            <div style={{ fontSize:13, color:'#a8957f', fontWeight:500 }}>
              {new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 12px', background:'#fbf7f1', borderRadius:10, border:'1px solid #ece1d1' }}>
              <div style={{ width:28, height:28, borderRadius:8, background:avatarColor(user.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:800, color:'#fff' }}>{initials}</div>
              <span style={{ fontSize:13, fontWeight:600, color:'#2b1d14' }}>{user.name.split(' ')[0]}</span>
            </div>
            <button className="touch" onClick={onLogout} style={{ padding:'8px 16px', background:'#fbf7f1', border:'1px solid #ece1d1', borderRadius:10, color:'#7a6553', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:'inherit' }}>
              {t.signOut||'Sign Out'}
            </button>
          </div>
        </div>

        <div style={{ display:'flex', alignItems:'center', padding:'0 24px', overflowX:'auto', gap:2 }}>
          {TABS.map(tb => (
            <button key={tb.id} className="touch" onClick={() => setTab(tb.id)} style={{ padding:'14px 18px', background:'transparent', border:'none', borderBottom:tab===tb.id?'2px solid #9a5b2a':'2px solid transparent', cursor:'pointer', fontSize:13, fontWeight:tab===tb.id?700:500, color:tab===tb.id?'#2b1d14':'#7a6553', fontFamily:'inherit', whiteSpace:'nowrap', display:'flex', alignItems:'center', gap:7, transition:'all .15s', marginBottom:'-1px' }}>
              {tb.label}
              {tb.badge ? <span style={{ background:'#c2532f', color:'#fff', fontSize:10, fontWeight:800, padding:'1px 6px', borderRadius:20, minWidth:18, textAlign:'center' }}>{tb.badge}</span> : null}
            </button>
          ))}
        </div>
      </div>

      <div style={{ flex:1, overflowY:'auto' }}>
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
      </div>
    </div>
  )
}

// ── Shared ────────────────────────────────────────────────────────

const card = { background:'#fff', border:'1px solid #ece1d1', borderRadius:18, boxShadow:'0 1px 2px rgba(43,29,20,0.04)' }

const inp = {
  width:'100%', padding:'14px 16px',
  background:'#fff', border:'1px solid #ece1d1',
  borderRadius:12, color:'#2b1d14', fontSize:15,
  outline:'none', boxSizing:'border-box', fontFamily:'inherit',
  transition:'border-color .15s'
}

const lbl = {
  fontSize:11, fontWeight:700, color:'#a8957f',
  textTransform:'uppercase', letterSpacing:'0.1em',
  display:'block', marginBottom:8
}

function Btn({ children, variant='primary', onClick, style={} }) {
  const v = {
    primary:   { background:'#2b1d14', color:'#fff',    border:'none' },
    secondary: { background:'#fff',    color:'#5c4a3c', border:'1px solid #ece1d1' },
    danger:    { background:'#fff',    color:'#c2532f', border:'1px solid #f2d0c3' },
    success:   { background:'#fff',    color:'#4f7d47', border:'1px solid #d3e4cb' },
  }
  return (
    <button className="touch" onClick={onClick} style={{ padding:'13px 22px', borderRadius:12, fontSize:14, fontWeight:600, cursor:'pointer', fontFamily:'inherit', transition:'all .15s', ...v[variant], ...style }}>
      {children}
    </button>
  )
}

function TRow({ children }) { return <tr style={{ borderBottom:'1px solid #fbf7f1' }}>{children}</tr> }

function THead({ cols }) {
  return (
    <thead>
      <tr style={{ borderBottom:'1px solid #ece1d1' }}>
        {cols.map((h,i) => (
          <th key={i} style={{ padding:'12px 20px', textAlign:'left', fontSize:11, fontWeight:700, color:'#a8957f', textTransform:'uppercase', letterSpacing:'0.1em', whiteSpace:'nowrap', background:'#fbf7f1' }}>{h}</th>
        ))}
      </tr>
    </thead>
  )
}

function SectionHeader({ title, action }) {
  return (
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
      <h2 className="display" style={{ margin:0, fontSize:28, fontWeight:600, color:'#2b1d14' }}>{title}</h2>
      {action}
    </div>
  )
}

// ── Charts ────────────────────────────────────────────────────────

function BarChart({ data, valueKey='revenue', labelKey='date', color='#2b1d14', height=120 }) {
  if (!data || !data.length) return <div style={{ height, display:'flex', alignItems:'center', justifyContent:'center', color:'#a8957f', fontSize:14 }}>No data yet</div>
  const max = Math.max(...data.map(d=>Number(d[valueKey])||0), 1)
  return (
    <div style={{ display:'flex', alignItems:'flex-end', gap:3, height, padding:'0 4px' }}>
      {data.map((d,i) => {
        const val = Number(d[valueKey])||0
        const h   = Math.max(3, Math.round((val/max)*(height-28)))
        return (
          <div key={i} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:3 }}>
            {val>0 && <div style={{ fontSize:8, color:'#a8957f', fontWeight:600 }}>€{val.toFixed(0)}</div>}
            <div style={{ width:'100%', height:h, background:color, borderRadius:'3px 3px 0 0', opacity:0.8 }}/>
            <div style={{ fontSize:8, color:'#a8957f', whiteSpace:'nowrap', overflow:'hidden', maxWidth:'100%', textAlign:'center' }}>{String(d[labelKey]).slice(-5)}</div>
          </div>
        )
      })}
    </div>
  )
}

function PieChart({ data, size=140 }) {
  if (!data || !data.length) return <div style={{ width:size, height:size, display:'flex', alignItems:'center', justifyContent:'center', color:'#a8957f', fontSize:12 }}>No data</div>
  const COLORS = ['#2b1d14','#4a3a2e','#7a6553','#a8957f','#dccbb6','#9a5b2a','#4f7d47']
  const total  = data.reduce((s,d)=>s+Number(d.total_revenue||0),0)
  let cum=0; const r=size/2-8, cx=size/2, cy=size/2
  const slices = data.slice(0,7).map((d,i) => {
    const pct=total>0?Number(d.total_revenue||0)/total:0
    const angle=pct*2*Math.PI; const start=cum; cum+=angle
    const x1=cx+r*Math.cos(start-Math.PI/2), y1=cy+r*Math.sin(start-Math.PI/2)
    const x2=cx+r*Math.cos(cum-Math.PI/2),   y2=cy+r*Math.sin(cum-Math.PI/2)
    return { d:`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${angle>Math.PI?1:0} 1 ${x2} ${y2} Z`, color:COLORS[i], name:d.name, pct }
  })
  return (
    <div style={{ display:'flex', alignItems:'center', gap:20 }}>
      <svg width={size} height={size} style={{ flexShrink:0 }}>
        {slices.map((s,i) => <path key={i} d={s.d} fill={s.color}/>)}
        <circle cx={cx} cy={cy} r={r*0.52} fill='#fff'/>
      </svg>
      <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
        {slices.map((s,i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', gap:8, fontSize:12 }}>
            <div style={{ width:8, height:8, borderRadius:2, background:s.color, flexShrink:0 }}/>
            <span style={{ color:'#7a6553' }}>{s.name}</span>
            <span style={{ color:'#2b1d14', fontWeight:700 }}>{(s.pct*100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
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
    <div style={{ padding:'28px 32px', display:'flex', flexDirection:'column', gap:24 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16 }}>
        {[
          { label:t.todayRevenue||"Today's Revenue", value:`€${Number(stats.total_revenue).toFixed(2)}`, sub:t.paidOnly||'Paid only'      },
          { label:t.ordersToday ||'Orders Today',    value:stats.total_orders,                           sub:t.completed||'Completed'      },
          { label:t.avgOrder    ||'Avg Order',       value:`€${Number(stats.avg_order).toFixed(2)}`,     sub:t.perTransaction||'Per order' },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding:'24px 28px' }}>
            <div style={{ fontSize:11, fontWeight:700, color:'#a8957f', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:12 }}>{s.label}</div>
            <div className="display" style={{ fontSize:38, fontWeight:600, color:'#2b1d14', marginBottom:6 }}>{s.value}</div>
            <div style={{ fontSize:12, color:'#a8957f' }}>{s.sub}</div>
          </div>
        ))}
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div style={{ ...card, padding:'22px 24px' }}>
          <div style={{ fontSize:14, fontWeight:700, color:'#2b1d14', marginBottom:16 }}>{t.hourlySales||'Hourly Sales'}</div>
          <BarChart data={hourly} valueKey="revenue" labelKey="hour" color="#2b1d14" height={120} />
        </div>
        <div style={{ ...card, padding:'22px 24px' }}>
          <div style={{ fontSize:14, fontWeight:700, color:'#2b1d14', marginBottom:16 }}>{t.dailyRevenue||'Daily Revenue'}</div>
          <BarChart data={daily} valueKey="revenue" labelKey="date" color="#4a3a2e" height={120} />
        </div>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div style={{ ...card, padding:'22px 24px' }}>
          <div style={{ fontSize:14, fontWeight:700, color:'#2b1d14', marginBottom:16 }}>{t.revenueByCategory||'By Category'}</div>
          <PieChart data={products} />
        </div>
        <div style={{ ...card, overflow:'hidden' }}>
          <div style={{ padding:'16px 20px', borderBottom:'1px solid #f5eee4', fontSize:14, fontWeight:700, color:'#2b1d14' }}>{t.topProducts||'Top Products'}</div>
          <table style={{ width:'100%', borderCollapse:'collapse' }}>
            <THead cols={['#', t.name||'Name', t.orders||'Sold', t.revenue||'Revenue']} />
            <tbody>
              {products.slice(0,5).map((p,i) => (
                <TRow key={p.name}>
                  <td style={{ padding:'13px 20px', fontSize:13, color:'#a8957f', fontWeight:700 }}>#{i+1}</td>
                  <td style={{ padding:'13px 20px', fontSize:14, color:'#2b1d14', fontWeight:600 }}>{p.name}</td>
                  <td style={{ padding:'13px 20px', fontSize:14, color:'#7a6553' }}>{p.total_sold}</td>
                  <td style={{ padding:'13px 20px', fontSize:14, fontWeight:700, color:'#2b1d14' }}>€{Number(p.total_revenue).toFixed(2)}</td>
                </TRow>
              ))}
              {!products.length && <tr><td colSpan={4} style={{ padding:28, textAlign:'center', color:'#a8957f', fontSize:14 }}>{t.noDataYet||'No data yet'}</td></tr>}
            </tbody>
          </table>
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
      <div style={{ padding:'16px 20px', borderBottom:'1px solid #f5eee4', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <span style={{ fontSize:14, fontWeight:700, color:'#2b1d14' }}>{t.recentOrders||'Recent Orders'}</span>
        <span style={{ fontSize:13, color:'#a8957f' }}>{orders.length} {t.orders||'orders'}</span>
      </div>
      {!orders.length ? (
        <div style={{ padding:28, textAlign:'center', color:'#a8957f', fontSize:14 }}>{t.noOrdersYet||'No orders yet'}</div>
      ) : (
        <table style={{ width:'100%', borderCollapse:'collapse' }}>
          <THead cols={[t.time||'Time', t.tableCol||'Table', t.waiterCol||'Waiter', t.totalCol||'Total']} />
          <tbody>
            {orders.slice(0,8).map(o => (
              <TRow key={o.id}>
                <td style={{ padding:'13px 20px', fontSize:12, color:'#a8957f', fontFamily:'monospace' }}>
                  {new Date(o.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
                </td>
                <td style={{ padding:'13px 20px', fontSize:14, fontWeight:600, color:'#2b1d14' }}>{o.table_name||t.toGoLabel||'To Go'}</td>
                <td style={{ padding:'13px 20px', fontSize:14, color:'#7a6553' }}>{o.waiter_name||'—'}</td>
                <td style={{ padding:'13px 20px', fontSize:15, fontWeight:700, color:'#2b1d14' }}>€{Number(o.total).toFixed(2)}</td>
              </TRow>
            ))}
          </tbody>
        </table>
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
    if (window.confirm(`${t.delete||'Delete'} "${i.name}"?`)) { await api('deleteProduct', i.id); load() }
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
    <div style={{ padding:'28px 32px' }}>
      <SectionHeader title={t.products||'Products'} action={!showForm && (
        <div style={{ display:'flex', gap:10 }}>
          <Btn variant={sorting ? undefined : 'secondary'} onClick={() => setSorting(s => !s)} style={sorting ? { background:'#4f7d47' } : undefined}>
            {sorting ? (t.doneSorting||'✓ Mbaro renditjen') : (t.sortProducts||'⇅ Rendit produktet')}
          </Btn>
          {!sorting && <Btn onClick={() => setShowForm(true)}>{t.addProduct||'+ Add Product'}</Btn>}
        </div>
      )} />

      {sorting && (
        <div style={{ ...card, padding:'12px 16px', marginBottom:16, background:'#fbf3e8', border:'1px solid #ecd5b8', fontSize:13, color:'#7c4720' }}>
          {t.sortHint||'Përdor shigjetat ◀ ▶ për të ndryshuar radhën. Kjo radhë shfaqet edhe te kamarieri. Ruhet automatikisht.'}
        </div>
      )}

      <div style={{ display:'flex', gap:10, alignItems:'center', flexWrap:'wrap', marginBottom:20 }}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t.searchProducts||'Search...'} style={{ ...inp, maxWidth:260 }} />
        <div style={{ display:'flex', gap:6 }}>
          {cats.map(c => (
            <button key={c} className="touch" onClick={() => setFilterCat(c)} style={{ padding:'12px 18px', borderRadius:10, cursor:'pointer', border:filterCat===c?'1px solid #2b1d14':'1px solid #ece1d1', background:filterCat===c?'#2b1d14':'#fff', color:filterCat===c?'#fff':'#7a6553', fontSize:13, fontWeight:600, textTransform:'capitalize', fontFamily:'inherit' }}>
              {c==='all'?(t.all||'All'):(t[c]||c)}
            </button>
          ))}
        </div>
      </div>

      {showForm && (
        <div style={{ ...card, padding:26, marginBottom:20 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'#2b1d14', marginBottom:20 }}>{editId?(t.editProduct||'Edit'):(t.newProduct||'New Product')}</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16 }}>
            <div><span style={lbl}>{t.productName||'Name'}</span><input style={inp} value={form.name} placeholder="e.g. Espresso" onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
            <div><span style={lbl}>{t.category||'Category'}</span><select style={inp} value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>{['coffee','drinks','food','alcohol','desserts'].map(c=><option key={c} value={c}>{t[c]||c}</option>)}</select></div>
            <div><span style={lbl}>{t.price||'Price (€)'}</span><input style={inp} type="number" step="0.10" value={form.price} placeholder="0.00" onChange={e=>setForm(f=>({...f,price:e.target.value}))} /></div>
            <div><span style={lbl}>{t.stock||'Stock'}</span><input style={inp} type="number" step="0.001" value={form.stock} placeholder="0" onChange={e=>setForm(f=>({...f,stock:e.target.value}))} /></div>
            <div><span style={lbl}>{t.unit||'Unit'}</span><select style={inp} value={form.stock_unit} onChange={e=>setForm(f=>({...f,stock_unit:e.target.value}))}><option value="units">{t.units||'Units'}</option><option value="kg">kg</option><option value="g">g</option><option value="L">L</option><option value="ml">ml</option></select></div>
            <div><span style={lbl}>{t.lowStockBelow||'Low Alert'}</span><input style={inp} type="number" step="0.1" value={form.stock_min} placeholder="10" onChange={e=>setForm(f=>({...f,stock_min:e.target.value}))} /></div>
          </div>
          <div style={{ display:'flex', gap:12, marginTop:20 }}>
            <Btn onClick={handleSubmit}>{editId?(t.update||'Update'):(t.save||'Save')}</Btn>
            <Btn variant="secondary" onClick={cancel}>{t.cancel||'Cancel'}</Btn>
          </div>
        </div>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))', gap:14 }}>
        {!filtered.length ? (
          <div style={{ gridColumn:'1/-1', ...card, padding:40, textAlign:'center', color:'#a8957f', fontSize:15 }}>{t.noProducts||'No products'}</div>
        ) : filtered.map(i => {
          const isLow = Number(i.stock) <= Number(i.stock_min||10)
          return (
            <div key={i.id} style={{ ...card, padding:18, position:'relative' }}>
              {isLow && <div style={{ position:'absolute', top:12, right:12, background:'#fcf1ec', color:'#c2532f', border:'1px solid #f2d0c3', fontSize:10, fontWeight:700, padding:'3px 8px', borderRadius:6, textTransform:'uppercase' }}>{t.lowStockBadge||'Low'}</div>}
              <div style={{ fontSize:16, fontWeight:700, color:'#2b1d14', marginBottom:3 }}>{i.name}</div>
              <div style={{ fontSize:12, color:'#a8957f', marginBottom:14, textTransform:'capitalize' }}>{t[i.category]||i.category}</div>
              <div className="display" style={{ fontSize:25, fontWeight:600, color:'#2b1d14', marginBottom:4 }}>€{Number(i.price).toFixed(2)}</div>
              <div style={{ fontSize:12, color:isLow?'#c2532f':'#a8957f', marginBottom:16 }}>
                {t.stockLabel||'Stock:'} {Number(i.stock).toFixed(i.stock_unit==='kg'||i.stock_unit==='L'||i.stock_unit==='g'||i.stock_unit==='ml'?2:0)} {i.stock_unit}
              </div>
              {sorting ? (() => {
                const pos = filtered.findIndex(x => x.id === i.id)
                const arrow = (dir, label, disabled) => (
                  <button className="touch" onClick={() => move(i, dir)} disabled={disabled} style={{ flex:1, padding:'12px 0', borderRadius:10, border:'1px solid #ece1d1', background:disabled?'#fbf7f1':'#2b1d14', color:disabled?'#dccbb6':'#fff', fontSize:18, fontWeight:800, cursor:disabled?'not-allowed':'pointer', fontFamily:'inherit' }}>{label}</button>
                )
                return (
                  <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                    {arrow(-1, '◀', pos === 0)}
                    <div style={{ minWidth:34, textAlign:'center', fontSize:14, fontWeight:800, color:'#7a6553' }}>{pos + 1}</div>
                    {arrow(1, '▶', pos === filtered.length - 1)}
                  </div>
                )
              })() : (
                <div style={{ display:'flex', gap:8 }}>
                  <Btn variant="secondary" onClick={() => startEdit(i)} style={{ flex:1, textAlign:'center', padding:'10px 0' }}>{t.edit||'Edit'}</Btn>
                  <Btn variant="danger"    onClick={() => handleDelete(i)} style={{ flex:1, textAlign:'center', padding:'10px 0' }}>{t.delete||'Delete'}</Btn>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Stock ─────────────────────────────────────────────────────────

function Stock({ t, lowStock }) {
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
    <div style={{ padding:'28px 32px' }}>
      <SectionHeader title={t.stockTab||'Stock'} />
      {lowStock.length > 0 && (
        <div style={{ ...card, padding:20, marginBottom:20, border:'1px solid #f2d0c3', background:'#fdf6f3' }}>
          <div style={{ fontSize:14, fontWeight:700, color:'#c2532f', marginBottom:12 }}>{t.lowStockAlerts||'Low Stock Alerts'} — {lowStock.length}</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            {lowStock.map(p => (
              <div key={p.id} style={{ background:'#fff', borderRadius:8, padding:'8px 14px', border:'1px solid #f2d0c3', fontSize:13, color:'#c2532f', fontWeight:600 }}>
                {p.name} — {Number(p.stock).toFixed(p.stock_unit==='kg'?2:0)} {p.stock_unit}
              </div>
            ))}
          </div>
        </div>
      )}
      {adjustId && (
        <div style={{ ...card, padding:22, marginBottom:20 }}>
          <div style={{ fontSize:15, fontWeight:700, color:'#2b1d14', marginBottom:14 }}>{t.adjustStock||'Adjust'} — {items.find(i=>i.id===adjustId)?.name}</div>
          <div style={{ display:'flex', gap:12, alignItems:'flex-end' }}>
            <div style={{ flex:1, maxWidth:260 }}>
              <span style={lbl}>{t.adjustQtyHint||'Quantity (+ add, - remove)'}</span>
              <input style={inp} type="number" step="0.001" value={adjustQty} placeholder="e.g. 5 or -2" onChange={e=>setAdjustQty(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleAdjust()} />
            </div>
            <Btn onClick={handleAdjust}>{t.apply||'Apply'}</Btn>
            <Btn variant="secondary" onClick={() => { setAdjustId(null); setAdjustQty('') }}>{t.cancel||'Cancel'}</Btn>
          </div>
        </div>
      )}
      <div style={{ ...card, overflow:'hidden' }}>
        <table style={{ width:'100%', borderCollapse:'collapse' }}>
          <THead cols={[t.name||'Product', t.category||'Category', t.stock||'Stock', t.unit||'Unit', 'Min', t.status||'Status', '']} />
          <tbody>
            {!items.length ? (
              <tr><td colSpan={7} style={{ padding:28, textAlign:'center', color:'#a8957f', fontSize:14 }}>{t.noStockYet||'No products'}</td></tr>
            ) : items.map(i => {
              const isLow = Number(i.stock) <= Number(i.stock_min||10)
              return (
                <TRow key={i.id}>
                  <td style={{ padding:'14px 20px', fontSize:14, fontWeight:600, color:'#2b1d14' }}>{i.name}</td>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#7a6553', textTransform:'capitalize' }}>{t[i.category]||i.category}</td>
                  <td style={{ padding:'14px 20px', fontSize:15, fontWeight:700, color:isLow?'#c2532f':'#4f7d47' }}>
                    {Number(i.stock).toFixed(i.stock_unit==='kg'||i.stock_unit==='g'||i.stock_unit==='L'||i.stock_unit==='ml'?2:0)}
                  </td>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#a8957f' }}>{i.stock_unit}</td>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#a8957f' }}>{i.stock_min||10}</td>
                  <td style={{ padding:'14px 20px' }}>
                    <span style={{ padding:'4px 12px', borderRadius:20, fontSize:11, fontWeight:600, background:isLow?'#fcf1ec':'#f0f5ec', color:isLow?'#c2532f':'#4f7d47', border:`1px solid ${isLow?'#f2d0c3':'#d3e4cb'}` }}>
                      {isLow?(t.statusLow||'Low'):(t.statusOK||'OK')}
                    </span>
                  </td>
                  <td style={{ padding:'14px 20px' }}>
                    <Btn variant="secondary" onClick={() => { setAdjustId(i.id); setAdjustQty('') }} style={{ padding:'9px 16px', fontSize:13 }}>
                      {t.adjust||'Adjust'}
                    </Btn>
                  </td>
                </TRow>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Employees ─────────────────────────────────────────────────────

function Employees({ t }) {
  const [emps, setEmps]         = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId]     = useState(null)
  const [form, setForm] = useState({ name:'', role:'waiter', card_uid:'', pin:'', status:'active', shift_start:'08:00', shift_end:'16:00', avatar_color:'#9a5b2a' })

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
    setForm({ name:'', role:'waiter', card_uid:'', pin:'', status:'active', shift_start:'08:00', shift_end:'16:00', avatar_color:'#9a5b2a' })
  }

  return (
    <div style={{ padding:'28px 32px' }}>
      <SectionHeader title={t.employees||'Employees'} action={!showForm && <Btn onClick={() => setShowForm(true)}>{t.addStaff||'+ Add Staff'}</Btn>} />

      {showForm && (
        <div style={{ ...card, padding:26, marginBottom:20 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'#2b1d14', marginBottom:20 }}>{editId?(t.editEmployee||'Edit'):(t.newEmployee||'New Employee')}</div>
          <div style={{ marginBottom:20 }}>
            <span style={lbl}>{t.avatarColor||'Color'}</span>
            <div style={{ display:'flex', gap:10 }}>
              {AVATAR_COLORS.map(c => (
                <div key={c} className="touch" onClick={() => setForm(f=>({...f,avatar_color:c}))} style={{ width:38, height:38, borderRadius:9, background:c, cursor:'pointer', border:form.avatar_color===c?'3px solid #2b1d14':'3px solid transparent', display:'flex', alignItems:'center', justifyContent:'center', transition:'all .15s' }}>
                  {form.avatar_color===c && <span style={{ color:'#fff', fontSize:16, fontWeight:800 }}>✓</span>}
                </div>
              ))}
            </div>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <div><span style={lbl}>{t.fullName||'Full Name'}</span><input style={inp} value={form.name} placeholder="e.g. John Smith" onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
            <div><span style={lbl}>{t.role||'Role'}</span><select style={inp} value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))}><option value="waiter">{t.waiterRole||'Waiter'}</option><option value="admin">{t.adminRole||'Admin'}</option><option value="bartender">{t.bartender||'Bartender'}</option></select></div>
            <div><span style={lbl}>{t.pinCode||'PIN'}</span><input style={inp} type="password" maxLength={4} value={form.pin} placeholder={t.pinPlaceholder||'4 digit PIN'} onChange={e=>setForm(f=>({...f,pin:e.target.value}))} /></div>
            <div><span style={lbl}>{t.rfidCard||'RFID'}</span><input style={inp} value={form.card_uid} placeholder={t.rfidPlaceholder||'Add when card arrives'} onChange={e=>setForm(f=>({...f,card_uid:e.target.value}))} /></div>
            <div><span style={lbl}>Shift Start</span><input style={inp} type="time" value={form.shift_start} onChange={e=>setForm(f=>({...f,shift_start:e.target.value}))} /></div>
            <div><span style={lbl}>Shift End</span><input style={inp} type="time" value={form.shift_end} onChange={e=>setForm(f=>({...f,shift_end:e.target.value}))} /></div>
            <div><span style={lbl}>{t.status||'Status'}</span><select style={inp} value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option value="active">{t.active||'Active'}</option><option value="inactive">{t.inactive||'Inactive'}</option></select></div>
          </div>
          <div style={{ display:'flex', gap:12, marginTop:20 }}>
            <Btn onClick={handleSubmit}>{editId?(t.update||'Update'):(t.save||'Save')}</Btn>
            <Btn variant="secondary" onClick={cancel}>{t.cancel||'Cancel'}</Btn>
          </div>
        </div>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))', gap:16 }}>
        {!emps.length ? (
          <div style={{ gridColumn:'1/-1', ...card, padding:40, textAlign:'center', color:'#a8957f', fontSize:15 }}>{t.noEmployees||'No employees'}</div>
        ) : emps.map(e => (
          <div key={e.id} style={{ ...card, padding:20 }}>
            <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:16 }}>
              <div style={{ width:48, height:48, borderRadius:14, background:avatarColor(e.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, fontWeight:900, color:'#fff', flexShrink:0 }}>
                {e.name.split(' ').map(n=>n[0]).join('').slice(0,2)}
              </div>
              <div style={{ minWidth:0 }}>
                <div style={{ fontSize:16, fontWeight:700, color:'#2b1d14', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{e.name}</div>
                <div style={{ display:'flex', gap:6, marginTop:5 }}>
                  <span style={{ padding:'3px 9px', borderRadius:6, fontSize:11, fontWeight:600, background:'#f5eee4', color:'#5c4a3c', textTransform:'capitalize' }}>{t[e.role+'Role']||e.role}</span>
                  <span style={{ padding:'3px 9px', borderRadius:6, fontSize:11, fontWeight:600, background:e.status==='active'?'#f0f5ec':'#fcf1ec', color:e.status==='active'?'#4f7d47':'#c2532f' }}>{e.status==='active'?(t.active||'Active'):(t.inactive||'Inactive')}</span>
                </div>
              </div>
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:16 }}>
              {[
                { label:t.shift||'Shift', value:`${e.shift_start||'08:00'} – ${e.shift_end||'16:00'}` },
                { label:t.pin  ||'PIN',   value:e.pin?'••••':(t.noCard||'Not set') },
                { label:t.rfid ||'RFID',  value:e.card_uid||(t.noCard||'Not set') },
              ].map(row => (
                <div key={row.label} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', fontSize:14 }}>
                  <span style={{ color:'#a8957f' }}>{row.label}</span>
                  <span style={{ fontWeight:600, color:'#2b1d14' }}>{row.value}</span>
                </div>
              ))}
            </div>
            <Btn variant="secondary" onClick={() => startEdit(e)} style={{ width:'100%', textAlign:'center', padding:'12px' }}>{t.editEmp||'Edit'}</Btn>
          </div>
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
    <div style={{ padding:'28px 32px' }}>
      <SectionHeader title={t.tablesMgmt||'Tables'} action={!showForm && <Btn onClick={() => setShowForm(true)}>{t.addTable||'+ Add Table'}</Btn>} />
      {showForm && (
        <div style={{ ...card, padding:20, display:'flex', gap:12, alignItems:'flex-end', maxWidth:420, marginBottom:20 }}>
          <div style={{ flex:1 }}>
            <span style={lbl}>{t.tableName||'Name'}</span>
            <input style={inp} value={newName} placeholder={t.tableExample||'e.g. Table 11'} onChange={e=>setNewName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleAdd()} />
          </div>
          <Btn onClick={handleAdd}>{t.add||'Add'}</Btn>
          <Btn variant="secondary" onClick={() => setShowForm(false)}>{t.cancel||'Cancel'}</Btn>
        </div>
      )}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))', gap:12 }}>
        {!tables.length ? (
          <div style={{ gridColumn:'1/-1', ...card, padding:40, textAlign:'center', color:'#a8957f', fontSize:15 }}>{t.noTables||'No tables'}</div>
        ) : tables.map(tb => (
          <div key={tb.id} style={{ ...card, padding:20, textAlign:'center' }}>
            <div style={{ fontSize:16, fontWeight:700, color:'#2b1d14', marginBottom:4 }}>{tb.name}</div>
            <div style={{ fontSize:11, color:'#4f7d47', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:14 }}>{t.activeStatus||'Active'}</div>
            <Btn variant="danger" onClick={async()=>{ if(window.confirm(t.removeTableConfirm||'Remove?')){ await api('deleteTable',tb.id); load() } }} style={{ width:'100%', textAlign:'center', padding:'10px 0' }}>
              {t.remove||'Remove'}
            </Btn>
          </div>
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
    <div style={{ padding:'28px 32px', display:'flex', flexDirection:'column', gap:20 }}>
      <SectionHeader title={t.reports||'Reports'} />

      {/* Period selector */}
      <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
        {PERIODS.map(p => (
          <button key={p.key} className="touch" onClick={() => setPeriodRange(p.key)} style={{ padding:'12px 22px', borderRadius:10, cursor:'pointer', border:period===p.key?'1px solid #2b1d14':'1px solid #ece1d1', background:period===p.key?'#2b1d14':'#fff', color:period===p.key?'#fff':'#7a6553', fontSize:14, fontWeight:600, textTransform:'capitalize', fontFamily:'inherit' }}>
            {p.label}
          </button>
        ))}
        {period==='custom' && (
          <>
            <input type="date" value={from} onChange={e=>setFrom(e.target.value)} style={{ ...inp, width:'auto' }} />
            <span style={{ color:'#a8957f' }}>→</span>
            <input type="date" value={to}   onChange={e=>setTo(e.target.value)}   style={{ ...inp, width:'auto' }} />
            <Btn onClick={loadReports} style={{ padding:'12px 20px' }}>{t.apply||'Load'}</Btn>
          </>
        )}
        <div style={{ marginLeft:'auto', fontSize:13, color:'#a8957f' }}>{from===to?from:`${from} → ${to}`}</div>
      </div>

      {/* Overview stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14 }}>
        {[
          { label:t.revenue||'Revenue', value:`€${Number(stats.total_revenue).toFixed(2)}`, sub:t.paidOnly||'Paid only' },
          { label:t.orders ||'Orders',  value:stats.total_orders,                           sub:t.completed||'Completed' },
          { label:t.average||'Average', value:`€${Number(stats.avg_order).toFixed(2)}`,     sub:t.perTransaction||'Per order' },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding:'20px 24px' }}>
            <div style={{ fontSize:11, fontWeight:700, color:'#a8957f', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:10 }}>{s.label}</div>
            <div className="display" style={{ fontSize:34, fontWeight:600, color:'#2b1d14', marginBottom:4 }}>{s.value}</div>
            <div style={{ fontSize:12, color:'#a8957f' }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Revenue chart */}
      <div style={{ ...card, padding:'22px 24px' }}>
        <div style={{ fontSize:14, fontWeight:700, color:'#2b1d14', marginBottom:16 }}>{t.revenueByDay||'Revenue by Day'}</div>
        <BarChart data={daily} valueKey="revenue" labelKey="date" color="#2b1d14" height={140} />
      </div>

      {/* Waiter Wallets — live cash status */}
      <div style={{ ...card, overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid #f5eee4', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <span style={{ fontSize:14, fontWeight:700, color:'#2b1d14' }}>Kuletat e Kamarierëve — Sot</span>
          <span style={{ fontSize:12, color:'#a8957f' }}>Live · 15s</span>
        </div>
        {!wallets.length ? (
          <div style={{ padding:28, textAlign:'center', color:'#a8957f', fontSize:14 }}>Asnjë kamarier aktiv</div>
        ) : (
          <table style={{ width:'100%', borderCollapse:'collapse' }}>
            <THead cols={['Kamarieri','Porosi','Fond Fillestar','Shitje Cash','Kuletë Aktuale','Status']} />
            <tbody>
              {wallets.map(w => (
                <TRow key={w.id}>
                  <td style={{ padding:'14px 20px' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <div style={{ width:34, height:34, borderRadius:9, background:avatarColor(w.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:800, color:'#fff', flexShrink:0 }}>
                        {w.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}
                      </div>
                      <span style={{ fontSize:14, fontWeight:600, color:'#2b1d14' }}>{w.name}</span>
                    </div>
                  </td>
                  <td style={{ padding:'14px 20px', fontSize:14, color:'#7a6553' }}>{w.total_orders}</td>
                  <td style={{ padding:'14px 20px', fontSize:14, color:'#7a6553' }}>€{Number(w.starting_cash).toFixed(2)}</td>
                  <td style={{ padding:'14px 20px', fontSize:14, fontWeight:600, color:'#4f7d47' }}>€{Number(w.cash_collected).toFixed(2)}</td>
                  <td style={{ padding:'14px 20px' }}>
                    <span style={{ background:'#f0f5ec', border:'1px solid #d3e4cb', borderRadius:8, padding:'6px 14px', fontSize:15, fontWeight:900, color:'#4f7d47' }}>
                      €{Number(w.current_wallet).toFixed(2)}
                    </span>
                  </td>
                  <td style={{ padding:'14px 20px' }}>
                    {w.is_closed ? (
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <span style={{ background:'#fbf0d6', border:'1px solid #f0dca8', color:'#a9731b', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:20 }}>Mbyllur</span>
                        <button className="touch" onClick={async () => {
                          if (!window.confirm(`Të rihapet dita për ${w.name}?`)) return
                          await api('reopenDay', w.id)
                          const fresh = await api('getWaiterWallets').catch(()=>null)
                          if (fresh) setWallets(fresh)
                        }} style={{ background:'#9a5b2a', border:'none', color:'#fff', fontSize:11, fontWeight:700, padding:'5px 10px', borderRadius:8, cursor:'pointer', fontFamily:'inherit' }}>Rihap</button>
                      </div>
                    ) : w.has_started ? (
                      <span style={{ background:'#f0f5ec', border:'1px solid #d3e4cb', color:'#4f7d47', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:20 }}>Aktiv</span>
                    ) : (
                      <span style={{ background:'#f5eee4', border:'1px solid #ece1d1', color:'#a8957f', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:20 }}>Pa filluar</span>
                    )}
                  </td>
                </TRow>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Waiter Performance + Pie */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div style={{ ...card, overflow:'hidden' }}>
          <div style={{ padding:'16px 20px', borderBottom:'1px solid #f5eee4', fontSize:14, fontWeight:700, color:'#2b1d14' }}>{t.waiterPerformance||'Waiter Performance'}</div>
          <table style={{ width:'100%', borderCollapse:'collapse' }}>
            <THead cols={[t.waiterCol||'Waiter', t.orders||'Orders', t.revenue||'Revenue', t.average||'Avg']} />
            <tbody>
              {!waiters.length ? (
                <tr><td colSpan={4} style={{ padding:28, textAlign:'center', color:'#a8957f', fontSize:14 }}>{t.noDataPeriod||'No data'}</td></tr>
              ) : waiters.map((w,i) => (
                <TRow key={w.name}>
                  <td style={{ padding:'14px 20px', cursor:'pointer' }} onClick={() => setSelEmp(wallets.find(x=>x.name===w.name)||null)}>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <div style={{ width:34, height:34, borderRadius:9, background:avatarColor(w.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:800, color:'#fff', flexShrink:0 }}>
                        {w.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}
                      </div>
                      <div>
                        <div style={{ fontSize:14, fontWeight:600, color:'#2b1d14' }}>{w.name}</div>
                        {i===0 && <div style={{ fontSize:10, color:'#c98f24', fontWeight:700 }}>{t.topSeller||'TOP SELLER'}</div>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding:'14px 20px', fontSize:14, color:'#7a6553' }}>{w.total_orders}</td>
                  <td style={{ padding:'14px 20px', fontSize:14, fontWeight:700, color:'#2b1d14' }}>€{Number(w.total_revenue).toFixed(2)}</td>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#7a6553' }}>€{Number(w.avg_order).toFixed(2)}</td>
                </TRow>
              ))}
            </tbody>
          </table>
          <div style={{ padding:'10px 20px', fontSize:12, color:'#a8957f', borderTop:'1px solid #f5eee4' }}>
            Kliko emrin për të parë produktet e shitura
          </div>
        </div>
        <div style={{ ...card, padding:'22px 24px' }}>
          <div style={{ fontSize:14, fontWeight:700, color:'#2b1d14', marginBottom:16 }}>{t.topProducts||'Top Products'}</div>
          <PieChart data={products} />
        </div>
      </div>

      {/* Selected employee products */}
      {selEmp && (
        <div style={{ ...card, overflow:'hidden', border:'2px solid #2b1d14' }}>
          <div style={{ padding:'16px 20px', borderBottom:'1px solid #f5eee4', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:32, height:32, borderRadius:8, background:avatarColor(selEmp.avatar_color), display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:800, color:'#fff' }}>
                {selEmp.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}
              </div>
              <span style={{ fontSize:14, fontWeight:700, color:'#2b1d14' }}>Produktet e Shitura — {selEmp.name}</span>
            </div>
            <button className="touch" onClick={() => setSelEmp(null)} style={{ width:28, height:28, borderRadius:8, background:'#f5eee4', border:'none', cursor:'pointer', fontSize:14, color:'#7a6553', display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
          </div>
          {!empProducts.length ? (
            <div style={{ padding:28, textAlign:'center', color:'#a8957f', fontSize:14 }}>Asnjë shitje në këtë periudhë</div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <THead cols={['Produkti','Sasia e Shitur','Porosi','Të Ardhura']} />
              <tbody>
                {empProducts.map(p => (
                  <TRow key={p.name}>
                    <td style={{ padding:'12px 20px', fontSize:14, fontWeight:600, color:'#2b1d14' }}>{p.name}</td>
                    <td style={{ padding:'12px 20px', fontSize:14, color:'#7a6553' }}>{p.qty}</td>
                    <td style={{ padding:'12px 20px', fontSize:14, color:'#7a6553' }}>{p.order_count}</td>
                    <td style={{ padding:'12px 20px', fontSize:14, fontWeight:700, color:'#2b1d14' }}>€{Number(p.revenue).toFixed(2)}</td>
                  </TRow>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* All orders */}
      <div style={{ ...card, overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid #f5eee4', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <span style={{ fontSize:14, fontWeight:700, color:'#2b1d14' }}>{t.allOrders||'All Orders'} ({orders.length})</span>
          <span style={{ fontSize:13, color:'#a8957f' }}>{t.totalRevenue||'Total:'} €{Number(stats.total_revenue).toFixed(2)}</span>
        </div>
        {!orders.length ? (
          <div style={{ padding:28, textAlign:'center', color:'#a8957f', fontSize:14 }}>{t.noOrdersPeriod||'No orders'}</div>
        ) : (
          <div style={{ maxHeight:320, overflowY:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <THead cols={[t.time||'Time', t.tableCol||'Table', t.waiterCol||'Waiter', t.totalCol||'Total']} />
              <tbody>
                {orders.map(o => (
                  <TRow key={o.id}>
                    <td style={{ padding:'12px 20px', fontSize:12, color:'#a8957f', fontFamily:'monospace' }}>
                      {new Date(o.created_at).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}
                    </td>
                    <td style={{ padding:'12px 20px', fontSize:14, fontWeight:600, color:'#2b1d14' }}>{o.table_name||(o.is_togo?t.toGoLabel||'To Go':'—')}</td>
                    <td style={{ padding:'12px 20px', fontSize:14, color:'#7a6553' }}>{o.waiter_name||'—'}</td>
                    <td style={{ padding:'12px 20px', fontSize:15, fontWeight:700, color:'#2b1d14' }}>€{Number(o.total).toFixed(2)}</td>
                  </TRow>
                ))}
              </tbody>
            </table>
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
    <div style={{ padding:'28px 32px' }}>
      <SectionHeader title={t.happyHourTab||'Happy Hour'} action={!showForm && <Btn onClick={() => setShowForm(true)}>{t.addHappyHour||'+ Add'}</Btn>} />
      {showForm && (
        <div style={{ ...card, padding:26, marginBottom:20 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'#2b1d14', marginBottom:20 }}>{t.newHappyHour||'New Happy Hour'}</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <div><span style={lbl}>{t.hhName||'Name'}</span><input style={inp} value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
            <div><span style={lbl}>{t.hhDiscount||'Discount %'}</span><input style={inp} type="number" value={form.discount} onChange={e=>setForm(f=>({...f,discount:e.target.value}))} /></div>
            <div><span style={lbl}>{t.hhStart||'Start'}</span><input style={inp} type="time" value={form.start_time} onChange={e=>setForm(f=>({...f,start_time:e.target.value}))} /></div>
            <div><span style={lbl}>{t.hhEnd||'End'}</span><input style={inp} type="time" value={form.end_time} onChange={e=>setForm(f=>({...f,end_time:e.target.value}))} /></div>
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
                  }} style={{ width:48, height:48, borderRadius:10, border:`1px solid ${active?'#2b1d14':'#ece1d1'}`, cursor:'pointer', background:active?'#2b1d14':'#fff', color:active?'#fff':'#7a6553', fontSize:12, fontWeight:600, fontFamily:'inherit' }}>
                    {DAY_NAMES[d]}
                  </button>
                )
              })}
            </div>
          </div>
          <div style={{ display:'flex', gap:12, marginTop:20 }}>
            <Btn onClick={handleAdd}>{t.hhSave||'Save'}</Btn>
            <Btn variant="secondary" onClick={() => setShowForm(false)}>{t.cancel||'Cancel'}</Btn>
          </div>
        </div>
      )}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))', gap:14 }}>
        {!hours.length ? (
          <div style={{ gridColumn:'1/-1', ...card, padding:40, textAlign:'center', color:'#a8957f', fontSize:15 }}>{t.noHappyHours||'No happy hours'}</div>
        ) : hours.map(h => {
          const now=new Date(), time=now.toTimeString().slice(0,5), day=now.getDay()||7
          const isActive = h.active && h.days.split(',').map(Number).includes(day) && time>=h.start_time && time<=h.end_time
          return (
            <div key={h.id} style={{ ...card, padding:20, background:isActive?'#fdf8ec':'#fff' }}>
              {isActive && <div style={{ display:'inline-block', fontSize:10, fontWeight:700, color:'#a9731b', background:'#fbf0d6', border:'1px solid #f0dca8', borderRadius:6, padding:'3px 8px', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:10 }}>{t.hhActiveNow||'Active Now'}</div>}
              <div style={{ fontSize:17, fontWeight:700, color:'#2b1d14', marginBottom:4 }}>{h.name}</div>
              <div className="display" style={{ fontSize:32, fontWeight:600, color:'#2b1d14', marginBottom:10 }}>-{h.discount}%</div>
              <div style={{ fontSize:13, color:'#7a6553', marginBottom:4 }}>{h.start_time} – {h.end_time}</div>
              <div style={{ fontSize:12, color:'#a8957f', marginBottom:18 }}>{h.days.split(',').map(d=>DAY_NAMES[Number(d)]).join(', ')}</div>
              <div style={{ display:'flex', gap:8 }}>
                <button className="touch" onClick={async()=>{ await api('toggleHappyHour',h.id,!h.active); load() }} style={{ flex:1, padding:'11px', borderRadius:10, cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight:600, border:'1px solid #ece1d1', background:h.active?'#fcf1ec':'#f0f5ec', color:h.active?'#c2532f':'#4f7d47' }}>
                  {h.active?(t.hhDisable||'Disable'):(t.hhEnable||'Enable')}
                </button>
                <button className="touch" onClick={async()=>{ if(window.confirm(t.hhDeleteConfirm||'Delete?')){ await api('deleteHappyHour',h.id); load() } }} style={{ padding:'11px 16px', borderRadius:10, border:'1px solid #f2d0c3', background:'#fff', color:'#c2532f', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:'inherit' }}>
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
    <div style={{ padding:'28px 32px' }}>
      <SectionHeader title={t.variantsTab||'Variants'} />
      <div style={{ ...card, padding:24, marginBottom:20 }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr auto', gap:14, alignItems:'flex-end' }}>
          <div><span style={lbl}>{t.selectProduct||'Product'}</span><select style={inp} value={selProd?.id||''} onChange={e=>setSelProd(products.find(p=>p.id===Number(e.target.value)))}><option value="">{t.selectProduct||'Select...'}</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div><span style={lbl}>{t.variantName||'Variant Name'}</span><input style={inp} value={form.name} placeholder={t.variantExample||'e.g. Double, Large'} onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
          <div><span style={lbl}>{t.priceDiff||'Price Diff (€)'}</span><input style={inp} type="number" step="0.10" value={form.price_diff} placeholder="0.00" onChange={e=>setForm(f=>({...f,price_diff:e.target.value}))} /></div>
          <Btn onClick={handleAdd} style={{ whiteSpace:'nowrap' }}>{t.addVariantBtn||'Add'}</Btn>
        </div>
      </div>
      {!Object.keys(grouped).length ? (
        <div style={{ ...card, padding:40, textAlign:'center', color:'#a8957f', fontSize:15 }}>{t.noVariants||'No variants yet.'}</div>
      ) : Object.entries(grouped).map(([productName,vars]) => (
        <div key={productName} style={{ ...card, overflow:'hidden', marginBottom:12 }}>
          <div style={{ padding:'14px 20px', borderBottom:'1px solid #f5eee4', fontSize:14, fontWeight:700, color:'#2b1d14' }}>{productName}</div>
          <div style={{ padding:14, display:'flex', gap:8, flexWrap:'wrap' }}>
            {vars.map(v => (
              <div key={v.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 16px', background:'#fbf7f1', borderRadius:10, border:'1px solid #ece1d1' }}>
                <span style={{ fontSize:14, fontWeight:600, color:'#2b1d14' }}>{v.name}</span>
                {v.price_diff!==0 && <span style={{ fontSize:12, color:v.price_diff>0?'#4f7d47':'#c2532f', fontWeight:600 }}>{v.price_diff>0?'+':''}€{Number(v.price_diff).toFixed(2)}</span>}
                <button className="touch" onClick={async()=>{ await api('deleteVariant',v.id); api('getAllVariants').then(vv=>vv&&setVariants(vv)) }} style={{ width:24, height:24, borderRadius:'50%', background:'#fcf1ec', border:'1px solid #f2d0c3', color:'#c2532f', cursor:'pointer', fontSize:14, display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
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
    <div style={{ padding:'28px 32px' }}>
      <SectionHeader title="Blerjet — Fatura Stoku" action={!showForm && <Btn onClick={() => setShowForm(true)}>+ Faturë e Re</Btn>} />

      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14, marginBottom:24 }}>
        {[
          { label:'Fatura (30 ditë)',    value:summary.total_invoices                               },
          { label:'Shpenzuar (30 ditë)', value:`€${Number(summary.total_spent||0).toFixed(2)}`      },
          { label:'Furnitorë',           value:summary.total_suppliers                              },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding:'20px 24px' }}>
            <div style={{ fontSize:11, fontWeight:700, color:'#a8957f', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:10 }}>{s.label}</div>
            <div className="display" style={{ fontSize:34, fontWeight:600, color:'#2b1d14' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {showForm && (
        <div style={{ ...card, padding:26, marginBottom:24 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'#2b1d14', marginBottom:20 }}>Faturë e Re Blerje</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:16, marginBottom:20 }}>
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
                    <div style={{ ...inp, color:'#7a6553', display:'flex', alignItems:'center' }}>€{Number(item.total||0).toFixed(2)}</div>
                  </div>
                  <div style={{ paddingBottom:2 }}>
                    {index===0 && <span style={{ ...lbl, opacity:0 }}>X</span>}
                    {form.items.length > 1 && (
                      <button className="touch" onClick={() => removeItem(index)} style={{ width:42, height:50, background:'#fcf1ec', border:'1px solid #f2d0c3', borderRadius:10, color:'#c2532f', cursor:'pointer', fontSize:18, display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <button className="touch" onClick={addItem} style={{ marginTop:10, padding:'10px 18px', background:'#fbf7f1', border:'1px dashed #ece1d1', borderRadius:10, color:'#7a6553', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:'inherit' }}>
              + Shto produkt tjetër
            </button>
          </div>
          <div style={{ display:'flex', justifyContent:'flex-end', alignItems:'center', gap:16, padding:'14px 0', borderTop:'1px solid #f5eee4', marginBottom:16 }}>
            <span style={{ fontSize:14, color:'#a8957f', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.08em' }}>Total</span>
            <span className="display" style={{ fontSize:30, fontWeight:600, color:'#2b1d14' }}>€{formTotal.toFixed(2)}</span>
          </div>
          <div style={{ display:'flex', gap:12 }}>
            <Btn onClick={handleSubmit}>Ruaj Faturën</Btn>
            <Btn variant="secondary" onClick={() => setShowForm(false)}>Anulo</Btn>
          </div>
        </div>
      )}

      <div style={{ ...card, overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid #f5eee4', fontSize:14, fontWeight:700, color:'#2b1d14' }}>Faturat e Blerjes</div>
        {!invoices.length ? (
          <div style={{ padding:40, textAlign:'center', color:'#a8957f', fontSize:15 }}>Asnjë faturë blerje ende</div>
        ) : (
          <table style={{ width:'100%', borderCollapse:'collapse' }}>
            <THead cols={['Data','Furnitori','Artikuj','Total','Shënim','']} />
            <tbody>
              {invoices.map(inv => (
                <TRow key={inv.id}>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#a8957f', fontFamily:'monospace' }}>{inv.date}</td>
                  <td style={{ padding:'14px 20px', fontSize:15, fontWeight:600, color:'#2b1d14' }}>{inv.supplier}</td>
                  <td style={{ padding:'14px 20px', fontSize:14, color:'#7a6553' }}>{inv.item_count} produkt{inv.item_count!==1?'e':''}</td>
                  <td style={{ padding:'14px 20px', fontSize:15, fontWeight:700, color:'#2b1d14' }}>€{Number(inv.total).toFixed(2)}</td>
                  <td style={{ padding:'14px 20px', fontSize:13, color:'#a8957f' }}>{inv.note||'—'}</td>
                  <td style={{ padding:'14px 20px' }}>
                    <div style={{ display:'flex', gap:8 }}>
                      <Btn variant="secondary" onClick={() => loadView(inv.id)} style={{ padding:'8px 14px', fontSize:13 }}>Shiko</Btn>
                      <Btn variant="danger" onClick={async()=>{ if(window.confirm('Fshi faturën? Stoku do të kthehet.')){ await api('deletePurchase',inv.id); load() } }} style={{ padding:'8px 14px', fontSize:13 }}>Fshi</Btn>
                    </div>
                  </td>
                </TRow>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {viewData && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', backdropFilter:'blur(8px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
          <div style={{ background:'#fff', borderRadius:20, padding:'28px 26px', width:'100%', maxWidth:600, boxShadow:'0 32px 64px rgba(0,0,0,0.3)', maxHeight:'85vh', overflowY:'auto' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:20 }}>
              <div>
                <div style={{ fontSize:18, fontWeight:800, color:'#2b1d14', marginBottom:4 }}>Faturë Blerje — {viewData.supplier}</div>
                <div style={{ fontSize:13, color:'#a8957f' }}>{viewData.date}{viewData.note?` · ${viewData.note}`:''}</div>
              </div>
              <button className="touch" onClick={() => setViewData(null)} style={{ width:32, height:32, borderRadius:8, background:'#f5eee4', border:'none', cursor:'pointer', fontSize:16, color:'#7a6553', display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
            </div>
            <table style={{ width:'100%', borderCollapse:'collapse', marginBottom:20 }}>
              <THead cols={['Produkti','Sasia','Njësia','Çmimi/Njësi','Total']} />
              <tbody>
                {viewData.items?.map((item,i) => (
                  <TRow key={i}>
                    <td style={{ padding:'12px 16px', fontSize:14, fontWeight:600, color:'#2b1d14' }}>{item.product_name}</td>
                    <td style={{ padding:'12px 16px', fontSize:14, color:'#7a6553' }}>{item.quantity}</td>
                    <td style={{ padding:'12px 16px', fontSize:14, color:'#7a6553' }}>{item.unit}</td>
                    <td style={{ padding:'12px 16px', fontSize:14, color:'#7a6553' }}>€{Number(item.unit_price).toFixed(2)}</td>
                    <td style={{ padding:'12px 16px', fontSize:14, fontWeight:700, color:'#2b1d14' }}>€{Number(item.total).toFixed(2)}</td>
                  </TRow>
                ))}
              </tbody>
            </table>
            <div style={{ display:'flex', justifyContent:'flex-end', padding:'14px 0', borderTop:'2px solid #2b1d14' }}>
              <div style={{ display:'flex', gap:16, alignItems:'center' }}>
                <span style={{ fontSize:14, color:'#a8957f', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.08em' }}>Total</span>
                <span className="display" style={{ fontSize:28, fontWeight:600, color:'#2b1d14' }}>€{Number(viewData.total).toFixed(2)}</span>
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
    <div style={{ padding:'28px 32px' }}>
      <SectionHeader title={t.settings||'Settings'} />
      <div style={{ maxWidth:580, display:'flex', flexDirection:'column', gap:14 }}>
        <div style={{ ...card, padding:26 }}>
          <div style={{ fontSize:15, fontWeight:700, color:'#2b1d14', marginBottom:22 }}>{t.cafeConfig||'Café Configuration'}</div>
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
          <div style={{ marginTop:22, paddingTop:20, borderTop:'1px solid #f5eee4' }}>
            <Btn onClick={handleSave} style={{ padding:'14px 32px', fontSize:15, background:saved?'#4f7d47':'#2b1d14' }}>
              {saved?(t.saved||'Saved!'):(t.saveConfig||'Save Configuration')}
            </Btn>
          </div>
        </div>
        {hasBluetooth() && <TabletPrinterCard form={form} setForm={setForm} t={t} />}
        {getMode() !== 'local' && (
        <div style={{ ...card, padding:26 }}>
          <div style={{ fontSize:15, fontWeight:700, color:'#2b1d14', marginBottom:22 }}>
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
                <div style={{ fontSize:12, color:'#a9442a', marginTop:6 }}>Nuk u gjet asnjë printer. Instaloni driver-in e printerit në Windows.</div>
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
          <div style={{ marginTop:22, paddingTop:20, borderTop:'1px solid #f5eee4', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
            <Btn onClick={handleTestPrint} style={{ padding:'14px 32px', fontSize:15, background:'#9a5b2a' }}>
              Printo test
            </Btn>
            {testMsg && (
              <span style={{ fontSize:13, fontWeight:600, color: testMsg.ok===null ? '#7a6553' : testMsg.ok ? '#4f7d47' : '#a9442a' }}>{testMsg.text}</span>
            )}
          </div>
        </div>
        )}
        {server && (
          <div style={{ ...card, padding:26 }}>
            <div style={{ fontSize:15, fontWeight:700, color:'#2b1d14', marginBottom:10 }}>📱 {t.tabletsTitle||'Tablets'}</div>
            {server.running ? (
              <>
                <div style={{ fontSize:13, color:'#7a6553', marginBottom:18, lineHeight:1.6 }}>
                  {t.tabletsDesc||'Android tablets on the same WiFi can connect to this computer. On the tablet choose “Connect to the computer” and enter:'}
                </div>
                <div style={{ display:'flex', gap:14, flexWrap:'wrap' }}>
                  <div style={{ flex:1, minWidth:200 }}>
                    <span style={lbl}>{t.tabletsAddress||'Address'}</span>
                    {(server.addresses.length ? server.addresses : ['—']).map(a => (
                      <div key={a} style={{ fontSize:20, fontWeight:800, color:'#2b1d14', fontFamily:'"DM Mono",monospace' }}>{a}</div>
                    ))}
                  </div>
                  <div style={{ flex:1, minWidth:160 }}>
                    <span style={lbl}>{t.tabletsCode||'Connection code'}</span>
                    <div style={{ fontSize:24, fontWeight:800, color:'#9a5b2a', letterSpacing:'0.2em', fontFamily:'"DM Mono",monospace' }}>{server.code}</div>
                  </div>
                </div>
                <div style={{ marginTop:18, paddingTop:16, borderTop:'1px solid #f5eee4', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
                  <Btn onClick={handleNewCode} style={{ padding:'10px 20px', fontSize:13, background:'#7a6553' }}>{t.tabletsNewCode||'New code'}</Btn>
                  <span style={{ fontSize:12, color:'#a8957f' }}>{t.tabletsFirewall||'If a tablet cannot connect, allow CaféPOS in Windows Firewall (private network).'}</span>
                </div>
              </>
            ) : (
              <div style={{ fontSize:13, color:'#a9442a' }}>{t.tabletsOff||'The tablet server is not running (port 3939 may be in use).'}</div>
            )}
          </div>
        )}
        {getMode() === 'electron' && <BackupCard />}
        <div style={{ ...card, padding:'16px 20px', background:'#f0f5ec', border:'1px solid #d3e4cb' }}>
          <div style={{ fontSize:14, color:'#4f7d47', fontWeight:600 }}>{t.dbConnected||'Database connected · Fully offline'}</div>
        </div>
        <div style={{ ...card, padding:'14px 20px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <span style={{ fontSize:14, color:'#a8957f' }}>CaféPOS</span>
          <span style={{ fontSize:14, color:'#a8957f', fontWeight:600 }}>v{version}</span>
        </div>
      </div>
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
      <div style={{ fontSize:15, fontWeight:700, color:'#2b1d14', marginBottom:8 }}>💾 Backup i të dhënave</div>
      <div style={{ fontSize:12, color:'#7a6553', marginBottom:18, lineHeight:1.6 }}>
        Programi ruan vetë një kopje të databazës kur hapet, çdo orë (nëse ka ndryshime) dhe kur mbyllet. Mbahen të gjitha kopjet e 3 ditëve të fundit dhe një kopje për çdo ditë deri në 2 muaj.
        Për siguri më të madhe zgjidhni edhe një dosje në USB ose në Google Drive / OneDrive, që kopjet të mos jenë vetëm në këtë kompjuter.
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
        <div>
          <span style={lbl}>Kopja e fundit</span>
          <div style={{ fontSize:15, fontWeight:700, color: info.lastBackup ? '#2b1d14' : '#a9442a' }}>
            {info.lastBackup ? fmtTime(info.lastBackup) : 'Ende asnjë kopje'}
          </div>
        </div>

        <div>
          <span style={lbl}>Dosja shtesë (USB / Google Drive / OneDrive)</span>
          {info.folder ? (
            <div style={{ display:'flex', gap:10, alignItems:'center', flexWrap:'wrap' }}>
              <div style={{ flex:1, minWidth:200, fontSize:13, fontFamily:'"DM Mono",monospace', color:'#2b1d14', wordBreak:'break-all' }}>{info.folder}</div>
              <Btn variant="secondary" onClick={() => api('openBackupFolder', 'extra')} style={{ padding:'8px 14px', fontSize:12 }}>Hap</Btn>
              <Btn variant="secondary" onClick={chooseFolder} style={{ padding:'8px 14px', fontSize:12 }}>Ndrysho</Btn>
              <Btn variant="secondary" onClick={clearFolder} style={{ padding:'8px 14px', fontSize:12 }}>Hiq</Btn>
            </div>
          ) : (
            <Btn variant="secondary" onClick={chooseFolder} style={{ padding:'10px 18px', fontSize:13 }}>Zgjidh dosjen…</Btn>
          )}
          {info.folder && info.lastExtraError && (
            <div style={{ fontSize:12, color:'#a9442a', marginTop:6 }}>Kopja e fundit nuk u ruajt në këtë dosje (ndoshta USB nuk është futur): {info.lastExtraError}</div>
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

      <div style={{ marginTop:22, paddingTop:20, borderTop:'1px solid #f5eee4', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
        <Btn onClick={doNow} style={{ padding:'12px 24px', fontSize:14, opacity: busy ? 0.6 : 1 }}>Ruaj kopje tani</Btn>
        <Btn variant="secondary" onClick={() => api('openBackupFolder', 'local')} style={{ padding:'12px 18px', fontSize:13 }}>Hap dosjen e kopjeve</Btn>
        {msg && <span style={{ fontSize:13, fontWeight:600, color: msg.ok===null ? '#7a6553' : msg.ok ? '#4f7d47' : '#a9442a' }}>{msg.text}</span>}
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
      const r = await printBluetooth(cfg.address, { ...TEST_RECEIPT, datetime: new Date().toLocaleString() }, form)
      setMsg({ ok:true, text:`U printua në: ${r?.printer || cfg.name}` })
    } catch(e) { setMsg({ ok:false, text: e?.message || String(e) }) }
    finally { setBusy(false) }
  }

  const useBt = isLocal || cfg.target === 'bluetooth'
  return (
    <div style={{ ...card, padding:26 }}>
      <div style={{ fontSize:15, fontWeight:700, color:'#2b1d14', marginBottom:8 }}>🖨️ Printeri i tabletit (Bluetooth)</div>
      <div style={{ fontSize:12, color:'#7a6553', marginBottom:18, lineHeight:1.6 }}>
        Ky cilësim vlen vetëm për këtë tablet. Printeri duhet të çiftohet më parë te Cilësimet e tabletit → Bluetooth.
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
        {!isLocal && (
          <div>
            <span style={lbl}>Kuponët e këtij tableti printohen në</span>
            <select style={inp} value={cfg.target || 'pc'} onChange={e => update({ target: e.target.value })}>
              <option value="pc">Printerin e kompjuterit (PC)</option>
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
        <div style={{ marginTop:22, paddingTop:20, borderTop:'1px solid #f5eee4', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap' }}>
          <Btn onClick={test} style={{ padding:'14px 32px', fontSize:15, background:'#9a5b2a', opacity: busy ? 0.6 : 1 }}>Printo test</Btn>
          {msg && <span style={{ fontSize:13, fontWeight:600, color: msg.ok===null ? '#7a6553' : msg.ok ? '#4f7d47' : '#a9442a' }}>{msg.text}</span>}
        </div>
      )}
    </div>
  )
}
