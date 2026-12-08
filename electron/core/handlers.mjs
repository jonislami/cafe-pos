// Të gjitha veprimet e programit (porosi, produkte, raporte…), të përbashkëta
// për PC-në (Electron) dhe tabletin e pavarur (Android).
// ipc.handle(kanali, (event, ...args) => rezultati) — njësoj si ipcMain.handle.

export function registerHandlers(ipcMain, db) {
  // ── Database raw ───────────────────────────────────────────────────

  ipcMain.handle('db:query', (_, sql, params) => db.query(sql, params))
  ipcMain.handle('db:run',   (_, sql, params) => db.run(sql, params))
  ipcMain.handle('db:get',   (_, sql, params) => db.get(sql, params))

  // ── Auth ───────────────────────────────────────────────────────────

  ipcMain.handle('auth:rfid', (_, uid) => {
    return db.get(
      'SELECT * FROM employees WHERE card_uid = ? AND status = "active"',
      [uid]
    )
  })

  ipcMain.handle('auth:pin', (_, pin) => {
    return db.get(
      'SELECT * FROM employees WHERE pin = ? AND status = "active"',
      [pin]
    )
  })

  // ── Products ───────────────────────────────────────────────────────

  ipcMain.handle('products:all', () => {
    try {
      // Only return active products
      return db.query(
        'SELECT * FROM products WHERE active = 1 ORDER BY sort_order, category, name'
      )
    } catch(e) { console.error('products:all error:', e); return [] }
  })

  ipcMain.handle('products:add', (_, p) => {
    try {
      return db.run(
        `INSERT INTO products (name, category, price, stock, stock_unit, stock_min, icon, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM products))`,
        [p.name, p.category, parseFloat(p.price), parseFloat(p.stock)||0,
         p.stock_unit||'units', parseFloat(p.stock_min)||10, p.icon||'']
      )
    } catch(e) { console.error('products:add error:', e); throw e }
  })

  ipcMain.handle('products:update', (_, p) => {
    try {
      return db.run(
        'UPDATE products SET name=?, category=?, price=?, stock=?, stock_unit=?, stock_min=?, icon=? WHERE id=?',
        [p.name, p.category, parseFloat(p.price), parseFloat(p.stock)||0,
         p.stock_unit||'units', parseFloat(p.stock_min)||10, p.icon||'', p.id]
      )
    } catch(e) { console.error('products:update error:', e); throw e }
  })

  // Ruaj renditjen e re: ids = lista e produkteve sipas radhës së dëshiruar
  ipcMain.handle('products:reorder', (_, ids) => {
    try {
      if (!Array.isArray(ids)) return { success: false }
      return db.runBatch('UPDATE products SET sort_order = ? WHERE id = ?', ids.map((id, i) => [i + 1, Number(id)]))
    } catch(e) { console.error('products:reorder error:', e); throw e }
  })

  ipcMain.handle('products:delete', (_, id) => {
    try {
      // Soft delete — set active = 0
      return db.run('UPDATE products SET active = 0 WHERE id = ?', [id])
    } catch(e) { console.error('products:delete error:', e); throw e }
  })

  // ── Employees ──────────────────────────────────────────────────────

  ipcMain.handle('employees:all', () => {
    try {
      return db.query('SELECT * FROM employees ORDER BY name')
    } catch(e) { console.error('employees:all error:', e); return [] }
  })

  ipcMain.handle('employees:add', (_, e) => {
    try {
      return db.run(
        'INSERT INTO employees (name, role, card_uid, pin, status, shift_start, shift_end, avatar_color) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [e.name, e.role, e.card_uid||null, e.pin||null, e.status||'active',
         e.shift_start||'08:00', e.shift_end||'16:00', e.avatar_color||'#2563eb']
      )
    } catch(e2) { console.error('employees:add error:', e2); throw e2 }
  })

  ipcMain.handle('employees:update', (_, e) => {
    try {
      return db.run(
        'UPDATE employees SET name=?, role=?, card_uid=?, pin=?, status=?, shift_start=?, shift_end=?, avatar_color=? WHERE id=?',
        [e.name, e.role, e.card_uid||null, e.pin||null, e.status,
         e.shift_start||'08:00', e.shift_end||'16:00', e.avatar_color||'#2563eb', e.id]
      )
    } catch(e2) { console.error('employees:update error:', e2); throw e2 }
  })

  ipcMain.handle('employees:delete', (_, id) => {
    try {
      return db.run('UPDATE employees SET status = "inactive" WHERE id = ?', [id])
    } catch(e) { console.error('employees:delete error:', e); throw e }
  })

  // ── Tables ─────────────────────────────────────────────────────────

  ipcMain.handle('tables:all', () => {
    try {
      return db.query('SELECT * FROM tables WHERE active = 1 ORDER BY id')
    } catch(e) { console.error('tables:all error:', e); return [] }
  })

  ipcMain.handle('tables:add', (_, name) => {
    try {
      return db.run('INSERT INTO tables (name) VALUES (?)', [name])
    } catch(e) { console.error('tables:add error:', e); throw e }
  })

  ipcMain.handle('tables:delete', (_, id) => {
    try {
      return db.run('UPDATE tables SET active = 0 WHERE id = ?', [id])
    } catch(e) { console.error('tables:delete error:', e); throw e }
  })

  ipcMain.handle('tables:status', () => {
    try {
      const today = new Date().toISOString().split('T')[0]
      const rows  = db.query(
        `SELECT DISTINCT table_id FROM orders WHERE status = 'open' AND date(created_at) = ?`,
        [today]
      )
      return rows.map(r => r.table_id)
    } catch(e) { return [] }
  })

  // ── Orders — Active ────────────────────────────────────────────────

  ipcMain.handle('orders:get-active', () => {
    try {
      const today = new Date().toISOString().split('T')[0]

      // Only get today's open orders
      const rows = db.query(`
        SELECT o.*, e.name as waiter_name
        FROM orders o
        LEFT JOIN employees e ON o.employee_id = e.id
        WHERE o.status = 'open'
          AND date(o.created_at) = ?
      `, [today])

      const result = {}
      for (const order of rows) {
        const items = db.query(
          `SELECT
            id,
            product_name as name,
            product_icon as icon,
            quantity     as qty,
            price,
            note,
            variant
          FROM order_items
          WHERE order_id = ?`,
          [order.id]
        )
        // Add _key for React keying
        const itemsWithKey = items.map(i => ({
          ...i,
          _key: i.id + '_' + i.name + (i.variant ? '_' + i.variant : '')
        }))

        result[String(order.table_id)] = {
          items:       itemsWithKey,
          waiter_name: order.waiter_name || '',
          total:       Number(order.total) || 0,
          order_id:    order.id
        }
      }
      return result
    } catch(e) {
      console.error('orders:get-active error:', e)
      return {}
    }
  })

  // ── Orders — Sync table ────────────────────────────────────────────

  ipcMain.handle('orders:sync-table', (_, { tableId, employeeId, items, total }) => {
    try {
      const today    = new Date().toISOString().split('T')[0]
      const existing = db.get(
        `SELECT id FROM orders WHERE table_id = ? AND status = 'open' AND date(created_at) = ?`,
        [tableId, today]
      )
      let orderId

      if (existing) {
        orderId = existing.id
        db.run(
          'UPDATE orders SET total = ?, employee_id = ? WHERE id = ?',
          [total, employeeId, orderId]
        )
        db.run('DELETE FROM order_items WHERE order_id = ?', [orderId])
      } else {
        if (!items || items.length === 0) return { success: true }
        orderId = db.run(
          'INSERT INTO orders (table_id, employee_id, total, status) VALUES (?, ?, ?, "open")',
          [tableId, employeeId, total]
        ).lastId
      }

      // No items — delete the open order entirely
      if (!items || items.length === 0) {
        if (orderId) db.run('DELETE FROM orders WHERE id = ? AND status = "open"', [orderId])
        return { success: true }
      }

      for (const item of items) {
        db.run(
          `INSERT INTO order_items
            (order_id, product_id, product_name, product_icon, quantity, price, note, variant)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [orderId, item.product_id||null, item.name, item.icon||'',
           item.qty, item.price, item.note||'', item.variant||'']
        )
      }
      return { orderId, success: true }
    } catch(e) {
      console.error('orders:sync-table error:', e)
      throw e
    }
  })

  // ── Orders — Complete (pay) ────────────────────────────────────────

  ipcMain.handle('orders:add', (_, o) => {
    try {
      const today    = new Date().toISOString().split('T')[0]
      const existing = db.get(
        `SELECT id FROM orders WHERE table_id = ? AND status = 'open' AND date(created_at) = ?`,
        [o.table_id, today]
      )
      let orderId

      if (existing) {
        orderId = existing.id
        db.run(
          `UPDATE orders SET
            total=?, employee_id=?, status="completed",
            is_togo=?, discount=?, discount_type=?, split_count=?
           WHERE id=?`,
          [o.total, o.employee_id, o.is_togo?1:0,
           o.discount||0, o.discount_type||'percent',
           o.split_count||1, orderId]
        )
        db.run('DELETE FROM order_items WHERE order_id = ?', [orderId])
      } else {
        orderId = db.run(
          `INSERT INTO orders
            (table_id, employee_id, total, status, is_togo, discount, discount_type, split_count)
           VALUES (?, ?, ?, "completed", ?, ?, ?, ?)`,
          [o.table_id, o.employee_id, o.total, o.is_togo?1:0,
           o.discount||0, o.discount_type||'percent', o.split_count||1]
        ).lastId
      }

      for (const item of o.items) {
        db.run(
          `INSERT INTO order_items
            (order_id, product_id, product_name, product_icon, quantity, price, note, variant)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [orderId, item.product_id||null, item.name, item.icon||'',
           item.qty, item.price, item.note||'', item.variant||'']
        )
        // Auto decrement stock
        if (item.product_id) {
          try {
            const prod = db.get(
              'SELECT stock_unit, stock FROM products WHERE id = ?',
              [item.product_id]
            )
            if (prod) {
              const dec = prod.stock_unit === 'kg' ? item.qty * 0.007 : item.qty
              db.run(
                'UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?',
                [dec, item.product_id]
              )
            }
          } catch(e2) {}
        }
      }
      return { orderId, success: true }
    } catch(e) {
      console.error('orders:add error:', e)
      throw e
    }
  })

  // ── Orders — Reports ───────────────────────────────────────────────

  ipcMain.handle('orders:today', () => {
    try {
      return db.query(`
        SELECT o.*, e.name as waiter_name, t.name as table_name
        FROM orders o
        LEFT JOIN employees e ON o.employee_id = e.id
        LEFT JOIN tables    t ON o.table_id    = t.id
        WHERE date(o.created_at) = date('now')
          AND o.status = 'completed'
        ORDER BY o.created_at DESC
      `)
    } catch(e) { return [] }
  })

  ipcMain.handle('orders:stats', () => {
    try {
      return db.get(`
        SELECT
          COUNT(*)                  as total_orders,
          COALESCE(SUM(total),  0)  as total_revenue,
          COALESCE(AVG(total),  0)  as avg_order
        FROM orders
        WHERE date(created_at) = date('now')
          AND status = 'completed'
      `)
    } catch(e) { return { total_orders:0, total_revenue:0, avg_order:0 } }
  })

  // ── Settings ───────────────────────────────────────────────────────

  ipcMain.handle('settings:get', () => {
    try {
      const rows   = db.query('SELECT key, value FROM settings')
      const result = {}
      rows.forEach(r => { result[r.key] = r.value })
      return result
    } catch(e) { return {} }
  })

  ipcMain.handle('settings:set', (_, key, value) => {
    try {
      return db.run(
        'INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=?',
        [key, value, value]
      )
    } catch(e) { throw e }
  })

  ipcMain.handle('settings:setAll', (_, obj) => {
    try {
      for (const [key, value] of Object.entries(obj)) {
        db.run(
          'INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=?',
          [key, value, value]
        )
      }
      return { success: true }
    } catch(e) { throw e }
  })

  // ── Stock ───────────────────────────────────────────────────────────

  ipcMain.handle('stock:low', () => {
    try {
      return db.query(`
        SELECT * FROM products
        WHERE active = 1 AND stock <= stock_min
        ORDER BY stock ASC
      `)
    } catch(e) { return [] }
  })

  ipcMain.handle('stock:update', (_, productId, qty) => {
    try {
      return db.run(
        'UPDATE products SET stock = MAX(0, stock + ?) WHERE id = ?',
        [qty, productId]
      )
    } catch(e) { throw e }
  })

  // ── Reports ────────────────────────────────────────────────────────

  ipcMain.handle('reports:range', (_, from, to) => {
    try {
      return db.query(`
        SELECT o.*, e.name as waiter_name, t.name as table_name
        FROM orders o
        LEFT JOIN employees e ON o.employee_id = e.id
        LEFT JOIN tables    t ON o.table_id    = t.id
        WHERE date(o.created_at) BETWEEN ? AND ?
          AND o.status = 'completed'
        ORDER BY o.created_at DESC
      `, [from, to])
    } catch(e) { return [] }
  })

  ipcMain.handle('reports:waiter', (_, from, to) => {
    try {
      return db.query(`
        SELECT
          e.name,
          e.avatar_color,
          COUNT(o.id)              as total_orders,
          SUM(o.total)             as total_revenue,
          AVG(o.total)             as avg_order
        FROM orders o
        LEFT JOIN employees e ON o.employee_id = e.id
        WHERE date(o.created_at) BETWEEN ? AND ?
          AND o.status = 'completed'
        GROUP BY o.employee_id
        ORDER BY total_revenue DESC
      `, [from, to])
    } catch(e) { return [] }
  })

  ipcMain.handle('reports:products', (_, from, to) => {
    try {
      return db.query(`
        SELECT
          oi.product_name              as name,
          SUM(oi.quantity)             as total_sold,
          SUM(oi.quantity * oi.price)  as total_revenue
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE date(o.created_at) BETWEEN ? AND ?
          AND o.status = 'completed'
        GROUP BY oi.product_name
        ORDER BY total_sold DESC
        LIMIT 10
      `, [from, to])
    } catch(e) { return [] }
  })

  ipcMain.handle('reports:hourly', (_, date) => {
    try {
      return db.query(`
        SELECT
          strftime('%H', created_at) as hour,
          COUNT(*)                   as orders,
          SUM(total)                 as revenue
        FROM orders
        WHERE date(created_at) = ?
          AND status = 'completed'
        GROUP BY hour
        ORDER BY hour
      `, [date])
    } catch(e) { return [] }
  })

  ipcMain.handle('reports:daily', (_, from, to) => {
    try {
      return db.query(`
        SELECT
          date(created_at) as date,
          COUNT(*)         as orders,
          SUM(total)       as revenue
        FROM orders
        WHERE date(created_at) BETWEEN ? AND ?
          AND status = 'completed'
        GROUP BY date(created_at)
        ORDER BY date
      `, [from, to])
    } catch(e) { return [] }
  })

  // ── Product Variants ───────────────────────────────────────────────

  ipcMain.handle('variants:get', (_, productId) => {
    try {
      return db.query(
        'SELECT * FROM product_variants WHERE product_id = ? AND active = 1',
        [productId]
      )
    } catch(e) { return [] }
  })

  ipcMain.handle('variants:add', (_, { productId, name, priceDiff }) => {
    try {
      return db.run(
        'INSERT INTO product_variants (product_id, name, price_diff) VALUES (?, ?, ?)',
        [productId, name, priceDiff || 0]
      )
    } catch(e) { throw e }
  })

  ipcMain.handle('variants:delete', (_, id) => {
    try {
      return db.run('UPDATE product_variants SET active = 0 WHERE id = ?', [id])
    } catch(e) { throw e }
  })

  ipcMain.handle('variants:all', () => {
    try {
      return db.query(`
        SELECT pv.*, p.name as product_name
        FROM product_variants pv
        JOIN products p ON pv.product_id = p.id
        WHERE pv.active = 1
        ORDER BY p.name, pv.name
      `)
    } catch(e) { return [] }
  })

  // ── Happy Hour ─────────────────────────────────────────────────────

  ipcMain.handle('happyhour:get', () => {
    try {
      return db.query('SELECT * FROM happy_hours ORDER BY start_time')
    } catch(e) { return [] }
  })

  ipcMain.handle('happyhour:add', (_, h) => {
    try {
      return db.run(
        'INSERT INTO happy_hours (name, start_time, end_time, discount, days) VALUES (?, ?, ?, ?, ?)',
        [h.name, h.start_time, h.end_time, h.discount, h.days || '1,2,3,4,5,6,7']
      )
    } catch(e) { throw e }
  })

  ipcMain.handle('happyhour:toggle', (_, id, active) => {
    try {
      return db.run(
        'UPDATE happy_hours SET active = ? WHERE id = ?',
        [active ? 1 : 0, id]
      )
    } catch(e) { throw e }
  })

  ipcMain.handle('happyhour:delete', (_, id) => {
    try {
      return db.run('DELETE FROM happy_hours WHERE id = ?', [id])
    } catch(e) { throw e }
  })

  ipcMain.handle('happyhour:active', () => {
    try {
      const now     = new Date()
      const time    = now.toTimeString().slice(0, 5)
      const day     = now.getDay() || 7
      const hours   = db.query('SELECT * FROM happy_hours WHERE active = 1')
      return hours.filter(h => {
        const days = h.days.split(',').map(Number)
        return days.includes(day) && time >= h.start_time && time <= h.end_time
      })
    } catch(e) { return [] }
  })

  // ── Shift Report ───────────────────────────────────────────────────

  ipcMain.handle('shift:report', (_, employeeId) => {
    try {
      const today = new Date().toISOString().split('T')[0]
      const stats = db.get(`
        SELECT
          COUNT(*)                    as total_orders,
          COALESCE(SUM(total),    0)  as total_revenue,
          COALESCE(AVG(total),    0)  as avg_order,
          COALESCE(SUM(discount), 0)  as total_discounts
        FROM orders
        WHERE date(created_at) = ?
          AND employee_id = ?
          AND status = 'completed'
      `, [today, employeeId])

      const products = db.query(`
        SELECT
          oi.product_name         as name,
          SUM(oi.quantity)        as qty,
          SUM(oi.quantity * oi.price) as revenue
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE date(o.created_at) = ?
          AND o.employee_id = ?
          AND o.status = 'completed'
        GROUP BY oi.product_name
        ORDER BY qty DESC
        LIMIT 5
      `, [today, employeeId])

      const byHour = db.query(`
        SELECT
          strftime('%H', created_at) as hour,
          COUNT(*)   as orders,
          SUM(total) as revenue
        FROM orders
        WHERE date(created_at) = ?
          AND employee_id = ?
          AND status = 'completed'
        GROUP BY hour
        ORDER BY hour
      `, [today, employeeId])

      return { stats, products, byHour, date: today }
    } catch(e) { return null }
  })

  ipcMain.handle('shift:report:all', () => {
    try {
      const today = new Date().toISOString().split('T')[0]
      return db.query(`
        SELECT
          e.name,
          e.avatar_color,
          COUNT(o.id)                 as total_orders,
          COALESCE(SUM(o.total),  0)  as total_revenue,
          COALESCE(AVG(o.total),  0)  as avg_order,
          COALESCE(SUM(o.discount),0) as total_discounts
        FROM orders o
        LEFT JOIN employees e ON o.employee_id = e.id
        WHERE date(o.created_at) = ?
          AND o.status = 'completed'
        GROUP BY o.employee_id
        ORDER BY total_revenue DESC
      `, [today])
    } catch(e) { return [] }
  })

  // ── Purchase Invoices ──────────────────────────────────────────────

  ipcMain.handle('purchases:all', (_, limit=50) => {
    try {
      return db.query(`
        SELECT p.*, 
          (SELECT COUNT(*) FROM purchase_items WHERE invoice_id = p.id) as item_count
        FROM purchase_invoices p
        ORDER BY p.date DESC, p.created_at DESC
        LIMIT ?
      `, [limit])
    } catch(e) { return [] }
  })

  ipcMain.handle('purchases:get', (_, id) => {
    try {
      const invoice = db.get('SELECT * FROM purchase_invoices WHERE id = ?', [id])
      if (!invoice) return null
      const items = db.query('SELECT * FROM purchase_items WHERE invoice_id = ?', [id])
      return { ...invoice, items }
    } catch(e) { return null }
  })

  ipcMain.handle('purchases:add', (_, { supplier, date, note, items }) => {
    try {
      const total = items.reduce((s,i) => s + Number(i.total), 0)
      const invoiceId = db.run(
        'INSERT INTO purchase_invoices (supplier, date, total, note) VALUES (?, ?, ?, ?)',
        [supplier, date, total, note||'']
      ).lastId

      for (const item of items) {
        db.run(
          'INSERT INTO purchase_items (invoice_id, product_id, product_name, quantity, unit, unit_price, total) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [invoiceId, item.product_id||null, item.product_name, item.quantity, item.unit||'units', item.unit_price, item.total]
        )
        // Update stock automatically
        if (item.product_id) {
          db.run(
            'UPDATE products SET stock = stock + ? WHERE id = ?',
            [item.quantity, item.product_id]
          )
        }
      }
      return { id: invoiceId, success: true }
    } catch(e) { console.error('purchases:add error:', e); throw e }
  })

  ipcMain.handle('purchases:delete', (_, id) => {
    try {
      // Reverse stock changes first
      const items = db.query('SELECT * FROM purchase_items WHERE invoice_id = ?', [id])
      for (const item of items) {
        if (item.product_id) {
          db.run(
            'UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?',
            [item.quantity, item.product_id]
          )
        }
      }
      db.run('DELETE FROM purchase_items WHERE invoice_id = ?', [id])
      db.run('DELETE FROM purchase_invoices WHERE id = ?', [id])
      return { success: true }
    } catch(e) { throw e }
  })

  ipcMain.handle('purchases:summary', (_, from, to) => {
    try {
      return db.get(`
        SELECT 
          COUNT(*)       as total_invoices,
          SUM(total)     as total_spent,
          COUNT(DISTINCT supplier) as total_suppliers
        FROM purchase_invoices
        WHERE date BETWEEN ? AND ?
      `, [from, to])
    } catch(e) { return { total_invoices:0, total_spent:0, total_suppliers:0 } }
  })

  // ── Shift Start (fondi fillestar - njëherë në ditë) ──────────────

  ipcMain.handle('shiftstart:check', (_, employeeId) => {
    try {
      const today = new Date().toISOString().split('T')[0]
      return db.get(
        'SELECT * FROM shift_starts WHERE employee_id = ? AND date = ?',
        [employeeId, today]
      )
    } catch(e) { return null }
  })

  ipcMain.handle('shiftstart:set', (_, employeeId, startingCash) => {
    try {
      const today = new Date().toISOString().split('T')[0]
      const existing = db.get(
        'SELECT id FROM shift_starts WHERE employee_id = ? AND date = ?',
        [employeeId, today]
      )
      if (existing) return { success:true, alreadySet:true }

      db.run(
        'INSERT INTO shift_starts (employee_id, date, starting_cash) VALUES (?, ?, ?)',
        [employeeId, today, startingCash || 0]
      )
      return { success:true, alreadySet:false }
    } catch(e) { console.error('shiftstart:set error:', e); throw e }
  })

  // Get current wallet status for an employee (today)
  ipcMain.handle('shiftstart:wallet', (_, employeeId) => {
    try {
      const today = new Date().toISOString().split('T')[0]

      const start = db.get(
        'SELECT starting_cash FROM shift_starts WHERE employee_id = ? AND date = ?',
        [employeeId, today]
      )
      const startingCash = start ? Number(start.starting_cash) : 0

      // Cash collected today = sum of all completed orders today by this employee
      // orders.total is already net of discount, so revenue = cash collected
      const stats = db.get(`
        SELECT
          COUNT(*)                    as total_orders,
          COALESCE(SUM(total),    0)  as total_revenue,
          COALESCE(SUM(discount), 0)  as total_discounts
        FROM orders
        WHERE date(created_at) = ?
          AND employee_id = ?
          AND status = 'completed'
      `, [today, employeeId])

      const cashCollected = Math.max(0, Number(stats.total_revenue))
      const currentWallet = startingCash + cashCollected

      return {
        starting_cash:   startingCash,
        cash_collected:  cashCollected,
        current_wallet:  currentWallet,
        total_orders:    stats.total_orders,
        total_revenue:   stats.total_revenue,
        total_discounts: stats.total_discounts,
      }
    } catch(e) { return { starting_cash:0, cash_collected:0, current_wallet:0, total_orders:0, total_revenue:0, total_discounts:0 } }
  })

  // ── Day Closing (ripunuar - merr snapshot final) ──────────────────

  ipcMain.handle('dayclosing:check', (_, employeeId) => {
    try {
      const today = new Date().toISOString().split('T')[0]
      return db.get(
        'SELECT * FROM day_closings WHERE employee_id = ? AND date = ?',
        [employeeId, today]
      )
    } catch(e) { return null }
  })

  ipcMain.handle('dayclosing:close', (_, employeeId) => {
    try {
      const today = new Date().toISOString().split('T')[0]

      const existing = db.get(
        'SELECT id FROM day_closings WHERE employee_id = ? AND date = ?',
        [employeeId, today]
      )
      if (existing) return { success:false, reason:'already_closed' }

      const start = db.get(
        'SELECT starting_cash FROM shift_starts WHERE employee_id = ? AND date = ?',
        [employeeId, today]
      )
      const startingCash = start ? Number(start.starting_cash) : 0

      const stats = db.get(`
        SELECT
          COUNT(*)                    as total_orders,
          COALESCE(SUM(total),    0)  as total_revenue,
          COALESCE(SUM(discount), 0)  as total_discounts
        FROM orders
        WHERE date(created_at) = ?
          AND employee_id = ?
          AND status = 'completed'
      `, [today, employeeId])

      db.run(
        `INSERT INTO day_closings
          (employee_id, date, total_revenue, total_orders, total_discounts, starting_cash)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [employeeId, today,
         stats.total_revenue, stats.total_orders,
         stats.total_discounts, startingCash]
      )

      return {
        success:true,
        stats: {
          ...stats,
          starting_cash: startingCash,
          current_wallet: startingCash + Math.max(0, Number(stats.total_revenue))
        }
      }
    } catch(e) { console.error('dayclosing:close error:', e); throw e }
  })

  // Rihap ditën e mbyllur — fshin mbylljen e sotme; porositë mbeten,
  // dhe kur mbyllet sërish llogariten të gjitha porositë e ditës.
  ipcMain.handle('dayclosing:reopen', (_, employeeId) => {
    try {
      const today = new Date().toISOString().split('T')[0]
      db.run('DELETE FROM day_closings WHERE employee_id = ? AND date = ?', [employeeId, today])
      return { success: true }
    } catch(e) { console.error('dayclosing:reopen error:', e); return { success: false, error: e.message } }
  })

  ipcMain.handle('dayclosing:report', (_, employeeId, date) => {
    try {
      const closing = db.get(
        'SELECT * FROM day_closings WHERE employee_id = ? AND date = ?',
        [employeeId, date]
      )
      if (!closing) return null

      const orders = db.query(`
        SELECT o.*, t.name as table_name
        FROM orders o
        LEFT JOIN tables t ON o.table_id = t.id
        WHERE date(o.created_at) = ?
          AND o.employee_id = ?
          AND o.status = 'completed'
        ORDER BY o.created_at DESC
      `, [date, employeeId])

      const products = db.query(`
        SELECT
          oi.product_name as name,
          SUM(oi.quantity) as qty,
          SUM(oi.quantity * oi.price) as revenue
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE date(o.created_at) = ?
          AND o.employee_id = ?
          AND o.status = 'completed'
        GROUP BY oi.product_name
        ORDER BY qty DESC
      `, [date, employeeId])

      return { closing, orders, products }
    } catch(e) { return null }
  })

  ipcMain.handle('dayclosing:history', (_, employeeId) => {
    try {
      return db.query(
        'SELECT * FROM day_closings WHERE employee_id = ? ORDER BY date DESC LIMIT 30',
        [employeeId]
      )
    } catch(e) { return [] }
  })

  // ── Admin: full report of all waiters' wallets and sales today ──

  ipcMain.handle('admin:waiterWallets', () => {
    try {
      const today = new Date().toISOString().split('T')[0]

      const employees = db.query(
        "SELECT id, name, avatar_color FROM employees WHERE status = 'active' AND role IN ('waiter','bartender')"
      )

      return employees.map(emp => {
        const start = db.get(
          'SELECT starting_cash FROM shift_starts WHERE employee_id = ? AND date = ?',
          [emp.id, today]
        )
        const startingCash = start ? Number(start.starting_cash) : 0

        const stats = db.get(`
          SELECT
            COUNT(*)                    as total_orders,
            COALESCE(SUM(total),    0)  as total_revenue,
            COALESCE(SUM(discount), 0)  as total_discounts
          FROM orders
          WHERE date(created_at) = ?
            AND employee_id = ?
            AND status = 'completed'
        `, [today, emp.id])

        const cashCollected = Math.max(0, Number(stats.total_revenue))
        const currentWallet = startingCash + cashCollected

        const closed = db.get(
          'SELECT id FROM day_closings WHERE employee_id = ? AND date = ?',
          [emp.id, today]
        )

        return {
          id: emp.id,
          name: emp.name,
          avatar_color: emp.avatar_color,
          has_started: !!start,
          is_closed: !!closed,
          starting_cash: startingCash,
          cash_collected: cashCollected,
          current_wallet: currentWallet,
          total_orders: stats.total_orders,
          total_revenue: Number(stats.total_revenue),
          total_discounts: Number(stats.total_discounts),
        }
      })
    } catch(e) { console.error('admin:waiterWallets error:', e); return [] }
  })

  // Products sold by a specific waiter (for a date range)
  ipcMain.handle('admin:waiterProducts', (_, employeeId, from, to) => {
    try {
      return db.query(`
        SELECT
          oi.product_name as name,
          SUM(oi.quantity) as qty,
          SUM(oi.quantity * oi.price) as revenue,
          COUNT(DISTINCT o.id) as order_count
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE date(o.created_at) BETWEEN ? AND ?
          AND o.employee_id = ?
          AND o.status = 'completed'
        GROUP BY oi.product_name
        ORDER BY revenue DESC
      `, [from, to, employeeId])
    } catch(e) { return [] }
  })

  // Shift check — only checks if day already closed
  ipcMain.handle('shift:check', (_, employeeId) => {
    try {
      const today  = new Date().toISOString().split('T')[0]
      const closed = db.get(
        'SELECT id FROM day_closings WHERE employee_id = ? AND date = ?',
        [employeeId, today]
      )
      if (closed) return { allowed:false, reason:'day_closed' }
      return { allowed:true }
    } catch(e) { return { allowed:true } }
  })
}

// Mbyll porositë e hapura nga ditët e kaluara
export function closeStaleOrders(db) {
  const today = new Date().toISOString().split("T")[0]
  const stale = db.query(
    `SELECT id FROM orders WHERE status = 'open' AND date(created_at) < ?`,
    [today]
  )
  for (const o of stale) {
    db.run(`UPDATE orders SET status = 'abandoned' WHERE id = ?`, [o.id])
  }
  if (stale.length > 0) db.saveDatabase()
  return stale.length
}
