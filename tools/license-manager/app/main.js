// Programi desktop "CaféPOS Licencat": hap panelin e licencave në dritaren e vet.
// Të dhënat dhe çelësi privat lexohen nga %USERPROFILE%\.cafepos-license
// (nuk përfshihen në instalues).
const { app, BrowserWindow, dialog, shell, Menu } = require('electron')
const path = require('path')

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let win = null

  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus() }
  })

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    let url
    try {
      url = await require('../server').start({ listenPort: 0 })
    } catch(e) {
      dialog.showErrorBox('CaféPOS Licencat', e.message)
      app.quit()
      return
    }

    win = new BrowserWindow({
      width: 1200, height: 800, minWidth: 900, minHeight: 600,
      title: 'CaféPOS Licencat',
      backgroundColor: '#f8fafc',
      icon: path.join(__dirname, 'icon.png'),
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
    })

    // Lidhjet (WhatsApp, Viber) hapen jashtë programit
    const external = u => /^(https:|viber:|mailto:)/.test(u)
    win.webContents.setWindowOpenHandler(({ url: u }) => {
      if (external(u)) shell.openExternal(u)
      return { action: 'deny' }
    })
    win.webContents.on('will-navigate', (e, u) => {
      if (!u.startsWith(url)) { e.preventDefault(); if (external(u)) shell.openExternal(u) }
    })

    win.loadURL(url)
  })

  app.on('window-all-closed', () => app.quit())
}
