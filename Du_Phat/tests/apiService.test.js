import { beforeEach, describe, expect, it, vi } from 'vitest'

const { api } = vi.hoisted(() => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn()
  }
}))

vi.mock('../src/config/api.js', () => ({ default: api }))

import {
  cancelOrderApi,
  completeOrderApi,
  createOrderApi,
  createProductApi,
  deleteProductApi,
  loginUserApi,
  registerUserApi,
  updateProductApi
} from '../src/services/apiService.js'

const mockGetResponses = (responses) => {
  api.get.mockImplementation(async (path) => {
    if (Object.prototype.hasOwnProperty.call(responses, path)) {
      return { data: responses[path] }
    }
    throw new Error(`Unexpected GET ${path}`)
  })
}

describe('API service', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('reports a distinct error for locked accounts', async () => {
    api.get.mockResolvedValue({
      data: [{ id: 'u1', username: 'customer', password: 'pass', status: 'LOCKED' }]
    })

    await expect(loginUserApi('customer', 'pass')).rejects.toThrow(/đã bị khóa/i)
  })

  it('rejects invalid login credentials', async () => {
    api.get.mockResolvedValue({
      data: [{ id: 'u1', username: 'customer', password: 'pass', status: 'ACTIVE' }]
    })

    await expect(loginUserApi('customer', 'wrong')).rejects.toThrow(/không chính xác/i)
  })

  it('checks usernames case-insensitively before registration', async () => {
    api.get.mockResolvedValue({
      data: [{ id: 'u1', username: 'Customer', password: 'pass' }]
    })

    await expect(registerUserApi({
      fullName: 'Customer Name',
      username: 'customer',
      password: 'pass'
    })).rejects.toThrow(/đã tồn tại/i)
    expect(api.post).not.toHaveBeenCalled()
  })

  it('creates a string-ID USER account after valid registration details', async () => {
    api.get.mockResolvedValue({ data: [] })
    api.post.mockImplementation(async (_path, user) => ({ data: user }))

    const user = await registerUserApi({
      fullName: 'Customer Name',
      username: 'customer',
      password: 'pass'
    })

    expect(user).toMatchObject({
      fullName: 'Customer Name',
      username: 'customer',
      password: 'pass',
      role: 'USER',
      status: 'ACTIVE'
    })
    expect(typeof user.id).toBe('string')
    expect(user.id.startsWith('u')).toBe(true)
    expect(api.post).toHaveBeenCalledWith('/users', user)
  })

  it('aggregates duplicate product lines and rolls back stock if order creation fails', async () => {
    api.get.mockImplementation(async (path) => {
      if (path === '/users/u1') return { data: { id: 'u1', role: 'USER', status: 'ACTIVE' } }
      if (path === '/products/p1') {
        return { data: { id: 'p1', name: 'Pan', price: 10000, status: 'ACTIVE', stockQuantity: 5 } }
      }
      throw new Error(`Unexpected GET ${path}`)
    })
    api.patch.mockResolvedValue({ data: {} })
    api.post.mockRejectedValue(new Error('Không lưu được đơn hàng.'))

    await expect(createOrderApi({
      userId: 'u1',
      customerName: 'Customer',
      phone: '0900000000',
      address: 'Address',
      items: [
        { productId: 'p1', quantity: 1 },
        { productId: 'p1', quantity: 2 }
      ]
    })).rejects.toThrow('Không lưu được đơn hàng.')

    expect(api.patch).toHaveBeenNthCalledWith(1, '/products/p1', { stockQuantity: 2 })
    expect(api.patch).toHaveBeenNthCalledWith(2, '/products/p1', { stockQuantity: 5 })
    expect(api.post).toHaveBeenCalledWith('/orders', expect.objectContaining({
      subtotal: 30000,
      shipping: 30000,
      totalAmount: 60000,
      status: 0,
      items: [{ productId: 'p1', name: 'Pan', price: 10000, quantity: 3 }]
    }))
  })

  it('decrements stock and calculates free shipping after a successful order', async () => {
    mockGetResponses({
      '/users/u1': { id: 'u1', role: 'USER', status: 'ACTIVE' },
      '/products/p1': { id: 'p1', name: 'Pan', price: 250000, status: 'ACTIVE', stockQuantity: 3 }
    })
    api.patch.mockResolvedValue({ data: {} })
    api.post.mockImplementation(async (_path, order) => ({ data: order }))

    const order = await createOrderApi({
      userId: 'u1',
      customerName: 'Customer',
      phone: '0900000000',
      address: 'Address',
      items: [{ productId: 'p1', quantity: 2 }]
    })

    expect(api.patch).toHaveBeenCalledWith('/products/p1', { stockQuantity: 1 })
    expect(api.post).toHaveBeenCalledWith('/orders', expect.objectContaining({
      subtotal: 500000,
      shipping: 0,
      totalAmount: 500000,
      status: 0
    }))
    expect(order.items).toEqual([{ productId: 'p1', name: 'Pan', price: 250000, quantity: 2 }])
  })

  it('does not change stock when requested quantity exceeds current stock', async () => {
    mockGetResponses({
      '/users/u1': { id: 'u1', role: 'USER', status: 'ACTIVE' },
      '/products/p1': { id: 'p1', name: 'Pan', price: 10000, status: 'ACTIVE', stockQuantity: 1 }
    })

    await expect(createOrderApi({
      userId: 'u1',
      customerName: 'Customer',
      phone: '0900000000',
      address: 'Address',
      items: [{ productId: 'p1', quantity: 2 }]
    })).rejects.toThrow(/chỉ còn 1/i)
    expect(api.patch).not.toHaveBeenCalled()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('rejects inactive products even when stock is available', async () => {
    mockGetResponses({
      '/users/u1': { id: 'u1', role: 'USER', status: 'ACTIVE' },
      '/products/p1': { id: 'p1', name: 'Pan', price: 10000, status: 'INACTIVE', stockQuantity: 5 }
    })

    await expect(createOrderApi({
      userId: 'u1',
      customerName: 'Customer',
      phone: '0900000000',
      address: 'Address',
      items: [{ productId: 'p1', quantity: 1 }]
    })).rejects.toThrow(/không được kinh doanh/i)
    expect(api.patch).not.toHaveBeenCalled()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('cancels an owned order and restores product stock', async () => {
    mockGetResponses({
      '/users/u1': { id: 'u1', role: 'USER', status: 'ACTIVE' },
      '/orders/o1': { id: 'o1', userId: 'u1', status: 0, items: [{ productId: 'p1', quantity: 2 }] },
      '/products/p1': { id: 'p1', stockQuantity: 3 }
    })
    api.patch.mockImplementation(async (path, changes) => ({ data: { id: path.split('/').pop(), ...changes } }))

    const order = await cancelOrderApi('o1', 'u1')

    expect(api.patch).toHaveBeenNthCalledWith(1, '/products/p1', { stockQuantity: 5 })
    expect(api.patch).toHaveBeenNthCalledWith(2, '/orders/o1', { status: -1 })
    expect(order.status).toBe(-1)
  })

  it('completes only delivered orders belonging to the current user', async () => {
    mockGetResponses({
      '/users/u1': { id: 'u1', role: 'USER', status: 'ACTIVE' },
      '/orders/o1': { id: 'o1', userId: 'u1', status: 3 }
    })
    api.patch.mockResolvedValue({ data: { id: 'o1', status: 4 } })

    await expect(completeOrderApi('o1', 'u1')).resolves.toEqual({ id: 'o1', status: 4 })
    expect(api.patch).toHaveBeenCalledWith('/orders/o1', { status: 4 })

    api.patch.mockClear()
    mockGetResponses({
      '/users/u1': { id: 'u1', role: 'USER', status: 'ACTIVE' },
      '/orders/o1': { id: 'o1', userId: 'u1', status: 2 }
    })
    await expect(completeOrderApi('o1', 'u1')).rejects.toThrow(/đã giao hàng/i)
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('creates products and rejects duplicate product IDs or codes', async () => {
    const product = { id: 'p-new', code: 'NEW-1', name: 'New product' }
    api.get.mockResolvedValue({ data: [] })
    api.post.mockResolvedValue({ data: product })
    await expect(createProductApi(product)).resolves.toEqual(product)
    expect(api.post).toHaveBeenCalledWith('/products', product)

    api.post.mockClear()
    api.get.mockResolvedValue({ data: [{ id: 'p-existing', code: 'new-1' }] })
    await expect(createProductApi(product)).rejects.toThrow(/đã tồn tại/i)
    expect(api.post).not.toHaveBeenCalled()

    api.get.mockResolvedValue({ data: [{ id: 'p-new', code: 'OTHER' }] })
    await expect(createProductApi(product)).rejects.toThrow(/đã tồn tại/i)
    expect(api.post).not.toHaveBeenCalled()
  })

  it('updates products and rejects a code already used by another product', async () => {
    const product = { id: 'p1', code: 'OLD' }
    mockGetResponses({
      '/products/p1': product,
      '/products': [product, { id: 'p2', code: 'TAKEN' }]
    })
    api.patch.mockResolvedValue({ data: { id: 'p1', code: 'FREE', name: 'Updated' } })
    await expect(updateProductApi('p1', { name: 'Updated', code: 'FREE' }))
      .resolves.toEqual({ id: 'p1', code: 'FREE', name: 'Updated' })
    expect(api.patch).toHaveBeenCalledWith('/products/p1', { name: 'Updated', code: 'FREE' })

    api.patch.mockClear()
    await expect(updateProductApi('p1', { code: 'taken' })).rejects.toThrow(/đã tồn tại/i)
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('blocks deletion for ordered products and deletes unreferenced products', async () => {
    const product = { id: 'p1', name: 'Pan' }
    mockGetResponses({
      '/orders': [{ items: [{ productId: 'p1' }] }]
    })
    await expect(deleteProductApi('p1')).rejects.toThrow(/đơn hàng/i)
    expect(api.delete).not.toHaveBeenCalled()

    mockGetResponses({
      '/orders': [],
      '/products/p1': product
    })
    api.delete.mockResolvedValue({ data: {} })
    await expect(deleteProductApi('p1')).resolves.toEqual(product)
    expect(api.delete).toHaveBeenCalledWith('/products/p1')
  })
})
