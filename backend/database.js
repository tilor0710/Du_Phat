import Database from 'better-sqlite3'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const schema = `
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 10000;

  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    appliedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price > 0),
    image TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    specifications TEXT NOT NULL DEFAULT '{}',
    features TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE')),
    stockQuantity INTEGER NOT NULL CHECK (stockQuantity >= 0)
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    fullName TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('USER', 'ADMIN')),
    status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'LOCKED'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    customerName TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
    shipping INTEGER NOT NULL CHECK (shipping >= 0),
    totalAmount INTEGER NOT NULL CHECK (totalAmount = subtotal + shipping),
    status INTEGER NOT NULL CHECK (status IN (-1, 0, 1, 2, 3, 4)),
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orderId TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    productId TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price >= 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    UNIQUE (orderId, productId)
  );

  CREATE TABLE IF NOT EXISTS idempotency_keys (
    key TEXT PRIMARY KEY,
    requestHash TEXT NOT NULL,
    orderId TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    responseJson TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(userId);
  CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(orderId);
`

const safeJson = (value, fallback) => {
  try {
    return JSON.stringify(value ?? fallback)
  } catch (error) {
    throw new Error('Dữ liệu JSON sản phẩm không hợp lệ.', { cause: error })
  }
}

const importLegacyData = (db, sourcePath) => {
  const migration = db.prepare('SELECT version FROM schema_migrations WHERE version = 1').get()
  if (migration) return

  const productsCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count
  const ordersCount = db.prepare('SELECT COUNT(*) AS count FROM orders').get().count
  if (productsCount !== 0 || ordersCount !== 0) {
    throw new Error('SQLite có dữ liệu nhưng chưa có migration nguồn; từ chối import để tránh ghi đè.')
  }

  const legacy = JSON.parse(readFileSync(sourcePath, 'utf8'))
  if (!Array.isArray(legacy.products) || !Array.isArray(legacy.orders)) {
    throw new Error('db.json phải chứa danh sách products và orders để khởi tạo SQLite.')
  }

  const insertProduct = db.prepare(`
    INSERT INTO products
      (id, code, name, category, price, image, description, specifications, features, status, stockQuantity)
    VALUES
      (@id, @code, @name, @category, @price, @image, @description, @specifications, @features, @status, @stockQuantity)
  `)
  const insertOrder = db.prepare(`
    INSERT INTO orders
      (id, userId, customerName, phone, address, subtotal, shipping, totalAmount, status, createdAt)
    VALUES
      (@id, @userId, @customerName, @phone, @address, @subtotal, @shipping, @totalAmount, @status, @createdAt)
  `)
  const insertItem = db.prepare(`
    INSERT INTO order_items (orderId, productId, name, price, quantity)
    VALUES (@orderId, @productId, @name, @price, @quantity)
  `)
  const insertMigration = db.prepare(`
    INSERT INTO schema_migrations (version, appliedAt) VALUES (1, @appliedAt)
  `)

  const migrate = db.transaction(() => {
    for (const product of legacy.products) {
      insertProduct.run({
        id: String(product.id),
        code: String(product.code || product.id),
        name: String(product.name || ''),
        category: String(product.category || ''),
        price: Number(product.price),
        image: String(product.image || ''),
        description: String(product.description || ''),
        specifications: safeJson(product.specifications, {}),
        features: safeJson(product.features, []),
        status: product.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        stockQuantity: Number(product.stockQuantity)
      })
    }

    for (const order of legacy.orders) {
      const items = Array.isArray(order.items) ? order.items : []
      const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0)
      const totalAmount = Number(order.totalAmount)
      const shipping = Math.max(0, totalAmount - subtotal)
      insertOrder.run({
        id: String(order.id),
        userId: String(order.userId),
        customerName: String(order.customerName || ''),
        phone: String(order.phone || ''),
        address: String(order.address || ''),
        subtotal,
        shipping,
        totalAmount,
        status: Number(order.status),
        createdAt: String(order.createdAt || '')
      })
      for (const item of items) {
        insertItem.run({
          orderId: String(order.id),
          productId: String(item.productId),
          name: String(item.name || ''),
          price: Number(item.price),
          quantity: Number(item.quantity)
        })
      }
    }

    insertMigration.run({ appliedAt: new Date().toISOString() })
  })

  migrate.immediate()
}

const importLegacyUsers = (db, sourcePath) => {
  const migration = db.prepare('SELECT version FROM schema_migrations WHERE version = 2').get()
  if (migration) return

  const legacy = JSON.parse(readFileSync(sourcePath, 'utf8'))
  if (!Array.isArray(legacy.users)) {
    throw new Error('db.json phải chứa danh sách users để khởi tạo SQLite.')
  }

  const insertUser = db.prepare(`
    INSERT INTO users (id, fullName, username, password, role, status)
    VALUES (@id, @fullName, @username, @password, @role, @status)
  `)
  const migrate = db.transaction(() => {
    for (const user of legacy.users) {
      insertUser.run({
        id: String(user.id),
        fullName: String(user.fullName || ''),
        username: String(user.username || ''),
        password: String(user.password || ''),
        role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
        status: user.status === 'LOCKED' ? 'LOCKED' : 'ACTIVE'
      })
    }
    db.prepare('INSERT INTO schema_migrations (version, appliedAt) VALUES (2, @appliedAt)')
      .run({ appliedAt: new Date().toISOString() })
  })

  migrate.immediate()
}

export const openDatabase = ({
  dbPath = process.env.DB_PATH || resolve(projectRoot, 'data', 'ecommerce.sqlite'),
  sourcePath = process.env.SEED_PATH || resolve(projectRoot, 'db.json')
} = {}) => {
  mkdirSync(dirname(dbPath), { recursive: true })
  const db = new Database(dbPath, { timeout: 10000 })
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 10000')
  db.exec(schema)

  try {
    importLegacyData(db, sourcePath)
    importLegacyUsers(db, sourcePath)
  } catch (error) {
    db.close()
    throw error
  }

  return db
}

export const productFromRow = (row) => ({
  id: row.id,
  code: row.code,
  name: row.name,
  category: row.category,
  price: row.price,
  image: row.image,
  description: row.description,
  specifications: JSON.parse(row.specifications),
  features: JSON.parse(row.features),
  status: row.status,
  stockQuantity: row.stockQuantity
})

export const orderFromRow = (db, row) => ({
  id: row.id,
  userId: row.userId,
  customerName: row.customerName,
  phone: row.phone,
  address: row.address,
  items: db.prepare(`
    SELECT productId, name, price, quantity
    FROM order_items
    WHERE orderId = ?
    ORDER BY id
  `).all(row.id),
  subtotal: row.subtotal,
  shipping: row.shipping,
  totalAmount: row.totalAmount,
  status: row.status,
  createdAt: row.createdAt
})

export const userFromRow = (row) => ({
  id: row.id,
  fullName: row.fullName,
  username: row.username,
  password: row.password,
  role: row.role,
  status: row.status
})

export const defaultSourcePath = resolve(projectRoot, 'db.json')
