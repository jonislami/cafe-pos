import { useState, useEffect, useRef } from 'react'
import { useLang } from '../lang/LangContext'
import { usePhone } from '../platform/fit'
import { C } from '../theme'
import { hhmm } from '../format'

const DAYS = ['e diel','e hënë','e martë','e mërkurë','e enjte','e premte','e shtunë']
const MONTHS = ['janar','shkurt','mars','prill','maj','qershor','korrik','gusht','shtator','tetor','nëntor','dhjetor']
const longDate = d => `${DAYS[d.getDay()][0].toUpperCase() + DAYS[d.getDay()].slice(1)}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`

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
  const [showRevoke, setShowRevoke] = useState(false)
  const [activating, setActivating] = useState(false)
  // Statusi i lexuesit RFID shfaqet vetëm kur ky kompjuter ka lexuar një kartë
  const [rfidSeen,   setRfidSeen]   = useState(() => !!window.electronAPI && localStorage.getItem('cafepos_rfid_seen') === '1')
  const [revokeKey,  setRevokeKey]  = useState('')
  const [revokeMsg,  setRevokeMsg]  = useState('')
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
          try { localStorage.setItem('cafepos_rfid_seen', '1') } catch(e) {}
          setRfidSeen(true)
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

  // Aktivizimi i licencës hapet me dy klikime/prekje të shpejta mbi ikonën C.
  // Një prekje e vetme nuk bën asgjë. Përdorim pointerup (jo dblclick), që në
  // tablet/telefon të punojë njësoj dhe dialogu të hapet vetëm një herë.
  const lastTap = useRef(0)
  function handleLogoTap() {
    if (showRevoke) return
    const now = Date.now()
    if (now - lastTap.current < 400) {
      lastTap.current = 0
      setRevokeKey(''); setRevokeMsg(''); setShowRevoke(true)
    } else {
      lastTap.current = now
    }
  }

  function closeLicense() {
    setShowRevoke(false); setRevokeKey(''); setRevokeMsg(''); setPin('')
  }

  async function handleRevokeSubmit() {
    if (!revokeKey.trim() || activating) return
    setRevokeMsg('')
    setActivating(true)
    try {
      if (!window.electronAPI) { setRevokeMsg('err:' + (t.notAvailable || 'Nuk është e mundur këtu.')); return }
      const result = await window.electronAPI.activateLicense(revokeKey.trim())
      if (result.valid && !result.expired) {
        setRevokeMsg('ok:' + (t.licenseActivated || 'Licenca u aktivizua.'))
        setTimeout(() => window.location.reload(), 1200)
      } else if (result.expired) {
        setRevokeMsg('err:' + (t.keyExpired || 'Ky çelës ka skaduar.'))
      } else {
        setRevokeMsg('err:' + (t.invalidKey || 'Çelësi i licencës nuk është i vlefshëm.'))
      }
    } catch(e) {
      setRevokeMsg('err:' + (t.invalidKey || 'Çelësi i licencës nuk është i vlefshëm.'))
    } finally {
      setActivating(false)
    }
  }

  const keyH = phone ? 'clamp(52px, calc((var(--app-h, 100vh) - 300px) / 4), 72px)' : 72
  const msgErr = revokeMsg.startsWith('err:')
  const msgText = revokeMsg.replace(/^(err|ok):/, '')
  const serif = "'Fraunces Variable', Georgia, serif"

  const keyStyle = {
    height:keyH, borderRadius:16, background:'#fff', border:'1px solid #DCE2E4',
    color:'#202A30', fontSize:26, fontWeight:500, fontFamily:serif, cursor:'pointer',
    boxShadow:'0 1px 2px rgba(32,42,48,0.06)', touchAction:'manipulation'
  }

  // Ikona C: dy klikime/prekje të shpejta hapin aktivizimin e licencës
  const logo = (size, radius, font) => (
    <div
      onPointerUp={handleLogoTap}
      onDoubleClick={e => e.preventDefault()}
      style={{
        width:size, height:size, borderRadius:radius, flexShrink:0,
        background: size > 60 ? '#FFFFFF' : '#216568',
        display:'flex', alignItems:'center', justifyContent:'center',
        fontSize:font, fontWeight:600, color: size > 60 ? '#216568' : '#FFFFFF', fontFamily:serif,
        boxShadow: size > 60 ? '0 20px 40px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.15)' : 'none',
        userSelect:'none', WebkitUserSelect:'none', touchAction:'manipulation', cursor:'default'
      }}>C</div>
  )

  return (
    <div style={{ display:'flex', height:'var(--app-h, 100vh)', overflow:'hidden', fontFamily:'var(--font-ui)' }}>
      <style>{`
        @keyframes shake {
          0%,100%{transform:translateX(0)}
          20%{transform:translateX(-8px)} 40%{transform:translateX(8px)}
          60%{transform:translateX(-5px)} 80%{transform:translateX(5px)}
        }
        @keyframes fadeIn { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        .pin-btn { transition: background .1s, transform .1s; }
        .pin-btn:hover:not(:disabled) { background:#EEF1F2 !important; }
        .pin-btn:active:not(:disabled) { transform:scale(0.94); }
      `}</style>

      {/* Majtas: emri i lokalit dhe ora */}
      {!phone && (
        <div style={{
          width:'42%', position:'relative', overflow:'hidden', padding:48,
          background:'radial-gradient(120% 90% at 20% 0%, #2A7477 0%, #1B5557 50%, #133F41 100%)',
          display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center'
        }}>
          <div style={{ position:'absolute', top:-100, right:-100, width:400, height:400, borderRadius:'50%', background:'rgba(255,255,255,0.06)', pointerEvents:'none' }}/>
          <div style={{ position:'absolute', bottom:-80, left:-80, width:300, height:300, borderRadius:'50%', background:'rgba(255,255,255,0.04)', pointerEvents:'none' }}/>

          <div style={{ textAlign:'center', animation:'fadeIn .5s ease', display:'flex', flexDirection:'column', alignItems:'center' }}>
            <div style={{ marginBottom:24 }}>{logo(80, 22, 40)}</div>
            <div style={{ fontFamily:serif, fontSize:38, fontWeight:600, color:'#FFFFFF', marginBottom:10, lineHeight:1.15 }}>{cafeName}</div>
            <div style={{ fontSize:12, color:'#A9CDCE', fontWeight:600, letterSpacing:'0.22em', textTransform:'uppercase' }}>
              {t.posSystem || 'Sistemi i shitjes'}
            </div>
          </div>

          <div style={{ marginTop:64, textAlign:'center' }}>
            <div style={{ fontFamily:serif, fontSize:56, fontWeight:500, color:'#FFFFFF', fontVariantNumeric:'tabular-nums' }}>{hhmm(time)}</div>
            <div style={{ fontSize:14, color:'#BFDADB', marginTop:8, fontWeight:500 }}>{longDate(time)}</div>
          </div>

          {rfidSeen && (
            <div style={{ position:'absolute', bottom:32, left:'50%', transform:'translateX(-50%)', display:'flex', alignItems:'center', gap:8, fontSize:11, color:'#BFDADB', fontWeight:600, letterSpacing:'0.12em', textTransform:'uppercase', whiteSpace:'nowrap' }}>
              <div style={{ width:6, height:6, borderRadius:'50%', background:'#7FD3A0', boxShadow:'0 0 8px #7FD3A0' }}/>
              {t.rfidActive || 'Lexuesi i kartave është gati'}
            </div>
          )}
        </div>
      )}

      {/* Djathtas: PIN-i */}
      <div style={{ flex:1, background:'#F5F6F7', display:'flex', alignItems:'center', justifyContent:'center', padding: phone ? '16px 20px' : 40 }}>
        <div style={{ width:'100%', maxWidth:320 }}>
          {phone && (
            <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:12, marginBottom:22 }}>
              {logo(48, 14, 24)}
              <div style={{ minWidth:0 }}>
                <div style={{ fontFamily:serif, fontSize:22, fontWeight:600, color:'#202A30', lineHeight:1.1 }}>{cafeName}</div>
                <div style={{ fontSize:13, color:'#6B7A82', fontVariantNumeric:'tabular-nums' }}>{hhmm(time)}</div>
              </div>
            </div>
          )}

          <div style={{ textAlign:'center', marginBottom: phone ? 20 : 36 }}>
            <div style={{ fontFamily:serif, fontSize:28, fontWeight:600, color:'#202A30', marginBottom:6 }}>{t.staffAccess || 'Hyrja e stafit'}</div>
            <div style={{ fontSize:14, color:'#52616A' }}>{t.enterPin || 'Shkruani PIN-in për të hyrë'}</div>
          </div>

          <div style={{ display:'flex', justifyContent:'center', gap:16, marginBottom:8, animation: shake ? 'shake 0.4s ease' : 'none' }}>
            {[0,1,2,3].map(i => (
              <div key={i} style={{
                width:16, height:16, borderRadius:'50%', transition:'all .2s',
                background: error ? '#B3402A' : pin.length > i ? '#202A30' : '#DCE2E4',
                transform: pin.length > i ? 'scale(1.15)' : 'scale(1)',
                boxShadow: pin.length > i && !error ? '0 2px 8px rgba(32,42,48,0.3)' : 'none'
              }}/>
            ))}
          </div>
          <div role="alert" style={{ minHeight:22, textAlign:'center', fontSize:13, fontWeight:600, color:'#B3402A', marginBottom: phone ? 10 : 18 }}>
            {error ? (t.wrongPin || 'PIN-i nuk është i saktë. Provoni përsëri.') : ''}
          </div>

          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
            {[1,2,3,4,5,6,7,8,9].map(n => (
              <button key={n} className="pin-btn" onClick={() => handleNumber(n.toString())} disabled={loading} style={keyStyle}>{n}</button>
            ))}
            <button className="pin-btn" onClick={handleDelete} disabled={loading || pin.length===0} aria-label={t.delete || 'Fshi'}
              style={{ ...keyStyle, fontFamily:'inherit', fontSize:20, color:'#6B7A82', cursor: pin.length===0 ? 'default' : 'pointer' }}>⌫</button>
            <button className="pin-btn" onClick={() => handleNumber('0')} disabled={loading} style={keyStyle}>0</button>
            <button className="pin-btn" onClick={() => pin.length===4 && submit(pin)} disabled={loading || pin.length < 4} aria-label={t.login || 'Hyr'}
              style={{ ...keyStyle, fontFamily:'inherit', fontSize:20, border:'none',
                background: pin.length===4 ? '#216568' : '#EEF1F2', color: pin.length===4 ? '#fff' : '#6B7A82',
                boxShadow: pin.length===4 ? '0 4px 14px rgba(33,101,104,0.3)' : 'none',
                cursor: pin.length < 4 ? 'default' : 'pointer' }}>→</button>
          </div>
        </div>
      </div>

      {/* Aktivizimi i licencës */}
      {showRevoke && (
        <div style={{
          position:'fixed', inset:0, background:'rgba(32,42,48,0.45)', zIndex:999,
          display:'flex', justifyContent:'center',
          alignItems: phone ? 'flex-start' : 'center', padding: phone ? '24px 16px' : 24
        }}>
          <form onSubmit={e => { e.preventDefault(); handleRevokeSubmit() }} style={{
            background:C.surface, borderRadius:16, padding:'24px 22px', width:'100%', maxWidth:400,
            boxShadow:'0 12px 32px rgba(32,42,48,0.18)'
          }}>
            <div style={{ fontSize:18, fontWeight:700, color:C.text, marginBottom:18 }}>
              {t.licenseActivation || 'Aktivizimi i licencës'}
            </div>
            <label htmlFor="lic-key" style={{ display:'block', fontSize:13, fontWeight:600, color:C.text2, marginBottom:6 }}>
              {t.licenseKey || 'Çelësi i licencës'}
            </label>
            <input
              id="lic-key"
              value={revokeKey}
              onChange={e => { setRevokeKey(e.target.value.toUpperCase()); setRevokeMsg('') }}
              placeholder={t.keyPlaceholder}
              autoCorrect="off" autoCapitalize="characters" autoComplete="off" spellCheck={false}
              autoFocus
              aria-invalid={msgErr}
              style={{
                width:'100%', height:48, padding:'0 14px', background:C.surface,
                border:`1px solid ${msgErr ? C.danger : C.line}`, borderRadius:10, color:C.text,
                fontSize:15, fontFamily:'ui-monospace, Consolas, monospace', letterSpacing:'0.04em'
              }}
            />
            <div role="alert" style={{ minHeight:20, marginTop:6, fontSize:13, fontWeight:600, color: msgErr ? C.danger : C.success }}>
              {msgText}
            </div>
            <div style={{ display:'flex', gap:10, marginTop:12 }}>
              <button type="button" onClick={closeLicense} style={{
                flex:1, height:48, background:C.surface, border:`1px solid ${C.line}`, borderRadius:10,
                color:C.text, fontSize:15, fontWeight:600, fontFamily:'inherit'
              }}>{t.cancel || 'Anulo'}</button>
              <button type="submit" disabled={!revokeKey.trim() || activating} style={{
                flex:1, height:48, background: revokeKey.trim() ? C.primary : C.hover, border:'none', borderRadius:10,
                color: revokeKey.trim() ? '#fff' : C.muted, fontSize:15, fontWeight:600, fontFamily:'inherit'
              }}>{t.activate || 'Aktivizo'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
