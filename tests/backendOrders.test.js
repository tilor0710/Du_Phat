import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../backend/app.js'
import { openDatabase } from '../backend/database.js'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const serverPath = resolve(projectRoot, 'backend', 'server.js')

const seedData = (stock = { p1: 5, p2: 3, p3: 2 }, orders = []) => ({
  users: [
    { id: 'u-admin', fullName: 'Quản trị viên', username: 'admin', password: '123', role: 'ADMIN', status: 'ACTIVE' },
    { id: 'u-test', fullName: 'Nguyễn An', username: 'user-test', password: '123', role: 'USER', status: 'ACTIVE' },
    { id: 'u-other', fullName: 'Lê Bình', username: 'user-other', password: '123', role: 'USER', status: 'ACTIVE' },
    { id: '42', fullName: 'Người dùng 42', username: 'user-42', password: '123', role: 'USER', status: 'ACTIVE' }
  ],
  products: Object.entries(stock).map(([id, stockQuantity], index) => ({
    id,
    code: id.toUpperCase(),
    name: `Sản phẩm ${id}`,
    category: 'Đồ dùng gia đình',
    price: 100000 * (index + 1),
    image: '',
    description: 'Sản phẩm kiểm thử',
    specifications: { màu: 'trắng' },
    features: ['Dùng kiểm thử'],
    status: 'ACTIVE',
    stockQuantity
  })),
  orders
})

const orderPayload = (items = [{ productId: 'p1', quantity: 1 }], overrides = {}) => ({
  userId: 'u-test',
  customerName: 'Nguyễn An',
  phone: '0909123456',
  address: 'Địa chỉ kiểm thử',
  items,
  subtotal: 1,
  totalAmount: 1,
  ...overrides
})

const sendOrder = (baseUrl, payload = orderPayload(), key = `checkout-${crypto.randomUUID()}`) =>
  fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(payload)
  })

const cancelOrder = (baseUrl, id, userId = 'u-test') =>
  fetch(`${baseUrl}/api/orders/${id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId })
  })

const readJson = async (response) => response.json()

const startChildServer = (dbPath, seedPath) => new Promise((resolvePromise, rejectPromise) => {
  const child = spawn(process.execPath, [serverPath], {
    cwd: projectRoot,
    env: { ...process.env, DB_PATH: dbPath, SEED_PATH: seedPath, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  let output = ''
  let settled = false
  const timeout = setTimeout(() => {
    if (settled) return
    settled = true
    child.kill()
    rejectPromise(new Error(`Backend did not start: ${output}`))
  }, 10000)
  child.stdout.on('data', (chunk) => {
    output += chunk.toString()
    const match = output.match(/Order API listening on http:\/\/localhost:(\d+)/)
    if (!match || settled) return
    settled = true
    clearTimeout(timeout)
    resolvePromise({ child, baseUrl: `http://127.0.0.1:${match[1]}` })
  })
  child.stderr.on('data', (chunk) => { output += chunk.toString() })
  child.once('error', (error) => {
    if (settled) return
    settled = true
    clearTimeout(timeout)
    rejectPromise(error)
  })
  child.once('exit', (code) => {
    if (settled) return
    settled = true
    clearTimeout(timeout)
    rejectPromise(new Error(`Backend exited (${code}) before readiness: ${output}`))
  })
})

