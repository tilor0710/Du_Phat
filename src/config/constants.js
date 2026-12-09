export const API_URL = 'http://localhost:3001/api'

export const ORDER_STATUS = {
  0: { text: 'Chờ xác nhận', badge: 'bg-warning text-dark' },
  1: { text: 'Đã xác nhận', badge: 'bg-info text-dark' },
  2: { text: 'Đang giao hàng', badge: 'bg-primary' },
  3: { text: 'Đã giao hàng', badge: 'bg-success' },
  4: { text: 'Hoàn thành', badge: 'bg-dark' },
  '-1': { text: 'Đã huỷ', badge: 'bg-danger' }
}

export const CookieHelper = {
  set(name, value, days = 1) {
    const expires = new Date(Date.now() + days * 864e5).toUTCString()
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/`
  },
  get(name) {
    const cookie = document.cookie.split('; ').find((item) => item.startsWith(`${name}=`))
    if (!cookie) return ''
    try {
      return decodeURIComponent(cookie.slice(name.length + 1))
    } catch {
      return ''
    }
  },
  remove(name) {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`
  }
}

export const formatCurrency = (amount) =>
  Number(amount || 0).toLocaleString('vi-VN') + ' ₫'

export const PRODUCT_CATEGORIES = [
  'Thiết bị nhà bếp',
  'Dụng cụ nấu nướng',
  'Đồ điện gia dụng',
  'Đồ dùng gia đình',
  'Đồ dùng bàn ăn',
  'Đồ dùng phòng tắm',
  'Đèn & thiết bị chiếu sáng',
  'Dụng cụ vệ sinh',
  'Thiết bị chăm sóc cá nhân',
  'Thiết bị lọc nước',
  'Thiết bị lọc không khí'
]

export const requestJson = async (url, options = {}) => {
  const response = await fetch(url, options)
  if (!response.ok) {
    throw new Error(`Yêu cầu thất bại (${response.status}).`)
  }
  return response.status === 204 ? null : response.json()
}
