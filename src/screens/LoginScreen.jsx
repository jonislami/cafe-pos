import { useState, useEffect, useRef } from 'react'
import { useLang } from '../lang/LangContext'
import { usePhone } from '../platform/fit'

const DEMO_STAFF = [
  { id:1, name:'Marco Romano', role:'admin',  pin:'1234', avatar_color:'#b06d36' },
  { id:2, name:'Sofia Greco',  role:'waiter', pin:'1111', avatar_color:'#4f7d47' },
  { id:3, name:'Luca Bianchi', role:'waiter', pin:'2222', avatar_color:'#c97a2c' },
]

export default function LoginScreen({ onLogin }) {
  const t = useLang()
  const phone = usePhone()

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
      fontFamily:'var(--font-ui)'
    }}>
      <style>{`
        @keyframes shake {
          0%,100%{transform:translateX(0)}
          20%{transform:translateX(-8px)} 40%{transform:translateX(8px)}
          60%{transform:translateX(-5px)} 80%{transform:translateX(5px)}
        }
        @keyframes fadeIn { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        .pin-btn { transition: all .1s; }
        .pin-btn:hover { background: #f5eee4 !important; }
        .pin-btn:active { transform: scale(0.92) !important; }
      `}</style>

      {/* Left — Branding */}
      <div style={{
        width:'42%',
        background:'radial-gradient(120% 90% at 20% 0%, #4a3324 0%, #2b1d14 55%, #1f140d 100%)',
        display:'flex', flexDirection:'column', alignItems:'center',
        justifyContent:'center', padding:48, position:'relative', overflow:'hidden',
        ...(phone ? { display:'none' } : {})
      }}>
        <div style={{ position:'absolute', top:-100, right:-100, width:400, height:400, borderRadius:'50%', background:'rgba(201,143,36,0.07)', pointerEvents:'none' }}/>
        <div style={{ position:'absolute', bottom:-80, left:-80, width:300, height:300, borderRadius:'50%', background:'rgba(79,125,71,0.04)', pointerEvents:'none' }}/>

        {/* Logo */}
        <div onClick={handleLogoClick} style={{ textAlign:'center', animation:'fadeIn .5s ease', cursor:'default' }}>
          <div style={{
            width:80, height:80,
            background:'linear-gradient(135deg,#9a5b2a,#7c4720)',
            borderRadius:22, display:'flex', alignItems:'center', justifyContent:'center',
            margin:'0 auto 24px', fontSize:40, fontWeight:600, color:'#fbf7f1', fontFamily:'var(--font-display)',
            boxShadow:'0 20px 40px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.15)'
          }}>C</div>
          <div className="display" style={{ fontSize:38, fontWeight:600, color:'#fbf7f1', marginBottom:10 }}>
            {cafeName}
          </div>
          <div style={{ fontSize:12, color:'#c4ad92', fontWeight:600, letterSpacing:'0.22em', textTransform:'uppercase' }}>
            Point of Sale System
          </div>
        </div>

        {/* Clock */}
        <div style={{ marginTop:64, textAlign:'center' }}>
          <div className="display" style={{ fontSize:56, fontWeight:500, color:'#f0d9b5', fontVariantNumeric:'tabular-nums' }}>
            {time.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
          </div>
          <div style={{ fontSize:13, color:'#a8957f', marginTop:8, fontWeight:500 }}>
            {time.toLocaleDateString([],{weekday:'long', day:'numeric', month:'long', year:'numeric'})}
          </div>
        </div>

        {/* RFID indicator */}
        <div style={{
          position:'absolute', bottom:32, left:'50%', transform:'translateX(-50%)',
          display:'flex', alignItems:'center', gap:8,
          fontSize:10, color:'#a8957f', fontWeight:600,
          textTransform:'uppercase', letterSpacing:'0.15em'
        }}>
          <div style={{ width:6, height:6, borderRadius:'50%', background:'#4f7d47', boxShadow:'0 0 8px #4f7d47' }}/>
          {t.rfidActive}
        </div>
      </div>

      {/* Right — PIN */}
      <div style={{
        flex:1, background:'#fbf7f1',
        display:'flex', flexDirection:'column',
        alignItems:'center', justifyContent:'center', padding: phone ? '24px 20px' : 40
      }}>
        <div style={{ width:'100%', maxWidth:320 }}>
          {phone && (
            <div onClick={handleLogoClick} style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:12, marginBottom:28 }}>
              <div style={{ width:44, height:44, borderRadius:13, background:'linear-gradient(135deg,#9a5b2a,#7c4720)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, fontWeight:600, color:'#fbf7f1', fontFamily:'var(--font-display)' }}>C</div>
              <div>
                <div className="display" style={{ fontSize:22, fontWeight:600, color:'#2b1d14', lineHeight:1.1 }}>{cafeName}</div>
                <div style={{ fontSize:12, color:'#a8957f' }}>{time.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</div>
              </div>
            </div>
          )}
          <div style={{ textAlign:'center', marginBottom: phone ? 24 : 40 }}>
            <div className="display" style={{ fontSize:28, fontWeight:600, color:'#2b1d14', marginBottom:6 }}>
              {t.staffAccess}
            </div>
            <div style={{ fontSize:13, color:'#a8957f' }}>
              {t.enterPin}
            </div>
          </div>

          {/* PIN dots */}
          <div style={{
            display:'flex', justifyContent:'center', gap:16, marginBottom: phone ? 28 : 40,
            animation: shake ? 'shake 0.4s ease' : 'none'
          }}>
            {[0,1,2,3].map(i => (
              <div key={i} style={{
                width:16, height:16, borderRadius:'50%',
                transition:'all .2s',
                background: error ? '#c2532f' : pin.length > i ? '#2b1d14' : '#ece1d1',
                transform: pin.length > i ? 'scale(1.15)' : 'scale(1)',
                boxShadow: pin.length > i && !error ? '0 2px 8px rgba(43,29,20,0.3)' : 'none'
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
                  background:'#fff', border:'1px solid #ece1d1',
                  color:'#2b1d14', fontSize:26, fontWeight:500, fontFamily:'var(--font-display)',
                  cursor:'pointer',
                  boxShadow:'0 1px 2px rgba(43,29,20,0.06)'
                }}>{n}</button>
            ))}
            <button className="pin-btn" onClick={handleDelete}
              disabled={loading || pin.length===0}
              style={{
                height:72, borderRadius:16, background:'#fff',
                border:'1px solid #ece1d1', color:'#a8957f',
                fontSize:20, cursor: pin.length===0 ? 'not-allowed' : 'pointer',
                fontFamily:'inherit', boxShadow:'0 1px 2px rgba(43,29,20,0.06)'
              }}>⌫</button>
            <button className="pin-btn"
              onClick={() => handleNumber('0')}
              disabled={loading}
              style={{
                height:72, borderRadius:16,
                background:'#fff', border:'1px solid #ece1d1',
                color:'#2b1d14', fontSize:26, fontWeight:500, fontFamily:'var(--font-display)',
                cursor:'pointer',
                boxShadow:'0 1px 2px rgba(43,29,20,0.06)'
              }}>0</button>
            <button className="pin-btn"
              onClick={() => pin.length===4 && submit(pin)}
              disabled={loading || pin.length < 4}
              style={{
                height:72, borderRadius:16,
                background: pin.length===4 ? '#2b1d14' : '#f5eee4',
                border:'none',
                color: pin.length===4 ? '#fff' : '#a8957f',
                fontSize:20, cursor: pin.length < 4 ? 'not-allowed' : 'pointer',
                fontFamily:'inherit', transition:'all .15s',
                boxShadow: pin.length===4 ? '0 4px 14px rgba(43,29,20,0.3)' : 'none'
              }}>→</button>
          </div>

          {error && (
            <div style={{ textAlign:'center', marginTop:16, fontSize:13, color:'#c2532f', fontWeight:500 }}>
              Incorrect PIN. Try again.
            </div>
          )}

          <div style={{ textAlign:'center', marginTop:24, fontSize:11, color:'#dccbb6' }}>
            {t.enterPin}
          </div>

          <div style={{ textAlign:'center', marginTop:14 }}>
            <button onClick={openLicensePanel} style={{
              background:'transparent', border:'1px solid #ece1d1', borderRadius:10,
              padding:'8px 16px', color:'#7a6553', fontSize:12, fontWeight:600,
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
            background:'#fff', borderRadius:16, border:'1px solid #ece1d1',
            padding:'32px 28px', width:'100%', maxWidth:380,
            boxShadow:'0 24px 48px rgba(0,0,0,0.15)'
          }}>
            <div style={{ fontSize:16, fontWeight:800, color:'#2b1d14', marginBottom:4 }}>
              {t.licenseManagement}
            </div>
            <div style={{ fontSize:12, color:'#a8957f', marginBottom:16 }}>
              {t.enterKeyBelow}
            </div>
            {licInfo?.customer && (
              <div style={{ background:'#fbf7f1', border:'1px solid #ece1d1', borderRadius:10, padding:'10px 12px', marginBottom:12, fontSize:12, color:'#4a3a2e' }}>
                <div style={{ fontWeight:700, marginBottom:2 }}>{t.currentLicense||'Licenca aktuale'}: {licInfo.customer}</div>
                <div style={{ color: licInfo.valid ? '#4f7d47' : '#c2532f' }}>
                  {licInfo.lifetime
                    ? (t.licenseLifetime||'Pa afat')
                    : `${t.licenseValidUntil||'Vlen deri më'} ${licInfo.expiry}${licInfo.valid ? ` (${licInfo.daysLeft} ditë)` : ''}`}
                </div>
              </div>
            )}
            <div style={{ fontSize:11, color:'#4f7d47', marginBottom:12 }}>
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
                background:'#fbf7f1', border:'1px solid #ece1d1',
                borderRadius:10, color:'#2b1d14', fontSize:13,
                fontFamily:'"DM Mono",monospace', outline:'none',
                boxSizing:'border-box', textAlign:'center'
              }}
            />
            {revokeMsg && (
              <div style={{
                padding:'8px 12px', borderRadius:8, marginBottom:12, fontSize:12,
                background: revokeMsg.startsWith('Error') ? '#fcf1ec' : '#f0f5ec',
                color:      revokeMsg.startsWith('Error') ? '#c2532f' : '#4f7d47',
                border:     revokeMsg.startsWith('Error') ? '1px solid #f2d0c3' : '1px solid #d3e4cb'
              }}>{revokeMsg}</div>
            )}
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={handleRevokeSubmit} style={{
                flex:1, padding:'11px', background:'#2b1d14', border:'none',
                borderRadius:10, color:'#fff', fontSize:11, fontWeight:700,
                textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit'
              }}>{t.applyKey}</button>
              <button onClick={() => {
                setShowRevoke(false); setRevokeKey(''); setRevokeMsg(''); setClickCount(0)
              }} style={{
                flex:1, padding:'11px', background:'#f5eee4', border:'1px solid #ece1d1',
                borderRadius:10, color:'#7a6553', fontSize:11, fontWeight:700,
                textTransform:'uppercase', cursor:'pointer', fontFamily:'inherit'
              }}>{t.cancel}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}