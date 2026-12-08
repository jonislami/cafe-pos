import { useState } from 'react'
import { useLang } from '../lang/LangContext'
import { saveDeviceConfig, servedFromPc } from '../platform'
import { normalizeAddress, pingServer, testConnection } from '../platform/remote'

const card = {
  width:'100%', maxWidth:560, background:'#fff', borderRadius:20,
  border:'1px solid #e2e8f0', padding:'36px 32px', boxShadow:'0 4px 24px rgba(0,0,0,0.06)',
}
const label = {
  fontSize:10, fontWeight:700, color:'#94a3b8', textTransform:'uppercase',
  letterSpacing:'0.12em', marginBottom:8,
}
const input = {
  width:'100%', padding:'14px 16px', background:'#f8fafc', border:'1px solid #e2e8f0',
  borderRadius:10, color:'#0f172a', fontSize:18, outline:'none', boxSizing:'border-box',
}
const primaryBtn = {
  width:'100%', padding:'16px', border:'none', borderRadius:12, background:'#0f172a',
  color:'#fff', fontSize:15, fontWeight:700, cursor:'pointer',
}

function Option({ title, desc, icon, onClick }) {
  return (
    <button onClick={onClick} style={{
      display:'flex', gap:16, alignItems:'flex-start', textAlign:'left', width:'100%',
      padding:'20px', marginBottom:12, background:'#f8fafc', border:'1px solid #e2e8f0',
      borderRadius:14, cursor:'pointer',
    }}>
      <div style={{ fontSize:28, lineHeight:1 }}>{icon}</div>
      <div>
        <div style={{ fontSize:16, fontWeight:800, color:'#0f172a', marginBottom:4 }}>{title}</div>
        <div style={{ fontSize:13, color:'#64748b', lineHeight:1.5 }}>{desc}</div>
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
      background:'#f8fafc', fontFamily:'"Inter",system-ui,sans-serif', padding:24, overflow:'auto',
    }}>
      <div style={card}>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{
            width:44, height:44, background:'#0f172a', borderRadius:12, display:'flex',
            alignItems:'center', justifyContent:'center', margin:'0 auto 14px',
            fontSize:20, fontWeight:900, color:'#fff',
          }}>C</div>
          <div style={{ fontSize:20, fontWeight:800, color:'#0f172a' }}>{t.devTitle || 'Tablet setup'}</div>
        </div>

        {step === 'choose' && (
          <>
            <div style={{ fontSize:14, color:'#475569', marginBottom:16, fontWeight:600 }}>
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
            <div style={{ fontSize:12, color:'#64748b', marginBottom:16, lineHeight:1.5 }}>
              {t.devHelp || 'Find the address and code on the PC: Admin → Settings → Tablets.'}
            </div>
            {error && <div style={{ fontSize:13, color:'#ef4444', marginBottom:14, fontWeight:500 }}>{error}</div>}
            <button style={{ ...primaryBtn, opacity: busy || !address || code.length !== 6 ? 0.5 : 1 }}
              disabled={busy || !address || code.length !== 6} onClick={connect}>
              {busy ? (t.devConnecting || 'Connecting...') : (t.devConnect || 'Connect')}
            </button>
          </>
        )}

        {step === 'local' && (
          <>
            <div style={{
              background:'#fffbeb', border:'1px solid #fde68a', borderRadius:10,
              padding:'14px 16px', fontSize:13, color:'#92400e', marginBottom:20, lineHeight:1.6,
            }}>
              {t.devLocalDesc || 'Works without a computer, with its own data.'}
            </div>
            <button style={primaryBtn} onClick={startLocal}>{t.devStartLocal || 'Start as standalone tablet'}</button>
          </>
        )}

        {step !== 'choose' && (
          <button onClick={() => { setStep('choose'); setError('') }} style={{
            width:'100%', marginTop:12, padding:12, background:'none', border:'none',
            color:'#64748b', fontSize:13, fontWeight:600, cursor:'pointer',
          }}>← {t.devBack || 'Back'}</button>
        )}
      </div>
    </div>
  )
}
