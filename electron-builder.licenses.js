// Instaluesi i programit "CaféPOS Licencat" (vetëm për ofruesin, NUK publikohet në GitHub).
// Ndërtimi:  npm run licenses:build   → release-licenses\CafePOS-Licencat-Setup.exe
// Çelësi privat dhe klientët NUK futen në instalues: lexohen nga %USERPROFILE%\.cafepos-license
module.exports = {
  appId:       'com.cafepos.licenses',
  productName: 'CafePOS-Licencat',
  forceCodeSigning: false,
  asar: false,
  extraMetadata: { main: 'tools/license-manager/app/main.js', name: 'cafepos-licencat', productName: 'CafePOS-Licencat' },
  directories: { output: 'release-licenses' },
  files: [
    'package.json',
    'tools/license-manager/**',
    'electron/license.js',
    '!node_modules/**',
  ],
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'tools/license-manager/app/icon.png',
    artifactName: 'CafePOS-Licencat-Setup.exe',
  },
  nsis: {
    oneClick: true,
    perMachine: false,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: 'CaféPOS Licencat',
  },
}
