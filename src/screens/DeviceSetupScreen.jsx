import { useState } from 'react'
import { useLang } from '../lang/LangContext'
import { saveDeviceConfig, servedFromPc } from '../platform'
import { normalizeAddress, pingServer, testConnection } from '../platform/remote'

const card = {
  width:'100%', maxWidth:560, background:'#fff', borderRadius:20,
  border:'1px solid #ece1d1', padding:'36px 32px', boxShadow:'0 4px 24px rgba(0,0,0,0.06)',
}
const label = {
  fontSize:10, fontWeight:700, color:'#a8957f', textTransform:'uppercase',
  letterSpacing:'0.12em', marginBottom:8,
}
const input = {
  width:'100%', padding:'14px 16px', background:'#fbf7f1', border:'1px solid #ece1d1',
  borderRadius:10, color:'#2b1d14', fontSize:18, outline:'none', boxSizing:'border-box',
}
const primaryBtn = {
  width:'100%', padding:'16px', border:'none', borderRadius:12, background:'#2b1d14',
  color:'#fff', fontSize:15, fontWeight:700, cursor:'pointer',
}

function Option({ title, desc, icon, onClick }) {
  return (
    <button onClick={onClick} style={{
      display:'flex', gap:16, alignItems:'flex-start', textAlign:'left', width:'100%',
      padding:'20px', marginBottom:12, background:'#fbf7f1', border:'1px solid #ece1d1',
      borderRadius:14, cursor:'pointer',
    }}>
      <div style={{ fontSize:28, lineHeight:1 }}>{icon}</div>
      <div>
        <div style={{ fontSize:16, fontWeight:800, color:'#2b1d14', marginBottom:4 }}>{title}</div>
        <div style={{ fontSize:13, color:'#7a6553', lineHeight:1.5 }}>{desc}</div>
      </div>
    </button>
  )
}

export default function DeviceSetupScreen() {
  const t = useLang()
  const fromPc = servedFromPc()
  const [step, setStep]       = useState(fromPc ? 'remote' : 'choose')
  const [address, setAddress] = useState(fromPc ? location.host : '')
  const [code, setCode]       = useState('')
  const [error, setError]     = useState('')
  const [busy, setBusy]       = useState(false)

  async function connect() {
    setError('')
    let url
    try { url = normalizeAddress(address) } catch(e) { url = '' }
    if (!url || code.length !== 6) return
    setBusy(true)
    try {
      try { await pingServer(url) } catch(e) { setError(t.devNoServer || 'CaféPOS was not found at this address.'); return }
      try { await testConnection(url, code) } catch(e) { setError(t.devBadCode || 'Wrong connection code.'); return }
      saveDeviceConfig({ mode:'remote', url, code })
      location.reload()
    } finally { setBusy(false) }
  }

  function startLocal() {
    saveDeviceConfig({ mode:'local' })
    location.reload()
  }

  return (
    <div style={{
      flex:1, display:'flex', alignItems:'center', justifyContent:'center',
      background:'#fbf7f1', fontFamily:'var(--font-ui)', padding:24, overflow:'auto',
    }}>
      <div style={card}>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{
            width:44, height:44, background:'#2b1d14', borderRadius:12, display:'flex',
            alignItems:'center', justifyContent:'center', margin:'0 auto 14px',
            fontSize:20, fontWeight:900, color:'#fff',
          }}>C</div>
          <div style={{ fontSize:20, fontWeight:800, color:'#2b1d14' }}>{t.devTitle || 'Tablet setup'}</div>
        </div>

        {step === 'choose' && (
          <>
            <div style={{ fontSize:14, color:'#5c4a3c', marginBottom:16, fontWeight:600 }}>
              {t.devChoose || 'How will this tablet work?'}
            </div>
            <Option icon="🖥️" title={t.devRemote || 'Connect to the computer'}
              desc={t.devRemoteDesc || 'Uses the PC database and printer over WiFi.'}
              onClick={() => setStep('remote')} />
            <Option icon="📱" title={t.devLocal || 'Standalone tablet'}
              desc={t.devLocalDesc || 'Works without a computer, with its own data.'}
              onClick={() => setStep('local')} />
          </>
        )}

        {step === 'remote' && (
          <>
            <div style={{ marginBottom:16 }}>
              <div style={label}>{t.devAddress || 'Computer address'}</div>
              <input style={input} value={address} inputMode="url" autoCapitalize="none"
                placeholder="192.168.1.10" onChange={e => { setAddress(e.target.value); setError('') }} />
            </div>
            <div style={{ marginBottom:12 }}>
              <div style={label}>{t.devCode || 'Connection code'}</div>
              <input style={{ ...input, letterSpacing:'0.4em', textAlign:'center', fontFamily:'"DM Mono",monospace' }}
                value={code} inputMode="numeric" maxLength={6} placeholder="••••••"
                onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }}
                onKeyDown={e => e.key === 'Enter' && connect()} />
            </div>
            <div style={{ fontSize:12, color:'#7a6553', marginBottom:16, lineHeight:1.5 }}>
              {t.devHelp || 'Find the address and code on the PC: Admin → Settings → Tablets.'}
            </div>
            {error && <div style={{ fontSize:13, color:'#c2532f', marginBottom:14, fontWeight:500 }}>{error}</div>}
            <button style={{ ...primaryBtn, opacity: busy || !address || code.length !== 6 ? 0.5 : 1 }}
              disabled={busy || !address || code.length !== 6} onClick={connect}>
              {busy ? (t.devConnecting || 'Connecting...') : (t.devConnect || 'Connect')}
            </button>
          </>
        )}

        {step === 'local' && (
          <>
            <div style={{
              background:'#fdf8ec', border:'1px solid #f0dca8', borderRadius:10,
              padding:'14px 16px', fontSize:13, color:'#7a4f12', marginBottom:20, lineHeight:1.6,
            }}>
              {t.devLocalDesc || 'Works without a computer, with its own data.'}
            </div>
            <button style={primaryBtn} onClick={startLocal}>{t.devStartLocal || 'Start as standalone tablet'}</button>
          </>
        )}

        {step !== 'choose' && (
          <button onClick={() => { setStep('choose'); setError('') }} style={{
            width:'100%', marginTop:12, padding:12, background:'none', border:'none',
            color:'#7a6553', fontSize:13, fontWeight:600, cursor:'pointer',
          }}>← {t.devBack || 'Back'}</button>
        )}
      </div>
    </div>
  )
}
