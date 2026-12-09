import { createHash, randomUUID } from 'node:crypto'
import express from 'express'
import { orderFromRow, productFromRow, userFromRow } from './database.js'

const shippingFor = (subtotal) => subtotal >= 500000 || subtotal === 0 ? 0 : 30000
const now = () => new Date().toLocaleString('vi-VN')

class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

const requiredText = (value, field, maxLength = 200) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, 'INVALID_REQUEST', `Trường ${field} không hợp lệ.`)
  }
  return value.trim()
}

const normalizeUserId = (value) => {
  if (typeof value !== 'string' && typeof value !== 'number') return ''
  return String(value).trim()
}

const getRequester = (db, value) => {
  const userId = normalizeUserId(value)
  if (!userId) throw new HttpError(401, 'AUTH_REQUIRED', 'Cần đăng nhập để thực hiện thao tác này.')
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)
  if (!user || user.status !== 'ACTIVE') {
    throw new HttpError(401, 'AUTH_REQUIRED', 'Phiên đăng nhập không hợp lệ.')
  }
  return user
}

const assertOrderAccess = (order, requester) => {
  if (requester.role !== 'ADMIN' && String(order.userId) !== String(requester.id)) {
    throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.')
  }
}

const normalizeOrderRequest = (body) => {
  const userId = requiredText(body?.userId, 'userId', 100)
  const customerName = requiredText(body?.customerName, 'customerName', 120)
  const phone = requiredText(body?.phone, 'phone', 30)
  const address = requiredText(body?.address, 'address', 500)
  if (!/^[0-9+\s().-]{8,15}$/.test(phone)) {
    throw new HttpError(400, 'INVALID_PHONE', 'Số điện thoại không hợp lệ.')
  }
  if (!Array.isArray(body?.items) || body.items.length === 0 || body.items.length > 100) {
    throw new HttpError(400, 'INVALID_ITEMS', 'Đơn hàng phải có từ 1 đến 100 sản phẩm.')
  }

  const quantities = new Map()
  for (const item of body.items) {
    const productId = requiredText(item?.productId, 'productId', 100)
    const quantity = item?.quantity
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng đặt phải là số nguyên dương.')
    }
    const total = (quantities.get(productId) || 0) + quantity
    if (!Number.isSafeInteger(total)) {
      throw new HttpError(400, 'INVALID_QUANTITY', 'Số lượng đặt không hợp lệ.')
    }
    quantities.set(productId, total)
  }

  return {
    userId,
    customerName,
    phone,
    address,
    items: [...quantities.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([productId, quantity]) => ({ productId, quantity }))
  }
}

const requestHash = (request) => createHash('sha256').update(JSON.stringify(request)).digest('hex')

const validateProduct = (body) => {
  const id = requiredText(body?.id, 'id', 100)
  const code = requiredText(body?.code || id, 'code', 100)
  const name = requiredText(body?.name, 'name', 120)
  const category = requiredText(body?.category, 'category', 120)
  const price = Number(body?.price)
  const stockQuantity = Number(body?.stockQuantity)
  const status = body?.status
  if (!Number.isSafeInteger(price) || price <= 0) {
    throw new HttpError(400, 'INVALID_PRICE', 'Giá bán phải là số nguyên dương.')
  }
  if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0) {
    throw new HttpError(400, 'INVALID_STOCK', 'Tồn kho phải là số nguyên không âm.')
  }
  if (!['ACTIVE', 'INACTIVE'].includes(status)) {
    throw new HttpError(400, 'INVALID_STATUS', 'Trạng thái sản phẩm không hợp lệ.')
  }
  return {
    id,
    code,
    name,
    category,
    price,
    stockQuantity,
    status,
    image: typeof body.image === 'string' ? body.image : '',
    description: typeof body.description === 'string' ? body.description : '',
    specifications: JSON.stringify(body.specifications ?? {}),
    features: JSON.stringify(Array.isArray(body.features) ? body.features : [])
  }
}

const mapOrderWithItems = (db, id) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id)
  return order ? orderFromRow(db, order) : null
}

const stockError = (productId, stock) => new HttpError(
  409,
  'OUT_OF_STOCK',
  stock === null
    ? `Sản phẩm ${productId} không còn được kinh doanh.`
    : `Sản phẩm ${productId} không đủ tồn kho; hiện còn ${stock}.`
)

