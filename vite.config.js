import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'fs'

const { version } = JSON.parse(readFileSync('./package.json', 'utf8'))

export default defineConfig({
  plugins: [react()],
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __VITE_LANG__: JSON.stringify(process.env.VITE_LANG || 'en')
  },
  build: {
    outDir: process.env.VITE_OUTDIR || 'dist/renderer'
  }
})