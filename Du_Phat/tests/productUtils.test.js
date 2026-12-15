import { describe, expect, it, vi } from 'vitest'
import { getStockQuantity, validateCartStock, validateProduct } from '../src/config/productUtils.js'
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
  it('PRODUCT-002/015: adds active items and rejects inactive or zero-stock products', () => {
    vi.stubGlobal('window', { setTimeout: vi.fn() })
    vi.stubGlobal('localStorage', { setItem: vi.fn(), getItem: vi.fn(() => '[]') })
    globalState.cart = []
    globalState.currentUser = { role: 'USER' }
    expect(addToCart({ id: 'p1', name: 'Test', price: 100000, stockQuantity: 5, status: 'ACTIVE' }, 1)).toBe(true)
    expect(globalState.cart).toHaveLength(1)
    expect(addToCart({ id: 'p2', name: 'Ngừng bán', price: 100000, stockQuantity: 5, status: 'INACTIVE' }, 1)).toBe(false)
    expect(addToCart({ id: 'p3', name: 'Hết hàng', price: 100000, stockQuantity: 0, status: 'ACTIVE' }, 1)).toBe(false)
    expect(globalState.cart).toHaveLength(1)
    vi.unstubAllGlobals()
  })
})
