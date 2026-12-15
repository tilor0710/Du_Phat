import { PRODUCT_CATEGORIES } from './constants.js'

export const normalizeText = (value) => String(value ?? '').trim()

export const getStockQuantity = (product) => {
  const stock = Number(product?.stockQuantity)
  return Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0
}
export const validateProduct = (form, products, isEdit = false) => {
  const name = normalizeText(form.name)
  const code = normalizeText(form.code || form.id)
  const category = normalizeText(form.category)
  const price = Number(form.price)
  const stockQuantity = Number(form.stockQuantity)
  const image = normalizeText(form.image)

  if (!name) return 'Tên sản phẩm không được để trống.'
  if (!code) return 'Mã sản phẩm không được để trống.'
  if (name.length > 120) return 'Tên sản phẩm không vượt quá 120 ký tự.'
  if (!PRODUCT_CATEGORIES.includes(category)) return 'Danh mục sản phẩm không hợp lệ.'
  if (!Number.isFinite(price) || price <= 0) return 'Giá bán phải lớn hơn 0.'
  if (!Number.isInteger(stockQuantity) || stockQuantity < 0) return 'Số lượng tồn kho không được âm.'
  if (!/^https?:\/\//i.test(image)) return 'URL hình ảnh phải bắt đầu bằng http:// hoặc https://.'

  const duplicate = products.some((product) =>
    String(product.code || product.id).toLocaleLowerCase() === code.toLocaleLowerCase() &&
    (!isEdit || String(product.id) !== String(form.id))
  )
  if (duplicate) return 'Mã sản phẩm đã tồn tại.'
  return ''
}

export const validateCartStock = (cart, products) => {
  const stockMap = new Map(products.map((product) => [String(product.id), getStockQuantity(product)]))
  const result = []
  for (const item of cart) {
    const stock = stockMap.get(String(item.productId))
    if (stock === undefined) result.push(`Sản phẩm "${item.name}" không còn tồn tại.`)
    else if (Number(item.quantity) > stock) result.push(`Sản phẩm "${item.name}" chỉ còn ${stock} trong kho.`)
  }
  return result
}
