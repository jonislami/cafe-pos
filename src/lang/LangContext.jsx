import { createContext, useContext } from 'react'
import en from './en'
import sq from './sq'

// Read language injected at build time by vite.config.js
// Falls back to 'en' if not set
let LANG = 'en'

try {
  // __VITE_LANG__ is injected by vite.config.js define
  LANG = __VITE_LANG__ || 'en'
} catch(e) {
  LANG = 'en'
}

const translations = { en, sq }
const t = translations[LANG] || en

// Debug — remove after confirming it works
console.log('CaféPOS Language:', LANG, '| Keys loaded:', Object.keys(t).length)

const LangContext = createContext(t)

export function LanguageProvider({ children }) {
  return (
    <LangContext.Provider value={t}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  return useContext(LangContext)
}

export default t