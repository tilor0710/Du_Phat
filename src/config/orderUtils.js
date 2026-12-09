export const normalizeUserId = (value) => {
  if (typeof value !== 'string' && typeof value !== 'number') return ''
  return String(value).trim()
}

export const orderBelongsToUser = (order, userId) => {
  const currentUserId = normalizeUserId(userId)
  return Boolean(currentUserId) && normalizeUserId(order?.userId) === currentUserId
}

export const filterOrdersForUser = (orders, userId) => {
  const currentUserId = normalizeUserId(userId)
  if (!currentUserId || !Array.isArray(orders)) return []
  return orders.filter((order) => orderBelongsToUser(order, currentUserId))
}

export const canCancelUserOrder = (order, userId) =>
  orderBelongsToUser(order, userId) && order.status === 0

export const canCompleteUserOrder = (order, userId) =>
  orderBelongsToUser(order, userId) && order.status === 3
