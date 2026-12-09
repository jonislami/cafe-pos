// Programi është ndërtuar për ekran të paktën 1024×680. Në tablet (p.sh. ~1000×570)
// e zvogëlojmë të gjithë pamjen në mënyrë proporcionale, që gjithçka të hyjë
// në ekran dhe butonat të mos dalin jashtë.
// Në telefon (ekran i ngushtë) NUK zvogëlojmë: ekranet kanë pamje të veçantë për
// telefon (shih usePhone), me butona me madhësi normale për gishtin.
// Lartësitë e plota përdorin var(--app-h) në vend të 100vh, sepse 100vh nuk
// përshtatet me zoom-in.
import { useEffect, useState } from 'react'

const MIN_W = 1024
const MIN_H = 680
const PHONE_MAX_W = 700

export function isPhoneSize() {
  return window.innerWidth < PHONE_MAX_W
}

function apply() {
  const root = document.documentElement
  const phone = isPhoneSize()
  root.classList.toggle('phone', phone)
  const z = phone ? 1 : Math.min(1, window.innerWidth / MIN_W, window.innerHeight / MIN_H)
  root.style.zoom = z < 0.999 ? String(z) : ''
  root.style.setProperty('--app-h', (window.innerHeight / (z < 0.999 ? z : 1)) + 'px')
}

export function fitToScreen() {
  // Tablet/telefon Android (APK) ose faqja e hapur nga PC-ja në shfletues
  if (!window.electronAPI && /Android/i.test(navigator.userAgent)) {
    document.documentElement.classList.add('tablet')
  }
  apply()
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', apply)
}

// true kur ekrani është telefon; ndryshon kur kthehet ekrani
export function usePhone() {
  const [phone, setPhone] = useState(isPhoneSize)
  useEffect(() => {
    const on = () => setPhone(isPhoneSize())
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) }
  }, [])
  return phone
}
