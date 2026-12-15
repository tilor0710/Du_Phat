import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  advanceOrderStatus,
  cancelOrder,
  completeOrder,
  createOrder,
  deleteProduct,
  deleteProductFromDatabaseFile,
  getOrders,
  getProductById,
  saveProductToDatabaseFile,
  updateProductInDatabaseFile
} from '../src/config/localDatabase.js'

const createStorage = () => {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value))
  }
}

describe('browser local database', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorage())
  })

  it('sends a new product to the database file API and reports API errors', async () => {
    const product = { id: 'p-new', code: 'NEW-1', name: 'Sản phẩm mới' }
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ product })
    })
    vi.stubGlobal('fetch', fetch)

    await expect(saveProductToDatabaseFile(product)).resolves.toEqual({ product })
    expect(fetch).toHaveBeenCalledWith('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product)
    })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ message: 'Mã sản phẩm đã tồn tại.' })
    }))
    await expect(saveProductToDatabaseFile(product)).rejects.toThrow('Mã sản phẩm đã tồn tại.')

    const updatedProduct = { ...product, status: 'INACTIVE' }
    const updateFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ product: updatedProduct })
    })
    vi.stubGlobal('fetch', updateFetch)
    await expect(updateProductInDatabaseFile(updatedProduct)).resolves.toEqual({ product: updatedProduct })
    expect(updateFetch).toHaveBeenCalledWith('/api/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedProduct)
    })

    const deleteFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ product: updatedProduct })
    })
    vi.stubGlobal('fetch', deleteFetch)
    await expect(deleteProductFromDatabaseFile(updatedProduct.id)).resolves.toEqual({ product: updatedProduct })
    expect(deleteFetch).toHaveBeenCalledWith('/api/products', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: updatedProduct.id })
    })
  })

  it('seeds from db.json, prices orders from current products, and persists stock changes', () => {
    const stockBefore = getProductById('p1').stockQuantity
    const order = createOrder({
      userId: 'u2',
      customerName: 'Nguyễn Văn An',
      phone: '0909123456',
      address: 'Địa chỉ kiểm thử',
      items: [{ productId: 'p1', quantity: 2 }]
    })

    expect(order.items[0].price).toBe(1250000)
    expect(order.subtotal).toBe(2500000)
    expect(order.status).toBe(0)
    expect(getProductById('p1').stockQuantity).toBe(stockBefore - 2)
    expect(getOrders('u2').some((item) => item.id === order.id)).toBe(true)
  })

  it('does not partially change stock when one requested item is unavailable', () => {
    const stockBefore = getProductById('p1').stockQuantity

    expect(() => createOrder({
      userId: 'u2',
      customerName: 'Nguyễn Văn An',
      phone: '0909123456',
      address: 'Địa chỉ kiểm thử',
      items: [
        { productId: 'p1', quantity: 1 },
        { productId: 'missing-product', quantity: 1 }
      ]
    })).toThrow(/không được kinh doanh/i)

    expect(getProductById('p1').stockQuantity).toBe(stockBefore)
  })

  it('restores stock on cancellation once and blocks deleting products in order history', () => {
    const stockBefore = getProductById('p1').stockQuantity
    const order = createOrder({
      userId: 'u2',
      customerName: 'Nguyễn Văn An',
      phone: '0909123456',
      address: 'Địa chỉ kiểm thử',
      items: [{ productId: 'p1', quantity: 1 }]
    })

    cancelOrder(order.id, 'u2')
    expect(getProductById('p1').stockQuantity).toBe(stockBefore)
    expect(() => cancelOrder(order.id, 'u2')).toThrow(/có thể huỷ/i)
    expect(() => deleteProduct('p1')).toThrow(/đơn hàng/i)
  })

  it('allows admins to cancel confirmed orders but only advance status one step', () => {
    const order = createOrder({
      userId: 'u2',
      customerName: 'Nguyễn Văn An',
      phone: '0909123456',
      address: 'Địa chỉ kiểm thử',
      items: [{ productId: 'p1', quantity: 1 }]
    })

    advanceOrderStatus(order.id, 'u1', 1)
    expect(() => advanceOrderStatus(order.id, 'u1', 3)).toThrow(/từng bước/i)
    cancelOrder(order.id, 'u1')
    expect(getOrders('u2').find((item) => item.id === order.id).status).toBe(-1)
  })

  it('allows a user to complete an order only after delivery', () => {
    const order = createOrder({
      userId: 'u2',
      customerName: 'Nguyễn Văn An',
      phone: '0909123456',
      address: 'Địa chỉ kiểm thử',
      items: [{ productId: 'p1', quantity: 1 }]
    })

    expect(() => completeOrder(order.id, 'u2')).toThrow(/đã giao hàng/i)
    advanceOrderStatus(order.id, 'u1', 1)
    advanceOrderStatus(order.id, 'u1', 2)
    advanceOrderStatus(order.id, 'u1', 3)
    expect(completeOrder(order.id, 'u2').status).toBe(4)
  })
})
