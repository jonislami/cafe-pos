const { version } = require('./package.json')

module.exports = {
  appId:       'com.cafepos.app.sq',
  productName: 'CafePOS-Shqip',
  copyright:   `Copyright © ${new Date().getFullYear()}`,

  forceCodeSigning: false,
  asar: false,

  directories: {
    output:         'release',
    buildResources: 'assets'
  },

  files: [
    'dist/sq/**',
    'electron/**',
    'node_modules/sql.js/**',
    'assets/**'
  ],

  win: {
    target: [{ target:'nsis', arch:['x64'] }],
    artifactName: 'CafePOS-Shqip-v${version}-Setup.exe'
  },

  nsis: {
    oneClick:                           false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut:              true,
    createStartMenuShortcut:            true,
    shortcutName:                       'CafePOS-Shqip'
  }
}