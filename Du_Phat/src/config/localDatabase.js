import seedData from '../../../db/db.json'

const STORAGE_KEY = 'duphat_database_v1'

const clone = (value) => JSON.parse(JSON.stringify(value))

const readDatabase = () => {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (!stored) {
    const database = clone(seedData)
    saveDatabase(database)
    return database
  }

  const database = JSON.parse(stored)
  if (!Array.isArray(database.users) || !Array.isArray(database.products) || !Array.isArray(database.orders)) {
    throw new Error('Dữ liệu lưu trong trình duyệt không hợp lệ.')
  }
  return database
}

const saveDatabase = (database) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(database))
}

const updateDatabase = (update) => {
  const database = readDatabase()
  const result = update(database)
  saveDatabase(database)
  return clone(result)
}

const makeId = (prefix) => {
  const randomPart = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${prefix}${randomPart.replaceAll('-', '')}`
}

const findUser = (database, userId) =>
  database.users.find((user) => String(user.id) === String(userId))

export const getUserById = (userId) => {
  const database = readDatabase()
  return clone(findUser(database, userId) || null)
}

export const getUserByCredentials = (username, password) => {
  const database = readDatabase()
  const user = database.users.find((candidate) =>
    candidate.username === username && candidate.password === password
  )
  return clone(user || null)
}

export const getUsers = ({ role } = {}) => {
  const database = readDatabase()
  return clone(database.users.filter((user) => !role || user.role === role))
}

export const addUser = ({ fullName, username, password }) => updateDatabase((database) => {
  if (!fullName.trim() || !username.trim() || !password) throw new Error('Vui lòng nhập đầy đủ thông tin tài khoản.')
  if (database.users.some((user) => user.username.toLocaleLowerCase() === username.toLocaleLowerCase())) {
    throw new Error('Tên đăng nhập đã tồn tại.')
  }
  const user = {
    id: makeId('u'),
    fullName,
    username,
    password,
    role: 'USER',
    status: 'ACTIVE'
  }
  database.users.push(user)
  return user
})

export const saveUserToDatabaseFile = async (user) => {
  const response = await fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(user)
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || 'Không thể lưu tài khoản vào db.json.')
  }
  return response.json()
}

export const setUserStatus = (userId, status) => updateDatabase((database) => {
  const user = findUser(database, userId)
  if (!user || user.role !== 'USER') throw new Error('Không tìm thấy tài khoản khách hàng.')
  if (!['ACTIVE', 'LOCKED'].includes(status)) throw new Error('Trạng thái tài khoản không hợp lệ.')
  user.status = status
  return user
})

export const getProducts = ({ status } = {}) => {
  const database = readDatabase()
  return clone(database.products.filter((product) => !status || product.status === status))
}

export const getProductById = (productId) => {
  const database = readDatabase()
  return clone(database.products.find((product) => String(product.id) === String(productId)) || null)
}

export const addProduct = (product) => updateDatabase((database) => {
  if (database.products.some((item) =>
    String(item.id) === String(product.id) ||
    String(item.code).toLocaleLowerCase() === String(product.code).toLocaleLowerCase()
  )) throw new Error('Mã hoặc ID sản phẩm đã tồn tại.')
  database.products.push(product)
  return product
})

const syncProductToDatabaseFile = async (product, method) => {
  const response = await fetch('/api/products', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product)
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || 'Không thể đồng bộ sản phẩm vào db.json.')
  }
  return response.json()
}

export const saveProductToDatabaseFile = (product) => syncProductToDatabaseFile(product, 'POST')
export const updateProductInDatabaseFile = (product) => syncProductToDatabaseFile(product, 'PATCH')
export const deleteProductFromDatabaseFile = (productId) =>
  syncProductToDatabaseFile({ id: productId }, 'DELETE')

export const updateProduct = (productId, changes) => updateDatabase((database) => {
  const product = database.products.find((item) => String(item.id) === String(productId))
  if (!product) throw new Error('Không tìm thấy sản phẩm.')
  const duplicateCode = database.products.some((item) =>
    String(item.id) !== String(productId) &&
    String(item.code).toLocaleLowerCase() === String(changes.code).toLocaleLowerCase()
  )
  if (duplicateCode) throw new Error('Mã sản phẩm đã tồn tại.')
  Object.assign(product, changes, { id: product.id })
  return product
})

export const deleteProduct = (productId) => updateDatabase((database) => {
  if (database.orders.some((order) => order.items?.some((item) => String(item.productId) === String(productId)))) {
    throw new Error('Sản phẩm đã có trong đơn hàng, không thể xoá.')
  }
  const index = database.products.findIndex((product) => String(product.id) === String(productId))
  if (index < 0) throw new Error('Không tìm thấy sản phẩm.')
  return database.products.splice(index, 1)[0]
})

export const getOrders = (userId = '') => {
  const database = readDatabase()
  return clone(userId
    ? database.orders.filter((order) => String(order.userId) === String(userId))
    : database.orders)
}

export const getOrderById = (orderId, userId = '') => {
  const database = readDatabase()
  const order = database.orders.find((item) => String(item.id) === String(orderId))
  if (!order || (userId && String(order.userId) !== String(userId))) return null
  return clone(order)
}

export const createOrder = ({ userId, customerName, phone, address, items }) => updateDatabase((database) => {
  const user = findUser(database, userId)
  if (!user || user.role !== 'USER' || user.status !== 'ACTIVE') {
    throw new Error('Tài khoản không thể đặt hàng.')
  }

  const quantities = new Map()
  for (const item of items) {
    const quantity = Number(item.quantity)
    if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new Error('Số lượng đặt không hợp lệ.')
    const id = String(item.productId)
    quantities.set(id, (quantities.get(id) || 0) + quantity)
  }

  let subtotal = 0
  const orderItems = [...quantities.entries()].map(([productId, quantity]) => {
    const product = database.products.find((item) => String(item.id) === productId)
    if (!product || product.status !== 'ACTIVE') throw new Error(`Sản phẩm ${productId} hiện không được kinh doanh.`)
    if (product.stockQuantity < quantity) throw new Error(`Sản phẩm "${product.name}" chỉ còn ${product.stockQuantity} trong kho.`)
    const lineTotal = product.price * quantity
    if (!Number.isSafeInteger(lineTotal) || !Number.isSafeInteger(subtotal + lineTotal)) {
      throw new Error('Tổng tiền đơn hàng vượt giới hạn hợp lệ.')
    }
    subtotal += lineTotal
    return { product, productId, quantity }
  })

  if (!orderItems.length) throw new Error('Đơn hàng phải có ít nhất một sản phẩm.')
  const shipping = subtotal >= 500000 ? 0 : 30000
  const order = {
    id: makeId('ord'),
    userId: String(userId),
    customerName,
    phone,
    address,
    items: orderItems.map(({ product, productId, quantity }) => ({
      productId,
      name: product.name,
      price: product.price,
      quantity
    })),
    subtotal,
    shipping,
    totalAmount: subtotal + shipping,
    status: 0,
    createdAt: new Date().toLocaleString('vi-VN')
  }
  for (const { product, quantity } of orderItems) product.stockQuantity -= quantity
  database.orders.push(order)
  return order
})

export const saveOrderToDatabaseFile = async (order) => {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order)
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || 'Không thể lưu đơn hàng vào db.json.')
  }
  return response.json()
}

export const saveCompletedOrderToDatabaseFile = async (order) => {
  if (Number(order?.status) !== 4) {
    throw new Error('Chỉ đơn hàng đã hoàn thành mới được lưu.')
  }
  const response = await fetch('/api/orders', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order)
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || 'Không thể lưu đơn hàng hoàn thành vào db.json.')
  }
  return response.json()
}

export const cancelOrder = (orderId, requesterId) => updateDatabase((database) => {
  const requester = findUser(database, requesterId)
  const order = database.orders.find((item) => String(item.id) === String(orderId))
  if (!requester || requester.status !== 'ACTIVE' || !order) throw new Error('Không tìm thấy đơn hàng.')
  const isAdmin = requester.role === 'ADMIN'
  if (!isAdmin && String(order.userId) !== String(requester.id)) throw new Error('Không tìm thấy đơn hàng.')
  const allowedStatuses = isAdmin ? [0, 1] : [0]
  if (!allowedStatuses.includes(order.status)) throw new Error('Đơn hàng không ở trạng thái có thể huỷ.')

  order.status = -1
  for (const item of order.items) {
    const product = database.products.find((candidate) => String(candidate.id) === String(item.productId))
    if (!product) throw new Error(`Không thể hoàn kho cho sản phẩm ${item.productId}.`)
    product.stockQuantity += item.quantity
  }
  return order
})

export const completeOrder = (orderId, userId) => updateDatabase((database) => {
  const user = findUser(database, userId)
  const order = database.orders.find((item) => String(item.id) === String(orderId))
  if (!user || user.role !== 'USER' || String(order?.userId) !== String(user.id)) {
    throw new Error('Không tìm thấy đơn hàng.')
  }
  if (order.status !== 3) throw new Error('Chỉ đơn đã giao hàng mới có thể hoàn thành.')
  order.status = 4
  return order
})

export const advanceOrderStatus = (orderId, adminId, status) => updateDatabase((database) => {
  const admin = findUser(database, adminId)
  const order = database.orders.find((item) => String(item.id) === String(orderId))
  if (!admin || admin.role !== 'ADMIN' || admin.status !== 'ACTIVE') throw new Error('Bạn không có quyền cập nhật đơn hàng.')
  if (!order) throw new Error('Không tìm thấy đơn hàng.')
  if (status !== order.status + 1 || order.status < 0 || order.status >= 3) {
    throw new Error('Trạng thái đơn hàng chỉ được chuyển tiếp từng bước.')
  }
  order.status = status
  return order
})
