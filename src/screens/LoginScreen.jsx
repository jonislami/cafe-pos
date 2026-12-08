import { useState, useEffect, useRef } from 'react'
import { useLang } from '../lang/LangContext'

const DEMO_STAFF = [
  { id:1, name:'Marco Romano', role:'admin',  pin:'1234', avatar_color:'#3b82f6' },
  { id:2, name:'Sofia Greco',  role:'waiter', pin:'1111', avatar_color:'#16a34a' },
  { id:3, name:'Luca Bianchi', role:'waiter', pin:'2222', avatar_color:'#f97316' },
]

export default function LoginScreen({ onLogin }) {
  const t = useLang()

  const [pin,        setPin]        = useState('')
  const [error,      setError]      = useState(false)
  const [loading,    setLoading]    = useState(false)
  const [shake,      setShake]      = useState(false)
  const [clickCount, setClickCount] = useState(0)
  const [showRevoke, setShowRevoke] = useState(false)
  const [revokeKey,  setRevokeKey]  = useState('')
  const [revokeMsg,  setRevokeMsg]  = useState('')
  const [licInfo,    setLicInfo]    = useState(null)
  const [cafeName,   setCafeName]   = useState('CaféPOS')
  const [time,       setTime]       = useState(new Date())

  const buffer    = useRef('')
  const timer     = useRef(null)
  const lastKey   = useRef(0)
  const isRFID    = useRef(false)

  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.getSettings().then(s => {
        if (s?.cafe_name) setCafeName(s.cafe_name)
      }).catch(()=>{})
    }

    const clock = setInterval(() => setTime(new Date()), 1000)

    function handleKey(e) {
      const now = Date.now()
      const timeSinceLast = now - lastKey.current
      lastKey.current = now

      // RFID reader sends characters very fast (< 50ms between each)
      // Human typing is much slower (> 100ms)
      // We use this to distinguish RFID from manual typing

      // Skip if revoke panel is open and INPUT is focused
      if (showRevoke && document.activeElement?.tagName === 'INPUT') return

      if (e.key === 'Enter') {
        const uid = buffer.current.trim()
        console.log('RFID scan:', uid) // debug
        if (uid.length >= 4 && isRFID.current) {
          checkRFID(uid)
        }
        buffer.current = ''
        isRFID.current = false
        clearTimeout(timer.current)
        return
      }

      if (e.key.length === 1) {
        // If characters come faster than 50ms → RFID reader
        if (timeSinceLast < 50) {
          isRFID.current = true
        }

        // If first character comes very fast after previous → still RFID
        if (buffer.current.length === 0) {
          isRFID.current = false // reset, wait for next char to confirm
        }

        buffer.current += e.key

        clearTimeout(timer.current)
        timer.current = setTimeout(() => {
          // Timeout — if RFID and no Enter came, try anyway
          if (buffer.current.length >= 4 && isRFID.current) {
            checkRFID(buffer.current.trim())
          }
          buffer.current = ''
          isRFID.current = false
        }, 150)
      }
    }

    // useCapture:true — catches events before any other handler
    window.addEventListener('keydown', handleKey, true)

    return () => {
      window.removeEventListener('keydown', handleKey, true)
      clearInterval(clock)
      clearTimeout(timer.current)
    }
  }, [showRevoke])

  async function checkRFID(uid) {
    try {
      if (!window.electronAPI) return
      console.log('Trying RFID login with:', uid)
      const emp = await window.electronAPI.rfidLogin(uid)
      if (emp) {
        onLogin(emp)
      } else {
        console.log('No employee found for UID:', uid)
      }
    } catch(e) {
      console.error('RFID login error:', e)
    }
  }

  function handleNumber(num) {
    if (loading || pin.length >= 4) return
    const next = pin + num
    setPin(next)
    setError(false)
    if (next.length === 4) submit(next)
  }

  function handleDelete() {
    setPin(p => p.slice(0,-1))
    setError(false)
  }

  async function submit(finalPin) {
    setLoading(true)
    try {
      let emp
      if (window.electronAPI) {
        emp = await window.electronAPI.pinLogin(finalPin)
      } else {
        emp = DEMO_STAFF.find(s => s.pin === finalPin)
      }
      if (emp) onLogin(emp)
      else triggerError()
    } catch(e) {
      triggerError()
    } finally {
      setLoading(false)
    }
  }

  function triggerError() {
    setError(true); setShake(true)
    setTimeout(() => {
      setPin(''); setError(false); setShake(false); setLoading(false)
    }, 700)
  }

  async function openLicensePanel() {
    setRevokeKey(''); setRevokeMsg(''); setShowRevoke(true)
    try {
      if (window.electronAPI) setLicInfo(await window.electronAPI.checkLicense())
    } catch(e) { setLicInfo(null) }
  }

  function handleLogoClick() {
    const next = clickCount + 1
    setClickCount(next)
    if (next >= 5) { setClickCount(0); openLicensePanel() }
  }

  async function handleRevokeSubmit() {
    if (!revokeKey.trim()) return
    setRevokeMsg('')
    try {
      if (!window.electronAPI) { setRevokeMsg('Not available in browser'); return }
      const result = await window.electronAPI.activateLicense(revokeKey.trim())
      if (result.expired) {
        setRevokeMsg(t.licenseRevoked)
        setTimeout(() => window.location.reload(), 2000)
      } else if (result.valid) {
        setLicInfo(result)
        setRevokeMsg(`${t.licenseUpdated} ${result.lifetime ? (t.licenseLifetime||'Pa afat') : `${t.licenseValidUntil||'Vlen deri më'} ${result.expiry}`}`)
        setTimeout(() => window.location.reload(), 2000)
      } else {
        setRevokeMsg('Error: ' + (result.reason || 'Invalid key'))
      }
    } catch(e) { setRevokeMsg('Error: ' + (e?.message || e)) }
  }

  return (
    <div style={{
      display:'flex', height:'var(--app-h, 100vh)', overflow:'hidden',
      fontFamily:'"Inter",system-ui,sans-serif'
    }}>
      <style>{`
        @keyframes shake {
          0%,100%{transform:translateX(0)}
          20%{transform:translateX(-8px)} 40%{transform:translateX(8px)}
          60%{transform:translateX(-5px)} 80%{transform:translateX(5px)}
        }
        @keyframes fadeIn { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        .pin-btn { transition: all .1s; }
        .pin-btn:hover { background: #f1f5f9 !important; }
        .pin-btn:active { transform: scale(0.92) !important; }
      `}</style>

      {/* Left — Branding */}
      <div style={{
        width:'42%',
        background:'linear-gradient(160deg, #0f1117 0%, #1a1f2e 100%)',
        display:'flex', flexDirection:'column', alignItems:'center',
        justifyContent:'center', padding:48, position:'relative', overflow:'hidden'
      }}>
        <div style={{ position:'absolute', top:-100, right:-100, width:400, height:400, borderRadius:'50%', background:'rgba(37,99,235,0.04)', pointerEvents:'none' }}/>
        <div style={{ position:'absolute', bottom:-80, left:-80, width:300, height:300, borderRadius:'50%', background:'rgba(22,163,74,0.04)', pointerEvents:'none' }}/>

        {/* Logo */}
        <div onClick={handleLogoClick} style={{ textAlign:'center', animation:'fadeIn .5s ease', cursor:'default' }}>
          <div style={{
            width:80, height:80,
            background:'linear-gradient(135deg,#2563eb,#1d4ed8)',
            borderRadius:22, display:'flex', alignItems:'center', justifyContent:'center',
            margin:'0 auto 24px', fontSize:36, fontWeight:900, color:'#fff',
            boxShadow:'0 20px 40px rgba(37,99,235,0.3)'
          }}>C</div>
          <div style={{ fontSize:32, fontWeight:900, color:'#f1f5f9', letterSpacing:'-1px', marginBottom:8 }}>
            {cafeName}
          </div>
          <div style={{ fontSize:12, color:'#475569', fontWeight:600, letterSpacing:'0.2em', textTransform:'uppercase' }}>
            Point of Sale System
          </div>
        </div>

        {/* Clock */}
        <div style={{ marginTop:64, textAlign:'center' }}>
          <div style={{ fontSize:48, fontWeight:800, color:'#f1f5f9', letterSpacing:'-2px', fontVariantNumeric:'tabular-nums' }}>
            {time.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
          </div>
          <div style={{ fontSize:13, color:'#475569', marginTop:8, fontWeight:500 }}>
            {time.toLocaleDateString([],{weekday:'long', day:'numeric', month:'long', year:'numeric'})}
          </div>
        </div>

        {/* RFID indicator */}
        <div style={{
          position:'absolute', bottom:32, left:'50%', transform:'translateX(-50%)',
          display:'flex', alignItems:'center', gap:8,
          fontSize:10, color:'#334155', fontWeight:600,
          textTransform:'uppercase', letterSpacing:'0.15em'
        }}>
          <div style={{ width:6, height:6, borderRadius:'50%', background:'#16a34a', boxShadow:'0 0 8px #16a34a' }}/>
          {t.rfidActive}
        </div>
      </div>

      {/* Right — PIN */}
      <div style={{
        flex:1, background:'#f8fafc',
        display:'flex', flexDirection:'column',
        alignItems:'center', justifyContent:'center', padding:40
      }}>
        <div style={{ width:'100%', maxWidth:320 }}>
          <div style={{ textAlign:'center', marginBottom:40 }}>
            <div style={{ fontSize:20, fontWeight:800, color:'#0f172a', marginBottom:4 }}>
              {t.staffAccess}
            </div>
            <div style={{ fontSize:13, color:'#94a3b8' }}>
              {t.enterPin}
            </div>
          </div>

          {/* PIN dots */}
          <div style={{
            display:'flex', justifyContent:'center', gap:16, marginBottom:40,
            animation: shake ? 'shake 0.4s ease' : 'none'
          }}>
            {[0,1,2,3].map(i => (
              <div key={i} style={{
                width:16, height:16, borderRadius:'50%',
                transition:'all .2s',
                background: error ? '#ef4444' : pin.length > i ? '#0f172a' : '#e2e8f0',
                transform: pin.length > i ? 'scale(1.15)' : 'scale(1)',
                boxShadow: pin.length > i && !error ? '0 2px 8px rgba(15,23,42,0.3)' : 'none'
              }}/>
            ))}
          </div>

          {/* Numpad */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
            {[1,2,3,4,5,6,7,8,9].map(n => (
              <button key={n} className="pin-btn"
                onClick={() => handleNumber(n.toString())}
                disabled={loading}
                style={{
                  height:72, borderRadius:16,
                  background:'#fff', border:'1px solid #e2e8f0',
                  color:'#0f172a', fontSize:22, fontWeight:700,
                  cursor:'pointer', fontFamily:'inherit',
                  boxShadow:'0 2px 8px rgba(0,0,0,0.06)'
                }}>{n}</button>
            ))}
            <button className="pin-btn" onClick={handleDelete}
              disabled={loading || pin.length===0}
              style={{
                height:72, borderRadius:16, background:'#fff',
                border:'1px solid #e2e8f0', color:'#94a3b8',
                fontSize:20, cursor: pin.length===0 ? 'not-allowed' : 'pointer',
                fontFamily:'inherit', boxShadow:'0 2px 8px rgba(0,0,0,0.06)'
              }}>⌫</button>
            <button className="pin-btn"
              onClick={() => handleNumber('0')}
              disabled={loading}
              style={{
                height:72, borderRadius:16,
                background:'#fff', border:'1px solid #e2e8f0',
                color:'#0f172a', fontSize:22, fontWeight:700,
                cursor:'pointer', fontFamily:'inherit',
                boxShadow:'0 2px 8px rgba(0,0,0,0.06)'
              }}>0</button>
            <button className="pin-btn"
              onClick={() => pin.length===4 && submit(pin)}
              disabled={loading || pin.length < 4}
              style={{
                height:72, borderRadius:16,
                background: pin.length===4 ? '#0f172a' : '#f1f5f9',
                border:'none',
                color: pin.length===4 ? '#fff' : '#94a3b8',
                fontSize:20, cursor: pin.length < 4 ? 'not-allowed' : 'pointer',
                fontFamily:'inherit', transition:'all .15s',
                boxShadow: pin.length===4 ? '0 4px 14px rgba(15,23,42,0.3)' : 'none'
              }}>→</button>
          </div>

          {error && (
            <div style={{ textAlign:'center', marginTop:16, fontSize:13, color:'#ef4444', fontWeight:500 }}>
              Incorrect PIN. Try again.
            </div>
          )}

          <div style={{ textAlign:'center', marginTop:24, fontSize:11, color:'#cbd5e1' }}>
            {t.enterPin}
          </div>

          <div style={{ textAlign:'center', marginTop:14 }}>
            <button onClick={openLicensePanel} style={{
              background:'transparent', border:'1px solid #e2e8f0', borderRadius:10,
              padding:'8px 16px', color:'#64748b', fontSize:12, fontWeight:600,
              cursor:'pointer', fontFamily:'inherit'
            }}>🔑 {t.newLicense||'Licencë e re'}</button>
          </div>
        </div>
      </div>

      {/* Secret Revoke Panel */}
      {showRevoke && (
        <div style={{
          position:'fixed', inset:0, background:'rgba(0,0,0,0.7)',
          backdropFilter:'blur(8px)', display:'flex', alignItems:'center',
          justifyContent:'center', zIndex:999, padding:24
        }}>
          <div style={{
            background:'#fff', borderRadius:16, border:'1px solid #e2e8f0',
            padding:'32px 28px', width:'100%', maxWidth:380,
            boxShadow:'0 24px 48px rgba(0,0,0,0.15)'
          }}>
            <div style={{ fontSize:16, fontWeight:800, color:'#0f172a', marginBottom:4 }}>
              {t.licenseManagement}
            </div>
            <div style={{ fontSize:12, color:'#94a3b8', marginBottom:16 }}>
              {t.enterKeyBelow}
            </div>
            {licInfo?.customer && (
              <div style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:10, padding:'10px 12px', marginBottom:12, fontSize:12, color:'#334155' }}>
                <div style={{ fontWeight:700, marginBottom:2 }}>{t.currentLicense||'Licenca aktuale'}: {licInfo.customer}</div>
                <div style={{ color: licInfo.valid ? '#16a34a' : '#ef4444' }}>
                  {licInfo.lifetime
                    ? (t.licenseLifetime||'Pa afat')
                    : `${t.licenseValidUntil||'Vlen deri më'} ${licInfo.expiry}${licInfo.valid ? ` (${licInfo.daysLeft} ditë)` : ''}`}
                </div>
              </div>
            )}
            <div style={{ fontSize:11, color:'#16a34a', marginBottom:12 }}>
              ✓ {t.licenseDataKept||'Të dhënat në këtë pajisje mbeten.'}
            </div>
            <input
              value={revokeKey}
              onChange={e => { setRevokeKey(e.target.value.toUpperCase()); setRevokeMsg('') }}
              onKeyDown={e => e.key==='Enter' && handleRevokeSubmit()}
              placeholder={t.keyPlaceholder}
              autoCorrect="off" autoCapitalize="characters" autoComplete="off" spellCheck={false}
              autoFocus
              style={{
                width:'100%', padding:'12px 14px', marginBottom:12,
                background:'#f8fafc', border:'1px solid #e2e8f0',
                borderRadius:10, color:'#0f172a', fontSize:13,
                fontFamily:'"DM Mono",monospace', outline:'none',
                boxSizing:'border-box', textAlign:'center'
              }}
            />
            {revokeMsg && (
              <div style={{
                padding:'8px 12px', borderRadius:8, marginBottom:12, fontSize:12,
                background: revokeMsg.startsWith('Error') ? '#fef2f2' : '#f0fdf4',
                color:      revokeMsg.startsWith('Error') ? '#ef4444' : '#16a34a',
                border:     revokeMsg.startsWith('Error') ? '1px solid #fecaca' : '1px solid #bbf7d0'
              }}>{revokeMsg}</div>
            )}
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={handleRevokeSubmit} style={{
                flex:1, padding:'11px', background:'#0f172a', border:'none',
                borderRadius:10, color:'#fff', fontSize:11, fontWeight:700,
                textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit'
              }}>{t.applyKey}</button>
              <button onClick={() => {
                setShowRevoke(false); setRevokeKey(''); setRevokeMsg(''); setClickCount(0)
              }} style={{
                flex:1, padding:'11px', background:'#f1f5f9', border:'1px solid #e2e8f0',
                borderRadius:10, color:'#64748b', fontSize:11, fontWeight:700,
                textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit'
              }}>{t.cancel}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}