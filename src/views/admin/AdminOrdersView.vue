<script setup>
import { onMounted, ref } from 'vue'
import { API_URL, ORDER_STATUS, CookieHelper, formatCurrency, requestJson } from '../../config/constants.js'
import { notify } from '../../config/store.js'

const orders = ref([])
const loading = ref(true)
const busyOrderId = ref(null)

const loadOrders = async () => {
  try {
    const userId = CookieHelper.get('userId')
    if (!userId) throw new Error('Phiên đăng nhập không hợp lệ.')
    orders.value = (await requestJson(`${API_URL}/orders?userId=${encodeURIComponent(userId)}`)).reverse()
  } catch (error) {
    notify('Không tải được danh sách đơn hàng.', 'danger')
  } finally {
    loading.value = false
  }
}
onMounted(loadOrders)

const updateStatus = async (order, nextStatus) => {
  if (busyOrderId.value === order.id) return
  busyOrderId.value = order.id
  try {
    const userId = CookieHelper.get('userId')
    if (!userId) throw new Error('Phiên đăng nhập không hợp lệ.')
    const current = await requestJson(`${API_URL}/orders/${encodeURIComponent(order.id)}?userId=${encodeURIComponent(userId)}`)
    const canCancel = nextStatus === -1 && current.status === 0
    const canAdvance = nextStatus === current.status + 1 && current.status >= 0 && current.status <= 2
    if (!canCancel && !canAdvance) {
      order.status = current.status
      notify('Trạng thái đơn hàng đã thay đổi. Danh sách đã được cập nhật.', 'warning')
      return
    }
    if (canCancel && !window.confirm(`Bạn có chắc muốn huỷ đơn hàng #${order.id}?`)) return
    const updated = nextStatus === -1
      ? await requestJson(`${API_URL}/orders/${encodeURIComponent(order.id)}/cancel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId })
        })
      : await requestJson(`${API_URL}/orders/${encodeURIComponent(order.id)}/status?userId=${encodeURIComponent(userId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus })
        })
    Object.assign(order, updated)
    notify(nextStatus === -1 ? 'Đã huỷ đơn hàng.' : `Đã cập nhật: ${ORDER_STATUS[nextStatus].text}.`)
  } catch (error) {
    notify('Không thể cập nhật đơn hàng.', 'danger')
  } finally {
    busyOrderId.value = null
  }
}
</script>

<template>
  <section>
    <div class="eyebrow">Khu vực quản trị</div><h1 class="page-title h2 mb-4">Quản lý đơn hàng</h1>
    <div class="surface-card p-3 p-md-4">
      <div v-if="loading" class="text-center p-5"><div class="spinner-border text-primary"></div><p class="text-secondary mt-3 mb-0">Đang tải đơn hàng...</p></div>
      <div v-else class="table-responsive"><table class="table align-middle mb-0"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Sản phẩm</th><th>Tổng tiền</th><th>Trạng thái</th><th>Cập nhật trạng thái</th></tr></thead><tbody>
        <tr v-for="order in orders" :key="order.id">
          <td class="fw-bold">#{{ order.id }}<small class="d-block text-secondary fw-normal">{{ order.createdAt }}</small></td>
          <td>{{ order.customerName }}<small class="d-block text-secondary">{{ order.phone }}</small></td>
          <td>{{ (order.items || []).length }} món</td>
          <td class="fw-bold text-warning">{{ formatCurrency(order.totalAmount) }}</td>
          <td><span class="badge" :class="ORDER_STATUS[order.status]?.badge">{{ ORDER_STATUS[order.status]?.text || 'Không xác định' }}</span></td>
          <td class="text-nowrap">
            <button v-if="order.status >= 0 && order.status <= 2" class="btn btn-sm btn-primary me-1" @click="updateStatus(order, order.status + 1)"><i class="bi bi-arrow-right me-1"></i>{{ ORDER_STATUS[order.status + 1].text }}</button>
            <button v-if="order.status === 0" class="btn btn-sm btn-outline-danger" @click="updateStatus(order, -1)">Huỷ đơn</button>
            <span v-if="order.status === 3 || order.status === 4 || order.status === -1" class="small text-secondary">{{ order.status === 3 ? 'Đang chờ khách nhận' : order.status === 4 ? 'Đã hoàn thành' : 'Đã huỷ' }}</span>
          </td>
        </tr>
        <tr v-if="!orders.length"><td colspan="6" class="text-center p-4 text-secondary">Chưa có đơn hàng.</td></tr>
      </tbody></table></div>
      <p class="small text-secondary mt-3 mb-0"><i class="bi bi-info-circle me-1"></i>Trạng thái chỉ được chuyển tiếp từng bước. Đơn đã tạo không thể xoá.</p>
    </div>
  </section>
</template>
