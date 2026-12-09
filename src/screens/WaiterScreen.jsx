import { useState, useEffect, useRef } from 'react'
import { avatarColor, C } from '../theme'
import { usePhone, useWidth } from '../platform/fit'
import { eur, hhmm, dateTime } from '../format'
import Icon from '../ui/Icon'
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


export default function WaiterScreen({ user, onLogout }) {
  const t = useLang()
  // Telefoni: menyja poshtë, porosia hapet si faqe më vete (shih showCart)
  const phone = usePhone()
  const width = useWidth()
  const [showCart, setShowCart] = useState(false)
  const [showActions, setShowActions] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [paying, setPaying] = useState(false)
  const payingRef = useRef(false)
  const [now, setNow] = useState(new Date())
  useEffect(() => { const iv = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(iv) }, [])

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
      datetime:      dateTime(),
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
    // Mbrojtje nga prekjet e përsëritura: pagesa regjistrohet vetëm një herë
    if (!currentOrder.length || payingRef.current) return
    payingRef.current = true
    setPaying(true)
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
        datetime:      dateTime(),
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
    } catch(e) {
      setShowPayReceipt(true)
    }
  }

  function clearOrder() {
    if (!selectedTable) return
    const id = String(selectedTable.id)
    setOrders(prev => ({ ...prev, [id]:[] }))
    setTableInfo(prev => { const n={...prev}; delete n[id]; return n })
    if (!isToGo) syncTable(selectedTable.id, [])
    setDiscount(0); setDiscountInput(''); setSplitCount(1)
    setConfirmClear(false)
  }

  function finishPay() {
    if (selectedTable) {
      const id = String(selectedTable.id)
      setOrders(prev => ({ ...prev, [id]:[] }))
      setTableInfo(prev => { const n={...prev}; delete n[id]; return n })
      if (!isToGo) syncTable(selectedTable.id, [])
    }
    setShowPayReceipt(false)
    payingRef.current = false
    setPaying(false)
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
          <div style={{ fontSize:18, fontWeight:700, letterSpacing:'-0.5px' }}>{cafeName}</div>
          {isToGo && <div style={{ fontSize:12, fontWeight:700, color:'#946010', marginTop:4 }}>{t.toGoOrder||'TO GO'}</div>}
        </div>
        <div style={{ borderTop:'1px dashed #DCE2E4', borderBottom:'1px dashed #DCE2E4', padding:'8px 0', margin:'0 0 14px', display:'flex', justifyContent:'space-between', fontSize:10, color:'#6B7A82', fontWeight:600 }}>
          <span>{dateTime()}</span>
          <span>{isToGo ? (t.toGo||'To Go') : selectedTable?.name}</span>
        </div>
        <div style={{ marginBottom:12, display:'flex', flexDirection:'column', gap:4 }}>
          {currentOrder.map((i,idx) => (
            <div key={idx}>
              <div style={{ display:'flex', justifyContent:'space-between', gap:8 }}>
                <span style={{ flex:1 }}>{i.qty}x {i.name}{i.variant?` (${i.variant})`:''}</span>
                <span style={{ fontWeight:700 }}>{eur((Number(i.price)*Number(i.qty)))}</span>
              </div>
              {i.note && <div style={{ fontSize:10, color:'#6B7A82', fontStyle:'italic', paddingLeft:8 }}>{i.note}</div>}
            </div>
          ))}
        </div>
        {subtotal !== total && (
          <>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'#52616A', marginBottom:3 }}>
              <span>{t.subtotal||'Subtotal'}</span><span>{eur(subtotal)}</span>
            </div>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'#2E7D4F', marginBottom:3 }}>
              <span>{t.discount||'Discount'}</span><span>−{eur(totalDiscount)}</span>
            </div>
          </>
        )}
        <div style={{ borderTop:'2px solid #202A30', paddingTop:8, display:'flex', justifyContent:'space-between', fontSize:17, fontWeight:700 }}>
          <span>{(t.total||'Total').toUpperCase()}</span>
          <span>{eur(total)}</span>
        </div>
        {splitCount > 1 && (
          <div style={{ textAlign:'center', marginTop:8, fontSize:12, color:'#216568', fontWeight:700 }}>
            Ndarë në {splitCount}: {eur(splitAmount)} secili
          </div>
        )}
        <div style={{ textAlign:'center', marginTop:14, fontSize:10, color:'#6B7A82' }}>
          {user.name.split(' ')[0]} · {hhmm()}
        </div>
        <div style={{ textAlign:'center', marginTop:4, fontSize:10, color:'#6B7A82', fontStyle:'italic' }}>
          {cafeFooter}
        </div>
      </div>
    )
  }

  // ── Pamja sipas gjerësisë ──
  //  telefon (< 700): menyja poshtë, porosia hapet në ekran të plotë
  //  tablet vertikal (< 960): produktet + shirit poshtë, porosia si panel anësor
  //  tablet horizontal / PC: produktet dhe porosia krah për krah;
  //  kategoritë majtas vetëm kur ka gjerësi të mjaftueshme (>= 1200)
  const sideBySide = width >= 960
  const catsLeft   = width >= 1200
  const cartOpen   = !sideBySide && showCart
  const itemsLabel = n => `${n} ${n === 1 ? (t.item || 'artikull') : (t.items || 'artikuj')}`
  const occupiedCount = Object.keys(tableInfo).length
  const mineCount     = Object.values(tableInfo).filter(v => v.waiter === user.name).length
  const canEdit       = !dayAlreadyClosed
  const hasItems      = currentOrder.length > 0

  const navBtn = (active, extra = {}) => ({
    display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:4,
    minWidth:56, minHeight:52, padding:'6px 8px', borderRadius:12, border:'none',
    background: active ? C.primarySoft : 'transparent', color: active ? C.primary : C.text2,
    fontSize:11, fontWeight:600, fontFamily:'inherit', cursor:'pointer', ...extra
  })
  const softBtn = {
    minHeight:44, padding:'0 14px', borderRadius:10, border:`1px solid ${C.line}`, background:C.surface,
    color:C.text, fontSize:14, fontWeight:600, fontFamily:'inherit', cursor:'pointer',
    display:'inline-flex', alignItems:'center', justifyContent:'center', gap:8
  }

  // ── Përmbajtja e porosisë (njësoj në panel, në panelin anësor dhe në telefon) ──
  const orderPanel = (
    <>
      <div style={{ padding: phone ? '10px 12px' : '12px 16px', borderBottom:`1px solid ${C.line}`, display:'flex', alignItems:'center', gap:10, flexShrink:0 }}>
        {!sideBySide && (
          <button className="touch" onClick={() => setShowCart(false)} style={{ ...softBtn, padding:'0 12px' }}>
            <Icon name="back" size={18}/>{t.continueOrder || 'Vazhdo porosinë'}
          </button>
        )}
        <div style={{ flex:1, minWidth:0, textAlign: sideBySide ? 'left' : 'right' }}>
          <div style={{ fontSize:17, fontWeight:700, color:C.text, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
            {isToGo ? (t.toGo || 'Me vete') : selectedTable?.name}
          </div>
          <div style={{ fontSize:13, color:C.text2 }}>{itemsLabel(itemCount)}</div>
        </div>
        {sideBySide && hasItems && canEdit && (
          <button className="touch" onClick={() => setConfirmClear(true)} style={{ ...softBtn, color:C.danger, fontSize:13 }}>
            {t.clearOrder || 'Pastro porosinë'}
          </button>
        )}
      </div>

      <div style={{ flex:1, overflowY:'auto', padding:'4px 0' }}>
        {!hasItems ? (
          <div style={{ height:'100%', minHeight:120, display:'flex', alignItems:'center', justifyContent:'center', padding:24, textAlign:'center', fontSize:14, color:C.muted }}>
            {t.selectProducts || 'Zgjidhni produktet për t’i shtuar në porosi'}
          </div>
        ) : currentOrder.map(i => (
          <div key={i._key} style={{ padding:'10px 16px', borderBottom:`1px solid ${C.lineSoft}` }}>
            <div style={{ display:'flex', alignItems:'flex-start', gap:10 }}>
              <div style={{ flex:1, minWidth:0, fontSize:15, fontWeight:600, color:C.text, lineHeight:1.3 }}>
                {i.name}{i.variant ? ` (${i.variant})` : ''}
              </div>
              <div className="num" style={{ fontSize:15, fontWeight:700, color:C.text, textAlign:'right', whiteSpace:'nowrap' }}>
                {eur(Number(i.price) * Number(i.qty))}
              </div>
            </div>
            {i.note && <div style={{ fontSize:13, color:C.warn, marginTop:2 }}>{i.note}</div>}
            <div style={{ display:'flex', alignItems:'center', gap:8, marginTop:8 }}>
              <div className="num" style={{ flex:1, fontSize:13, color:C.text2 }}>{eur(i.price)} / {t.piece || 'copë'}</div>
              {canEdit && (
                <button className="touch" aria-label={t.addNote || 'Shënim'} onClick={() => { setShowNote(i._key); setNoteText(i.note || '') }}
                  style={{ width:44, height:44, borderRadius:10, border:`1px solid ${C.line}`, background: i.note ? C.warnSoft : C.surface, color: i.note ? C.warn : C.text2, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
                  <Icon name="note" size={18}/>
                </button>
              )}
              <div style={{ display:'flex', alignItems:'center', border:`1px solid ${C.line}`, borderRadius:10, overflow:'hidden' }}>
                <button className="touch" aria-label={t.less || 'Pakëso'} onClick={() => changeQty(i._key, -1)}
                  style={{ width:44, height:44, border:'none', background:C.surface, color:C.text, fontSize:22, cursor:'pointer' }}>−</button>
                <span className="num" style={{ minWidth:34, textAlign:'center', fontSize:16, fontWeight:700, color:C.text }}>{i.qty}</span>
                <button className="touch" aria-label={t.more || 'Shto'} onClick={() => changeQty(i._key, 1)} disabled={!canEdit}
                  style={{ width:44, height:44, border:'none', background:C.surface, color: canEdit ? C.text : C.line, fontSize:22, cursor: canEdit ? 'pointer' : 'default' }}>+</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ padding: phone ? '12px 12px calc(12px + env(safe-area-inset-bottom))' : '12px 16px 16px', borderTop:`1px solid ${C.line}`, flexShrink:0, background:C.surface }}>
        {totalDiscount > 0 && (
          <div style={{ marginBottom:8, fontSize:14 }}>
            <div style={{ display:'flex', justifyContent:'space-between', color:C.text2 }}>
              <span>{t.subtotal || 'Nëntotali'}</span><span className="num">{eur(subtotal)}</span>
            </div>
            <div style={{ display:'flex', justifyContent:'space-between', color:C.success }}>
              <span>{happyAmt >= discountAmt ? `${t.happyHour || 'Ofertë me orar'} −${happyDiscount}%` : (t.discount || 'Zbritje')}</span>
              <span className="num">−{eur(totalDiscount)}</span>
            </div>
          </div>
        )}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', marginBottom:12 }}>
          <span style={{ fontSize:16, fontWeight:600, color:C.text2 }}>{t.total || 'Totali'}</span>
          <span className="num" style={{ fontSize:28, fontWeight:700, color:C.text }}>{eur(total)}</span>
        </div>
        {splitCount > 1 && (
          <div className="num" style={{ fontSize:13, color:C.text2, marginTop:-8, marginBottom:12, textAlign:'right' }}>
            {(t.splitInfo || 'Ndarë në {n}: {a} secili').replace('{n}', splitCount).replace('{a}', eur(splitAmount))}
          </div>
        )}

        {/* Veprimet dytësore: në telefon në menunë "Veprime" */}
        {phone ? (
          <button className="touch" onClick={() => setShowActions(true)} style={{ ...softBtn, width:'100%', marginBottom:10 }}>
            <Icon name="more" size={18}/>{t.actions || 'Veprime'}
          </button>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8, marginBottom:10 }}>
            {canEdit && <button className="touch" onClick={() => setShowDiscount(true)} disabled={!hasItems} style={{ ...softBtn, padding:'0 6px', fontSize:13, opacity: hasItems ? 1 : 0.5 }}>{t.discount || 'Zbritje'}</button>}
            <button className="touch" onClick={() => { setCashGiven(''); setShowCash(true) }} disabled={!hasItems} style={{ ...softBtn, padding:'0 6px', fontSize:13, opacity: hasItems ? 1 : 0.5, gridColumn: canEdit ? 'auto' : 'span 2' }}>{t.cash || 'Para në dorë'}</button>
            <button className="touch" onClick={() => setShowSplit(true)} disabled={!hasItems} style={{ ...softBtn, padding:'0 6px', fontSize:13, opacity: hasItems ? 1 : 0.5 }}>{t.split || 'Ndaj pagesën'}</button>
          </div>
        )}

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
          <button className="touch" onClick={handlePrintBill} disabled={!hasItems || paying} style={{
            minHeight:60, borderRadius:12, border:`1px solid ${hasItems ? C.primary : C.line}`, background:C.surface,
            color: hasItems ? C.primary : C.muted, fontFamily:'inherit', cursor: hasItems ? 'pointer' : 'default',
            display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:2, padding:'6px 8px'
          }}>
            <span style={{ fontSize:15, fontWeight:700 }}>{t.printOrder || 'Printo porosinë'}</span>
            <span style={{ fontSize:12, color: hasItems ? C.text2 : C.muted }}>{t.tableStaysOpen || 'Tavolina mbetet e hapur'}</span>
          </button>
          <button className="touch" onClick={handlePay} disabled={!hasItems || paying} style={{
            minHeight:60, borderRadius:12, border:'none', background: hasItems && !paying ? C.primary : C.hover,
            color: hasItems && !paying ? '#fff' : C.muted, fontFamily:'inherit', cursor: hasItems && !paying ? 'pointer' : 'default',
            display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:2, padding:'6px 8px'
          }}>
            <span style={{ fontSize:15, fontWeight:700 }}>{paying ? (t.paying || 'Duke paguar…') : (t.payAndClose || 'Paguaj dhe mbyll')}</span>
            <span style={{ fontSize:12, opacity:0.85 }}>{isToGo ? (t.toGo || 'Me vete') : (t.closesTable || 'Mbyll tavolinën')}</span>
          </button>
        </div>
      </div>
    </>
  )

  return (
    <div style={{
      display:'flex', flexDirection: phone ? 'column-reverse' : 'row',
      height:'var(--app-h, 100vh)', overflow:'hidden',
      fontFamily:'var(--font-ui)', background:C.bg, color:C.text, position:'relative'
    }}>
      <style>{`
        * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
        .touch { user-select:none; }
        .touch:active:not(:disabled) { transform:scale(0.98); }
        .chips::-webkit-scrollbar { display:none; }
        @media print {
          * { display:none !important; }
          #thermal-receipt { display:block !important; }
          @page { width:58mm; margin:2mm; }
        }
      `}</style>

      {/* Fatura e fshehur për printim në shfletues */}
      <div id="thermal-receipt" style={{ display:'none' }}>
        <div style={{ fontFamily:'"Courier New",monospace', fontSize:11, width:'54mm', color:'#000' }}>
          <div style={{ textAlign:'center', fontWeight:'bold', fontSize:14, marginBottom:4 }}>{cafeName}</div>
          <div style={{ textAlign:'center', fontSize:10, marginBottom:2 }}>{isToGo ? 'ME VETE' : selectedTable?.name}</div>
          <div style={{ textAlign:'center', fontSize:10, marginBottom:6 }}>{dateTime()}</div>
          <div style={{ textAlign:'center', fontSize:10, marginBottom:6 }}>{user.name}</div>
          <div style={{ borderTop:'1px dashed #000', margin:'4px 0' }}/>
          {currentOrder.map((i,idx) => (
            <div key={idx}>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:11 }}>
                <span style={{ flex:1 }}>{i.qty}x {i.name}{i.variant?` (${i.variant})`:''}</span>
                <span>{eur(Number(i.price)*Number(i.qty))}</span>
              </div>
              {i.note && <div style={{ fontSize:10, paddingLeft:8, fontStyle:'italic' }}>* {i.note}</div>}
            </div>
          ))}
          <div style={{ borderTop:'1px dashed #000', margin:'4px 0' }}/>
          {totalDiscount > 0 && (
            <>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:10 }}><span>Nëntotali</span><span>{eur(subtotal)}</span></div>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:10 }}><span>Zbritje</span><span>−{eur(totalDiscount)}</span></div>
            </>
          )}
          <div style={{ display:'flex', justifyContent:'space-between', fontWeight:'bold', fontSize:14, margin:'4px 0' }}><span>TOTALI</span><span>{eur(total)}</span></div>
          {splitCount > 1 && <div style={{ textAlign:'center', fontSize:10, margin:'4px 0' }}>Ndarë në {splitCount}: {eur(splitAmount)} secili</div>}
          <div style={{ borderTop:'1px dashed #000', margin:'4px 0' }}/>
          <div style={{ textAlign:'center', fontSize:10, marginTop:4 }}>{cafeFooter}</div>
        </div>
      </div>

      {/* ── Menyja: majtas në PC/tablet, poshtë në telefon (fshihet gjatë porosisë) ── */}
      {!(phone && screen === 'order') && (
        <nav style={phone
          ? { display:'flex', justifyContent:'space-around', alignItems:'center', background:C.surface, borderTop:`1px solid ${C.line}`, padding:'6px 4px calc(6px + env(safe-area-inset-bottom))', flexShrink:0 }
          : { width:92, display:'flex', flexDirection:'column', alignItems:'center', gap:6, background:C.surface, borderRight:`1px solid ${C.line}`, padding:'14px 8px', flexShrink:0 }}>
          {!phone && (
            <div title={user.name} style={{ width:44, height:44, borderRadius:12, background:avatarColor(user.avatar_color), color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:15, fontWeight:700, marginBottom:8 }}>{initials}</div>
          )}
          <button className="touch" onClick={backToTables} style={navBtn(screen === 'tables')}>
            <Icon name="tables"/>{t.tables || 'Tavolinat'}
          </button>
          {selectedTable && !phone && (
            <button className="touch" onClick={() => setScreen('order')} style={navBtn(screen === 'order')}>
              <Icon name="receipt"/>{t.order || 'Porosia'}
            </button>
          )}
          {!phone && <div style={{ flex:1 }}/>}
          <div style={{ ...navBtn(false), cursor:'default', color:C.text }} title={t.walletNow || 'Kuleta aktuale'}>
            <Icon name="wallet"/>
            <span className="num" style={{ fontSize:12, fontWeight:700 }}>{eur(wallet.current_wallet)}</span>
          </div>
          {!dayAlreadyClosed && (
            <button className="touch" onClick={() => setShowCloseDay(true)} style={navBtn(false)}>
              <Icon name="lock"/>{t.closeDay || 'Mbyll ditën'}
            </button>
          )}
          <button className="touch" onClick={onLogout} style={navBtn(false)}>
            <Icon name="logout"/>{t.out || 'Dil'}
          </button>
        </nav>
      )}

      {/* ── Pjesa kryesore ── */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden', minWidth:0 }}>

        {/* Shiriti i sipërm */}
        <header style={{ minHeight:60, background:C.surface, borderBottom:`1px solid ${C.line}`, display:'flex', alignItems:'center', padding: phone ? '8px 10px' : '8px 20px', gap:10, flexShrink:0 }}>
          {screen === 'order' && (
            <button className="touch" onClick={backToTables} aria-label={t.backToTables || 'Kthehu te tavolinat'} style={{ ...softBtn, padding: phone ? 0 : '0 14px', width: phone ? 44 : 'auto' }}>
              <Icon name="back" size={18}/>{!phone && (t.tables || 'Tavolinat')}
            </button>
          )}
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize: phone ? 17 : 19, fontWeight:700, color:C.text, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
              {screen === 'tables' ? (t.tables || 'Tavolinat') : (isToGo ? (t.toGo || 'Me vete') : selectedTable?.name)}
            </div>
            <div style={{ fontSize:13, color:C.text2, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
              {user.name}
              {happyDiscount > 0 && <span style={{ color:C.success, fontWeight:600 }}> · {t.happyHour || 'Ofertë me orar'} −{happyDiscount}%</span>}
              {dayAlreadyClosed && <span style={{ color:C.warn, fontWeight:600 }}> · {t.dayClosedOnlyPay || 'Dita e mbyllur: vetëm pagesa'}</span>}
            </div>
          </div>
          {screen === 'order' && canEdit && !phone && (
            <>
              <button className="touch" onClick={() => setIsToGo(v => !v)} aria-pressed={isToGo} style={{ ...softBtn, ...(isToGo ? { background:C.warnSoft, borderColor:C.warn, color:C.warn } : {}) }}>
                <Icon name="bag" size={18}/>{t.toGo || 'Me vete'}
              </button>
              <button className="touch" onClick={() => setShowMerge(true)} style={softBtn}>{t.merge || 'Bashko tavolinat'}</button>
            </>
          )}
          {!phone && <div className="num" style={{ fontSize:15, fontWeight:600, color:C.text2, marginLeft:6 }}>{hhmm(now)}</div>}
        </header>

        {/* ── TAVOLINAT ── */}
        {screen === 'tables' && (
          <div style={{ flex:1, overflowY:'auto', padding: phone ? 12 : 20 }}>
            <div style={{ display:'flex', flexWrap:'wrap', alignItems:'center', gap: phone ? '6px 14px' : '8px 24px', background:C.surface, border:`1px solid ${C.line}`, borderRadius:14, padding: phone ? '10px 14px' : '12px 20px', marginBottom: phone ? 12 : 18 }}>
              {[
                { label:t.free || 'Të lira',      value:tables.length - occupiedCount, dot:C.success },
                { label:t.occupied || 'Të zëna',  value:occupiedCount,                 dot:C.warn },
                { label:t.mine || 'Të miat',      value:mineCount,                     dot:C.primary },
              ].map(s => (
                <div key={s.label} style={{ display:'flex', alignItems:'center', gap:8, fontSize:14, color:C.text2 }}>
                  <span style={{ width:8, height:8, borderRadius:'50%', background:s.dot }}/>
                  {s.label}
                  <strong className="num" style={{ color:C.text, fontSize:16 }}>{s.value}</strong>
                </div>
              ))}
              <div style={{ flex:1 }}/>
              <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:14, color:C.text2, ...(phone ? { width:'100%', justifyContent:'space-between', borderTop:`1px solid ${C.lineSoft}`, paddingTop:8 } : {}) }}>
                {t.walletNow || 'Kuleta aktuale'}
                <strong className="num" style={{ color:C.text, fontSize:18 }}>{eur(wallet.current_wallet)}</strong>
              </div>
            </div>

            <div style={{ display:'grid', gridTemplateColumns: phone ? 'repeat(2, minmax(0,1fr))' : 'repeat(auto-fill, minmax(170px,1fr))', gap: phone ? 10 : 14 }}>
              {!dayAlreadyClosed && (
                <button className="touch" onClick={() => { setIsToGo(true); setSelectedTable({ id:'togo', name:t.toGo || 'Me vete' }); setScreen('order'); setCat('all') }} style={{
                  background:C.surface, border:`1.5px dashed ${C.primary}`, borderRadius:14, padding:'14px 16px', minHeight:104, cursor:'pointer',
                  display:'flex', flexDirection:'column', justifyContent:'space-between', alignItems:'flex-start', textAlign:'left', fontFamily:'inherit', color:C.primary
                }}>
                  <Icon name="bag" size={22}/>
                  <div>
                    <div style={{ fontSize:17, fontWeight:700 }}>{t.toGo || 'Me vete'}</div>
                    <div style={{ fontSize:13, color:C.text2 }}>{t.takeaway || 'Porosi për ta marrë me vete'}</div>
                  </div>
                </button>
              )}
              {tables.map(tbl => {
                const info     = tableInfo[String(tbl.id)]
                const occupied = !!info
                const isMine   = info?.waiter === user.name
                const disabled = dayAlreadyClosed && !occupied
                const status   = !occupied ? { dot:C.success, text:t.free1 || 'E lirë' }
                               : isMine   ? { dot:'#FFFFFF', text:t.mine1 || 'Imja' }
                               :            { dot:'#FFFFFF', text:info.waiter?.split(' ')[0] || (t.occupied1 || 'E zënë') }
                // E zënë: e gjithë karta ngjyroset (imja = blu në të gjelbër, e tjetrit = portokalli)
                const fill     = !occupied ? null : isMine ? C.primary : C.warn
                const fg       = fill ? '#FFFFFF' : C.text
                const fg2      = fill ? 'rgba(255,255,255,0.88)' : C.text2
                return (
                  <button key={tbl.id} className="touch" onClick={() => selectTable(tbl)} disabled={disabled} style={{
                    background: fill || C.surface, border: `1px solid ${fill || C.line}`,
                    borderRadius:14, padding:'14px 16px', minHeight:104, cursor: disabled ? 'default' : 'pointer',
                    display:'flex', flexDirection:'column', justifyContent:'space-between', textAlign:'left', fontFamily:'inherit',
                    opacity: disabled ? 0.45 : 1, gap:8
                  }}>
                    <div style={{ fontSize:17, fontWeight:700, color:fg, lineHeight:1.25, overflowWrap:'anywhere' }}>{tbl.name}</div>
                    <div style={{ width:'100%' }}>
                      {occupied && <div className="num" style={{ fontSize:20, fontWeight:700, color:fg, marginBottom:2 }}>{eur(info.total)}</div>}
                      <div style={{ display:'flex', alignItems:'center', gap:7, fontSize:13, color:fg2, fontWeight:500 }}>
                        <span style={{ width:8, height:8, borderRadius:'50%', background:status.dot, flexShrink:0 }}/>
                        <span style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{status.text}</span>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            {dayAlreadyClosed && (
              <div style={{ marginTop:20, background:C.surface, borderRadius:14, border:`1px solid ${C.line}`, padding: phone ? 16 : 20 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, gap:12, flexWrap:'wrap' }}>
                  <div style={{ fontSize:16, fontWeight:700, color:C.text }}>{t.todayReport || 'Raporti i sotëm: turni i mbyllur'}</div>
                  <button className="touch" onClick={() => { setReopenPin(''); setReopenError(''); setShowReopen(true) }} style={{ ...softBtn, background:C.primary, color:'#fff', border:'none' }}>
                    {t.reopenDay || 'Rihap ditën'}
                  </button>
                </div>
                {[
                  [t.startingCash || 'Fondi fillestar', eur(wallet.starting_cash)],
                  [t.ordersCount || 'Porosi',           wallet.total_orders],
                  [t.revenue || 'Të ardhurat',          eur(wallet.total_revenue)],
                  [t.discounts || 'Zbritje',            eur(wallet.total_discounts)],
                  [t.cashSales || 'Shitje me para në dorë', eur(wallet.cash_collected)],
                  [t.walletNow || 'Kuleta aktuale',     eur(wallet.current_wallet)],
                ].map(([k, v], i, a) => (
                  <div key={k} style={{ display:'flex', justifyContent:'space-between', padding:'9px 0', borderBottom: i < a.length - 1 ? `1px solid ${C.lineSoft}` : 'none', fontSize:15, fontWeight: i === a.length - 1 ? 700 : 400 }}>
                    <span style={{ color: i === a.length - 1 ? C.text : C.text2 }}>{k}</span>
                    <span className="num" style={{ color:C.text }}>{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── POROSIA ── */}
        {screen === 'order' && (
          <div style={{ flex:1, display:'flex', overflow:'hidden', minHeight:0 }}>
            {catsLeft && (
              <div style={{ width:150, background:C.surface, borderRight:`1px solid ${C.line}`, display:'flex', flexDirection:'column', padding:10, gap:4, overflowY:'auto', flexShrink:0 }}>
                {CATS.map(c => {
                  const on = cat === c.key
                  return (
                    <button key={c.key} className="touch" onClick={() => setCat(c.key)} aria-pressed={on} style={{
                      minHeight:48, padding:'0 14px', borderRadius:10, border:'none', textAlign:'left',
                      background: on ? C.primary : 'transparent', color: on ? '#fff' : C.text,
                      fontSize:15, fontWeight: on ? 700 : 500, fontFamily:'inherit', cursor:'pointer'
                    }}>{c.label}</button>
                  )
                })}
              </div>
            )}

            <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0 }}>
              {!catsLeft && (
                <div className="chips" style={{ display:'flex', gap:8, padding: phone ? '10px 12px' : '12px 16px', overflowX:'auto', background:C.surface, borderBottom:`1px solid ${C.line}`, flexShrink:0, scrollbarWidth:'none' }}>
                  {CATS.map(c => {
                    const on = cat === c.key
                    return (
                      <button key={c.key} className="touch" onClick={() => setCat(c.key)} aria-pressed={on} style={{
                        minHeight:44, padding:'0 16px', borderRadius:22, flexShrink:0, whiteSpace:'nowrap',
                        border:`1px solid ${on ? C.primary : C.line}`, background: on ? C.primary : C.surface,
                        color: on ? '#fff' : C.text, fontSize:14, fontWeight:600, fontFamily:'inherit', cursor:'pointer'
                      }}>{c.label}</button>
                    )
                  })}
                </div>
              )}

              <div style={{ flex:1, overflowY:'auto', padding: phone ? 12 : 16 }}>
                <div style={{ display:'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${phone ? 100 : 140}px, 1fr))`, gap: phone ? 8 : 10 }}>
                  {filtered.map(p => {
                    const hhPrice = happyDiscount > 0 ? Number(p.price) * (1 - happyDiscount / 100) : null
                    const inOrder = currentOrder.filter(i => i.id === p.id).reduce((s, i) => s + Number(i.qty), 0)
                    return (
                      <button key={p.id} className="touch" onClick={() => handleProductTap(p)} disabled={!canEdit} style={{
                        position:'relative', background:C.surface, border:`1px solid ${inOrder ? C.primary : C.line}`, borderRadius:12,
                        padding:'10px 12px', minHeight: phone ? 84 : 92, cursor: canEdit ? 'pointer' : 'default',
                        display:'flex', flexDirection:'column', justifyContent:'space-between', gap:6, textAlign:'left',
                        fontFamily:'inherit', opacity: canEdit ? 1 : 0.45
                      }}>
                        <div style={{ fontSize: phone ? 14 : 15, fontWeight:600, color:C.text, lineHeight:1.25, overflowWrap:'anywhere', paddingRight: inOrder ? 22 : 0 }}>{p.name}</div>
                        <div className="num" style={{ fontSize:15, fontWeight:700, color:C.text2 }}>
                          {hhPrice && <span style={{ fontSize:12, fontWeight:500, textDecoration:'line-through', marginRight:6 }}>{eur(p.price)}</span>}
                          {eur(hhPrice || p.price)}
                        </div>
                        {inOrder > 0 && (
                          <span className="num" style={{ position:'absolute', top:8, right:8, minWidth:22, height:22, padding:'0 6px', borderRadius:11, background:C.primary, color:'#fff', fontSize:12, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center' }}>{inOrder}</span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Shiriti poshtë kur porosia nuk shfaqet krah produkteve */}
              {!sideBySide && (
                <div style={{ padding: phone ? '8px 12px calc(8px + env(safe-area-inset-bottom))' : '10px 16px', background:C.surface, borderTop:`1px solid ${C.line}`, flexShrink:0 }}>
                  <button className="touch" onClick={() => setShowCart(true)} style={{
                    width:'100%', minHeight:52, padding:'0 16px', borderRadius:12, border:'none',
                    background: hasItems ? C.primary : C.hover, color: hasItems ? '#fff' : C.text2,
                    display:'flex', alignItems:'center', justifyContent:'space-between', gap:10, fontFamily:'inherit', cursor:'pointer'
                  }}>
                    <span className="num" style={{ fontSize:15, fontWeight:600 }}>{itemsLabel(itemCount)} · {eur(total)}</span>
                    <span style={{ fontSize:15, fontWeight:700, display:'flex', alignItems:'center', gap:4 }}>{t.viewOrder || 'Shiko porosinë'}<Icon name="chevron" size={18}/></span>
                  </button>
                </div>
              )}
            </div>

            {sideBySide && (
              <aside style={{ width: width >= 1400 ? 380 : 340, background:C.surface, borderLeft:`1px solid ${C.line}`, display:'flex', flexDirection:'column', flexShrink:0 }}>
                {orderPanel}
              </aside>
            )}
          </div>
        )}
      </div>

      {/* Porosia si faqe më vete (telefon) ose panel anësor (tablet vertikal) */}
      {cartOpen && screen === 'order' && (
        <div style={{ position:'fixed', inset:0, zIndex:150, background: phone ? C.surface : 'rgba(32,42,48,0.35)', display:'flex', justifyContent:'flex-end' }}
          onClick={e => { if (e.target === e.currentTarget) setShowCart(false) }}>
          <div style={{ width: phone ? '100%' : 'min(440px, 100%)', height:'100%', background:C.surface, display:'flex', flexDirection:'column', boxShadow: phone ? 'none' : '-8px 0 24px rgba(32,42,48,0.12)' }}>
            {orderPanel}
          </div>
        </div>
      )}

      {/* ── Veprime (telefon) ── */}
      {showActions && (
        <Sheet title={t.actions || 'Veprime'} onClose={() => setShowActions(false)}>
          {[
            canEdit && { label: isToGo ? (t.notToGo || 'Hiqe nga “Me vete”') : (t.markToGo || 'Shëno si “Me vete”'), onClick: () => setIsToGo(v => !v) },
            canEdit && { label:t.discount || 'Zbritje', onClick: () => setShowDiscount(true), disabled:!hasItems },
            { label:t.cash || 'Para në dorë', onClick: () => { setCashGiven(''); setShowCash(true) }, disabled:!hasItems },
            { label:t.split || 'Ndaj pagesën', onClick: () => setShowSplit(true), disabled:!hasItems },
            canEdit && !isToGo && { label:t.merge || 'Bashko tavolinat', onClick: () => setShowMerge(true) },
            canEdit && { label:t.clearOrder || 'Pastro porosinë', onClick: () => setConfirmClear(true), disabled:!hasItems, danger:true },
          ].filter(Boolean).map(a => (
            <button key={a.label} className="touch" disabled={a.disabled} onClick={() => { setShowActions(false); a.onClick() }} style={{
              width:'100%', minHeight:52, padding:'0 16px', border:'none', borderBottom:`1px solid ${C.lineSoft}`, background:'transparent',
              textAlign:'left', fontSize:16, fontWeight:500, fontFamily:'inherit', cursor: a.disabled ? 'default' : 'pointer',
              color: a.disabled ? C.muted : a.danger ? C.danger : C.text
            }}>{a.label}</button>
          ))}
        </Sheet>
      )}

      {/* ── Konfirmimi për pastrimin e porosisë ── */}
      {confirmClear && (
        <Modal title={t.clearOrderQ || 'Pastro porosinë?'} onClose={() => setConfirmClear(false)}>
          <div style={{ fontSize:15, color:C.text2, marginBottom:20, lineHeight:1.5 }}>
            {(t.clearOrderMsg || 'Të gjithë artikujt e {table} do të hiqen nga porosia.').replace('{table}', isToGo ? (t.toGo || 'Me vete') : (selectedTable?.name || ''))}
          </div>
          <div style={{ display:'flex', gap:10 }}>
            <button className="touch" onClick={() => setConfirmClear(false)} style={{ ...softBtn, flex:1, minHeight:48 }}>{t.cancel || 'Anulo'}</button>
            <button className="touch" onClick={clearOrder} style={{ ...softBtn, flex:1, minHeight:48, background:C.danger, borderColor:C.danger, color:'#fff' }}>{t.clearOrder || 'Pastro porosinë'}</button>
          </div>
        </Modal>
      )}

      {/* ── STARTING CASH MODAL ── */}
      {showStartingCash && (
        <div style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:300, padding:24 }}>
          <div style={{ background:'#fff', borderRadius:24, padding:'32px 28px', width:'100%', maxWidth:380, boxShadow:'0 12px 32px rgba(32,42,48,0.18)' }}>
            <div style={{ textAlign:'center', marginBottom:28 }}>
              <div style={{ fontSize:20, fontWeight:700, color:'#202A30', marginBottom:6 }}>
                Mirë se erdhe, {user.name.split(' ')[0]}!
              </div>
              <div style={{ fontSize:14, color:'#52616A', lineHeight:1.6 }}>
                Sa para ke në kuletë në fillim të ditës?<br/>
                <span style={{ fontSize:12, color:'#6B7A82' }}>Kjo pyetje shfaqet vetëm një herë në ditë</span>
              </div>
            </div>
            <div style={{ marginBottom:20 }}>
              <div style={{ padding:'16px', background:'#F5F6F7', border:'2px solid #DCE2E4', borderRadius:14, textAlign:'right', fontSize:32, fontWeight:700, color:'#202A30', marginBottom:12, letterSpacing:'-1px' }}>
                {(startingCashInput || '0').replace('.', ',')} €
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
                {[7,8,9,4,5,6,1,2,3].map(n => (
                  <button key={n} className="touch" onClick={() => {
                    if (startingCashInput.includes('.') && startingCashInput.split('.')[1]?.length >= 2) return
                    setStartingCashInput(p => p + String(n))
                  }} style={{ height:56, borderRadius:12, background:'#EEF1F2', border:'1px solid #DCE2E4', color:'#202A30', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>{n}</button>
                ))}
                <button className="touch" onClick={() => { if (!startingCashInput.includes('.')) setStartingCashInput(p => p + '.') }} style={{ height:56, borderRadius:12, background:'#EEF1F2', border:'1px solid #DCE2E4', color:'#202A30', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>,</button>
                <button className="touch" onClick={() => setStartingCashInput(p => p + '0')} style={{ height:56, borderRadius:12, background:'#EEF1F2', border:'1px solid #DCE2E4', color:'#202A30', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>0</button>
                <button className="touch" onClick={() => setStartingCashInput(p => p.slice(0,-1))} style={{ height:56, borderRadius:12, background:'#FBEDEA', border:'1px solid #F0CFC7', color:'#B3402A', fontSize:18, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>⌫</button>
              </div>
            </div>
            <div style={{ display:'flex', gap:8, marginBottom:20 }}>
              {[20, 30, 50, 100].map(amt => (
                <button key={amt} className="touch" onClick={() => setStartingCashInput(String(amt))} style={{ flex:1, padding:'10px 0', background:'#F5F6F7', border:'1px solid #DCE2E4', borderRadius:10, color:'#3A474F', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                  {amt} €
                </button>
              ))}
            </div>
            <button className="touch" onClick={confirmStartingCash} style={{ width:'100%', padding:'18px', background:'#216568', border:'none', borderRadius:16, color:'#fff', fontSize:16, fontWeight:700, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(32,42,48,0.3)' }}>
              {startingCashInput && Number(startingCashInput) > 0
                ? `Fillo me ${eur(Number(startingCashInput))} në kuletë`
                : 'Fillo pa para në kuletë'
              }
            </button>
          </div>
        </div>
      )}

      {/* ── REOPEN DAY MODAL ── */}
      {showReopen && (
        <div style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:120, padding:24 }}>
          <div style={{ background:'#fff', width:'100%', maxWidth:340, borderRadius:20, padding:24, boxShadow:'0 12px 32px rgba(32,42,48,0.18)' }}>
            <div style={{ fontSize:17, fontWeight:700, color:'#202A30', marginBottom:6 }}>Rihap ditën</div>
            <div style={{ fontSize:13, color:'#52616A', marginBottom:16 }}>Shkruaj PIN-in e administratorit për të vazhduar punën sot.</div>
            <input type="password" inputMode="numeric" autoFocus value={reopenPin}
              onChange={e => setReopenPin(e.target.value.replace(/\D/g, ''))}
              onKeyDown={e => { if (e.key === 'Enter' && reopenPin) handleReopenDay() }}
              placeholder="PIN"
              style={{ width:'100%', padding:'14px 16px', border:'1px solid #DCE2E4', borderRadius:12, fontSize:22, letterSpacing:'0.3em', textAlign:'center', outline:'none', boxSizing:'border-box', fontFamily:'inherit' }} />
            {reopenError && <div style={{ marginTop:10, fontSize:12, fontWeight:600, color:'#A33A24' }}>{reopenError}</div>}
            <div style={{ display:'flex', gap:8, marginTop:18 }}>
              <button className="touch" onClick={() => setShowReopen(false)} style={{ flex:1, padding:'14px', background:'#EEF1F2', border:'none', borderRadius:12, color:'#52616A', fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>Anulo</button>
              <button className="touch" onClick={handleReopenDay} disabled={!reopenPin} style={{ flex:1, padding:'14px', background:reopenPin?'#216568':'#A9C4C5', border:'none', borderRadius:12, color:'#fff', fontSize:13, fontWeight:700, cursor:reopenPin?'pointer':'not-allowed', fontFamily:'inherit' }}>Rihap</button>
            </div>
          </div>
        </div>
      )}

      {/* ── PRINT BILL MODAL (fallback) ── */}
      {showBill && (
        <div style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:260, padding:24 }}>
          <div style={{ background:'#fff', color:'#202A30', width:'100%', maxWidth:300, borderRadius:20, overflow:'hidden', boxShadow:'0 12px 32px rgba(32,42,48,0.18)' }}>
            <div style={{ background:'#F5F6F7', padding:'14px 20px', borderBottom:'1px solid #DCE2E4', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontSize:14, fontWeight:700, color:'#202A30' }}>Porosia: {selectedTable?.name}</div>
              <span style={{ background:'#EAF4EE', border:'1px solid #C3DFCC', color:'#2E7D4F', fontSize:10, fontWeight:700, padding:'3px 10px', borderRadius:20 }}>E hapur</span>
            </div>
            {printError && (
              <div style={{ margin:'14px 14px 0', padding:'10px 12px', background:'#FBEDEA', border:'1px solid #F0CFC7', borderRadius:10, color:'#A33A24', fontSize:12, fontWeight:600 }}>
                Printimi dështoi: {printError}
              </div>
            )}
            <div style={{ padding:'20px 22px 16px' }}><ReceiptContent /></div>
            <div style={{ padding:'0 14px 10px', display:'flex', gap:8 }}>
              <button className="touch" onClick={handlePrintBill} style={{ flex:1, padding:'14px', background:'#216568', border:'none', borderRadius:14, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                Printo
              </button>
              <button className="touch" onClick={() => setShowBill(false)} style={{ flex:1, padding:'14px', background:'#216568', border:'none', borderRadius:14, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                Mbyll
              </button>
            </div>
            <div style={{ padding:'0 14px 16px', textAlign:'center', fontSize:11, color:'#6B7A82' }}>
              Tavolina mbetet e hapur
            </div>
          </div>
        </div>
      )}

      {/* ── PAY RECEIPT MODAL ── */}
      {showPayReceipt && (
        <div style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:260, padding:24 }}>
          <div style={{ background:'#fff', color:'#202A30', width:'100%', maxWidth:300, borderRadius:20, overflow:'hidden', boxShadow:'0 12px 32px rgba(32,42,48,0.18)' }}>
            <div style={{ background:'#EAF4EE', padding:'14px 20px', borderBottom:'1px solid #C3DFCC', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontSize:14, fontWeight:700, color:'#2E7D4F' }}>Pagesa u krye</div>
              <span style={{ background:'#2E7D4F', color:'#fff', fontSize:10, fontWeight:700, padding:'3px 10px', borderRadius:20 }}>Paguar</span>
            </div>
            <div style={{ padding:'20px 22px 16px' }}><ReceiptContent /></div>
            <div style={{ padding:'0 14px 16px' }}>
              <button className="touch" onClick={finishPay} style={{ width:'100%', padding:'18px', background:'#2E7D4F', border:'none', borderRadius:14, color:'#fff', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(79,125,71,0.4)' }}>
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
            <button className="touch" onClick={() => setDiscountType('percent')} style={{ flex:1, padding:'12px', borderRadius:10, border:'none', cursor:'pointer', background:discountType==='percent'?'#216568':'#EEF1F2', color:discountType==='percent'?'#fff':'#52616A', fontSize:13, fontWeight:700, fontFamily:'inherit' }}>{t.percent||'% Percent'}</button>
            <button className="touch" onClick={() => setDiscountType('fixed')}   style={{ flex:1, padding:'12px', borderRadius:10, border:'none', cursor:'pointer', background:discountType==='fixed'?'#216568':'#EEF1F2', color:discountType==='fixed'?'#fff':'#52616A', fontSize:13, fontWeight:700, fontFamily:'inherit' }}>{t.fixed||'€ Fixed'}</button>
          </div>
          <NumPad value={discountInput} onChange={setDiscountInput} suffix={discountType==='percent'?'%':'€'} />
          <div style={{ display:'flex', gap:8, marginTop:16 }}>
            <button className="touch" onClick={() => { setDiscount(Number(discountInput)||0); setShowDiscount(false) }} style={{ flex:1, padding:'14px', background:'#216568', border:'none', borderRadius:12, color:'#fff', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
              {t.applyDiscount||'Apply'}
            </button>
            {discount > 0 && (
              <button className="touch" onClick={() => { setDiscount(0); setDiscountInput(''); setShowDiscount(false) }} style={{ padding:'14px 16px', background:'#FBEDEA', border:'1px solid #F0CFC7', borderRadius:12, color:'#B3402A', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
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
            <div style={{ fontSize:12, color:'#6B7A82', fontWeight:600, marginBottom:4 }}>{t.orderTotal||'Order Total'}</div>
            <div className="display" style={{ fontSize:34, fontWeight:600, color:'#202A30' }}>{eur(total)}</div>
          </div>
          <div style={{ fontSize:11, color:'#6B7A82', fontWeight:700, marginBottom:8 }}>{t.cashGiven||'Cash Given'}</div>
          <NumPad value={cashGiven} onChange={setCashGiven} suffix="€" />
          {cashGiven && (
            <div style={{ marginTop:16, padding:'14px', background:change>=0?'#EAF4EE':'#FBEDEA', borderRadius:12, border:`1px solid ${change>=0?'#C3DFCC':'#F0CFC7'}`, textAlign:'center' }}>
              <div style={{ fontSize:12, color:change>=0?'#2E7D4F':'#B3402A', fontWeight:700, marginBottom:4 }}>
                {change>=0 ? (t.changeDue||'Change') : (t.notEnough||'Not Enough')}
              </div>
              <div className="display" style={{ fontSize:36, fontWeight:600, color:change>=0?'#2E7D4F':'#B3402A' }}>{eur(Math.abs(change))}</div>
            </div>
          )}
        </Modal>
      )}

      {/* ── SPLIT MODAL ── */}
      {showSplit && (
        <Modal title={t.splitBill||'Split Bill'} onClose={() => setShowSplit(false)}>
          <div style={{ textAlign:'center', marginBottom:20 }}>
            <div style={{ fontSize:12, color:'#6B7A82', fontWeight:600, marginBottom:4 }}>{t.totalToSplit||'Total'}</div>
            <div className="display" style={{ fontSize:34, fontWeight:600, color:'#202A30' }}>{eur(total)}</div>
          </div>
          <div style={{ fontSize:11, color:'#6B7A82', fontWeight:700, marginBottom:12 }}>{t.splitBetween||'Split between'}</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:8, marginBottom:20 }}>
            {[1,2,3,4,5,6,8,10].map(n => (
              <button key={n} className="touch" onClick={() => setSplitCount(n)} style={{ padding:'14px 0', borderRadius:12, border:'none', cursor:'pointer', background:splitCount===n?'#216568':'#EEF1F2', color:splitCount===n?'#fff':'#52616A', fontSize:16, fontWeight:700, fontFamily:'inherit' }}>{n}</button>
            ))}
          </div>
          <div style={{ padding:'16px', background:'#E5EFEF', borderRadius:12, border:'1px solid #BFD6D7', textAlign:'center', marginBottom:16 }}>
            <div style={{ fontSize:12, color:'#216568', fontWeight:700, marginBottom:4 }}>{t.eachPays||'Each pays'}</div>
            <div className="display" style={{ fontSize:36, fontWeight:600, color:'#216568' }}>{eur(splitAmount)}</div>
          </div>
          <button className="touch" onClick={() => setShowSplit(false)} style={{ width:'100%', padding:'14px', background:'#216568', border:'none', borderRadius:12, color:'#fff', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
            {t.confirmSplit||'Confirm'}
          </button>
        </Modal>
      )}

      {/* ── MERGE MODAL ── */}
      {showMerge && (
        <Modal title={t.mergeTables||'Merge Tables'} onClose={() => setShowMerge(false)}>
          <div style={{ fontSize:13, color:'#52616A', marginBottom:16 }}>{t.mergeDesc||'Orders will be combined.'}</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
            {tables.filter(tb => tb.id !== selectedTable?.id).map(tbl => {
              const info = tableInfo[String(tbl.id)]
              return (
                <button key={tbl.id} className="touch" onClick={() => mergeTable(tbl)} style={{ padding:'14px 8px', borderRadius:12, border:'none', cursor:'pointer', background:info?'#A33A24':'#2E7D4F', color:'#fff', fontSize:13, fontWeight:700, fontFamily:'inherit', display:'flex', flexDirection:'column', gap:4 }}>
                  <div>{tbl.name}</div>
                  {info && <div style={{ fontSize:10, opacity:0.8 }}>{eur(Number(info.total))}</div>}
                </button>
              )
            })}
          </div>
        </Modal>
      )}

      {/* ── NOTE MODAL ── */}
      {showNote && (
        <Modal title={t.addNote||'Add Note'} onClose={() => setShowNote(null)}>
          <div style={{ fontSize:13, color:'#52616A', marginBottom:12 }}>{t.addNoteTip||'Add a note for this item'}</div>
          <textarea value={noteText} onChange={e => setNoteText(e.target.value)} placeholder={t.notePlaceholder||'e.g. No sugar...'} rows={3} style={{ width:'100%', padding:'12px 14px', background:'#F5F6F7', border:'1px solid #DCE2E4', borderRadius:12, color:'#202A30', fontSize:14, fontFamily:'inherit', resize:'none', outline:'none', boxSizing:'border-box' }} />
          <div style={{ display:'flex', gap:8, marginTop:14 }}>
            <button className="touch" onClick={() => { setItemNote(showNote, noteText); setShowNote(null) }} style={{ flex:1, padding:'14px', background:'#216568', border:'none', borderRadius:12, color:'#fff', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
              {t.saveNote||'Save'}
            </button>
            {noteText && (
              <button className="touch" onClick={() => { setItemNote(showNote,''); setNoteText(''); setShowNote(null) }} style={{ padding:'14px 16px', background:'#FBEDEA', border:'1px solid #F0CFC7', borderRadius:12, color:'#B3402A', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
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
            <button className="touch" onClick={() => addProduct(showVariants)} style={{ padding:'16px', background:'#EEF1F2', border:'1px solid #DCE2E4', borderRadius:12, cursor:'pointer', display:'flex', justifyContent:'space-between', alignItems:'center', fontFamily:'inherit' }}>
              <span style={{ fontSize:14, fontWeight:700, color:'#202A30' }}>{t.standard||'Standard'}</span>
              <span style={{ fontSize:14, fontWeight:700, color:'#216568' }}>{eur(Number(showVariants.price))}</span>
            </button>
            {variants.map(v => (
              <button key={v.id} className="touch" onClick={() => addProduct(showVariants, v)} style={{ padding:'16px', background:'#EEF1F2', border:'1px solid #DCE2E4', borderRadius:12, cursor:'pointer', display:'flex', justifyContent:'space-between', alignItems:'center', fontFamily:'inherit' }}>
                <span style={{ fontSize:14, fontWeight:700, color:'#202A30' }}>{v.name}</span>
                <span style={{ fontSize:14, fontWeight:700, color:'#216568' }}>
                  {eur((Number(showVariants.price)+Number(v.price_diff)))}
                  {v.price_diff > 0 && <span style={{ fontSize:11, color:'#6B7A82', marginLeft:4 }}>+{eur(Number(v.price_diff))}</span>}
                </span>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {/* ── CLOSE DAY MODAL ── */}
      {showCloseDay && (
        <div style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
          <div style={{ background:'#fff', borderRadius:20, padding:'28px 26px', width:'100%', maxWidth:420, boxShadow:'0 12px 32px rgba(32,42,48,0.18)' }}>
            <div style={{ fontSize:20, fontWeight:700, color:'#202A30', marginBottom:8 }}>Mbyll ditën</div>
            <div style={{ fontSize:14, color:'#52616A', marginBottom:24, lineHeight:1.7 }}>
              Pasi të mbyllësh turnin:<br/>
              <span style={{ color:'#2E7D4F' }}>•</span> Raporti i ditës ruhet<br/>
              <span style={{ color:'#2E7D4F' }}>•</span> Llogaritet kuleta finale<br/>
              <span style={{ color:'#946010' }}>•</span> Nuk mund të hapësh tavolina të reja<br/>
              <span style={{ color:'#946010' }}>•</span> Mund të paguash tavolinat ekzistuese
            </div>
            <div style={{ background:'#F5F6F7', borderRadius:14, padding:'16px', marginBottom:20, border:'1px solid #DCE2E4' }}>
              <div style={{ fontSize:12, color:'#6B7A82', fontWeight:700, marginBottom:12 }}>
                Gjendja e kuletës
              </div>
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:14, color:'#52616A' }}>Fondi fillestar</span>
                  <span style={{ fontSize:16, fontWeight:700, color:'#52616A' }}>{eur(wallet.starting_cash)}</span>
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:14, color:'#2E7D4F' }}>+ Shitje me para në dorë</span>
                  <span style={{ fontSize:16, fontWeight:700, color:'#2E7D4F' }}>{eur(wallet.cash_collected)}</span>
                </div>
                <div style={{ borderTop:'1px solid #DCE2E4', paddingTop:8, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:14, fontWeight:700, color:'#202A30' }}>= Kuleta aktuale</span>
                  <span className="display" style={{ fontSize:21, fontWeight:600, color:'#202A30' }}>{eur(wallet.current_wallet)}</span>
                </div>
              </div>
            </div>
            <div style={{ display:'flex', gap:10 }}>
              <button className="touch" onClick={handleCloseDay} style={{ flex:1, padding:'16px', background:'#216568', border:'none', borderRadius:14, color:'#fff', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                Mbyll ditën
              </button>
              <button className="touch" onClick={() => setShowCloseDay(false)} style={{ flex:1, padding:'16px', background:'#EEF1F2', border:'1px solid #DCE2E4', borderRadius:14, color:'#52616A', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                Anulo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── DAY CLOSED SUCCESS ── */}
      {closeDayDone && closeDayStats && (
        <div style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
          <div style={{ background:'#fff', borderRadius:20, padding:'28px 26px', width:'100%', maxWidth:420, boxShadow:'0 12px 32px rgba(32,42,48,0.18)' }}>
            <div style={{ textAlign:'center', marginBottom:24 }}>
              <div style={{ fontSize:20, fontWeight:700, color:'#202A30', marginBottom:4 }}>Turni u mbyll</div>
              <div style={{ fontSize:13, color:'#6B7A82' }}>
                {dateTime().slice(0,10)}
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:16 }}>
              <div style={{ background:'#E5EFEF', borderRadius:12, padding:'14px 16px', border:'1px solid #BFD6D7' }}>
                <div style={{ fontSize:10, color:'#216568', fontWeight:700, marginBottom:6 }}>Porosi</div>
                <div className="display" style={{ fontSize:23, fontWeight:600, color:'#216568' }}>{closeDayStats.total_orders||0}</div>
              </div>
              <div style={{ background:'#FBEDEA', borderRadius:12, padding:'14px 16px', border:'1px solid #F0CFC7' }}>
                <div style={{ fontSize:10, color:'#B3402A', fontWeight:700, marginBottom:6 }}>Zbritje</div>
                <div className="display" style={{ fontSize:23, fontWeight:600, color:'#B3402A' }}>{eur(Number(closeDayStats.total_discounts||0))}</div>
              </div>
            </div>
            <div style={{ background:'#F5F6F7', border:'1px solid #DCE2E4', borderRadius:14, padding:'18px 20px', marginBottom:12 }}>
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:13, color:'#6B7A82' }}>Fondi fillestar</span>
                  <span style={{ fontSize:16, fontWeight:700, color:'#6B7A82' }}>{eur(Number(closeDayStats.starting_cash||0))}</span>
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:13, color:'#2E7D4F' }}>Shitje me para në dorë</span>
                  <span style={{ fontSize:16, fontWeight:700, color:'#2E7D4F' }}>
                    +{eur(Math.max(0, Number(closeDayStats.total_revenue||0)))}
                  </span>
                </div>
                <div style={{ borderTop:'1px solid #DCE2E4', paddingTop:10, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:14, fontWeight:700, color:'#202A30' }}>Kuleta aktuale</span>
                  <span className="display" style={{ fontSize:29, fontWeight:600, color:'#2E7D4F' }}>
                    {eur((closeDayStats.current_wallet ?? (Number(closeDayStats.starting_cash||0)+Math.max(0,Number(closeDayStats.total_revenue||0)))))}
                  </span>
                </div>
              </div>
            </div>
            <div style={{ background:'#FBF3E3', border:'1px solid #EBD3A5', borderRadius:12, padding:'12px 16px', marginBottom:20, textAlign:'center' }}>
              <span style={{ fontSize:13, color:'#6B4A0E' }}>
                Numëroni paratë në kuletë dhe kontrollojini me menaxherin.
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
            }} style={{ width:'100%', padding:'16px', background:'#2E7D4F', border:'none', borderRadius:14, color:'#fff', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(79,125,71,0.35)' }}>
              Vazhdo
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', backdropFilter:'blur(8px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
      <div style={{ background:'#fff', borderRadius:20, padding:'24px 22px', width:'100%', maxWidth:380, boxShadow:'0 12px 32px rgba(32,42,48,0.18)' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
          <div style={{ fontSize:17, fontWeight:700, color:'#202A30' }}>{title}</div>
          <button className="touch" onClick={onClose} aria-label="Mbyll" style={{ width:44, height:44, borderRadius:10, background:'#EEF1F2', border:'none', cursor:'pointer', fontSize:16, color:'#52616A', display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

// Menu që del nga poshtë (telefon)
function Sheet({ title, onClose, children }) {
  return (
    <div onClick={e => { if (e.target === e.currentTarget) onClose() }} style={{ position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', display:'flex', alignItems:'flex-end', justifyContent:'center', zIndex:220 }}>
      <div style={{ background:C.surface, width:'100%', maxWidth:520, borderRadius:'16px 16px 0 0', paddingBottom:'env(safe-area-inset-bottom)' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 8px 6px 16px', borderBottom:`1px solid ${C.line}` }}>
          <div style={{ fontSize:17, fontWeight:700, color:C.text }}>{title}</div>
          <button onClick={onClose} aria-label="Mbyll" style={{ width:44, height:44, border:'none', background:'transparent', color:C.text2, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}><Icon name="close"/></button>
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
      <div style={{ padding:'14px', background:'#F5F6F7', border:'1px solid #DCE2E4', borderRadius:12, textAlign:'right', fontSize:28, fontWeight:700, color:'#202A30', marginBottom:12, minHeight:60, letterSpacing:'-0.5px' }}>
        {(value||'0').replace('.', ',')}{suffix === '€' ? ' €' : suffix}
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
        {[7,8,9,4,5,6,1,2,3].map(n => (
          <button key={n} className="touch" onClick={() => press(String(n))} style={{ height:54, borderRadius:12, background:'#EEF1F2', border:'1px solid #DCE2E4', color:'#202A30', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>{n}</button>
        ))}
        <button className="touch" onClick={() => press('.')} style={{ height:54, borderRadius:12, background:'#EEF1F2', border:'1px solid #DCE2E4', color:'#202A30', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>,</button>
        <button className="touch" onClick={() => press('0')} style={{ height:54, borderRadius:12, background:'#EEF1F2', border:'1px solid #DCE2E4', color:'#202A30', fontSize:20, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>0</button>
        <button className="touch" onClick={() => press('C')} style={{ height:54, borderRadius:12, background:'#FBEDEA', border:'1px solid #F0CFC7', color:'#B3402A', fontSize:16, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>C</button>
      </div>
    </div>
  )
}