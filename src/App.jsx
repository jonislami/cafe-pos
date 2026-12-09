import { useState, useEffect } from 'react'
import LoginScreen   from './screens/LoginScreen'
import WaiterScreen  from './screens/WaiterScreen'
import AdminScreen   from './screens/AdminScreen'
import LicenseScreen from './screens/LicenseScreen'
import DeviceSetupScreen from './screens/DeviceSetupScreen'
import { initPlatform, getDeviceConfig, resetDeviceConfig } from './platform'
import { useLang } from './lang/LangContext'

export default function App() {
  const [screen, setScreen]           = useState('checking')
  const [currentUser, setCurrentUser] = useState(null)
  const [licenseInfo, setLicenseInfo] = useState(null)
  const [expiredInfo, setExpiredInfo] = useState(null)
  const [mode, setMode]               = useState(null)
  const [offline, setOffline]         = useState(false)
  const t = useLang()

  // Tableti i lidhur: shfaq paralajmërim kur humbet lidhja me PC-në
  useEffect(() => {
    const onConn = e => setOffline(!e.detail.ok)
    const onBad  = () => setOffline(true)
    window.addEventListener('cafepos-connection', onConn)
    window.addEventListener('cafepos-badcode', onBad)
    return () => {
      window.removeEventListener('cafepos-connection', onConn)
      window.removeEventListener('cafepos-badcode', onBad)
    }
  }, [])

  function changeDevice() {
    if (!confirm(t.devResetConfirm || 'Change how this tablet works?')) return
    resetDeviceConfig()
    location.reload()
  }

  useEffect(() => {
    async function checkLic() {
      try {
        const m = await initPlatform()
        setMode(m)
        if (m === 'setup') {
          setScreen('device-setup')
          return
        }
        const result = await window.electronAPI.checkLicense()
        if (result.valid) {
          setLicenseInfo(result)
          setScreen('login')
        } else if (result.expired || result.revoked) {
          setExpiredInfo(result)
          setScreen('license')
        } else {
          setScreen('license')
        }
      } catch(e) {
        console.error('License check failed:', e)
        setScreen('login')
      }
    }
    checkLic()
  }, [])

  // Rikontrollo licencën: kur skadon ose ndalohet gjatë punës, programi kalon
  // te ekrani i licencës pa pritur rinisjen. Kontrollohet:
  //  - menjëherë kur vjen lista e re e licencave të ndaluara
  //  - kur aplikacioni rikthehet nga sfondi
  //  - 20 sekonda pas nisjes (PC: lista shkarkohet gjatë nisjes)
  //  - çdo minutë (kontroll lokal, pa internet)
  // Edhe anasjelltas: kur ofruesi e zgjat ose e rikthen licencën, ekrani i
  // licencës mbyllet vetë dhe programi vazhdon pa çelës të ri.
  const blocked = screen === 'license' && !!expiredInfo
  useEffect(() => {
    if (!['login', 'waiter', 'admin'].includes(screen) && !blocked) return
    let busy = false
    async function recheck() {
      if (busy) return
      busy = true
      try {
        const result = await window.electronAPI?.checkLicense()
        if (blocked) {
          if (result?.valid) {
            setLicenseInfo(result)
            setExpiredInfo(null)
            setScreen('login')
          }
          return
        }
        if (result?.valid) setLicenseInfo(result)
        if (result && !result.valid && (result.expired || result.revoked)) {
          setCurrentUser(null)
          setLicenseInfo(null)
          setExpiredInfo(result)
          setScreen('license')
        }
      } catch(e) { /* pa lidhje me PC-në: provo herën tjetër */ }
      finally { busy = false }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') setTimeout(recheck, 5000) }
    window.addEventListener('cafepos-license-changed', recheck)
    document.addEventListener('visibilitychange', onVisible)
    const first = setTimeout(recheck, 20 * 1000)
    const iv = setInterval(recheck, 60 * 1000)
    return () => {
      window.removeEventListener('cafepos-license-changed', recheck)
      document.removeEventListener('visibilitychange', onVisible)
      clearTimeout(first)
      clearInterval(iv)
    }
  }, [screen, blocked])

  function handleLogin(employee) {
    setCurrentUser(employee)
    setScreen(employee.role === 'admin' ? 'admin' : 'waiter')
  }

  function handleLogout() {
    setCurrentUser(null)
    setScreen('login')
  }

  function handleActivated(result) {
    setLicenseInfo(result)
    setExpiredInfo(null)
    setScreen('login')
  }

  const daysLeft    = licenseInfo?.daysLeft
  const showWarning = daysLeft !== undefined && daysLeft <= 30

  return (
    <div style={{ height:'var(--app-h, 100vh)', display:'flex', flexDirection:'column' }}>

      {showWarning && screen !== 'license' && (
        <div style={{
          padding:'8px 20px', textAlign:'center',
          background: daysLeft <= 7 ? '#fef2f2' : '#fffbeb',
          borderBottom: daysLeft <= 7 ? '1px solid #fecaca' : '1px solid #fde68a',
          fontSize:12, fontWeight:600,
          color: daysLeft <= 7 ? '#ef4444' : '#d97706'
        }}>
          {daysLeft <= 7
            ? `License expires in ${daysLeft} day${daysLeft!==1?'s':''}! Contact your provider immediately.`
            : `License expires in ${daysLeft} days. Contact your provider to renew.`
          }
        </div>
      )}

      {offline && mode === 'remote' && (
        <div style={{
          padding:'8px 20px', display:'flex', alignItems:'center', justifyContent:'center', gap:12,
          background:'#fef2f2', borderBottom:'1px solid #fecaca',
          fontSize:13, fontWeight:600, color:'#ef4444'
        }}>
          {t.devOffline || 'No connection to the computer.'}
          <button onClick={changeDevice} style={{
            padding:'4px 10px', borderRadius:6, border:'1px solid #fecaca',
            background:'#fff', color:'#ef4444', fontWeight:700, fontSize:12, cursor:'pointer'
          }}>⚙ {t.devSettings || 'Device'}</button>
        </div>
      )}

      {screen === 'device-setup' && <DeviceSetupScreen />}

      {screen === 'checking' && (
        <div style={{
          flex:1, display:'flex', alignItems:'center', justifyContent:'center',
          background:'#f8fafc', fontFamily:'Inter,system-ui,sans-serif',
          fontSize:13, color:'#94a3b8'
        }}>
          Loading...
        </div>
      )}

      {screen === 'license' && (
        <LicenseScreen onActivated={handleActivated} expiredInfo={expiredInfo} />
      )}

      {screen === 'login' && (
        <LoginScreen onLogin={handleLogin} />
      )}

      {(mode === 'remote' || mode === 'local') && (screen === 'login' || screen === 'license') && (
        <button onClick={changeDevice} title={t.devSettings || 'Device'} style={{
          position:'fixed', left:12, bottom:12, zIndex:50, padding:'8px 12px',
          borderRadius:10, border:'1px solid #e2e8f0', background:'rgba(255,255,255,0.9)',
          color:'#64748b', fontSize:12, fontWeight:600, cursor:'pointer'
        }}>
          ⚙ {mode === 'remote'
            ? `${t.devConnectedTo || 'Connected to'} ${(getDeviceConfig()?.url || '').replace(/^https?:\/\//, '')}`
            : (t.devStandalone || 'Standalone tablet')}
        </button>
      )}

      {screen === 'waiter' && (
        <WaiterScreen user={currentUser} onLogout={handleLogout} />
      )}

      {screen === 'admin' && (
        <AdminScreen user={currentUser} onLogout={handleLogout} />
      )}
    </div>
  )
}