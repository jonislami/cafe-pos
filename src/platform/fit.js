// Programi është ndërtuar për ekran të paktën 1024×680. Në tablet (p.sh. ~1000×570)
// e zvogëlojmë të gjithë pamjen në mënyrë proporcionale, që gjithçka të hyjë
// në ekran dhe butonat të mos dalin jashtë.
// Lartësitë e plota përdorin var(--app-h) në vend të 100vh, sepse 100vh nuk
// përshtatet me zoom-in.
const MIN_W = 1024
const MIN_H = 680

function apply() {
  const root = document.documentElement
  const z = Math.min(1, window.innerWidth / MIN_W, window.innerHeight / MIN_H)
  root.style.zoom = z < 0.999 ? String(z) : ''
  root.style.setProperty('--app-h', (window.innerHeight / (z < 0.999 ? z : 1)) + 'px')
}

export function fitToScreen() {
  // Tablet Android (APK) ose faqja e hapur nga PC-ja në shfletuesin e tabletit
  if (!window.electronAPI && /Android/i.test(navigator.userAgent)) {
    document.documentElement.classList.add('tablet')
  }
  apply()
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', apply)
}
