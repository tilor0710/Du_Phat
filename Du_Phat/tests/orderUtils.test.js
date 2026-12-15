import { describe, expect, it } from 'vitest'
import {
  canCancelUserOrder,
  canCompleteUserOrder,
  filterOrdersForUser,
  normalizeUserId,
  orderBelongsToUser
} from '../src/config/orderUtils.js'

describe('user order access helpers', () => {
  it('normalizes numeric and string user IDs consistently and rejects missing values', () => {
    expect(normalizeUserId(42)).toBe('42')
    expect(normalizeUserId(' 42 ')).toBe('42')
    expect(normalizeUserId(null)).toBe('')
    expect(normalizeUserId('  ')).toBe('')
  })

  it('filters only the current user orders and returns no orders without a valid user ID', () => {
    const orders = [
      { id: 'own', userId: 42, status: 0 },
      { id: 'other', userId: '43', status: 0 },
      { id: 'missing-owner', status: 0 }
    ]

    expect(filterOrdersForUser(orders, '42').map((order) => order.id)).toEqual(['own'])
    expect(filterOrdersForUser(orders, '')).toEqual([])
    expect(filterOrdersForUser(null, '42')).toEqual([])
    expect(orderBelongsToUser(orders[0], 42)).toBe(true)
    expect(orderBelongsToUser(orders[2], 42)).toBe(false)
  })

  it('allows cancellation only at status 0 and completion only at status 3 for the owner', () => {
    const ownerStatus0 = { userId: '42', status: 0 }
    const otherStatus0 = { userId: '43', status: 0 }
    const ownerStatus3 = { userId: 42, status: 3 }

    expect(canCancelUserOrder(ownerStatus0, 42)).toBe(true)
    expect(canCancelUserOrder({ ...ownerStatus0, status: 1 }, 42)).toBe(false)
    expect(canCancelUserOrder(otherStatus0, 42)).toBe(false)
    expect(canCompleteUserOrder(ownerStatus3, '42')).toBe(true)
    expect(canCompleteUserOrder({ ...ownerStatus3, status: 2 }, '42')).toBe(false)
    expect(canCompleteUserOrder(ownerStatus3, '')).toBe(false)
  })
})
