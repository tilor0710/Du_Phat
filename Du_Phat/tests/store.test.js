import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchProducts } = vi.hoisted(() => ({ fetchProducts: vi.fn() }))
vi.mock('../src/services/apiService.js', () => ({ fetchProducts }))

import { globalState, syncCartStockWithApi } from '../src/config/store.js'

describe('cart API synchronization', () => {
  const storage = new Map()

  beforeEach(() => {
    storage.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value))
    })
    globalState.cart = [
      { productId: 'p1', name: 'Old name', price: 10, image: 'old.jpg', stockQuantity: 8, quantity: 5 },
      { productId: 'p2', name: 'Unavailable', quantity: 1 },
      { productId: 'p3', name: 'Discontinued', quantity: 1 }
    ]
    fetchProducts.mockResolvedValue([
      { id: 'p1', name: 'Latest name', price: 20, image: 'new.jpg', status: 'ACTIVE', stockQuantity: 2 },
      { id: 'p2', name: 'Out of stock', status: 'ACTIVE', stockQuantity: 0 },
      { id: 'p3', name: 'Discontinued', status: 'INACTIVE', stockQuantity: 10 }
    ])
  })

  it('updates cart details, caps quantity to stock, removes unavailable items, and persists', async () => {
    await syncCartStockWithApi()

    expect(globalState.cart).toEqual([{
      productId: 'p1',
      name: 'Latest name',
      price: 20,
      image: 'new.jpg',
      stockQuantity: 2,
      quantity: 2
    }])
    expect(JSON.parse(storage.get('duphat_cart'))).toEqual(globalState.cart)
  })
})
