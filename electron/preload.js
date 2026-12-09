const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  // Raw db
  query: (sql, params) => ipcRenderer.invoke('db:query', sql, params),
  run:   (sql, params) => ipcRenderer.invoke('db:run',   sql, params),
  get:   (sql, params) => ipcRenderer.invoke('db:get',   sql, params),

  // Auth
  rfidLogin: (uid) => ipcRenderer.invoke('auth:rfid', uid),
  pinLogin:  (pin) => ipcRenderer.invoke('auth:pin',  pin),

  // Products
  getProducts:   ()  => ipcRenderer.invoke('products:all'),
  addProduct:    (p) => ipcRenderer.invoke('products:add',    p),
  updateProduct: (p) => ipcRenderer.invoke('products:update', p),
  deleteProduct: (id)=> ipcRenderer.invoke('products:delete', id),
  reorderProducts: (ids) => ipcRenderer.invoke('products:reorder', ids),

  // Employees
  getEmployees:   ()  => ipcRenderer.invoke('employees:all'),
  addEmployee:    (e) => ipcRenderer.invoke('employees:add',    e),
  updateEmployee: (e) => ipcRenderer.invoke('employees:update', e),
  deleteEmployee: (id)=> ipcRenderer.invoke('employees:delete', id),

  // Tables
  getTables:   ()     => ipcRenderer.invoke('tables:all'),
  addTable:    (name) => ipcRenderer.invoke('tables:add',    name),
  deleteTable: (id)   => ipcRenderer.invoke('tables:delete', id),
  getTableStatus: ()  => ipcRenderer.invoke('tables:status'),

  // Orders
  getActiveOrders:  ()     => ipcRenderer.invoke('orders:get-active'),
  syncTableOrder:   (data) => ipcRenderer.invoke('orders:sync-table', data),
  addOrder:         (o)    => ipcRenderer.invoke('orders:add',        o),
  getTodayOrders:   ()     => ipcRenderer.invoke('orders:today'),
  getOrderStats:    ()     => ipcRenderer.invoke('orders:stats'),

  // Settings
  getSettings:    ()        => ipcRenderer.invoke('settings:get'),
  setSetting:     (k, v)    => ipcRenderer.invoke('settings:set',    k, v),
  setAllSettings: (obj)     => ipcRenderer.invoke('settings:setAll', obj),

  // Stock
  getLowStock:  ()          => ipcRenderer.invoke('stock:low'),
  updateStock:  (id, qty)   => ipcRenderer.invoke('stock:update', id, qty),

  // Reports
  getReportRange:    (f, t) => ipcRenderer.invoke('reports:range',    f, t),
  getReportWaiter:   (f, t) => ipcRenderer.invoke('reports:waiter',   f, t),
  getReportProducts: (f, t) => ipcRenderer.invoke('reports:products', f, t),
  getReportHourly:   (date) => ipcRenderer.invoke('reports:hourly',   date),
  getReportDaily:    (f, t) => ipcRenderer.invoke('reports:daily',    f, t),

  // License
  checkLicense:    ()    => ipcRenderer.invoke('license:check'),
  activateLicense: (key) => ipcRenderer.invoke('license:activate', key),
  getLicenseInfo:  ()    => ipcRenderer.invoke('license:info'),

  // Variants
getVariants:    (productId) => ipcRenderer.invoke('variants:get',    productId),
addVariant:     (data)      => ipcRenderer.invoke('variants:add',    data),
deleteVariant:  (id)        => ipcRenderer.invoke('variants:delete', id),
getAllVariants: ()           => ipcRenderer.invoke('variants:all'),

// Happy Hour
getHappyHours:    ()       => ipcRenderer.invoke('happyhour:get'),
addHappyHour:     (h)      => ipcRenderer.invoke('happyhour:add',    h),
toggleHappyHour:  (id, a)  => ipcRenderer.invoke('happyhour:toggle', id, a),
deleteHappyHour:  (id)     => ipcRenderer.invoke('happyhour:delete', id),
getActiveHappyHour: ()     => ipcRenderer.invoke('happyhour:active'),

// Shift reports
getShiftReport:    (empId) => ipcRenderer.invoke('shift:report',     empId),
getAllShiftReports: ()      => ipcRenderer.invoke('shift:report:all'),



// Purchases
getPurchases:       (limit)          => ipcRenderer.invoke('purchases:all',     limit),
getPurchase:        (id)             => ipcRenderer.invoke('purchases:get',      id),
addPurchase:        (data)           => ipcRenderer.invoke('purchases:add',      data),
deletePurchase:     (id)             => ipcRenderer.invoke('purchases:delete',   id),
getPurchaseSummary: (from, to)       => ipcRenderer.invoke('purchases:summary',  from, to),

// Day closing
checkDayClosing:    (empId)          => ipcRenderer.invoke('dayclosing:check',   empId),
closeDayShift:      (empId)          => ipcRenderer.invoke('dayclosing:close',   empId),
getDayClosingReport:(empId, date)    => ipcRenderer.invoke('dayclosing:report',  empId, date),
getDayClosingHistory:(empId)         => ipcRenderer.invoke('dayclosing:history', empId),
reopenDay:          (empId)          => ipcRenderer.invoke('dayclosing:reopen',  empId),

// Shift check
checkShift:          (empId)              => ipcRenderer.invoke('shift:check',        empId),

// Shift start / wallet
checkShiftStart:     (empId)              => ipcRenderer.invoke('shiftstart:check',  empId),
setShiftStart:       (empId, cash)        => ipcRenderer.invoke('shiftstart:set',    empId, cash),
getWallet:           (empId)              => ipcRenderer.invoke('shiftstart:wallet', empId),

// Admin
getWaiterWallets:    ()                   => ipcRenderer.invoke('admin:waiterWallets'),
getWaiterProducts:   (empId, from, to)    => ipcRenderer.invoke('admin:waiterProducts', empId, from, to),

// Printing
printReceipt: (data)        => ipcRenderer.invoke('print:receipt', data),
printTest:    (printerName) => ipcRenderer.invoke('print:test',    printerName),
getPrinters:  ()            => ipcRenderer.invoke('print:list'),

// Tabletët (serveri WiFi)
getServerInfo:  () => ipcRenderer.invoke('server:info'),
newServerCode:  () => ipcRenderer.invoke('server:newCode'),
getBackupInfo:      ()     => ipcRenderer.invoke('backup:info'),
backupNow:          ()     => ipcRenderer.invoke('backup:now'),
chooseBackupFolder: ()     => ipcRenderer.invoke('backup:chooseFolder'),
clearBackupFolder:  ()     => ipcRenderer.invoke('backup:clearFolder'),
openBackupFolder:   (w)    => ipcRenderer.invoke('backup:openFolder', w),
restoreBackup:      (name) => ipcRenderer.invoke('backup:restore', name),

})