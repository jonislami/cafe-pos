module.exports = {
  appId:       'com.cafepos.app',
  productName: process.env.PRODUCT_NAME || 'CaféPOS',
  copyright:   'Copyright © 2026',

  forceCodeSigning: false,

  directories: {
    output:         'release',
    buildResources: 'assets'
  },

  files: [
    'dist/renderer/**',
    'electron/**',
    'node_modules/sql.js/**',
    'assets/**'
  ],

  win: {
    target: [{ target:'nsis', arch:['x64'] }]
  },

  nsis: {
    oneClick:                           false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut:              true,
    createStartMenuShortcut:            true,
    shortcutName:                       process.env.PRODUCT_NAME || 'CaféPOS'
  }
}