import { useState, useEffect, useRef } from 'react'
import { avatarColor } from '../theme'
import { usePhone } from '../platform/fit'
import { useLang } from '../lang/LangContext'

const CATS_KEYS = ['all','coffee','drinks','food','alcohol','desserts']

const DEMO_PRODUCTS = [
  { id:1,  name:'Espresso',    category:'coffee',   price:1.50 },
  { id:2,  name:'Cappuccino',  category:'coffee',   price:2.20 },
  { id:3,  name:'Americano',   category:'coffee',   price:2.00 },
  { id:4,  name:'Flat White',  category:'coffee',   price:2.50 },
  { id:5,  name:'Latte',       category:'coffee',   price:2.50 },
  { id:6,  name:'Water',       category:'drinks',   price:1.00 },
  { id:7,  name:'Coke',        category:'drinks',   price:2.00 },
  { id:8,  name:'Orange Juice',category:'drinks',   price:2.50 },
  { id:9,  name:'Croissant',   category:'food',     price:1.80 },
  { id:10, name:'Panini',      category:'food',     price:4.50 },
  { id:11, name:'Lager',       category:'alcohol',  price:3.50 },
  { id:12, name:'Wine',        category:'alcohol',  price:5.00 },
  { id:13, name:'Tiramisu',    category:'desserts', price:3.50 },
]

const DEMO_TABLES = [
  { id:1, name:'Table 1' }, { id:2, name:'Table 2' },
  { id:3, name:'Table 3' }, { id:4, name:'Table 4' },
  { id:5, name:'Table 5' }, { id:6, name:'Table 6' },
  { id:7, name:'Table 7' }, { id:8, name:'Table 8' },
  { id:9, name:'Bar'     }, { id:10,name:'Terrace' },
]


// Ngjyra e vogël për çdo kategori (shiriti mbi kartën e produktit)
const CAT_COLOR = { coffee:'#9a5b2a', drinks:'#3f7f84', food:'#4f7d47', alcohol:'#8e3b46', desserts:'#b4566e' }

