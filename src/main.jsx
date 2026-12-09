import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { LanguageProvider } from './lang/LangContext'
import '@fontsource-variable/inter'
import '@fontsource-variable/fraunces'
import './index.css'
import { fitToScreen } from './platform/fit'

fitToScreen()

ReactDOM.createRoot(document.getElementById('root')).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>
)