export const createApp = (db) => {
  const app = express()
  app.use((request, response, next) => {
    response.set('Access-Control-Allow-Origin', '*')
    response.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS')
    response.set('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key')
    if (request.method === 'OPTIONS') return response.sendStatus(204)
    next()
  })
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', (request, response) => response.json({ status: 'ok' }))

  app.get('/api/users', (request, response) => {
    const filters = ['id', 'username', 'password', 'role', 'status']
      .filter((field) => request.query[field] !== undefined)
    const where = filters.length ? `WHERE ${filters.map((field) => `${field} = @${field}`).join(' AND ')}` : ''
    const params = Object.fromEntries(filters.map((field) => [field, String(request.query[field])]))
    const rows = db.prepare(`SELECT * FROM users ${where} ORDER BY rowid`).all(params)
    response.json(rows.map(userFromRow))
  })

  app.get('/api/users/:id', (request, response) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(request.params.id)
    if (!user) throw new HttpError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.')
    response.json(userFromRow(user))
  })

  app.post('/api/users', (request, response) => {
    const user = {
      id: requiredText(request.body?.id, 'id', 100),
      fullName: requiredText(request.body?.fullName, 'fullName', 120),
      username: requiredText(request.body?.username, 'username', 100),
      password: requiredText(request.body?.password, 'password', 200),
      role: request.body?.role === 'ADMIN' ? 'ADMIN' : 'USER',
      status: request.body?.status === 'LOCKED' ? 'LOCKED' : 'ACTIVE'
    }
    db.prepare(`
      INSERT INTO users (id, fullName, username, password, role, status)
      VALUES (@id, @fullName, @username, @password, @role, @status)
    `).run(user)
    response.status(201).json(userFromRow(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)))
  })

  app.patch('/api/users/:id', (request, response) => {
    const status = request.body?.status
    if (!['ACTIVE', 'LOCKED'].includes(status)) {
      throw new HttpError(400, 'INVALID_STATUS', 'Trạng thái tài khoản không hợp lệ.')
    }
    const result = db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, request.params.id)
    if (result.changes === 0) throw new HttpError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.')
    response.json(userFromRow(db.prepare('SELECT * FROM users WHERE id = ?').get(request.params.id)))
  })

  app.get('/api/products', (request, response) => {
    const products = request.query.status
      ? db.prepare('SELECT * FROM products WHERE status = ? ORDER BY rowid').all(String(request.query.status))
      : db.prepare('SELECT * FROM products ORDER BY rowid').all()
    response.json(products.map(productFromRow))
  })

  app.get('/api/products/:id', (request, response) => {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(request.params.id)
    if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.')
    response.json(productFromRow(product))
  })

  app.post('/api/products', (request, response) => {
    const product = validateProduct(request.body)
    db.prepare(`
      INSERT INTO products
        (id, code, name, category, price, image, description, specifications, features, status, stockQuantity)
      VALUES
        (@id, @code, @name, @category, @price, @image, @description, @specifications, @features, @status, @stockQuantity)
    `).run(product)
    response.status(201).json(productFromRow(db.prepare('SELECT * FROM products WHERE id = ?').get(product.id)))
  })

  app.put('/api/products/:id', (request, response) => {
    const product = validateProduct({ ...request.body, id: request.params.id })
    const result = db.prepare(`
      UPDATE products
      SET code = @code, name = @name, category = @category, price = @price,
          image = @image, description = @description, specifications = @specifications,
          features = @features, status = @status, stockQuantity = @stockQuantity
      WHERE id = @id
    `).run(product)
    if (result.changes === 0) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.')
    response.json(productFromRow(db.prepare('SELECT * FROM products WHERE id = ?').get(product.id)))
  })

  app.patch('/api/products/:id', (request, response) => {
    const stockQuantity = request.body?.stockQuantity
    if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0) {
      throw new HttpError(400, 'INVALID_STOCK', 'Tồn kho phải là số nguyên không âm.')
    }
    const result = db.prepare('UPDATE products SET stockQuantity = ? WHERE id = ?')
      .run(stockQuantity, request.params.id)
    if (result.changes === 0) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.')
    response.json(productFromRow(db.prepare('SELECT * FROM products WHERE id = ?').get(request.params.id)))
  })

  app.delete('/api/products/:id', (request, response) => {
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(request.params.id)
    if (result.changes === 0) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.')
    response.status(204).end()
  })

  app.get('/api/orders', (request, response) => {
    const requester = getRequester(db, request.query.userId)
    const rows = requester.role === 'ADMIN'
      ? db.prepare('SELECT * FROM orders ORDER BY rowid').all()
      : db.prepare('SELECT * FROM orders WHERE userId = ? ORDER BY rowid').all(requester.id)
    response.json(rows.map((row) => orderFromRow(db, row)))
  })

  app.get('/api/orders/:id', (request, response) => {
    const requester = getRequester(db, request.query.userId)
    const order = mapOrderWithItems(db, request.params.id)
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.')
    assertOrderAccess(order, requester)
    response.json(order)
  })

  app.post('/api/orders', (request, response) => {
    const idempotencyKey = request.get('Idempotency-Key')
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 200) {
      throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Cần cung cấp Idempotency-Key hợp lệ.')
    }

    const normalized = normalizeOrderRequest(request.body)
    const requester = getRequester(db, normalized.userId)
    if (requester.role !== 'USER') {
      throw new HttpError(403, 'FORBIDDEN', 'Chỉ tài khoản khách hàng mới được đặt hàng.')
    }
    const hash = requestHash(normalized)
    const createOrder = db.transaction(() => {
      const previous = db.prepare('SELECT requestHash, responseJson FROM idempotency_keys WHERE key = ?')
        .get(idempotencyKey)
      if (previous) {
        if (previous.requestHash !== hash) {
          throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Idempotency key đã được dùng cho nội dung khác.')
        }
        return { order: JSON.parse(previous.responseJson), replayed: true }
      }

      const orderItems = []
      let subtotal = 0
      const updateStock = db.prepare(`
        UPDATE products
        SET stockQuantity = stockQuantity - @quantity
        WHERE id = @productId AND status = 'ACTIVE' AND stockQuantity >= @quantity
      `)
      const getProduct = db.prepare('SELECT * FROM products WHERE id = ?')

      for (const item of normalized.items) {
        const product = getProduct.get(item.productId)
        if (!product || product.status !== 'ACTIVE') throw stockError(item.productId, null)
        if (updateStock.run(item).changes !== 1) throw stockError(item.productId, product.stockQuantity)
        const lineTotal = product.price * item.quantity
        if (!Number.isSafeInteger(lineTotal) || !Number.isSafeInteger(subtotal + lineTotal)) {
          throw new HttpError(400, 'ORDER_TOTAL_INVALID', 'Tổng tiền đơn hàng vượt giới hạn hợp lệ.')
        }
        subtotal += lineTotal
        orderItems.push({
          productId: item.productId,
          name: product.name,
          price: product.price,
          quantity: item.quantity
        })
      }

      const shipping = shippingFor(subtotal)
      const totalAmount = subtotal + shipping
      if (!Number.isSafeInteger(totalAmount)) {
        throw new HttpError(400, 'ORDER_TOTAL_INVALID', 'Tổng tiền đơn hàng vượt giới hạn hợp lệ.')
      }
      const orderId = `ord${randomUUID().replaceAll('-', '')}`
      const createdAt = now()
      db.prepare(`
        INSERT INTO orders
          (id, userId, customerName, phone, address, subtotal, shipping, totalAmount, status, createdAt)
        VALUES
          (@id, @userId, @customerName, @phone, @address, @subtotal, @shipping, @totalAmount, 0, @createdAt)
      `).run({
        id: orderId,
        userId: normalized.userId,
        customerName: normalized.customerName,
        phone: normalized.phone,
        address: normalized.address,
        subtotal,
        shipping,
        totalAmount,
        createdAt
      })

      const insertItem = db.prepare(`
        INSERT INTO order_items (orderId, productId, name, price, quantity)
        VALUES (@orderId, @productId, @name, @price, @quantity)
      `)
      for (const item of orderItems) insertItem.run({ ...item, orderId })

      const order = mapOrderWithItems(db, orderId)
      db.prepare(`
        INSERT INTO idempotency_keys (key, requestHash, orderId, responseJson, createdAt)
        VALUES (@key, @requestHash, @orderId, @responseJson, @createdAt)
      `).run({
        key: idempotencyKey,
        requestHash: hash,
        orderId,
        responseJson: JSON.stringify(order),
        createdAt
      })
      return { order, replayed: false }
    })

    const result = createOrder.immediate()
    if (result.replayed) response.set('Idempotency-Replayed', 'true')
    response.status(201).json(result.order)
  })

  app.post('/api/orders/:id/cancel', (request, response) => {
    const cancelOrder = db.transaction(() => {
      const requester = getRequester(db, request.body?.userId)
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(request.params.id)
      if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.')
      assertOrderAccess(order, requester)
      if (order.status !== 0) {
        throw new HttpError(409, 'ORDER_NOT_CANCELLABLE', 'Đơn hàng không ở trạng thái có thể huỷ.')
      }

      const changed = db.prepare(`
        UPDATE orders SET status = -1 WHERE id = ? AND userId = ? AND status = 0
      `).run(request.params.id, order.userId)
      if (changed.changes !== 1) {
        throw new HttpError(409, 'ORDER_NOT_CANCELLABLE', 'Đơn hàng đã được xử lý trước đó.')
      }

      const items = db.prepare('SELECT productId, quantity FROM order_items WHERE orderId = ?')
        .all(request.params.id)
      const restoreStock = db.prepare(`
        UPDATE products SET stockQuantity = stockQuantity + ?
        WHERE id = ? AND stockQuantity <= 9007199254740991 - ?
      `)
      for (const item of items) {
        if (restoreStock.run(item.quantity, item.productId, item.quantity).changes !== 1) {
          throw new Error(`Không thể hoàn kho cho sản phẩm ${item.productId}.`)
        }
      }
      return mapOrderWithItems(db, request.params.id)
    })

    response.json(cancelOrder.immediate())
  })

  app.post('/api/orders/:id/complete', (request, response) => {
    const completeOrder = db.transaction(() => {
      const requester = getRequester(db, request.body?.userId)
      if (requester.role !== 'USER') {
        throw new HttpError(403, 'FORBIDDEN', 'Chỉ chủ đơn hàng mới có thể xác nhận đã nhận hàng.')
      }
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(request.params.id)
      if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.')
      assertOrderAccess(order, requester)
      if (order.status !== 3) {
        throw new HttpError(409, 'ORDER_NOT_DELIVERED', 'Chỉ đơn đã giao hàng mới có thể hoàn thành.')
      }
      const changed = db.prepare(`
        UPDATE orders SET status = 4 WHERE id = ? AND userId = ? AND status = 3
      `).run(request.params.id, requester.id)
      if (changed.changes !== 1) {
        throw new HttpError(409, 'INVALID_ORDER_TRANSITION', 'Trạng thái đơn hàng đã thay đổi.')
      }
      return mapOrderWithItems(db, request.params.id)
    })
    response.json(completeOrder.immediate())
  })

  app.patch('/api/orders/:id/status', (request, response) => {
    const status = request.body?.status
    if (!Number.isInteger(status) || status < 1 || status > 3) {
      throw new HttpError(400, 'INVALID_STATUS', 'Trạng thái đơn hàng không hợp lệ.')
    }
    const updateStatus = db.transaction(() => {
      const requester = getRequester(db, request.query.userId)
      if (requester.role !== 'ADMIN') {
        throw new HttpError(403, 'FORBIDDEN', 'Chỉ quản trị viên mới được cập nhật trạng thái này.')
      }
      const order = db.prepare('SELECT status FROM orders WHERE id = ?').get(request.params.id)
      if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.')
      if (status !== order.status + 1 || order.status < 0 || order.status >= 3) {
        throw new HttpError(409, 'INVALID_ORDER_TRANSITION', 'Trạng thái đơn hàng không thể chuyển tiếp như yêu cầu.')
      }
      const result = db.prepare('UPDATE orders SET status = ? WHERE id = ? AND status = ?')
        .run(status, request.params.id, order.status)
      if (result.changes !== 1) {
        throw new HttpError(409, 'INVALID_ORDER_TRANSITION', 'Trạng thái đơn hàng đã thay đổi.')
      }
      return mapOrderWithItems(db, request.params.id)
    })
    response.json(updateStatus.immediate())
  })

  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error)
    if (error instanceof HttpError) {
      return response.status(error.status).json({ error: error.code, message: error.message })
    }
    if (error?.code === 'SQLITE_CONSTRAINT_UNIQUE' || error?.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      return response.status(409).json({ error: 'DUPLICATE_RESOURCE', message: 'Dữ liệu đã tồn tại.' })
    }
    if (error?.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || error?.message?.includes('FOREIGN KEY constraint failed')) {
      return response.status(409).json({ error: 'RESOURCE_IN_USE', message: 'Dữ liệu đang được sử dụng bởi đơn hàng.' })
    }
    if (error instanceof SyntaxError && 'body' in error) {
      return response.status(400).json({ error: 'INVALID_JSON', message: 'Request body JSON không hợp lệ.' })
    }
    console.error('Order API error:', error)
    return response.status(500).json({ error: 'INTERNAL_ERROR', message: 'Không thể xử lý yêu cầu.' })
  })

  return app
}
