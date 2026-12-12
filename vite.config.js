import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs'
import path from 'node:path'

const addDatabaseApi = (server) => {
  server.middlewares.use('/api/products', (request, response, next) => {
    if (!['POST', 'PATCH', 'DELETE'].includes(request.method)) return next()

    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk) => {
      body += chunk
    })
    request.on('end', () => {
      try {
        const payload = JSON.parse(body)
        const databasePath = path.resolve(process.cwd(), 'db.json')
        const database = JSON.parse(fs.readFileSync(databasePath, 'utf8'))

        if (request.method === 'DELETE') {
          if (!payload?.id) {
            response.statusCode = 400
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ message: 'Thiếu ID sản phẩm cần xoá.' }))
            return
          }

          const index = database.products.findIndex((item) => String(item.id) === String(payload.id))
          if (index < 0) {
            response.statusCode = 404
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ message: 'Không tìm thấy sản phẩm trong db.json.' }))
            return
          }
          if (database.orders.some((order) =>
            order.items?.some((item) => String(item.productId) === String(payload.id))
          )) {
            response.statusCode = 409
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ message: 'Sản phẩm đã có trong đơn hàng, không thể xoá.' }))
            return
          }

          const [removedProduct] = database.products.splice(index, 1)
          fs.writeFileSync(databasePath, `${JSON.stringify(database, null, 2)}\n`, 'utf8')
          response.statusCode = 200
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ product: removedProduct }))
          return
        }

        const product = payload
        if (!product?.id || !product?.code || !product?.name || !['ACTIVE', 'INACTIVE'].includes(product.status)) {
          response.statusCode = 400
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Thông tin sản phẩm không hợp lệ.' }))
          return
        }

        const existingProduct = database.products.find((item) => String(item.id) === String(product.id))
        if (request.method === 'PATCH' && !existingProduct) {
          response.statusCode = 404
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Không tìm thấy sản phẩm trong db.json.' }))
          return
        }

        const duplicate = database.products.some((item) =>
          (request.method === 'POST' && String(item.id) === String(product.id)) ||
          (String(item.id) !== String(product.id) &&
            String(item.code).toLocaleLowerCase() === String(product.code).toLocaleLowerCase())
        )
        if (duplicate) {
          response.statusCode = 409
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Mã hoặc ID sản phẩm đã tồn tại.' }))
          return
        }

        let savedProduct
        if (request.method === 'POST') {
          database.products.push(product)
          savedProduct = product
        } else {
          savedProduct = Object.assign(existingProduct, product, { id: existingProduct.id })
        }
        fs.writeFileSync(databasePath, `${JSON.stringify(database, null, 2)}\n`, 'utf8')

        response.statusCode = request.method === 'POST' ? 201 : 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ product: savedProduct }))
      } catch (error) {
        response.statusCode = 500
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: error.message || 'Không thể đồng bộ sản phẩm vào db.json.' }))
      }
    })
  })

  server.middlewares.use('/api/users', (request, response, next) => {
    if (request.method !== 'POST') return next()

    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk) => {
      body += chunk
    })
    request.on('end', () => {
      try {
        const user = JSON.parse(body)
        if (!user?.id || !user?.username || !user?.fullName) {
          response.statusCode = 400
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Thông tin tài khoản không hợp lệ.' }))
          return
        }

        const databasePath = path.resolve(process.cwd(), 'db.json')
        const database = JSON.parse(fs.readFileSync(databasePath, 'utf8'))
        if (database.users.some((item) =>
          String(item.username).toLocaleLowerCase() === String(user.username).toLocaleLowerCase()
        )) {
          response.statusCode = 409
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Tên đăng nhập đã tồn tại.' }))
          return
        }

        database.users.push({
          id: String(user.id),
          fullName: String(user.fullName),
          username: String(user.username),
          password: String(user.password),
          role: 'USER',
          status: 'ACTIVE'
        })
        fs.writeFileSync(databasePath, `${JSON.stringify(database, null, 2)}\n`, 'utf8')

        response.statusCode = 201
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ user }))
      } catch (error) {
        response.statusCode = 500
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: error.message || 'Không thể lưu tài khoản.' }))
      }
    })
  })

  server.middlewares.use('/api/orders', (request, response, next) => {
    if (!['POST', 'PATCH'].includes(request.method)) return next()

    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk) => {
      body += chunk
    })
    request.on('end', () => {
      try {
        const order = JSON.parse(body)
        if (!order?.id || !order?.userId || !Array.isArray(order.items) || !order.items.length) {
          response.statusCode = 400
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Thông tin đơn hàng không hợp lệ.' }))
          return
        }

        const databasePath = path.resolve(process.cwd(), 'db.json')
        const database = JSON.parse(fs.readFileSync(databasePath, 'utf8'))
        if (request.method === 'PATCH') {
          if (Number(order.status) !== 4) {
            response.statusCode = 400
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ message: 'Chỉ có thể đồng bộ đơn hàng đã hoàn thành.' }))
            return
          }

          const existingOrder = database.orders.find((item) => String(item.id) === String(order.id))
          if (existingOrder) {
            Object.assign(existingOrder, order)
          } else {
            database.orders.push(order)
          }
          fs.writeFileSync(databasePath, `${JSON.stringify(database, null, 2)}\n`, 'utf8')

          response.statusCode = 200
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ order }))
          return
        }

        if (database.orders.some((item) => String(item.id) === String(order.id))) {
          response.statusCode = 409
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Đơn hàng đã tồn tại.' }))
          return
        }

        for (const item of order.items) {
          const product = database.products.find((candidate) =>
            String(candidate.id) === String(item.productId)
          )
          if (!product) {
            response.statusCode = 400
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ message: `Không tìm thấy sản phẩm ${item.productId}.` }))
            return
          }
          const quantity = Number(item.quantity)
          if (!Number.isSafeInteger(quantity) || quantity <= 0 || product.stockQuantity < quantity) {
            response.statusCode = 400
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ message: `Sản phẩm "${product.name}" không đủ tồn kho.` }))
            return
          }
        }

        for (const item of order.items) {
          const product = database.products.find((candidate) =>
            String(candidate.id) === String(item.productId)
          )
          product.stockQuantity -= Number(item.quantity)
        }
        database.orders.push(order)
        fs.writeFileSync(databasePath, `${JSON.stringify(database, null, 2)}\n`, 'utf8')

        response.statusCode = 201
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ order }))
      } catch (error) {
        response.statusCode = 500
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: error.message || 'Không thể lưu đơn hàng.' }))
      }
    })
  })
}

export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'duphat-local-database-api',
      configureServer(server) {
        addDatabaseApi(server)
      },
      configurePreviewServer(server) {
        addDatabaseApi(server)
      }
    }
  ]
})
