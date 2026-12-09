// Logjika e databazës, e përbashkët për PC (Electron) dhe tablet (Android).
// Nuk përdor fs/Node: ruajtja bëhet nga funksioni persist(bytes) që jep platforma.

export function createDatabase(SQL, bytes, persist) {
  const db = bytes ? new SQL.Database(bytes) : new SQL.Database()

  function saveDatabase() {
    persist(db.export())
  }

  function createTables() {
    db.run(`
     
     CREATE TABLE IF NOT EXISTS purchase_invoices (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    supplier    TEXT NOT NULL,
    date        TEXT NOT NULL,
    total       REAL DEFAULT 0,
    note        TEXT DEFAULT '',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS purchase_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id  INTEGER NOT NULL,
    product_id  INTEGER,
    product_name TEXT NOT NULL,
    quantity    REAL NOT NULL,
    unit        TEXT DEFAULT 'units',
    unit_price  REAL NOT NULL,
    total       REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS day_closings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    date        TEXT NOT NULL,
    total_revenue REAL DEFAULT 0,
    total_orders  INTEGER DEFAULT 0,
    total_discounts REAL DEFAULT 0,
    closed_at   DATETIME DEFAULT CURRENT_TIMESTAMP
  );

      CREATE TABLE IF NOT EXISTS employees (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        name         TEXT NOT NULL,
        card_uid     TEXT UNIQUE,
        pin          TEXT,
        role         TEXT NOT NULL,
        status       TEXT DEFAULT 'active',
        shift_start  TEXT DEFAULT '08:00',
        shift_end    TEXT DEFAULT '16:00',
        avatar_color TEXT DEFAULT '#3b82f6',
        created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS products (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        name       TEXT NOT NULL,
        category   TEXT NOT NULL,
        price      REAL NOT NULL,
        stock      REAL DEFAULT 0,
        stock_unit TEXT DEFAULT 'units',
        stock_min  REAL DEFAULT 10,
        icon       TEXT DEFAULT '',
        active     INTEGER DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS tables (
        id     INTEGER PRIMARY KEY AUTOINCREMENT,
        name   TEXT NOT NULL,
        status TEXT DEFAULT 'free',
        active INTEGER DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS orders (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        table_id    INTEGER,
        employee_id INTEGER,
        total       REAL NOT NULL,
        status      TEXT DEFAULT 'open',
        is_togo     INTEGER DEFAULT 0,
        created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id     INTEGER,
        product_id   INTEGER,
        product_name TEXT NOT NULL,
        product_icon TEXT DEFAULT '',
        quantity     INTEGER NOT NULL,
        price        REAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key   TEXT PRIMARY KEY,
        value TEXT
      );

      CREATE TABLE IF NOT EXISTS order_item_notes (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    order_item_id INTEGER,
    note      TEXT
  );

  CREATE TABLE IF NOT EXISTS product_variants (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    name       TEXT NOT NULL,
    price_diff REAL DEFAULT 0,
    active     INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS happy_hours (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    start_time  TEXT NOT NULL,
    end_time    TEXT NOT NULL,
    discount    REAL NOT NULL,
    days        TEXT DEFAULT '1,2,3,4,5,6,7',
    active      INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS shift_reports (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER,
    date        TEXT,
    total       REAL DEFAULT 0,
    orders      INTEGER DEFAULT 0,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );
    `)
  }

  // Renditja fillestare = si më parë (kategori, emër), që asgjë të mos lëvizë pas përditësimit
  function initProductOrder() {
    const rows = query('SELECT id FROM products ORDER BY category, name')
    rows.forEach((r, i) => db.run('UPDATE products SET sort_order = ? WHERE id = ?', [i + 1, r.id]))
  }

  function runMigrations() {
    const migrations = [
      { table:'employees',   col:'shift_start',  sql:`ALTER TABLE employees ADD COLUMN shift_start TEXT DEFAULT '08:00'`    },
      { table:'employees',   col:'shift_end',    sql:`ALTER TABLE employees ADD COLUMN shift_end TEXT DEFAULT '16:00'`      },
      { table:'employees',   col:'avatar_color', sql:`ALTER TABLE employees ADD COLUMN avatar_color TEXT DEFAULT '#3b82f6'`  },
      { table:'employees',   col:'pin',          sql:`ALTER TABLE employees ADD COLUMN pin TEXT`                            },
      { table:'products',    col:'stock_unit',   sql:`ALTER TABLE products ADD COLUMN stock_unit TEXT DEFAULT 'units'`      },
      { table:'products',    col:'stock_min',    sql:`ALTER TABLE products ADD COLUMN stock_min REAL DEFAULT 10`            },
      { table:'order_items', col:'product_id',   sql:`ALTER TABLE order_items ADD COLUMN product_id INTEGER`                },
      { table:'order_items', col:'product_icon', sql:`ALTER TABLE order_items ADD COLUMN product_icon TEXT DEFAULT ''`      },
      { table:'orders',      col:'is_togo',      sql:`ALTER TABLE orders ADD COLUMN is_togo INTEGER DEFAULT 0`              },
      { table:'products',    col:'sort_order',   sql:`ALTER TABLE products ADD COLUMN sort_order INTEGER DEFAULT 0`, init:initProductOrder },

    ]

    for (const m of migrations) {
      try {
        const cols = query(`PRAGMA table_info(${m.table})`)
        if (!cols.find(c => c.name === m.col)) {
          db.exec(m.sql)
          if (m.init) m.init()
        }
      } catch(e) {}
    }

  try { db.exec(`CREATE TABLE IF NOT EXISTS day_closings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    total_revenue REAL DEFAULT 0,
    total_orders INTEGER DEFAULT 0,
    total_discounts REAL DEFAULT 0,
    starting_cash REAL DEFAULT 0,
    closed_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`) } catch(e) {}

  try { db.exec(`CREATE TABLE IF NOT EXISTS shift_starts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    starting_cash REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(employee_id, date)
  )`) } catch(e) {}

  try { db.exec(`ALTER TABLE day_closings ADD COLUMN starting_cash REAL DEFAULT 0`) } catch(e) {}

    // Default PINs
    try {
      db.run(`UPDATE employees SET pin = '1234' WHERE name = 'Marco Romano' AND (pin IS NULL OR pin = '')`)
      db.run(`UPDATE employees SET pin = '1111' WHERE name = 'Sofia Greco'  AND (pin IS NULL OR pin = '')`)
      db.run(`UPDATE employees SET pin = '2222' WHERE name = 'Luca Bianchi' AND (pin IS NULL OR pin = '')`)
    } catch(e) {}

    // Default settings
    try {
      db.run(`INSERT OR IGNORE INTO settings (key,value) VALUES ('cafe_name','CaféPOS')`)
      db.run(`INSERT OR IGNORE INTO settings (key,value) VALUES ('address','')`)
      db.run(`INSERT OR IGNORE INTO settings (key,value) VALUES ('vat','0')`)
      db.run(`INSERT OR IGNORE INTO settings (key,value) VALUES ('footer','Thank you!')`)
      db.run(`INSERT OR IGNORE INTO settings (key,value) VALUES ('currency','€')`)
      db.run(`INSERT OR IGNORE INTO settings (key,value) VALUES ('receipt_lang','en')`)
    } catch(e) {}

    try { db.exec(`ALTER TABLE order_items ADD COLUMN note TEXT DEFAULT ''`) } catch(e) {}
  try { db.exec(`ALTER TABLE order_items ADD COLUMN variant TEXT DEFAULT ''`) } catch(e) {}
  try { db.exec(`ALTER TABLE order_items ADD COLUMN variant_price REAL DEFAULT 0`) } catch(e) {}
  try { db.exec(`ALTER TABLE orders ADD COLUMN discount REAL DEFAULT 0`) } catch(e) {}
  try { db.exec(`ALTER TABLE orders ADD COLUMN discount_type TEXT DEFAULT 'percent'`) } catch(e) {}
  try { db.exec(`ALTER TABLE orders ADD COLUMN split_count INTEGER DEFAULT 1`) } catch(e) {}

  try { db.exec(`CREATE TABLE IF NOT EXISTS purchase_invoices (id INTEGER PRIMARY KEY AUTOINCREMENT, supplier TEXT NOT NULL, date TEXT NOT NULL, total REAL DEFAULT 0, note TEXT DEFAULT '', created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`) } catch(e) {}
  try { db.exec(`CREATE TABLE IF NOT EXISTS purchase_items (id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_id INTEGER NOT NULL, product_id INTEGER, product_name TEXT NOT NULL, quantity REAL NOT NULL, unit TEXT DEFAULT 'units', unit_price REAL NOT NULL, total REAL NOT NULL)`) } catch(e) {}
  try { db.exec(`CREATE TABLE IF NOT EXISTS day_closings (id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, date TEXT NOT NULL, total_revenue REAL DEFAULT 0, total_orders INTEGER DEFAULT 0, total_discounts REAL DEFAULT 0, closed_at DATETIME DEFAULT CURRENT_TIMESTAMP)`) } catch(e) {}


  }

  function seedData() {
    const result = db.exec('SELECT COUNT(*) as c FROM employees')
    const count  = result[0].values[0][0]
    if (count > 0) return

    db.run(`
      INSERT INTO employees (name, card_uid, pin, role) VALUES
        ('Marco Romano', 'A1B2C3D4', '1234', 'admin'),
        ('Sofia Greco',  'E5F6G7H8', '1111', 'waiter'),
        ('Luca Bianchi', 'I9J0K1L2', '2222', 'waiter');

      INSERT INTO products (name, category, price, stock, stock_unit, stock_min, icon) VALUES
        ('Espresso',    'coffee',   1.50, 1.000, 'kg',    0.500, ''),
        ('Cappuccino',  'coffee',   2.20, 1.000, 'kg',    0.500, ''),
        ('Americano',   'coffee',   2.00, 1.000, 'kg',    0.500, ''),
        ('Flat White',  'coffee',   2.50, 1.000, 'kg',    0.500, ''),
        ('Latte',       'coffee',   2.50, 1.000, 'kg',    0.500, ''),
        ('Water',       'drinks',   1.00, 50,    'units', 10,    ''),
        ('Orange Juice','drinks',   2.50, 30,    'units', 5,     ''),
        ('Coke',        'drinks',   2.00, 40,    'units', 10,    ''),
        ('Croissant',   'food',     1.80, 20,    'units', 5,     ''),
        ('Toast',       'food',     2.50, 15,    'units', 5,     ''),
        ('Panini',      'food',     4.50, 12,    'units', 5,     ''),
        ('Lager',       'alcohol',  3.50, 60,    'units', 10,    ''),
        ('Wine',        'alcohol',  5.00, 30,    'units', 5,     ''),
        ('Tiramisu',    'desserts', 3.50, 8,     'units', 3,     ''),
        ('Cannoli',     'desserts', 2.80, 10,    'units', 3,     '');

      INSERT INTO tables (name) VALUES
        ('Table 1'),('Table 2'),('Table 3'),('Table 4'),('Table 5'),
        ('Table 6'),('Table 7'),('Table 8'),('Bar'),('Terrace');

      INSERT OR IGNORE INTO settings (key, value) VALUES
        ('cafe_name', 'CaféPOS'),
        ('address',   ''),
        ('vat',       '0'),
        ('footer',    'Thank you!'),
        ('currency',  '€'),
        ('receipt_lang', 'en');
    `)

    saveDatabase()
  }

  // ── Query helpers ────────────────────────────────────────────────────

  function run(sql, params = []) {
    try {
      const stmt = db.prepare(sql)
      stmt.run(params)
      stmt.free()
      // Lexoji PARA ruajtjes: db.export() e rihap databazën dhe i kthen në 0
      const changes = db.getRowsModified()
      const lastId  = db.exec('SELECT last_insert_rowid()')[0].values[0][0]
      saveDatabase()
      return { changes, lastId }
    } catch(e) {
      console.error('DB RUN error:', e.message, { sql, params })
      throw e
    }
  }

  // Disa UPDATE njëherësh, me një ruajtje të vetme në disk
  function runBatch(sql, paramsList = []) {
    try {
      db.exec('BEGIN')
      const stmt = db.prepare(sql)
      for (const params of paramsList) { stmt.run(params); stmt.reset() }
      stmt.free()
      db.exec('COMMIT')
      saveDatabase()
      return { success: true }
    } catch(e) {
      try { db.exec('ROLLBACK') } catch(e2) {}
      console.error('DB BATCH error:', e.message, { sql })
      throw e
    }
  }

  function query(sql, params = []) {
    try {
      const stmt = db.prepare(sql)
      stmt.bind(params)
      const rows = []
      while (stmt.step()) {
        rows.push(stmt.getAsObject())
      }
      stmt.free()
      return rows
    } catch(e) {
      console.error('DB QUERY error:', e.message, { sql, params })
      return []
    }
  }

  function get(sql, params = []) {
    const rows = query(sql, params)
    return rows[0] || null
  }


  // Riparim një-herësh i artikujve të porosive që u ruajtën me order_id = 0
  // (gabim i versioneve para 2.7: numri i porosisë së re lexohej si 0).
  // Shumica janë kopje të vjetra që zëvendësoheshin në ruajtjen tjetër; por
  // porositë e përfunduara që mbetën pa artikuj i marrin prapë, kur një artikull
  // i vetëm përputhet saktë me totalin.
  function repairOrphanItems() {
    const done = db.exec("SELECT value FROM settings WHERE key = 'repair_orphan_items_v1'")
    if (done[0]?.values?.length) return
    const all = (sql) => { const r = db.exec(sql); return r[0] ? r[0].values : [] }
    const orphans = all(`SELECT id, quantity * price FROM order_items
                         WHERE order_id IS NULL OR order_id NOT IN (SELECT id FROM orders)
                         ORDER BY id`)
    const used = new Set()
    let relinked = 0
    const empty = all(`SELECT id, total FROM orders
                       WHERE status = 'completed' AND id NOT IN
                         (SELECT order_id FROM order_items WHERE order_id IS NOT NULL)
                       ORDER BY id`)
    for (const [orderId, total] of empty) {
      const match = orphans.filter(([id, sum]) => !used.has(id) && Math.abs(sum - total) < 0.005)
      if (match.length !== 1) continue
      used.add(match[0][0])
      db.run('UPDATE order_items SET order_id = ? WHERE id = ?', [orderId, match[0][0]])
      relinked++
    }
    db.run(`DELETE FROM order_items
            WHERE order_id IS NULL OR order_id NOT IN (SELECT id FROM orders)`)
    const removed = db.getRowsModified()
    db.run(`INSERT OR REPLACE INTO settings (key, value) VALUES ('repair_orphan_items_v1', ?)`,
           [`relinked=${relinked};removed=${removed}`])
    if (relinked || removed) console.log(`Order items repaired: ${relinked} relinked, ${removed} removed`)
  }

  createTables()
  runMigrations()
  seedData()
  try { repairOrphanItems() } catch(e) { console.error('Repair orphan items failed:', e) }
  saveDatabase()

  return { run, runBatch, query, get, saveDatabase, exportBytes: () => db.export() }
}