export default function WaiterScreen({ user, onLogout }) {
  const t = useLang()
  // Telefoni: menyja poshtë, porosia hapet si faqe më vete (shih showCart)
  const phone = usePhone()
  const [showCart, setShowCart] = useState(false)

  const [products,       setProducts]       = useState([])
  const [tables,         setTables]         = useState([])
  const [selectedTable,  setSelectedTable]  = useState(null)
  const [orders,         setOrders]         = useState({})
  const [tableInfo,      setTableInfo]      = useState({})
  const [cat,            setCat]            = useState('all')
  const [isToGo,         setIsToGo]         = useState(false)
  const [screen,         setScreen]         = useState('tables')
  useEffect(() => { if (screen !== 'order') setShowCart(false) }, [screen])
  const [happyHours,     setHappyHours]     = useState([])

  // Wallet / shift start
  const [wallet,            setWallet]            = useState({ starting_cash:0, cash_collected:0, current_wallet:0, total_orders:0, total_revenue:0, total_discounts:0 })
  const [showStartingCash,  setShowStartingCash]  = useState(false)
  const [startingCashInput, setStartingCashInput] = useState('')
  const [dayAlreadyClosed,  setDayAlreadyClosed]  = useState(false)
  const [showCloseDay,      setShowCloseDay]      = useState(false)
  const [closeDayDone,      setCloseDayDone]      = useState(false)
  const [closeDayStats,     setCloseDayStats]     = useState(null)
  const [showReopen,        setShowReopen]        = useState(false)
  const [reopenPin,         setReopenPin]         = useState('')
  const [reopenError,       setReopenError]       = useState('')

  // Modals
  const [showBill,       setShowBill]       = useState(false)
  const [printError,     setPrintError]     = useState('')
  const [showPayReceipt, setShowPayReceipt] = useState(false)
  const [showDiscount,   setShowDiscount]   = useState(false)
  const [showCash,       setShowCash]       = useState(false)
  const [showSplit,      setShowSplit]      = useState(false)
  const [showMerge,      setShowMerge]      = useState(false)
  const [showNote,       setShowNote]       = useState(null)
  const [showVariants,   setShowVariants]   = useState(null)

  // Order state
  const [discount,       setDiscount]       = useState(0)
  const [discountType,   setDiscountType]   = useState('percent')
  const [discountInput,  setDiscountInput]  = useState('')
  const [cashGiven,      setCashGiven]      = useState('')
  const [splitCount,     setSplitCount]     = useState(1)
  const [noteText,       setNoteText]       = useState('')
  const [variants,       setVariants]       = useState([])
  const [cafeName,       setCafeName]       = useState('CaféPOS')
  const [cafeFooter,     setCafeFooter]     = useState('Faleminderit për vizitën tuaj!')

  const initials    = user.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()
  const selectedRef = useRef(null)

  useEffect(() => { selectedRef.current = selectedTable }, [selectedTable])

  const CATS = CATS_KEYS.map(k => ({ key:k, label: t[k] || k }))

  function parseActive(active) {
    if (!active) return { orderItems:{}, info:{} }
    const orderItems = {}, info = {}
    Object.entries(active).forEach(([tableId, data]) => {
      const id = String(tableId)
      if (Array.isArray(data)) {
        orderItems[id] = data
        info[id] = { total:data.reduce((s,i)=>s+Number(i.price)*Number(i.qty),0), waiter:user.name }
      } else if (data && typeof data === 'object') {
        orderItems[id] = data.items || []
        info[id] = { total:Number(data.total)||0, waiter:data.waiter_name||user.name }
      }
    })
    return { orderItems, info }
  }

  async function refreshWallet() {
    try {
      if (!window.electronAPI) return
      const w = await window.electronAPI.getWallet(user.id)
      if (w) setWallet(w)
    } catch(e) {}
  }

  useEffect(() => {
    async function init() {
      try {
        if (!window.electronAPI) {
          setShowStartingCash(true)
          return
        }
        // Load settings
        const s = await window.electronAPI.getSettings().catch(()=>({}))
        if (s?.cafe_name) setCafeName(s.cafe_name)
        if (s?.footer)    setCafeFooter(s.footer)

        const closed = await window.electronAPI.checkDayClosing(user.id)
        if (closed) {
          setDayAlreadyClosed(true)
          setWallet({
            starting_cash:   closed.starting_cash,
            cash_collected:  Math.max(0, Number(closed.total_revenue)),
            current_wallet:  closed.starting_cash + Math.max(0, Number(closed.total_revenue)),
            total_orders:    closed.total_orders,
            total_revenue:   closed.total_revenue,
            total_discounts: closed.total_discounts,
          })
          return
        }
        const started = await window.electronAPI.checkShiftStart(user.id)
        if (started) {
          refreshWallet()
        } else {
          setShowStartingCash(true)
        }
      } catch(e) {
        setShowStartingCash(true)
      }
    }
    init()
  }, [])

  useEffect(() => {
    async function load() {
      try {
        if (window.electronAPI) {
          const [prods, tbls, active, hh] = await Promise.all([
            window.electronAPI.getProducts(),
            window.electronAPI.getTables(),
            window.electronAPI.getActiveOrders(),
            window.electronAPI.getActiveHappyHour(),
          ])
          setProducts(prods && prods.length ? prods : DEMO_PRODUCTS)
          setTables(tbls   && tbls.length   ? tbls   : DEMO_TABLES)
          setHappyHours(hh || [])
          if (active) {
            const { orderItems, info } = parseActive(active)
            setOrders(orderItems)
            setTableInfo(info)
          }
        } else {
          setProducts(DEMO_PRODUCTS)
          setTables(DEMO_TABLES)
        }
      } catch(e) {
        setProducts(DEMO_PRODUCTS)
        setTables(DEMO_TABLES)
      }
    }
    load()

    const tableInterval = setInterval(async () => {
      try {
        if (!window.electronAPI) return
        const [active, hh] = await Promise.all([
          window.electronAPI.getActiveOrders(),
          window.electronAPI.getActiveHappyHour(),
        ])
        if (active) {
          const { orderItems, info } = parseActive(active)
          setOrders(prev => {
            const sel = selectedRef.current
            if (sel) return { ...orderItems, [String(sel.id)]: prev[String(sel.id)] || orderItems[String(sel.id)] || [] }
            return orderItems
          })
          setTableInfo(info)
        }
        setHappyHours(hh || [])
      } catch(e) {}
    }, 3000)

    return () => clearInterval(tableInterval)
  }, [])

  async function confirmStartingCash() {
    const cash = parseFloat(startingCashInput) || 0
    try {
      if (window.electronAPI) {
        await window.electronAPI.setShiftStart(user.id, cash)
        await refreshWallet()
      } else {
        setWallet(w => ({ ...w, starting_cash: cash, current_wallet: cash }))
      }
    } catch(e) {}
    setShowStartingCash(false)
  }

  async function handleCloseDay() {
    try {
      if (!window.electronAPI) {
        setCloseDayStats({ ...wallet })
        setCloseDayDone(true)
        setShowCloseDay(false)
        return
      }
      const result = await window.electronAPI.closeDayShift(user.id)
      if (result.success) {
        setCloseDayStats(result.stats)
        setCloseDayDone(true)
        setShowCloseDay(false)
      } else if (result.reason === 'already_closed') {
        alert('Turni është mbyllur tashmë sot.')
        setShowCloseDay(false)
      }
    } catch(e) {}
  }

  // Derived
  const happyDiscount = happyHours.length ? Math.max(...happyHours.map(h=>Number(h.discount))) : 0
  const currentOrder  = selectedTable ? (orders[String(selectedTable.id)] || []) : []
  const subtotal      = currentOrder.reduce((s,i) => s+Number(i.price)*Number(i.qty), 0)
  const discountAmt   = !discount ? 0 : discountType==='percent' ? subtotal*(discount/100) : Math.min(discount,subtotal)
  const happyAmt      = happyDiscount > 0 ? subtotal*(happyDiscount/100) : 0
  const totalDiscount = Math.max(discountAmt, happyAmt)
  const total         = Math.max(0, subtotal - totalDiscount)
  const itemCount     = currentOrder.reduce((s,i) => s+Number(i.qty), 0)
  const change        = cashGiven ? Math.max(0, Number(cashGiven)-total) : 0
  const splitAmount   = splitCount > 0 ? (total/splitCount).toFixed(2) : total.toFixed(2)
  const filtered      = cat==='all' ? products : products.filter(p=>p.category===cat)

  async function syncTable(tableId, items) {
    try {
      if (!window.electronAPI) return
      const tot = items.reduce((s,i)=>s+Number(i.price)*Number(i.qty), 0)
      await window.electronAPI.syncTableOrder({ tableId:Number(tableId), employeeId:user.id, items, total:tot })
      const id = String(tableId)
      if (items.length > 0) setTableInfo(prev => ({ ...prev, [id]:{ total:tot, waiter:user.name } }))
      else setTableInfo(prev => { const n={...prev}; delete n[id]; return n })
    } catch(e) {}
  }

  function selectTable(tbl) {
    if (dayAlreadyClosed) {
      const isOccupied = !!tableInfo[String(tbl.id)]
      if (!isOccupied) return
    }
    setSelectedTable(tbl)
    setScreen('order')
    setCat('all')
  }

  // ── Rihap ditën — kërkon PIN-in e administratorit ──
  async function handleReopenDay() {
    setReopenError('')
    try {
      const admin = await window.electronAPI.pinLogin(reopenPin)
      if (!admin || admin.role !== 'admin') {
        setReopenError('PIN i gabuar — duhet PIN-i i administratorit')
        setReopenPin('')
        return
      }
      const r = await window.electronAPI.reopenDay(user.id)
      if (!r?.success) { setReopenError(r?.error || 'Rihapja dështoi'); return }
      setDayAlreadyClosed(false)
      setShowReopen(false)
      setReopenPin('')
      const started = await window.electronAPI.checkShiftStart(user.id)
      if (started) refreshWallet()
      else setShowStartingCash(true)
    } catch(e) {
      setReopenError(e?.message || 'Rihapja dështoi')
    }
  }

  function backToTables() {
    setScreen('tables')
    setSelectedTable(null)
    setIsToGo(false)
    setDiscount(0)
    setDiscountInput('')
    setCashGiven('')
    setSplitCount(1)
  }

  function addProduct(p, variant=null) {
    if (!selectedTable || dayAlreadyClosed) return
    const id    = String(selectedTable.id)
    const prev  = orders[id] || []
    const key   = p.id + (variant ? `_${variant.name}` : '')
    const price = variant ? Number(p.price)+Number(variant.price_diff) : Number(p.price)
    const ex    = prev.find(x => x._key===key)
    const updated = ex
      ? prev.map(x => x._key===key ? { ...x, qty:Number(x.qty)+1 } : x)
      : [...prev, { ...p, _key:key, price, qty:1, note:'', variant:variant?.name||'' }]
    setOrders(o => ({ ...o, [id]:updated }))
    syncTable(selectedTable.id, updated)
    setShowVariants(null)
  }

  function changeQty(key, delta) {
    if (!selectedTable) return
    if (dayAlreadyClosed && delta > 0) return
    const tableId = String(selectedTable.id)
    const updated = (orders[tableId]||[])
      .map(x => x._key===key ? { ...x, qty:Number(x.qty)+delta } : x)
      .filter(x => Number(x.qty) > 0)
    setOrders(o => ({ ...o, [tableId]:updated }))
    syncTable(selectedTable.id, updated)
  }

  function setItemNote(key, note) {
    if (!selectedTable) return
    const tableId = String(selectedTable.id)
    const updated = (orders[tableId]||[]).map(x => x._key===key ? { ...x, note } : x)
    setOrders(o => ({ ...o, [tableId]:updated }))
    syncTable(selectedTable.id, updated)
  }

  function mergeTable(targetTable) {
    if (!selectedTable || targetTable.id===selectedTable.id) return
    const sourceId = String(selectedTable.id)
    const targetId = String(targetTable.id)
    const merged   = [...(orders[targetId]||[])]
    ;(orders[sourceId]||[]).forEach(si => {
      const ex = merged.find(x => x._key===si._key)
      if (ex) ex.qty += si.qty
      else merged.push({ ...si })
    })
    setOrders(prev => ({ ...prev, [targetId]:merged, [sourceId]:[] }))
    syncTable(targetTable.id, merged)
    syncTable(selectedTable.id, [])
    setSelectedTable(targetTable)
    setShowMerge(false)
  }

  // ── PRINT BILL — dërgon direkt tek printer, tavolina vazhdon ──
  async function handlePrintBill() {
    if (!currentOrder.length) return

    const data = {
      cafeName:      cafeName,
      tableName:     isToGo ? 'ME VETE' : (selectedTable?.name || ''),
      waiterName:    user.name,
      datetime:      new Date().toLocaleString([],{
                       day:'2-digit', month:'2-digit', year:'numeric',
                       hour:'2-digit', minute:'2-digit'
                     }),
      items:         currentOrder,
      subtotal:      subtotal,
      totalDiscount: totalDiscount,
      total:         total,
      splitCount:    splitCount,
      splitAmount:   splitAmount,
      footer:        cafeFooter,
    }

    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.printReceipt(data)
        if (result?.success) {
          setPrintError('')
          setShowBill(false)
        } else {
          console.warn('Print failed:', result?.error)
          setPrintError(result?.error || 'Printimi dështoi')
          setShowBill(true)
        }
      } else {
        setPrintError('')
        setShowBill(true)
      }
    } catch(e) {
      console.error('Print error:', e)
      setPrintError(e?.message || 'Printimi dështoi')
      setShowBill(true)
    }
  }

  // ── PAY — closes table ──
  async function handlePay() {
    if (!currentOrder.length) return
    try {
      if (window.electronAPI) {
        await window.electronAPI.addOrder({
          table_id:     isToGo ? null : Number(selectedTable.id),
          employee_id:  user.id,
          total,
          is_togo:      isToGo,
          discount:     totalDiscount,
          discount_type:discountType,
          split_count:  splitCount,
          items: currentOrder.map(i => ({
            name:i.name, icon:'', qty:i.qty,
            price:i.price, product_id:i.id,
            note:i.note||'', variant:i.variant||''
          }))
        })
      }
      // Print receipt automatically on pay too
      const data = {
        cafeName:      cafeName,
        tableName:     isToGo ? 'ME VETE' : (selectedTable?.name || ''),
        waiterName:    user.name,
        datetime:      new Date().toLocaleString([],{
                         day:'2-digit', month:'2-digit', year:'numeric',
                         hour:'2-digit', minute:'2-digit'
                       }),
        items:         currentOrder,
        subtotal:      subtotal,
        totalDiscount: totalDiscount,
        total:         total,
        splitCount:    splitCount,
        splitAmount:   splitAmount,
        footer:        cafeFooter,
      }
      if (window.electronAPI) {
        window.electronAPI.printReceipt(data).catch(()=>{})
      }
      setShowPayReceipt(true)
    } catch(e) { setShowPayReceipt(true) }
  }

  function finishPay() {
    if (selectedTable) {
      const id = String(selectedTable.id)
      setOrders(prev => ({ ...prev, [id]:[] }))
      setTableInfo(prev => { const n={...prev}; delete n[id]; return n })
      if (!isToGo) syncTable(selectedTable.id, [])
    }
    setShowPayReceipt(false)
    setDiscount(0); setDiscountInput(''); setCashGiven(''); setSplitCount(1)
    refreshWallet()
    if (dayAlreadyClosed) {
      backToTables()
    } else {
      onLogout()
    }
  }

  async function handleProductTap(p) {
    if (!selectedTable || dayAlreadyClosed) return
    try {
      if (window.electronAPI) {
        const v = await window.electronAPI.getVariants(p.id)
        if (v && v.length > 0) { setVariants(v); setShowVariants(p) }
        else addProduct(p)
      } else addProduct(p)
    } catch(e) { addProduct(p) }
  }

  function ReceiptContent() {
    return (
      <div style={{ fontFamily:'"DM Mono","Courier New",monospace', fontSize:12, lineHeight:1.9 }}>
        <div style={{ textAlign:'center', marginBottom:16 }}>
          <div style={{ fontSize:18, fontWeight:900, letterSpacing:'-0.5px', textTransform:'uppercase' }}>{cafeName}</div>
          {isToGo && <div style={{ fontSize:12, fontWeight:700, color:'#c97a2c', marginTop:4 }}>{t.toGoOrder||'TO GO'}</div>}
        </div>
        <div style={{ borderTop:'1px dashed #ece1d1', borderBottom:'1px dashed #ece1d1', padding:'8px 0', margin:'0 0 14px', display:'flex', justifyContent:'space-between', fontSize:10, color:'#a8957f', textTransform:'uppercase', fontWeight:600 }}>
          <span>{new Date().toLocaleDateString()}</span>
          <span>{isToGo ? (t.toGo||'To Go') : selectedTable?.name}</span>
        </div>
        <div style={{ marginBottom:12, display:'flex', flexDirection:'column', gap:4 }}>
          {currentOrder.map((i,idx) => (
            <div key={idx}>
              <div style={{ display:'flex', justifyContent:'space-between', gap:8 }}>
                <span style={{ flex:1 }}>{i.qty}x {i.name}{i.variant?` (${i.variant})`:''}</span>
                <span style={{ fontWeight:700 }}>€{(Number(i.price)*Number(i.qty)).toFixed(2)}</span>
              </div>
              {i.note && <div style={{ fontSize:10, color:'#a8957f', fontStyle:'italic', paddingLeft:8 }}>{i.note}</div>}
            </div>
          ))}
        </div>
        {subtotal !== total && (
          <>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'#7a6553', marginBottom:3 }}>
              <span>{t.subtotal||'Subtotal'}</span><span>€{subtotal.toFixed(2)}</span>
            </div>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'#4f7d47', marginBottom:3 }}>
              <span>{t.discount||'Discount'}</span><span>-€{totalDiscount.toFixed(2)}</span>
            </div>
          </>
        )}
        <div style={{ borderTop:'2px solid #2b1d14', paddingTop:8, display:'flex', justifyContent:'space-between', fontSize:17, fontWeight:900 }}>
          <span>{(t.total||'Total').toUpperCase()}</span>
          <span>€{total.toFixed(2)}</span>
        </div>
        {splitCount > 1 && (
          <div style={{ textAlign:'center', marginTop:8, fontSize:12, color:'#7d5a8c', fontWeight:700 }}>
            {t.splitWays||'Split'} {splitCount} {t.ways||'ways'}: €{splitAmount} {t.each||'each'}
          </div>
        )}
        <div style={{ textAlign:'center', marginTop:14, fontSize:10, color:'#a8957f' }}>
          {user.name.split(' ')[0]} · {new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
        </div>
        <div style={{ textAlign:'center', marginTop:4, fontSize:10, color:'#a8957f', fontStyle:'italic' }}>
          {cafeFooter}
        </div>
      </div>
    )
  }

  return (
    <div style={{
      display:'flex', flexDirection: phone ? 'column-reverse' : 'row',
      height:'var(--app-h, 100vh)', overflow:'hidden',
      fontFamily:'var(--font-ui)', background:'#f5eee4',
      position:'relative'
    }}>
      <style>{`
        * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
        .touch { transition:all .1s; user-select:none; }
        .touch:active { transform:scale(0.96) !important; opacity:0.85; }
        ::-webkit-scrollbar { width:4px; }
        ::-webkit-scrollbar-thumb { background:#dccbb6; border-radius:4px; }
        @media print {
          * { display:none !important; }
          #thermal-receipt { display:block !important; }
          @page { width:58mm; margin:2mm; }
        }
      `}</style>

      {/* Hidden thermal receipt for printing */}
      <div id="thermal-receipt" style={{ display:'none' }}>
        <div style={{ fontFamily:'"Courier New",monospace', fontSize:11, width:'54mm', color:'#000' }}>
          <div style={{ textAlign:'center', fontWeight:'bold', fontSize:14, marginBottom:4 }}>{cafeName}</div>
          <div style={{ textAlign:'center', fontSize:10, marginBottom:2 }}>
            {isToGo ? 'ME VETE' : selectedTable?.name}
          </div>
          <div style={{ textAlign:'center', fontSize:10, marginBottom:6 }}>
            {new Date().toLocaleString([],{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}
          </div>
          <div style={{ textAlign:'center', fontSize:10, marginBottom:6 }}>{user.name}</div>
          <div style={{ borderTop:'1px dashed #000', margin:'4px 0' }}/>
          {currentOrder.map((i,idx) => (
            <div key={idx}>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:11 }}>
                <span style={{ flex:1 }}>{i.qty}x {i.name}{i.variant?` (${i.variant})`:''}</span>
                <span>€{(Number(i.price)*Number(i.qty)).toFixed(2)}</span>
              </div>
              {i.note && <div style={{ fontSize:10, paddingLeft:8, fontStyle:'italic' }}>* {i.note}</div>}
            </div>
          ))}
          <div style={{ borderTop:'1px dashed #000', margin:'4px 0' }}/>
          {totalDiscount > 0 && (
            <>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:10 }}>
                <span>Nëntotal</span><span>€{subtotal.toFixed(2)}</span>
              </div>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:10 }}>
                <span>Zbritje</span><span>-€{totalDiscount.toFixed(2)}</span>
              </div>
            </>
          )}
          <div style={{ display:'flex', justifyContent:'space-between', fontWeight:'bold', fontSize:14, margin:'4px 0' }}>
            <span>TOTAL</span><span>€{total.toFixed(2)}</span>
          </div>
          {splitCount > 1 && (
            <div style={{ textAlign:'center', fontSize:10, margin:'4px 0' }}>
              Ndarë {splitCount} — €{splitAmount} secili
            </div>
          )}
          <div style={{ borderTop:'1px dashed #000', margin:'4px 0' }}/>
          <div style={{ textAlign:'center', fontSize:10, marginTop:4 }}>{cafeFooter}</div>
          <div style={{ textAlign:'center', fontSize:10, marginTop:2, marginBottom:8 }}>* * *</div>
        </div>
      </div>

      {/* ── Sidebar ── */}
      <div style={phone
        ? { height:66, background:'#2b1d14', display:'flex', flexDirection:'row', alignItems:'center', justifyContent:'space-around', padding:'5px 6px', gap:4, flexShrink:0 }
        : { width:80, background:'#2b1d14', display:'flex', flexDirection:'column', alignItems:'center', padding:'16px 0', gap:8, flexShrink:0 }}>
        <div style={{ display: phone ? 'none' : 'flex', width:48, height:48, borderRadius:14, background:avatarColor(user.avatar_color), alignItems:'center', justifyContent:'center', fontSize:16, fontWeight:800, color:'#fff', marginBottom:8 }}>
          {initials}
        </div>

        <button className="touch" onClick={backToTables} style={{ width:56, height:56, borderRadius:14, border:'none', cursor:'pointer', background:screen==='tables'?'#9a5b2a':'rgba(255,255,255,0.08)', color:'#fff', fontSize:10, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em', fontFamily:'inherit', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:3 }}>
          <div style={{ fontSize:20, lineHeight:1 }}>▦</div>
          <div style={{ fontSize:8 }}>{t.tables||'Tables'}</div>
        </button>

        {selectedTable && (
          <button className="touch" onClick={() => { if (phone) { setScreen('order'); setShowCart(true) } }} style={{ width:56, height:56, borderRadius:14, border:'none', cursor:'pointer', background:screen==='order'?'#9a5b2a':'rgba(255,255,255,0.08)', color:'#fff', fontSize:10, fontWeight:700, fontFamily:'inherit', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:3 }}>
            <div style={{ fontSize:18, lineHeight:1 }}>≡</div>
            <div style={{ fontSize:8, textTransform:'uppercase' }}>{t.order||'Order'}</div>
          </button>
        )}

        {happyDiscount > 0 && (
          <div style={{ width:56, padding:'8px 4px', background:'rgba(201,122,44,0.2)', borderRadius:10, textAlign:'center' }}>
            <div style={{ fontSize:9, color:'#dc9a55', fontWeight:800, textTransform:'uppercase', letterSpacing:'0.04em' }}>{t.happyHour||'Happy'}</div>
            <div style={{ fontSize:13, color:'#dc9a55', fontWeight:900 }}>-{happyDiscount}%</div>
          </div>
        )}

        <div style={{ flex:1, display: phone ? 'none' : 'block' }}/>

        <div style={{ width:60, padding:'8px 4px', background:'rgba(34,197,94,0.12)', borderRadius:10, textAlign:'center' }}>
          <div style={{ fontSize:8, color:'#68995d', fontWeight:800, textTransform:'uppercase', letterSpacing:'0.04em', marginBottom:2 }}>Kuleta</div>
          <div style={{ fontSize:13, color:'#68995d', fontWeight:900 }}>€{wallet.current_wallet.toFixed(0)}</div>
        </div>

        <div style={{ display: phone ? 'none' : 'block', fontSize:9, color:'#5c4a3c', fontWeight:600, textTransform:'uppercase', textAlign:'center', padding:'0 4px', marginTop:4, marginBottom:4 }}>
          {user.name.split(' ')[0]}
        </div>

        {!dayAlreadyClosed && (
          <button className="touch" onClick={() => setShowCloseDay(true)} style={{ width:56, height:56, borderRadius:14, border:'none', cursor:'pointer', background:'rgba(245,158,11,0.15)', color:'#c98f24', fontSize:10, fontWeight:700, fontFamily:'inherit', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:3 }}>
            <div style={{ fontSize:16, lineHeight:1 }}>◼</div>
            <div style={{ fontSize:7, textTransform:'uppercase', letterSpacing:'0.04em', textAlign:'center', lineHeight:1.2 }}>Mbyll<br/>Ditën</div>
          </button>
        )}

        <button className="touch" onClick={onLogout} style={{ width:56, height:56, borderRadius:14, border:'none', cursor:'pointer', background:'rgba(194,83,47,0.15)', color:'#c2532f', fontSize:10, fontWeight:700, fontFamily:'inherit', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:3 }}>
          <div style={{ fontSize:18, lineHeight:1 }}>←</div>
          <div style={{ fontSize:8, textTransform:'uppercase' }}>{t.out||'Exit'}</div>
        </button>
      </div>

      {/* ── Main ── */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden', position:'relative' }}>

        {/* Top bar */}
        <div style={{ height:56, background:'#fff', borderBottom:'1px solid #ece1d1', display:'flex', alignItems:'center', padding: phone ? '0 10px' : '0 20px', justifyContent:'space-between', flexShrink:0, gap:8 }}>
          <div style={{ display:'flex', alignItems:'center', gap: phone ? 8 : 12, minWidth:0 }}>
            {screen==='order' && (
              <button className="touch" onClick={backToTables} style={{ background:'#f5eee4', border:'1px solid #ece1d1', borderRadius:10, color:'#7a6553', cursor:'pointer', padding: phone ? '8px 12px' : '8px 16px', fontSize:13, fontWeight:700, fontFamily:'inherit', flexShrink:0 }}>
                {phone ? '←' : (t.backToTables||'Back')}
              </button>
            )}
            <div className="display" style={{ fontSize: phone ? 17 : 19, fontWeight:600, color:'#2b1d14', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
              {screen==='tables' ? `${t.staffAccess?.split(' ')[0]||'Hello'}, ${user.name.split(' ')[0]}` : selectedTable?.name}
            </div>
            {isToGo && screen==='order' && (
              <span style={{ background:'#c97a2c', color:'#fff', fontSize:11, fontWeight:700, padding:'4px 12px', borderRadius:20 }}>TO GO</span>
            )}
            {happyDiscount > 0 && screen==='order' && (
              <span style={{ background:'#c97a2c', color:'#fff', fontSize:11, fontWeight:700, padding:'4px 12px', borderRadius:20 }}>
                {t.happyHour||'Happy Hour'} -{happyDiscount}%
              </span>
            )}
            {dayAlreadyClosed && (
              <span style={{ background:'#fbf0d6', border:'1px solid #f0dca8', color:'#a9731b', fontSize:11, fontWeight:700, padding:'4px 12px', borderRadius:20 }}>
                Dita e mbyllur — vetëm pagesa
              </span>
            )}
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            {screen==='order' && !dayAlreadyClosed && (
              <>
                <button className="touch" onClick={() => setIsToGo(v=>!v)} style={{ padding:'8px 16px', borderRadius:10, border:'none', cursor:'pointer', background:isToGo?'#c97a2c':'#f5eee4', color:isToGo?'#fff':'#7a6553', fontSize:13, fontWeight:700, fontFamily:'inherit' }}>
                  {t.toGo||'To Go'}
                </button>
                <button className="touch" onClick={() => setShowMerge(true)} style={{ padding:'8px 16px', borderRadius:10, border:'1px solid #ece1d1', background:'#f5eee4', color:'#7a6553', cursor:'pointer', fontSize:13, fontWeight:700, fontFamily:'inherit' }}>
                  {t.merge||'Merge'}
                </button>
              </>
            )}
            <div style={{ display: phone ? 'none' : 'block', fontSize:14, fontWeight:600, color:'#7a6553' }}>
              {new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
            </div>
          </div>
        </div>

        {/* ── TABLES SCREEN ── */}
        {screen==='tables' && (
          <div style={{ flex:1, overflowY:'auto', padding: phone ? 10 : 16 }}>
            {/* Përmbledhja: një shirit i qetë në vend të katër kutive me ngjyra */}
            <div style={{ display:'flex', flexWrap: phone ? 'wrap' : 'nowrap', alignItems:'stretch', background:'#fff', border:'1px solid #ece1d1', borderRadius:16, marginBottom: phone ? 12 : 18, overflow:'hidden', boxShadow:'0 1px 2px rgba(43,29,20,0.04)' }}>
              {[
                { label:t.occupied||'Occupied', value:Object.keys(tableInfo).length,                                   dot:'#2b1d14' },
                { label:t.free    ||'Free',     value:tables.length-Object.keys(tableInfo).length,                     dot:'#68995d' },
                { label:t.mine    ||'Mine',     value:Object.values(tableInfo).filter(v=>v.waiter===user.name).length, dot:'#c98f24' },
              ].map((s, i) => (
                <div key={s.label} style={{ padding: phone ? '10px 12px' : '12px 22px', borderRight:'1px solid #f5eee4', minWidth: phone ? 0 : 120, flex: phone ? 1 : 'none' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:7, fontSize:11, color:'#7a6553', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.08em' }}>
                    <span style={{ width:7, height:7, borderRadius:'50%', background:s.dot }}/>{s.label}
                  </div>
                  <div className="display" style={{ fontSize:26, fontWeight:600, color:'#2b1d14', lineHeight:1.2, marginTop:2 }}>{s.value}</div>
                </div>
              ))}
              {!phone && <div style={{ flex:1 }}/>}
              <div style={{ padding: phone ? '10px 14px' : '12px 24px', background:'#fbf7f1', borderLeft: phone ? 'none' : '1px solid #f5eee4', borderTop: phone ? '1px solid #f5eee4' : 'none', textAlign: phone ? 'left' : 'right', flexBasis: phone ? '100%' : 'auto', display: phone ? 'flex' : 'block', justifyContent:'space-between', alignItems:'center' }}>
                <div style={{ fontSize:11, color:'#7a6553', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.08em' }}>Kuleta aktuale</div>
                <div className="display" style={{ fontSize:26, fontWeight:600, color:'#4f7d47', lineHeight:1.2, marginTop:2, fontVariantNumeric:'tabular-nums' }}>€{wallet.current_wallet.toFixed(2)}</div>
              </div>
            </div>

            <div style={{ display:'grid', gridTemplateColumns: phone ? 'repeat(2, minmax(0,1fr))' : 'repeat(auto-fill, minmax(168px,1fr))', gap: phone ? 10 : 14 }}>
              {tables.map(tbl => {
                const info     = tableInfo[String(tbl.id)]
                const occupied = !!info
                const isMine   = info?.waiter === user.name
                const disabled = dayAlreadyClosed && !occupied
                return (
                  <button key={tbl.id} className="touch" onClick={() => selectTable(tbl)} style={{
                    background: occupied ? '#2b1d14' : '#fff',
                    border: occupied ? (isMine ? '2px solid #c98f24' : '2px solid #2b1d14') : '1px solid #ece1d1',
                    borderRadius:18, padding:'18px 18px 16px', cursor:disabled?'not-allowed':'pointer', minHeight:118,
                    display:'flex', flexDirection:'column', justifyContent:'space-between', textAlign:'left',
                    boxShadow: occupied ? '0 8px 20px rgba(43,29,20,0.18)' : '0 1px 2px rgba(43,29,20,0.05)',
                    position:'relative', overflow:'hidden', opacity:disabled?0.4:1,
                  }}>
                    {isMine && (
                      <div style={{ position:'absolute', top:12, right:12, background:'#c98f24', borderRadius:20, fontSize:9, fontWeight:800, color:'#2b1d14', padding:'3px 8px', textTransform:'uppercase', letterSpacing:'0.06em' }}>
                        {t.mine||'Mine'}
                      </div>
                    )}
                    <div className="display" style={{ fontSize:19, fontWeight:600, color: occupied ? '#fbf7f1' : '#2b1d14', paddingRight: isMine ? 48 : 0 }}>{tbl.name}</div>
                    {occupied ? (
                      <div>
                        <div style={{ fontSize:11, color:'#c4ad92', marginBottom:2, fontWeight:500 }}>{info.waiter?.split(' ')[0]}</div>
                        <div className="display" style={{ fontSize:24, fontWeight:600, color:'#f0d9b5', fontVariantNumeric:'tabular-nums' }}>€{Number(info.total).toFixed(2)}</div>
                      </div>
                    ) : (
                      <div style={{ display:'flex', alignItems:'center', gap:7, fontSize:13, color:'#4f7d47', fontWeight:600 }}>
                        <span style={{ width:8, height:8, borderRadius:'50%', background:'#68995d', boxShadow:'0 0 0 3px #e4efdf' }}/>
                        {t.free||'Free'}
                      </div>
                    )}
                  </button>
                )
              })}

              {!dayAlreadyClosed && (
                <button className="touch" onClick={() => { setIsToGo(true); setSelectedTable({ id:'togo', name:t.toGo||'To Go' }); setScreen('order') }} style={{ background:'#fbf3e8', border:'2px dashed #d9b48a', borderRadius:18, padding:'18px', cursor:'pointer', minHeight:118, display:'flex', flexDirection:'column', justifyContent:'space-between', textAlign:'left' }}>
                  <div className="display" style={{ fontSize:19, fontWeight:600, color:'#7c4720' }}>{t.toGo||'To Go'}</div>
                  <div style={{ fontSize:13, color:'#9a5b2a', fontWeight:600 }}>{t.takeaway||'Takeaway'}</div>
                </button>
              )}
            </div>

            {dayAlreadyClosed && (
              <div style={{ marginTop:20, background:'#fff', borderRadius:16, border:'1px solid #ece1d1', padding:24 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, gap:12 }}>
                  <div style={{ fontSize:15, fontWeight:800, color:'#2b1d14' }}>
                    Raporti i Sotëm — Turni i Mbyllur
                  </div>
                  <button className="touch" onClick={() => { setReopenPin(''); setReopenError(''); setShowReopen(true) }} style={{ padding:'12px 20px', background:'#9a5b2a', border:'none', borderRadius:12, color:'#fff', fontSize:13, fontWeight:800, textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit' }}>
                    Rihap ditën
                  </button>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:16 }}>
                  {[
                    { label:'Fond Fillestar',  value:`€${wallet.starting_cash.toFixed(2)}`,  color:'#7a6553' },
                    { label:'Porosi',          value:wallet.total_orders,                     color:'#9a5b2a' },
                    { label:'Të Ardhura',      value:`€${Number(wallet.total_revenue).toFixed(2)}`, color:'#4f7d47' },
                    { label:'Zbritje',         value:`€${Number(wallet.total_discounts).toFixed(2)}`, color:'#c2532f' },
                  ].map(s => (
                    <div key={s.label} style={{ background:'#fbf7f1', borderRadius:12, padding:'14px 16px', border:'1px solid #f5eee4' }}>
                      <div style={{ fontSize:10, color:'#a8957f', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:6 }}>{s.label}</div>
                      <div className="display" style={{ fontSize:21, fontWeight:600, color:s.color }}>{s.value}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12 }}>
                  <div style={{ background:'#fbf7f1', borderRadius:12, padding:'14px 16px', border:'1px solid #f5eee4', textAlign:'center' }}>
                    <div style={{ fontSize:10, color:'#a8957f', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:6 }}>Fond Fillestar</div>
                    <div className="display" style={{ fontSize:23, fontWeight:600, color:'#7a6553' }}>€{wallet.starting_cash.toFixed(2)}</div>
                  </div>
                  <div style={{ background:'#fbf7f1', borderRadius:12, padding:'14px 16px', border:'1px solid #f5eee4', textAlign:'center' }}>
                    <div style={{ fontSize:10, color:'#a8957f', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:6 }}>Kuleta Aktuale</div>
                    <div className="display" style={{ fontSize:23, fontWeight:600, color:'#2b1d14' }}>€{wallet.current_wallet.toFixed(2)}</div>
                  </div>
                  <div style={{ background:'#f0f5ec', borderRadius:12, padding:'14px 16px', border:'1px solid #d3e4cb', textAlign:'center' }}>
                    <div style={{ fontSize:10, color:'#4f7d47', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:6 }}>Shitje Cash</div>
                    <div className="display" style={{ fontSize:23, fontWeight:600, color:'#4f7d47' }}>€{wallet.cash_collected.toFixed(2)}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── ORDER SCREEN ── */}
        {screen==='order' && (
          <div style={{ flex:1, display:'flex', flexDirection: phone ? 'column' : 'row', overflow:'hidden' }}>
            <div style={phone
              ? { background:'#f5eee4', borderBottom:'1px solid #ece1d1', display:'flex', flexDirection:'row', padding:'8px 10px', gap:6, overflowX:'auto', flexShrink:0, scrollbarWidth:'none' }
              : { width:116, background:'#f5eee4', borderRight:'1px solid #ece1d1', display:'flex', flexDirection:'column', padding:10, gap:6, overflowY:'auto', flexShrink:0 }}>
              {CATS.map(c => {
                const on = cat === c.key
                return (
                  <button key={c.key} className="touch" onClick={() => setCat(c.key)} style={{ padding: phone ? '9px 14px' : '14px 8px', borderRadius:12, border: on ? '1px solid #2b1d14' : (phone ? '1px solid #ece1d1' : '1px solid transparent'), cursor:'pointer', background:on?'#2b1d14':(phone ? '#fff' : 'transparent'), color:on?'#fbf7f1':'#7a6553', fontSize:12, fontWeight:700, letterSpacing:'0.02em', fontFamily:'inherit', textAlign:'center', display:'flex', flexDirection: phone ? 'row' : 'column', alignItems:'center', gap:6, flexShrink:0, whiteSpace:'nowrap' }}>
                    <span style={{ width:8, height:8, borderRadius:'50%', background: CAT_COLOR[c.key] || '#a8957f', opacity: on ? 1 : 0.8 }}/>
                    {c.label}
                  </button>
                )
              })}
            </div>

            <div style={{ flex:1, overflowY:'auto', padding: phone ? 10 : 14, display:'grid', gridTemplateColumns: phone ? 'repeat(auto-fill, minmax(104px,1fr))' : 'repeat(auto-fill, minmax(140px,1fr))', gap: phone ? 8 : 10, alignContent:'start', background:'#fbf7f1' }}>
              {filtered.map(p => {
                const hhPrice = happyDiscount > 0 ? Number(p.price)*(1-happyDiscount/100) : null
                const accent = CAT_COLOR[p.category] || '#a8957f'
                return (
                  <button key={p.id} className="touch" onClick={() => handleProductTap(p)} disabled={dayAlreadyClosed} style={{ background:'#fff', border:'1px solid #ece1d1', borderTop:`4px solid ${accent}`, borderRadius:14, padding:'12px 12px 10px', cursor:dayAlreadyClosed?'not-allowed':'pointer', display:'flex', flexDirection:'column', justifyContent:'space-between', minHeight:88, textAlign:'left', boxShadow:'0 1px 2px rgba(43,29,20,0.05)', opacity:dayAlreadyClosed?0.4:1 }}>
                    <div style={{ fontSize:13, fontWeight:600, color:'#2b1d14', lineHeight:1.3 }}>{p.name}</div>
                    <div>
                      {hhPrice && <div style={{ fontSize:10, color:'#a8957f', textDecoration:'line-through' }}>€{Number(p.price).toFixed(2)}</div>}
                      <div className="display" style={{ fontSize:18, fontWeight:600, color:'#7c4720', fontVariantNumeric:'tabular-nums' }}>€{(hhPrice||Number(p.price)).toFixed(2)}</div>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Telefoni: shiriti i porosisë poshtë; prekja hap porosinë */}
            {phone && (
              <button className="touch" onClick={() => setShowCart(true)} style={{ margin:'0 10px 10px', padding:'14px 18px', borderRadius:16, border:'none', background: currentOrder.length ? '#2b1d14' : '#ece1d1', color: currentOrder.length ? '#fbf7f1' : '#7a6553', display:'flex', alignItems:'center', justifyContent:'space-between', fontFamily:'inherit', cursor:'pointer', flexShrink:0, boxShadow: currentOrder.length ? '0 8px 20px rgba(43,29,20,0.25)' : 'none' }}>
                <span style={{ fontSize:14, fontWeight:700 }}>{t.order||'Porosia'} · {itemCount} {itemCount!==1?(t.items||'items'):(t.item||'item')}</span>
                <span className="display" style={{ fontSize:20, fontWeight:600 }}>€{total.toFixed(2)} →</span>
              </button>
            )}

            <div style={phone
              ? (showCart ? { position:'fixed', inset:0, zIndex:150, background:'#fff', display:'flex', flexDirection:'column' } : { display:'none' })
              : { width:300, background:'#fff', borderLeft:'1px solid #ece1d1', display:'flex', flexDirection:'column', flexShrink:0 }}>
              <div style={{ padding:'12px 14px', borderBottom:'1px solid #f5eee4', display:'flex', justifyContent:'space-between', alignItems:'center', background:'#fbf7f1', gap:10 }}>
                {phone && (
                  <button className="touch" onClick={() => setShowCart(false)} style={{ width:40, height:40, flexShrink:0, borderRadius:12, border:'1px solid #ece1d1', background:'#fff', color:'#7a6553', fontSize:18, cursor:'pointer' }}>←</button>
                )}
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:15, fontWeight:800, color:'#2b1d14' }}>{selectedTable?.name}</div>
                  <div style={{ fontSize:11, color:'#a8957f', marginTop:1 }}>
                    {user.name.split(' ')[0]} · {itemCount} {itemCount!==1?(t.items||'items'):(t.item||'item')}
                  </div>
                </div>
                {currentOrder.length > 0 && !dayAlreadyClosed && (
                  <button className="touch" onClick={() => {
                    const id = String(selectedTable.id)
                    setOrders(prev => ({ ...prev, [id]:[] }))
                    setTableInfo(prev => { const n={...prev}; delete n[id]; return n })
                    if (!isToGo) syncTable(selectedTable.id, [])
                    setDiscount(0); setDiscountInput('')
                  }} style={{ background:'#fcf1ec', border:'1px solid #f2d0c3', borderRadius:8, color:'#c2532f', cursor:'pointer', padding:'8px 14px', fontSize:12, fontWeight:700, fontFamily:'inherit' }}>
                    {t.clearAll||'Clear'}
                  </button>
                )}
              </div>

              <div style={{ flex:1, overflowY:'auto', padding:'8px 10px' }}>
                {currentOrder.length===0 ? (
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100%', flexDirection:'column', gap:8 }}>
                    <div style={{ fontSize:32, color:'#ece1d1' }}>—</div>
                    <div style={{ fontSize:13, color:'#a8957f', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.1em' }}>
                      {t.selectProducts||'Select products'}
                    </div>
                  </div>
                ) : currentOrder.map(i => (
                  <div key={i._key} style={{ padding:'8px 10px', marginBottom:5, background:'#fbf7f1', borderRadius:12, border:'1px solid #f5eee4' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:600, color:'#2b1d14', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                          {i.name}{i.variant?` (${i.variant})`:''}</div>
                        <div style={{ fontSize:11, color:'#a8957f' }}>€{Number(i.price).toFixed(2)}</div>
                        {i.note && <div style={{ fontSize:10, color:'#c97a2c', fontStyle:'italic', marginTop:2 }}>{i.note}</div>}
                      </div>
                      {!dayAlreadyClosed && (
                        // Shënimi: buton i vogël në rresht (më parë rresht i plotë, zinte shumë vend në tablet)
                        <button className="touch" title={t.addNote||'Add Note'} onClick={() => { setShowNote(i._key); setNoteText(i.note||'') }} style={{ width:34, height:34, flexShrink:0, background: i.note ? '#fdf5ea' : '#fff', border:`1px ${i.note ? 'solid #f3d6b3' : 'dashed #dccbb6'}`, borderRadius:8, cursor:'pointer', fontSize:15, color: i.note ? '#c97a2c' : '#a8957f', display:'flex', alignItems:'center', justifyContent:'center' }}>✎</button>
                      )}
                      <div style={{ display:'flex', alignItems:'center', gap:3, background:'#fff', borderRadius:10, padding:'4px 6px', border:'1px solid #ece1d1' }}>
                        <button className="touch" onClick={() => changeQty(i._key,-1)} style={{ width:30, height:30, background:'#f5eee4', border:'none', borderRadius:8, cursor:'pointer', fontSize:18, fontWeight:700, color:'#7a6553', display:'flex', alignItems:'center', justifyContent:'center' }}>−</button>
                        <span style={{ fontSize:14, fontWeight:800, color:'#2b1d14', minWidth:22, textAlign:'center' }}>{i.qty}</span>
                        <button className="touch" onClick={() => changeQty(i._key,1)} disabled={dayAlreadyClosed} style={{ width:30, height:30, background:'#f5eee4', border:'none', borderRadius:8, cursor:dayAlreadyClosed?'not-allowed':'pointer', fontSize:18, fontWeight:700, color:dayAlreadyClosed?'#dccbb6':'#7a6553', display:'flex', alignItems:'center', justifyContent:'center' }}>+</button>
                      </div>
                      <div style={{ fontSize:13, fontWeight:700, color:'#2b1d14', minWidth:48, textAlign:'right' }}>
                        €{(Number(i.price)*Number(i.qty)).toFixed(2)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ padding:'12px 12px 14px', borderTop:'1px solid #ece1d1', background:'#fff' }}>
                {currentOrder.length > 0 && (
                  <div style={{ marginBottom:10, padding:'8px 0', borderBottom:'1px dashed #ece1d1' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, color:'#7a6553', marginBottom:3 }}>
                      <span>{t.subtotal||'Subtotal'}</span><span>€{subtotal.toFixed(2)}</span>
                    </div>
                    {totalDiscount > 0 && (
                      <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, color:'#4f7d47', marginBottom:3 }}>
                        <span>{happyAmt>=discountAmt ? `${t.happyHour||'Happy Hour'} -${happyDiscount}%` : (t.discount||'Discount')}</span>
                        <span>-€{totalDiscount.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                  <div style={{ fontSize:14, fontWeight:700, color:'#a8957f', textTransform:'uppercase', letterSpacing:'0.08em' }}>{t.total||'Total'}</div>
                  <div className="display" style={{ fontSize:34, fontWeight:600, color:'#2b1d14', fontVariantNumeric:'tabular-nums' }}>€{total.toFixed(2)}</div>
                </div>

                {!dayAlreadyClosed && (
                  <div style={{ display:'flex', gap:6, marginBottom:10 }}>
                    <button className="touch" onClick={() => setShowDiscount(true)} style={{ flex:1, padding:'10px 0', background:'#fbf3e8', border:'1px solid #ecd5b8', borderRadius:10, color:'#9a5b2a', fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit', textTransform:'uppercase' }}>
                      {t.discount||'Discount'}
                    </button>
                    <button className="touch" onClick={() => { setCashGiven(''); setShowCash(true) }} disabled={!currentOrder.length} style={{ flex:1, padding:'10px 0', background:'#f0f5ec', border:'1px solid #d3e4cb', borderRadius:10, color:'#4f7d47', fontSize:11, fontWeight:700, cursor:!currentOrder.length?'not-allowed':'pointer', fontFamily:'inherit', textTransform:'uppercase', opacity:!currentOrder.length?0.5:1 }}>
                      Cash
                    </button>
                    <button className="touch" onClick={() => setShowSplit(true)} disabled={!currentOrder.length} style={{ flex:1, padding:'10px 0', background:'#f8f1f8', border:'1px solid #e4d4e7', borderRadius:10, color:'#7d5a8c', fontSize:11, fontWeight:700, cursor:!currentOrder.length?'not-allowed':'pointer', fontFamily:'inherit', textTransform:'uppercase', opacity:!currentOrder.length?0.5:1 }}>
                      Split
                    </button>
                  </div>
                )}

                {dayAlreadyClosed && currentOrder.length > 0 && (
                  <div style={{ background:'#f0f5ec', border:'1px solid #d3e4cb', borderRadius:10, padding:'8px 0', marginBottom:10 }}>
                    <button className="touch" onClick={() => { setCashGiven(''); setShowCash(true) }} style={{ width:'100%', background:'none', border:'none', color:'#4f7d47', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:'inherit', textTransform:'uppercase' }}>
                      Llogarit Kusurin
                    </button>
                  </div>
                )}

                <div style={{ display:'flex', gap:8 }}>
                  <button className="touch" onClick={handlePrintBill} disabled={!currentOrder.length} style={{
                    flex:1, minHeight:72, background:!currentOrder.length?'#f5eee4':'#fff',
                    border:!currentOrder.length?'1px solid #ece1d1':'2px solid #2b1d14',
                    borderRadius:14, cursor:!currentOrder.length?'not-allowed':'pointer',
                    fontFamily:'inherit', display:'flex', flexDirection:'column',
                    alignItems:'center', justifyContent:'center', gap:2
                  }}>
                    <div style={{ fontSize:13, fontWeight:800, textTransform:'uppercase', letterSpacing:'0.06em', color:!currentOrder.length?'#dccbb6':'#2b1d14' }}>
                      {t.print||'Print'}
                    </div>
                    <div style={{ fontSize:9, color:!currentOrder.length?'#ece1d1':'#a8957f', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.05em' }}>
                      Tavolina vazhdon
                    </div>
                  </button>

                  <button className="touch" onClick={handlePay} disabled={!currentOrder.length} style={{
                    flex:1, minHeight:72,
                    background:!currentOrder.length?'#f5eee4':'#4f7d47',
                    border:'none', borderRadius:14,
                    color:!currentOrder.length?'#dccbb6':'#fff',
                    cursor:!currentOrder.length?'not-allowed':'pointer',
                    fontFamily:'inherit', display:'flex', flexDirection:'column',
                    alignItems:'center', justifyContent:'center', gap:2,
                    boxShadow:currentOrder.length?'0 4px 14px rgba(79,125,71,0.4)':'none'
                  }}>
                    <div style={{ fontSize:13, fontWeight:800, textTransform:'uppercase', letterSpacing:'0.06em' }}>
                      {t.pay||'Pay'}
                    </div>
                    <div style={{ fontSize:9, color:!currentOrder.length?'#ece1d1':'rgba(255,255,255,0.7)', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.05em' }}>
                      Mbyll tavolinën
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── STARTING CASH MODAL ── */}
      {showStartingCash && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.75)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:300, padding:24 }}>
          <div style={{ background:'#fff', borderRadius:24, padding:'32px 28px', width:'100%', maxWidth:380, boxShadow:'0 40px 80px rgba(0,0,0,0.5)' }}>
            <div style={{ textAlign:'center', marginBottom:28 }}>
              <div style={{ width:64, height:64, background:'#f0f5ec', border:'2px solid #d3e4cb', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px', fontSize:28, fontWeight:900, color:'#4f7d47' }}>€</div>
              <div style={{ fontSize:20, fontWeight:800, color:'#2b1d14', marginBottom:6 }}>
                Mirë se erdhe, {user.name.split(' ')[0]}!
              </div>
              <div style={{ fontSize:14, color:'#7a6553', lineHeight:1.6 }}>
                Sa para ke në kuletë në fillim të ditës?<br/>
                <span style={{ fontSize:12, color:'#a8957f' }}>Kjo pyetje shfaqet vetëm një herë në ditë</span>
              </div>
            </div>
            <div style={{ marginBottom:20 }}>
              <div style={{ padding:'16px', background:'#fbf7f1', border:'2px solid #ece1d1', borderRadius:14, textAlign:'right', fontSize:32, fontWeight:900, color:'#2b1d14', marginBottom:12, letterSpacing:'-1px' }}>
                €{startingCashInput || '0'}
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
                {[7,8,9,4,5,6,1,2,3].map(n => (
                  <button key={n} className="touch" onClick={() => {
                    if (startingCashInput.includes('.') && startingCashInput.split('.')[1]?.length >= 2) return
                    setStartingCashInput(p => p + String(n))
                  }} style={{ height:56, borderRadius:12, background:'#f5eee4', border:'1px solid #ece1d1', color:'#2b1d14', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>{n}</button>
                ))}
                <button className="touch" onClick={() => { if (!startingCashInput.includes('.')) setStartingCashInput(p => p + '.') }} style={{ height:56, borderRadius:12, background:'#f5eee4', border:'1px solid #ece1d1', color:'#2b1d14', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>.</button>
                <button className="touch" onClick={() => setStartingCashInput(p => p + '0')} style={{ height:56, borderRadius:12, background:'#f5eee4', border:'1px solid #ece1d1', color:'#2b1d14', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>0</button>
                <button className="touch" onClick={() => setStartingCashInput(p => p.slice(0,-1))} style={{ height:56, borderRadius:12, background:'#fcf1ec', border:'1px solid #f2d0c3', color:'#c2532f', fontSize:18, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>⌫</button>
              </div>
            </div>
            <div style={{ display:'flex', gap:8, marginBottom:20 }}>
              {[20, 30, 50, 100].map(amt => (
                <button key={amt} className="touch" onClick={() => setStartingCashInput(String(amt))} style={{ flex:1, padding:'10px 0', background:'#fbf7f1', border:'1px solid #ece1d1', borderRadius:10, color:'#5c4a3c', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                  €{amt}
                </button>
              ))}
            </div>
            <button className="touch" onClick={confirmStartingCash} style={{ width:'100%', padding:'18px', background:'#2b1d14', border:'none', borderRadius:16, color:'#fff', fontSize:16, fontWeight:800, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(43,29,20,0.3)' }}>
              {startingCashInput && Number(startingCashInput) > 0
                ? `Fillo me €${Number(startingCashInput).toFixed(2)} në Kuletë`
                : 'Fillo Pa Para në Kuletë'
              }
            </button>
          </div>
        </div>
      )}

      {/* ── REOPEN DAY MODAL ── */}
      {showReopen && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:120, padding:24 }}>
          <div style={{ background:'#fff', width:'100%', maxWidth:340, borderRadius:20, padding:24, boxShadow:'0 40px 80px rgba(0,0,0,0.4)' }}>
            <div style={{ fontSize:17, fontWeight:800, color:'#2b1d14', marginBottom:6 }}>Rihap ditën</div>
            <div style={{ fontSize:13, color:'#7a6553', marginBottom:16 }}>Shkruaj PIN-in e administratorit për të vazhduar punën sot.</div>
            <input type="password" inputMode="numeric" autoFocus value={reopenPin}
              onChange={e => setReopenPin(e.target.value.replace(/\D/g, ''))}
              onKeyDown={e => { if (e.key === 'Enter' && reopenPin) handleReopenDay() }}
              placeholder="PIN"
              style={{ width:'100%', padding:'14px 16px', border:'1px solid #ece1d1', borderRadius:12, fontSize:22, letterSpacing:'0.3em', textAlign:'center', outline:'none', boxSizing:'border-box', fontFamily:'inherit' }} />
            {reopenError && <div style={{ marginTop:10, fontSize:12, fontWeight:600, color:'#a9442a' }}>{reopenError}</div>}
            <div style={{ display:'flex', gap:8, marginTop:18 }}>
              <button className="touch" onClick={() => setShowReopen(false)} style={{ flex:1, padding:'14px', background:'#f5eee4', border:'none', borderRadius:12, color:'#7a6553', fontSize:13, fontWeight:800, textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit' }}>Anulo</button>
              <button className="touch" onClick={handleReopenDay} disabled={!reopenPin} style={{ flex:1, padding:'14px', background:reopenPin?'#9a5b2a':'#e0bf97', border:'none', borderRadius:12, color:'#fff', fontSize:13, fontWeight:800, textTransform:'uppercase', cursor:reopenPin?'pointer':'not-allowed', fontFamily:'inherit' }}>Rihap</button>
            </div>
          </div>
        </div>
      )}

      {/* ── PRINT BILL MODAL (fallback) ── */}
      {showBill && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:100, padding:24 }}>
          <div style={{ background:'#fff', color:'#2b1d14', width:'100%', maxWidth:300, borderRadius:20, overflow:'hidden', boxShadow:'0 40px 80px rgba(0,0,0,0.4)' }}>
            <div style={{ background:'#fbf7f1', padding:'14px 20px', borderBottom:'1px solid #ece1d1', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontSize:14, fontWeight:800, color:'#2b1d14' }}>Faturë — {selectedTable?.name}</div>
              <span style={{ background:'#f0f5ec', border:'1px solid #d3e4cb', color:'#4f7d47', fontSize:10, fontWeight:700, padding:'3px 10px', borderRadius:20, textTransform:'uppercase' }}>Vazhdon</span>
            </div>
            {printError && (
              <div style={{ margin:'14px 14px 0', padding:'10px 12px', background:'#fcf1ec', border:'1px solid #f2d0c3', borderRadius:10, color:'#a9442a', fontSize:12, fontWeight:600 }}>
                Printimi dështoi: {printError}
              </div>
            )}
            <div style={{ padding:'20px 22px 16px' }}><ReceiptContent /></div>
            <div style={{ padding:'0 14px 10px', display:'flex', gap:8 }}>
              <button className="touch" onClick={handlePrintBill} style={{ flex:1, padding:'14px', background:'#9a5b2a', border:'none', borderRadius:14, color:'#fff', fontSize:13, fontWeight:800, textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit' }}>
                Printo
              </button>
              <button className="touch" onClick={() => setShowBill(false)} style={{ flex:1, padding:'14px', background:'#2b1d14', border:'none', borderRadius:14, color:'#fff', fontSize:13, fontWeight:800, textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit' }}>
                Mbyll
              </button>
            </div>
            <div style={{ padding:'0 14px 16px', textAlign:'center', fontSize:11, color:'#a8957f' }}>
              Tavolina mbetet e hapur
            </div>
          </div>
        </div>
      )}

      {/* ── PAY RECEIPT MODAL ── */}
      {showPayReceipt && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:100, padding:24 }}>
          <div style={{ background:'#fff', color:'#2b1d14', width:'100%', maxWidth:300, borderRadius:20, overflow:'hidden', boxShadow:'0 40px 80px rgba(0,0,0,0.4)' }}>
            <div style={{ background:'#f0f5ec', padding:'14px 20px', borderBottom:'1px solid #d3e4cb', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontSize:14, fontWeight:800, color:'#4f7d47' }}>Pagesa u Krye</div>
              <span style={{ background:'#4f7d47', color:'#fff', fontSize:10, fontWeight:700, padding:'3px 10px', borderRadius:20, textTransform:'uppercase' }}>Paguar</span>
            </div>
            <div style={{ padding:'20px 22px 16px' }}><ReceiptContent /></div>
            <div style={{ padding:'0 14px 16px' }}>
              <button className="touch" onClick={finishPay} style={{ width:'100%', padding:'18px', background:'#4f7d47', border:'none', borderRadius:14, color:'#fff', fontSize:15, fontWeight:800, textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(79,125,71,0.4)' }}>
                {t.done||'Done'} →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── DISCOUNT MODAL ── */}
      {showDiscount && (
        <Modal title={t.applyDiscount||'Apply Discount'} onClose={() => setShowDiscount(false)}>
          <div style={{ display:'flex', gap:8, marginBottom:16 }}>
            <button className="touch" onClick={() => setDiscountType('percent')} style={{ flex:1, padding:'12px', borderRadius:10, border:'none', cursor:'pointer', background:discountType==='percent'?'#2b1d14':'#f5eee4', color:discountType==='percent'?'#fff':'#7a6553', fontSize:13, fontWeight:700, fontFamily:'inherit' }}>{t.percent||'% Percent'}</button>
            <button className="touch" onClick={() => setDiscountType('fixed')}   style={{ flex:1, padding:'12px', borderRadius:10, border:'none', cursor:'pointer', background:discountType==='fixed'?'#2b1d14':'#f5eee4', color:discountType==='fixed'?'#fff':'#7a6553', fontSize:13, fontWeight:700, fontFamily:'inherit' }}>{t.fixed||'€ Fixed'}</button>
          </div>
          <NumPad value={discountInput} onChange={setDiscountInput} suffix={discountType==='percent'?'%':'€'} />
          <div style={{ display:'flex', gap:8, marginTop:16 }}>
            <button className="touch" onClick={() => { setDiscount(Number(discountInput)||0); setShowDiscount(false) }} style={{ flex:1, padding:'14px', background:'#2b1d14', border:'none', borderRadius:12, color:'#fff', fontSize:14, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>
              {t.applyDiscount||'Apply'}
            </button>
            {discount > 0 && (
              <button className="touch" onClick={() => { setDiscount(0); setDiscountInput(''); setShowDiscount(false) }} style={{ padding:'14px 16px', background:'#fcf1ec', border:'1px solid #f2d0c3', borderRadius:12, color:'#c2532f', fontSize:14, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>
                {t.removeDiscount||'Remove'}
              </button>
            )}
          </div>
        </Modal>
      )}

      {/* ── CASH MODAL ── */}
      {showCash && (
        <Modal title={t.cashCalc||'Cash Calculator'} onClose={() => setShowCash(false)}>
          <div style={{ textAlign:'center', marginBottom:16 }}>
            <div style={{ fontSize:12, color:'#a8957f', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:4 }}>{t.orderTotal||'Order Total'}</div>
            <div className="display" style={{ fontSize:34, fontWeight:600, color:'#2b1d14' }}>€{total.toFixed(2)}</div>
          </div>
          <div style={{ fontSize:11, color:'#a8957f', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:8 }}>{t.cashGiven||'Cash Given'}</div>
          <NumPad value={cashGiven} onChange={setCashGiven} suffix="€" />
          {cashGiven && (
            <div style={{ marginTop:16, padding:'14px', background:change>=0?'#f0f5ec':'#fcf1ec', borderRadius:12, border:`1px solid ${change>=0?'#d3e4cb':'#f2d0c3'}`, textAlign:'center' }}>
              <div style={{ fontSize:12, color:change>=0?'#4f7d47':'#c2532f', fontWeight:700, textTransform:'uppercase', marginBottom:4 }}>
                {change>=0 ? (t.changeDue||'Change') : (t.notEnough||'Not Enough')}
              </div>
              <div className="display" style={{ fontSize:36, fontWeight:600, color:change>=0?'#4f7d47':'#c2532f' }}>€{Math.abs(change).toFixed(2)}</div>
            </div>
          )}
        </Modal>
      )}

      {/* ── SPLIT MODAL ── */}
      {showSplit && (
        <Modal title={t.splitBill||'Split Bill'} onClose={() => setShowSplit(false)}>
          <div style={{ textAlign:'center', marginBottom:20 }}>
            <div style={{ fontSize:12, color:'#a8957f', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:4 }}>{t.totalToSplit||'Total'}</div>
            <div className="display" style={{ fontSize:34, fontWeight:600, color:'#2b1d14' }}>€{total.toFixed(2)}</div>
          </div>
          <div style={{ fontSize:11, color:'#a8957f', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:12 }}>{t.splitBetween||'Split between'}</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:8, marginBottom:20 }}>
            {[1,2,3,4,5,6,8,10].map(n => (
              <button key={n} className="touch" onClick={() => setSplitCount(n)} style={{ padding:'14px 0', borderRadius:12, border:'none', cursor:'pointer', background:splitCount===n?'#7d5a8c':'#f5eee4', color:splitCount===n?'#fff':'#7a6553', fontSize:16, fontWeight:800, fontFamily:'inherit' }}>{n}</button>
            ))}
          </div>
          <div style={{ padding:'16px', background:'#f8f1f8', borderRadius:12, border:'1px solid #e4d4e7', textAlign:'center', marginBottom:16 }}>
            <div style={{ fontSize:12, color:'#7d5a8c', fontWeight:700, textTransform:'uppercase', marginBottom:4 }}>{t.eachPays||'Each pays'}</div>
            <div className="display" style={{ fontSize:36, fontWeight:600, color:'#7d5a8c' }}>€{splitAmount}</div>
          </div>
          <button className="touch" onClick={() => setShowSplit(false)} style={{ width:'100%', padding:'14px', background:'#7d5a8c', border:'none', borderRadius:12, color:'#fff', fontSize:14, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>
            {t.confirmSplit||'Confirm'}
          </button>
        </Modal>
      )}

      {/* ── MERGE MODAL ── */}
      {showMerge && (
        <Modal title={t.mergeTables||'Merge Tables'} onClose={() => setShowMerge(false)}>
          <div style={{ fontSize:13, color:'#7a6553', marginBottom:16 }}>{t.mergeDesc||'Orders will be combined.'}</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
            {tables.filter(tb => tb.id !== selectedTable?.id).map(tbl => {
              const info = tableInfo[String(tbl.id)]
              return (
                <button key={tbl.id} className="touch" onClick={() => mergeTable(tbl)} style={{ padding:'14px 8px', borderRadius:12, border:'none', cursor:'pointer', background:info?'#a9442a':'#4f7d47', color:'#fff', fontSize:13, fontWeight:700, fontFamily:'inherit', display:'flex', flexDirection:'column', gap:4 }}>
                  <div>{tbl.name}</div>
                  {info && <div style={{ fontSize:10, opacity:0.8 }}>€{Number(info.total).toFixed(2)}</div>}
                </button>
              )
            })}
          </div>
        </Modal>
      )}

      {/* ── NOTE MODAL ── */}
      {showNote && (
        <Modal title={t.addNote||'Add Note'} onClose={() => setShowNote(null)}>
          <div style={{ fontSize:13, color:'#7a6553', marginBottom:12 }}>{t.addNoteTip||'Add a note for this item'}</div>
          <textarea value={noteText} onChange={e => setNoteText(e.target.value)} placeholder={t.notePlaceholder||'e.g. No sugar...'} rows={3} style={{ width:'100%', padding:'12px 14px', background:'#fbf7f1', border:'1px solid #ece1d1', borderRadius:12, color:'#2b1d14', fontSize:14, fontFamily:'inherit', resize:'none', outline:'none', boxSizing:'border-box' }} />
          <div style={{ display:'flex', gap:8, marginTop:14 }}>
            <button className="touch" onClick={() => { setItemNote(showNote, noteText); setShowNote(null) }} style={{ flex:1, padding:'14px', background:'#2b1d14', border:'none', borderRadius:12, color:'#fff', fontSize:14, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>
              {t.saveNote||'Save'}
            </button>
            {noteText && (
              <button className="touch" onClick={() => { setItemNote(showNote,''); setNoteText(''); setShowNote(null) }} style={{ padding:'14px 16px', background:'#fcf1ec', border:'1px solid #f2d0c3', borderRadius:12, color:'#c2532f', fontSize:14, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>
                {t.clearAll||'Clear'}
              </button>
            )}
          </div>
        </Modal>
      )}

      {/* ── VARIANTS MODAL ── */}
      {showVariants && (
        <Modal title={`${t.chooseVariant||'Choose'} — ${showVariants.name}`} onClose={() => setShowVariants(null)}>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            <button className="touch" onClick={() => addProduct(showVariants)} style={{ padding:'16px', background:'#f5eee4', border:'1px solid #ece1d1', borderRadius:12, cursor:'pointer', display:'flex', justifyContent:'space-between', alignItems:'center', fontFamily:'inherit' }}>
              <span style={{ fontSize:14, fontWeight:700, color:'#2b1d14' }}>{t.standard||'Standard'}</span>
              <span style={{ fontSize:14, fontWeight:700, color:'#9a5b2a' }}>€{Number(showVariants.price).toFixed(2)}</span>
            </button>
            {variants.map(v => (
              <button key={v.id} className="touch" onClick={() => addProduct(showVariants, v)} style={{ padding:'16px', background:'#f5eee4', border:'1px solid #ece1d1', borderRadius:12, cursor:'pointer', display:'flex', justifyContent:'space-between', alignItems:'center', fontFamily:'inherit' }}>
                <span style={{ fontSize:14, fontWeight:700, color:'#2b1d14' }}>{v.name}</span>
                <span style={{ fontSize:14, fontWeight:700, color:'#9a5b2a' }}>
                  €{(Number(showVariants.price)+Number(v.price_diff)).toFixed(2)}
                  {v.price_diff > 0 && <span style={{ fontSize:11, color:'#a8957f', marginLeft:4 }}>+€{Number(v.price_diff).toFixed(2)}</span>}
                </span>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {/* ── CLOSE DAY MODAL ── */}
      {showCloseDay && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
          <div style={{ background:'#fff', borderRadius:20, padding:'28px 26px', width:'100%', maxWidth:420, boxShadow:'0 40px 80px rgba(0,0,0,0.4)' }}>
            <div style={{ fontSize:20, fontWeight:800, color:'#2b1d14', marginBottom:8 }}>Mbyll Turnin</div>
            <div style={{ fontSize:14, color:'#7a6553', marginBottom:24, lineHeight:1.7 }}>
              Pasi të mbyllësh turnin:<br/>
              <span style={{ color:'#4f7d47' }}>•</span> Raporti i ditës ruhet<br/>
              <span style={{ color:'#4f7d47' }}>•</span> Llogaritet kuleta finale<br/>
              <span style={{ color:'#c97a2c' }}>•</span> Nuk mund të hapësh tavolina të reja<br/>
              <span style={{ color:'#c97a2c' }}>•</span> Mund të paguash tavolinat ekzistuese
            </div>
            <div style={{ background:'#fbf7f1', borderRadius:14, padding:'16px', marginBottom:20, border:'1px solid #ece1d1' }}>
              <div style={{ fontSize:12, color:'#a8957f', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:12 }}>
                Gjendja Aktuale e Kuletës
              </div>
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:14, color:'#7a6553' }}>Fond Fillestar</span>
                  <span style={{ fontSize:16, fontWeight:700, color:'#7a6553' }}>€{wallet.starting_cash.toFixed(2)}</span>
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:14, color:'#4f7d47' }}>+ Shitje Cash</span>
                  <span style={{ fontSize:16, fontWeight:700, color:'#4f7d47' }}>€{wallet.cash_collected.toFixed(2)}</span>
                </div>
                <div style={{ borderTop:'1px solid #ece1d1', paddingTop:8, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:14, fontWeight:700, color:'#2b1d14' }}>= Kuleta Aktuale</span>
                  <span className="display" style={{ fontSize:21, fontWeight:600, color:'#2b1d14' }}>€{wallet.current_wallet.toFixed(2)}</span>
                </div>
              </div>
            </div>
            <div style={{ display:'flex', gap:10 }}>
              <button className="touch" onClick={handleCloseDay} style={{ flex:1, padding:'16px', background:'#2b1d14', border:'none', borderRadius:14, color:'#fff', fontSize:15, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>
                Po, Mbyll Turnin
              </button>
              <button className="touch" onClick={() => setShowCloseDay(false)} style={{ flex:1, padding:'16px', background:'#f5eee4', border:'1px solid #ece1d1', borderRadius:14, color:'#7a6553', fontSize:15, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>
                Anulo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── DAY CLOSED SUCCESS ── */}
      {closeDayDone && closeDayStats && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
          <div style={{ background:'#fff', borderRadius:20, padding:'28px 26px', width:'100%', maxWidth:420, boxShadow:'0 40px 80px rgba(0,0,0,0.4)' }}>
            <div style={{ textAlign:'center', marginBottom:24 }}>
              <div style={{ width:64, height:64, borderRadius:'50%', background:'#f0f5ec', border:'2px solid #d3e4cb', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px', fontSize:28 }}>✓</div>
              <div style={{ fontSize:20, fontWeight:800, color:'#2b1d14', marginBottom:4 }}>Turni u Mbyll!</div>
              <div style={{ fontSize:13, color:'#a8957f' }}>
                {new Date().toLocaleDateString([],{weekday:'long',day:'numeric',month:'long'})}
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:16 }}>
              <div style={{ background:'#fbf3e8', borderRadius:12, padding:'14px 16px', border:'1px solid #ecd5b8' }}>
                <div style={{ fontSize:10, color:'#9a5b2a', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:6 }}>Porosi</div>
                <div className="display" style={{ fontSize:23, fontWeight:600, color:'#9a5b2a' }}>{closeDayStats.total_orders||0}</div>
              </div>
              <div style={{ background:'#fcf1ec', borderRadius:12, padding:'14px 16px', border:'1px solid #f2d0c3' }}>
                <div style={{ fontSize:10, color:'#c2532f', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:6 }}>Zbritje</div>
                <div className="display" style={{ fontSize:23, fontWeight:600, color:'#c2532f' }}>€{Number(closeDayStats.total_discounts||0).toFixed(2)}</div>
              </div>
            </div>
            <div style={{ background:'#2b1d14', borderRadius:14, padding:'18px 20px', marginBottom:12 }}>
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:13, color:'#a8957f' }}>Fond Fillestar</span>
                  <span style={{ fontSize:16, fontWeight:700, color:'#a8957f' }}>€{Number(closeDayStats.starting_cash||0).toFixed(2)}</span>
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:13, color:'#68995d' }}>Shitje Cash (Të Ardhura − Zbritje)</span>
                  <span style={{ fontSize:16, fontWeight:700, color:'#68995d' }}>
                    +€{Math.max(0, Number(closeDayStats.total_revenue||0)).toFixed(2)}
                  </span>
                </div>
                <div style={{ borderTop:'1px solid #4a3a2e', paddingTop:10, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:14, fontWeight:700, color:'#fff' }}>Kuleta Aktuale</span>
                  <span className="display" style={{ fontSize:29, fontWeight:600, color:'#68995d' }}>
                    €{(closeDayStats.current_wallet ?? (Number(closeDayStats.starting_cash||0)+Math.max(0,Number(closeDayStats.total_revenue||0)))).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
            <div style={{ background:'#fdf8ec', border:'1px solid #f0dca8', borderRadius:12, padding:'12px 16px', marginBottom:20, textAlign:'center' }}>
              <span style={{ fontSize:13, color:'#7a4f12' }}>
                💰 Numëro kuletën dhe verifiko me administratorin
              </span>
            </div>
            <button className="touch" onClick={() => {
              setCloseDayDone(false)
              setDayAlreadyClosed(true)
              setWallet(w => ({
                ...w,
                total_orders:    closeDayStats.total_orders,
                total_revenue:   closeDayStats.total_revenue,
                total_discounts: closeDayStats.total_discounts,
              }))
              backToTables()
            }} style={{ width:'100%', padding:'16px', background:'#4f7d47', border:'none', borderRadius:14, color:'#fff', fontSize:15, fontWeight:800, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(79,125,71,0.35)' }}>
              Kuptova — Vazhdo
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', backdropFilter:'blur(8px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
      <div style={{ background:'#fff', borderRadius:20, padding:'24px 22px', width:'100%', maxWidth:380, boxShadow:'0 32px 64px rgba(0,0,0,0.3)' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
          <div style={{ fontSize:17, fontWeight:800, color:'#2b1d14' }}>{title}</div>
          <button className="touch" onClick={onClose} style={{ width:32, height:32, borderRadius:8, background:'#f5eee4', border:'none', cursor:'pointer', fontSize:16, color:'#7a6553', display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

function NumPad({ value, onChange, suffix='' }) {
  function press(v) {
    if (v==='C') { onChange(''); return }
    if (v==='.' && value.includes('.')) return
    onChange(value+v)
  }
  return (
    <div>
      <div style={{ padding:'14px', background:'#fbf7f1', border:'1px solid #ece1d1', borderRadius:12, textAlign:'right', fontSize:28, fontWeight:800, color:'#2b1d14', marginBottom:12, minHeight:60, letterSpacing:'-0.5px' }}>
        {value||'0'}{suffix}
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
        {[7,8,9,4,5,6,1,2,3].map(n => (
          <button key={n} className="touch" onClick={() => press(String(n))} style={{ height:54, borderRadius:12, background:'#f5eee4', border:'1px solid #ece1d1', color:'#2b1d14', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>{n}</button>
        ))}
        <button className="touch" onClick={() => press('.')} style={{ height:54, borderRadius:12, background:'#f5eee4', border:'1px solid #ece1d1', color:'#2b1d14', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>.</button>
        <button className="touch" onClick={() => press('0')} style={{ height:54, borderRadius:12, background:'#f5eee4', border:'1px solid #ece1d1', color:'#2b1d14', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>0</button>
        <button className="touch" onClick={() => press('C')} style={{ height:54, borderRadius:12, background:'#fcf1ec', border:'1px solid #f2d0c3', color:'#c2532f', fontSize:16, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>C</button>
      </div>
    </div>
  )
}