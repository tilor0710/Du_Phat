import { describe, expect, it, vi } from 'vitest'
import { adjustOrderStock, getStockQuantity, validateCartStock, validateProduct } from '../src/config/productUtils.js'
import { PRODUCT_CATEGORIES } from '../src/config/constants.js'
import { addToCart, globalState } from '../src/config/store.js'

const baseForm = {
  id: '',
  code: 'p-test',
  name: 'Sản phẩm test',
  category: PRODUCT_CATEGORIES[0],
  price: 100000,
  stockQuantity: 5,
  image: 'https://example.com/product.jpg',
  status: 'ACTIVE'
}

describe('Product validation', () => {
  it('PRODUCT-002: accepts a valid product', () => {
    expect(validateProduct(baseForm, [], false)).toBe('')
  })
  it('PRODUCT-003: rejects a blank name', () => {
    expect(validateProduct({ ...baseForm, name: '   ' }, [], false)).toContain('Tên sản phẩm')
  })
  it('PRODUCT-004: rejects a negative or zero price', () => {
    expect(validateProduct({ ...baseForm, price: -1 }, [], false)).toContain('Giá bán')
  })
  it('PRODUCT-005: rejects negative stock', () => {
    expect(validateProduct({ ...baseForm, stockQuantity: -1 }, [], false)).toContain('tồn kho')
  })
  it('PRODUCT-006: rejects a duplicate product code', () => {
    expect(validateProduct(baseForm, [{ id: 'p-test', code: 'p-test' }], false)).toContain('Mã sản phẩm')
  })
  it('validates category and image', () => {
    expect(validateProduct({ ...baseForm, category: 'Không hợp lệ' }, [], false)).toContain('Danh mục')
    expect(validateProduct({ ...baseForm, image: '   ' }, [], false)).toContain('hình ảnh')
  })
})

describe('Inventory', () => {
  it('PRODUCT-014: normalizes stock quantity', () => {
    expect(getStockQuantity({ stockQuantity: -2 })).toBe(0)
    expect(getStockQuantity({ stockQuantity: '4.8' })).toBe(4)
  })
  it('PRODUCT-015: rejects cart quantity over stock', () => {
    const errors = validateCartStock(
      [{ productId: 'p1', name: 'Test', quantity: 3 }],
      [{ id: 'p1', stockQuantity: 2 }]
    )
    expect(errors[0]).toContain('chỉ còn 2')
  })
  it('detects missing product in cart', () => {
    expect(validateCartStock([{ productId: 'missing', name: 'Test', quantity: 1 }], [])[0]).toContain('không còn tồn tại')
  })
  it('PRODUCT-002/015: adds first item safely and rejects zero stock', () => {
    vi.stubGlobal('window', { setTimeout: vi.fn() })
    vi.stubGlobal('localStorage', { setItem: vi.fn(), getItem: vi.fn(() => '[]') })
    globalState.cart = []
    globalState.currentUser = { role: 'USER' }
    expect(addToCart({ id: 'p1', name: 'Test', price: 100000, stockQuantity: 5 }, 1)).toBe(true)
    expect(globalState.cart).toHaveLength(1)
    expect(addToCart({ id: 'p2', name: 'Hết hàng', price: 100000, stockQuantity: 0 }, 1)).toBe(false)
    vi.unstubAllGlobals()
  })
  it('PRODUCT-016: restores stock once for a cancelled order', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: 'p1', stockQuantity: 2 }) })
      .mockResolvedValueOnce({ ok: true, status: 204, json: async () => null })
    vi.stubGlobal('fetch', fetchMock)
    await adjustOrderStock({ items: [{ productId: 'p1', quantity: 3 }] }, 1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const patchBody = JSON.parse(fetchMock.mock.calls[1][1].body)
    expect(patchBody.stockQuantity).toBe(5)
    vi.unstubAllGlobals()
  })
})
