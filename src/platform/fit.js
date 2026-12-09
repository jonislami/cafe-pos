// Ekranet përshtaten me gjerësinë reale (useWidth / usePhone), pa zmadhim.
// Lartësitë e plota përdorin var(--app-h): ndryshon kur hapet tastiera në
// telefon ose kur kthehet pajisja.
import { useEffect, useState } from 'react'

const PHONE_MAX_W = 700

export function isPhoneSize() {
  return window.innerWidth < PHONE_MAX_W
}

function apply() {
  const root = document.documentElement
  const phone = isPhoneSize()
  root.classList.toggle('phone', phone)
  // Pa zmadhim/zvogëlim: çdo ekran përshtatet me gjerësinë e vërtetë
  root.style.zoom = ''
  root.style.setProperty('--app-h', window.innerHeight + 'px')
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

// Gjerësia aktuale e dritares; ndryshon kur kthehet pajisja
export function useWidth() {
  const [w, setW] = useState(() => window.innerWidth)
  useEffect(() => {
    const on = () => setW(window.innerWidth)
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) }
  }, [])
  return w
}
