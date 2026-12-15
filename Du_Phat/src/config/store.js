import { reactive } from 'vue'
import { fetchProducts } from '../services/apiService.js'

const readCart = () => {
  try {
    const stored = JSON.parse(localStorage.getItem('duphat_cart') || '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

export const globalState = reactive({
  currentUser: null,
  cart: readCart(),
  toasts: []
})

export const notify = (message, type = 'success') => {
  const id = Date.now() + Math.random()
  globalState.toasts.push({ id, message, type })
  window.setTimeout(() => {
    globalState.toasts = globalState.toasts.filter((toast) => toast.id !== id)
  }, 4000)
}

export const dismissToast = (id) => {
  globalState.toasts = globalState.toasts.filter((toast) => toast.id !== id)
}

export const saveCartToStorage = () => {
  localStorage.setItem('duphat_cart', JSON.stringify(globalState.cart))
}

export const syncCartStockWithApi = async () => {
  const products = await fetchProducts({ status: 'ACTIVE' })
  const productsById = new Map(products.map((product) => [String(product.id), product]))

  globalState.cart = globalState.cart.flatMap((item) => {
    const product = productsById.get(String(item.productId))
    const stock = Number(product?.stockQuantity)
    if (product?.status !== 'ACTIVE' || !Number.isFinite(stock) || stock <= 0) return []

    item.name = product.name
    item.price = Number(product.price) || 0
    item.image = product.image
    item.stockQuantity = stock
    item.quantity = Math.min(Math.max(1, Math.floor(Number(item.quantity) || 1)), stock)
    return [item]
  })
  saveCartToStorage()
  return globalState.cart
}

export const addToCart = (product, quantity = 1) => {
  if (product?.status !== 'ACTIVE') {
    notify('Sản phẩm hiện không được kinh doanh.', 'warning')
    return false
  }
  if (globalState.currentUser?.role === 'ADMIN') {
    notify('Tài khoản ADMIN không sử dụng chức năng mua hàng.', 'warning')
    return false
  }
  const amount = Math.max(1, Math.floor(Number(quantity) || 1))
  const existing = globalState.cart.find((item) => item.productId === product.id)
  const stock = Number(product.stockQuantity)
  if (Number.isFinite(stock) && stock >= 0) {
    if (stock <= 0) {
      notify('Sản phẩm đã hết hàng.', 'warning')
      return false
    }
    const currentQuantity = existing?.quantity || 0
    if (currentQuantity + amount > stock) {
      notify(`Sản phẩm chỉ còn ${stock} trong kho.`, 'warning')
      return false
    }
    if (existing) existing.stockQuantity = stock
  }
  if (existing) {
    existing.quantity += amount
  } else {
    globalState.cart.push({
      productId: product.id,
      name: product.name,
      price: Number(product.price) || 0,
      image: product.image,
      stockQuantity: Number(product.stockQuantity) || 0,
      quantity: amount
    })
  }
  saveCartToStorage()
  notify(`Đã thêm "${product.name}" vào giỏ hàng.`)
  return true
}