describe('SQLite order API', () => {
  let temporaryDirectory
  let dbPath
  let seedPath
  let db
  let server
  let baseUrl
  let childServers = []

  const stopApi = async () => {
    if (server) {
      await new Promise((resolvePromise, rejectPromise) => {
        server.close((error) => error ? rejectPromise(error) : resolvePromise())
      })
      server = null
    }
    if (db?.open) db.close()
    db = null
  }

  const startConcurrentServers = async () => {
    await stopApi()
    childServers = await Promise.all([
      startChildServer(dbPath, seedPath),
      startChildServer(dbPath, seedPath)
    ])
    baseUrl = childServers[0].baseUrl
    return childServers.map((instance) => instance.baseUrl)
  }

  const stopChildServers = async () => {
    const stopping = childServers.map(async ({ child }) => {
      if (child.exitCode !== null) return
      child.kill('SIGTERM')
      await once(child, 'exit')
    })
    await Promise.all(stopping)
    childServers = []
  }

  const getProduct = async (id) => readJson(await fetch(`${baseUrl}/api/products/${id}`))
  const getOrders = async (userId = 'u-admin') =>
    readJson(await fetch(`${baseUrl}/api/orders?userId=${encodeURIComponent(userId)}`))
  const getOrder = async (id, userId = 'u-test') =>
    readJson(await fetch(`${baseUrl}/api/orders/${id}?userId=${encodeURIComponent(userId)}`))

  beforeEach(async () => {
    temporaryDirectory = mkdtempSync(resolve(tmpdir(), 'du-phat-phase3-'))
    dbPath = resolve(temporaryDirectory, 'test.sqlite')
    seedPath = resolve(temporaryDirectory, 'db.json')
    writeFileSync(seedPath, JSON.stringify(seedData()), 'utf8')
    db = openDatabase({ dbPath, sourcePath: seedPath })
    server = createApp(db).listen(0, '127.0.0.1')
    await once(server, 'listening')
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })

  afterEach(async () => {
    await stopChildServers()
    await stopApi()
    if (temporaryDirectory) rmSync(temporaryDirectory, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  it('CONC-001: creates an order and derives price and total from SQLite', async () => {
    const response = await sendOrder(baseUrl, orderPayload(
      [{ productId: 'p1', quantity: 2 }],
      { items: [{ productId: 'p1', quantity: 2, price: 1 }], totalAmount: 1 }
    ))
    const order = await readJson(response)
    expect(response.status).toBe(201)
    expect(order.items).toEqual([{ productId: 'p1', name: 'Sản phẩm p1', price: 100000, quantity: 2 }])
    expect(order.subtotal).toBe(200000)
    expect(order.shipping).toBe(30000)
    expect(order.totalAmount).toBe(230000)
    expect((await getProduct('p1')).stockQuantity).toBe(3)
  })

  it('CONC-002: rejects a quantity greater than inventory without creating an order', async () => {
    const response = await sendOrder(baseUrl, orderPayload([{ productId: 'p1', quantity: 6 }]))
    expect(response.status).toBe(409)
    expect((await readJson(response)).error).toBe('OUT_OF_STOCK')
    expect((await getProduct('p1')).stockQuantity).toBe(5)
    expect(await getOrders()).toHaveLength(0)
  })

  it('CONC-003: rolls stock back if order insertion fails', async () => {
    db.exec(`CREATE TRIGGER reject_test_order BEFORE INSERT ON orders
      BEGIN SELECT RAISE(FAIL, 'forced order insert failure'); END;`)
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await sendOrder(baseUrl)
    expect(response.status).toBe(500)
    expect(errorLog).toHaveBeenCalled()
    expect((await getProduct('p1')).stockQuantity).toBe(5)
    expect(await getOrders()).toHaveLength(0)
  })

  it('CONC-004: rolls every product decrement back when one line is unavailable', async () => {
    db.prepare("UPDATE products SET stockQuantity = 0 WHERE id = 'p2'").run()
    const response = await sendOrder(baseUrl, orderPayload([
      { productId: 'p1', quantity: 1 },
      { productId: 'p2', quantity: 1 }
    ]))
    expect(response.status).toBe(409)
    expect((await getProduct('p1')).stockQuantity).toBe(5)
    expect((await getProduct('p2')).stockQuantity).toBe(0)
    expect(await getOrders()).toHaveLength(0)
  })

  it('CONC-005: rolls the transaction back when inserting an order item fails', async () => {
    db.exec(`CREATE TRIGGER reject_test_item BEFORE INSERT ON order_items
      BEGIN SELECT RAISE(FAIL, 'forced order item failure'); END;`)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await sendOrder(baseUrl)
    expect(response.status).toBe(500)
    expect((await getProduct('p1')).stockQuantity).toBe(5)
    expect(await getOrders()).toHaveLength(0)
  })

  it('CONC-006: enforces nonnegative stock in storage and at the API boundary', async () => {
    expect(() => db.prepare("UPDATE products SET stockQuantity = -1 WHERE id = 'p1'").run()).toThrow()
    const invalid = await sendOrder(baseUrl, orderPayload([{ productId: 'p1', quantity: 0 }]))
    const tooMany = await sendOrder(baseUrl, orderPayload([{ productId: 'p1', quantity: 6 }]))
    expect(invalid.status).toBe(400)
    expect(tooMany.status).toBe(409)
    expect(db.prepare('SELECT MIN(stockQuantity) AS minimum FROM products').get().minimum).toBeGreaterThanOrEqual(0)
  })

  it('CONC-007: only one of two clients can buy the last unit', async () => {
    db.prepare("UPDATE products SET stockQuantity = 1 WHERE id = 'p1'").run()
    const urls = await startConcurrentServers()
    const responses = await Promise.all(urls.map((url) => sendOrder(url)))
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409])
    expect((await getProduct('p1')).stockQuantity).toBe(0)
    expect(await getOrders()).toHaveLength(1)
  })

  it('CONC-008: five clients cannot sell more than the three available units', async () => {
    db.prepare("UPDATE products SET stockQuantity = 3 WHERE id = 'p1'").run()
    const urls = await startConcurrentServers()
    const responses = await Promise.all(Array.from({ length: 5 }, (_, i) => sendOrder(urls[i % 2])))
    expect(responses.filter((response) => response.status === 201)).toHaveLength(3)
    expect(responses.filter((response) => response.status === 409)).toHaveLength(2)
    expect((await getProduct('p1')).stockQuantity).toBe(0)
    expect(await getOrders()).toHaveLength(3)
  })

  it('CONC-009: ten clients cannot sell more than the five available units', async () => {
    db.prepare("UPDATE products SET stockQuantity = 5 WHERE id = 'p1'").run()
    const urls = await startConcurrentServers()
    const responses = await Promise.all(Array.from({ length: 10 }, (_, i) => sendOrder(urls[i % 2])))
    expect(responses.filter((response) => response.status === 201)).toHaveLength(5)
    expect(responses.filter((response) => response.status === 409)).toHaveLength(5)
    expect((await getProduct('p1')).stockQuantity).toBe(0)
    expect(await getOrders()).toHaveLength(5)
  })

  it('CONC-010: concurrent orders for separate products respect each stock balance', async () => {
    db.prepare("UPDATE products SET stockQuantity = 2 WHERE id = 'p1'").run()
    db.prepare("UPDATE products SET stockQuantity = 1 WHERE id = 'p2'").run()
    const urls = await startConcurrentServers()
    const requests = [
      ...Array.from({ length: 5 }, (_, i) => sendOrder(urls[i % 2], orderPayload([{ productId: 'p1', quantity: 1 }]))),
      ...Array.from({ length: 5 }, (_, i) => sendOrder(urls[i % 2], orderPayload([{ productId: 'p2', quantity: 1 }])))
    ]
    const responses = await Promise.all(requests)
    expect(responses.filter((response) => response.status === 201)).toHaveLength(3)
    expect((await getProduct('p1')).stockQuantity).toBe(0)
    expect((await getProduct('p2')).stockQuantity).toBe(0)
    expect(await getOrders()).toHaveLength(3)
    const products = await readJson(await fetch(`${baseUrl}/api/products`))
    expect(Math.min(...products.map((product) => product.stockQuantity))).toBeGreaterThanOrEqual(0)
  })

  it('CONC-011: concurrent requests with the same idempotency key create one order', async () => {
    const urls = await startConcurrentServers()
    const key = `same-key-${crypto.randomUUID()}`
    const responses = await Promise.all(Array.from({ length: 10 }, (_, i) => sendOrder(urls[i % 2], orderPayload(), key)))
    const orders = await Promise.all(responses.map(readJson))
    expect(responses.every((response) => response.status === 201)).toBe(true)
    expect(new Set(orders.map((order) => order.id)).size).toBe(1)
    expect((await getProduct('p1')).stockQuantity).toBe(4)
    expect(await getOrders()).toHaveLength(1)
  })

  it('rejects reusing an idempotency key with a different request', async () => {
    const key = `reuse-key-${crypto.randomUUID()}`
    expect((await sendOrder(baseUrl, orderPayload(), key)).status).toBe(201)
    const replay = await sendOrder(baseUrl, orderPayload([{ productId: 'p1', quantity: 2 }]), key)
    expect(replay.status).toBe(409)
    expect((await readJson(replay)).error).toBe('IDEMPOTENCY_KEY_REUSED')
    expect((await getProduct('p1')).stockQuantity).toBe(4)
    expect(await getOrders()).toHaveLength(1)
  })

  it('CONC-012: cancels an order and restores its stock in one transaction', async () => {
    const created = await readJson(await sendOrder(baseUrl, orderPayload([{ productId: 'p1', quantity: 2 }])))
    const response = await cancelOrder(baseUrl, created.id)
    const cancelled = await readJson(response)
    expect(response.status).toBe(200)
    expect(cancelled.status).toBe(-1)
    expect((await getProduct('p1')).stockQuantity).toBe(5)
  })

  it('CONC-013: simultaneous cancellation requests restore stock exactly once', async () => {
    const created = await readJson(await sendOrder(baseUrl, orderPayload([{ productId: 'p1', quantity: 2 }])))
    const urls = await startConcurrentServers()
    const responses = await Promise.all(urls.map((url) => cancelOrder(url, created.id)))
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409])
    expect((await getProduct('p1')).stockQuantity).toBe(5)
    expect((await getOrder(created.id)).status).toBe(-1)
  })

  it('CONC-014: does not restore stock again for an already cancelled order', async () => {
    const created = await readJson(await sendOrder(baseUrl))
    expect((await cancelOrder(baseUrl, created.id)).status).toBe(200)
    const repeated = await cancelOrder(baseUrl, created.id)
    expect(repeated.status).toBe(409)
    expect((await getProduct('p1')).stockQuantity).toBe(5)
  })

  it('CONC-015: rolls cancellation status back if inventory restoration fails', async () => {
    const created = await readJson(await sendOrder(baseUrl))
    db.exec(`CREATE TRIGGER reject_test_restore BEFORE UPDATE OF stockQuantity ON products
      BEGIN SELECT RAISE(FAIL, 'forced stock restore failure'); END;`)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await cancelOrder(baseUrl, created.id)
    expect(response.status).toBe(500)
    expect((await getOrder(created.id)).status).toBe(0)
    expect((await getProduct('p1')).stockQuantity).toBe(4)
  })

  it('CONC-016: rejects cancellation when an order is no longer cancellable', async () => {
    const created = await readJson(await sendOrder(baseUrl))
    for (const status of [1, 2, 3]) {
      const response = await fetch(`${baseUrl}/api/orders/${created.id}/status?userId=u-admin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      expect(response.status).toBe(200)
    }
    const cancelled = await cancelOrder(baseUrl, created.id)
    expect(cancelled.status).toBe(409)
    expect((await getProduct('p1')).stockQuantity).toBe(4)
  })

  it('filters order lists and details by the requesting user and rejects missing or mismatched identities', async () => {
    const ownOrder = await readJson(await sendOrder(baseUrl))
    const otherOrder = await readJson(await sendOrder(baseUrl, orderPayload(undefined, { userId: 'u-other' })))
    const numericUserOrder = await readJson(await sendOrder(baseUrl, orderPayload(undefined, { userId: '42' })))

    expect((await getOrders('u-test')).map((order) => order.id)).toEqual([ownOrder.id])
    expect((await getOrders('u-other')).map((order) => order.id)).toEqual([otherOrder.id])
    expect((await getOrders(42)).map((order) => order.id)).toEqual([numericUserOrder.id])
    expect((await fetch(`${baseUrl}/api/orders`)).status).toBe(401)
    expect((await fetch(`${baseUrl}/api/orders/${ownOrder.id}?userId=u-other`)).status).toBe(404)
    expect((await fetch(`${baseUrl}/api/orders/${ownOrder.id}?userId=`)).status).toBe(401)
  })

  it('only cancels status 0 orders owned by the requester', async () => {
    const created = await readJson(await sendOrder(baseUrl))
    expect((await fetch(`${baseUrl}/api/orders/${created.id}/cancel`, { method: 'POST' })).status).toBe(401)
    expect((await cancelOrder(baseUrl, created.id, 'u-other')).status).toBe(404)
    expect((await cancelOrder(baseUrl, created.id)).status).toBe(200)
    expect((await getOrder(created.id)).status).toBe(-1)
    expect((await getProduct('p1')).stockQuantity).toBe(5)

    const orderToCheck = await readJson(await sendOrder(baseUrl))
    for (const status of [1, 2, 3, 4, -1]) {
      db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, orderToCheck.id)
      const response = await cancelOrder(baseUrl, orderToCheck.id)
      expect(response.status).toBe(409)
      expect((await getProduct('p1')).stockQuantity).toBe(4)
    }
  })

  it('only allows the order owner to complete a status 3 order', async () => {
    const created = await readJson(await sendOrder(baseUrl))
    const complete = (userId) => fetch(`${baseUrl}/api/orders/${created.id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    })

    expect((await complete('')).status).toBe(401)
    expect((await complete('u-test')).status).toBe(409)
    expect((await complete('u-other')).status).toBe(404)
    for (const status of [1, 2, 4, -1]) {
      db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, created.id)
      expect((await complete('u-test')).status).toBe(409)
    }
    db.prepare('UPDATE orders SET status = 3 WHERE id = ?').run(created.id)
    const response = await complete('u-test')
    expect(response.status).toBe(200)
    expect((await readJson(response)).status).toBe(4)
  })

  it('normalizes numeric legacy user IDs to strings before filtering', async () => {
    const legacy = seedData({ p1: 20 }, [{
      id: 'legacy-numeric-user',
      userId: 42,
      customerName: 'Nguyễn An',
      phone: '0909123456',
      address: 'Địa chỉ kiểm thử',
      items: [{ productId: 'p1', name: 'Sản phẩm p1', price: 100000, quantity: 1 }],
      totalAmount: 130000,
      status: 0,
      createdAt: '2026-12-09'
    }])
    const sourcePath = resolve(temporaryDirectory, 'numeric-user.json')
    const numericDbPath = resolve(temporaryDirectory, 'numeric-user.sqlite')
    writeFileSync(sourcePath, JSON.stringify(legacy), 'utf8')
    const imported = openDatabase({ dbPath: numericDbPath, sourcePath })
    try {
      expect(imported.prepare('SELECT userId FROM orders WHERE id = ?').get('legacy-numeric-user').userId).toBe('42')
    } finally {
      imported.close()
    }
  })

  it('imports the legacy database without modifying its source file', async () => {
    const legacy = seedData({ p1: 20 })
    const sourcePath = resolve(temporaryDirectory, 'legacy.json')
    const original = JSON.stringify(legacy)
    writeFileSync(sourcePath, original, 'utf8')
    const importedPath = resolve(temporaryDirectory, 'imported.sqlite')
    const imported = openDatabase({ dbPath: importedPath, sourcePath })
    expect(imported.prepare('SELECT COUNT(*) AS count FROM products').get().count).toBe(1)
    expect(readFileSync(sourcePath, 'utf8')).toBe(original)
    imported.close()
  })

  it('imports the current db.json catalog and orders without changing the source', async () => {
    const sourcePath = resolve(projectRoot, 'db.json')
    const original = readFileSync(sourcePath, 'utf8')
    const currentData = JSON.parse(original)
    const importedPath = resolve(temporaryDirectory, 'current-data.sqlite')
    const imported = openDatabase({ dbPath: importedPath, sourcePath })
    expect(imported.prepare('SELECT COUNT(*) AS count FROM products').get().count).toBe(currentData.products.length)
    expect(imported.prepare('SELECT COUNT(*) AS count FROM orders').get().count).toBe(currentData.orders.length)
    expect(readFileSync(sourcePath, 'utf8')).toBe(original)
    imported.close()
  })

  it('serves order/product reads and preserves product CRUD constraints', async () => {
    const product = await getProduct('p1')
    expect(product.specifications).toEqual({ màu: 'trắng' })
    expect(product.stockQuantity).toBe(5)
    const listed = await readJson(await fetch(`${baseUrl}/api/products?status=ACTIVE`))
    expect(listed).toHaveLength(3)

    const order = await readJson(await sendOrder(baseUrl))
    const listedOrders = await readJson(await fetch(`${baseUrl}/api/orders?userId=u-test`))
    expect(listedOrders[0].id).toBe(order.id)

    const deleted = await fetch(`${baseUrl}/api/products/p1`, { method: 'DELETE' })
    expect(deleted.status).toBe(409)
  })

  it('supports product create, update and deletion for admin API integration', async () => {
    const product = {
      id: 'p-new',
      code: 'NEW-001',
      name: 'Sản phẩm mới',
      category: 'Đồ dùng gia đình',
      price: 250000,
      image: '',
      description: '',
      specifications: {},
      features: [],
      status: 'ACTIVE',
      stockQuantity: 4
    }
    const created = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product)
    })
    expect(created.status).toBe(201)
    expect((await readJson(created)).id).toBe('p-new')

    const updated = await fetch(`${baseUrl}/api/products/p-new`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...product, name: 'Sản phẩm đã sửa', stockQuantity: 6 })
    })
    expect((await readJson(updated)).name).toBe('Sản phẩm đã sửa')
    expect((await getProduct('p-new')).stockQuantity).toBe(6)

    const deleted = await fetch(`${baseUrl}/api/products/p-new`, { method: 'DELETE' })
    expect(deleted.status).toBe(204)
    expect((await fetch(`${baseUrl}/api/products/p-new`)).status).toBe(404)
  })

  it('serves the user lookup, registration and account-status API used by the frontend', async () => {
    const loginMatches = await readJson(await fetch(`${baseUrl}/api/users?username=user-test&password=123`))
    expect(loginMatches).toHaveLength(1)
    expect(loginMatches[0].id).toBe('u-test')

    const created = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'u-new',
        fullName: 'Người dùng mới',
        username: 'user-new',
        password: '123',
        role: 'USER',
        status: 'ACTIVE'
      })
    })
    expect(created.status).toBe(201)

    const locked = await fetch(`${baseUrl}/api/users/u-new`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'LOCKED' })
    })
    expect((await readJson(locked)).status).toBe('LOCKED')
  })
})
