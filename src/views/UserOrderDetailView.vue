<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { API_URL, ORDER_STATUS, CookieHelper, formatCurrency, requestJson } from '../config/constants.js'
import { notify } from '../config/store.js'
import { canCancelUserOrder, canCompleteUserOrder, normalizeUserId, orderBelongsToUser } from '../config/orderUtils.js'

const route = useRoute()
const order = ref(null)
const loading = ref(true)
const busy = ref(false)
const steps = computed(() => [0, 1, 2, 3, 4])
let loadSequence = 0
const loadOrder = async () => {
  const requestedId = String(route.params.id || '')
  const sequence = ++loadSequence
  order.value = null
  loading.value = true
  const userId = normalizeUserId(CookieHelper.get('userId'))
  if (!userId) {
    if (sequence === loadSequence) loading.value = false
    return
  }
  try {
    const result = await requestJson(`${API_URL}/orders/${encodeURIComponent(requestedId)}?userId=${encodeURIComponent(userId)}`)
    if (sequence === loadSequence && orderBelongsToUser(result, userId)) order.value = result
  } catch (error) {
    if (!error.message.includes('(404)')) notify('Không tải được chi tiết đơn hàng.', 'danger')
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}
watch(() => route.params.id, loadOrder, { immediate: true })

const updateStatus = async (status) => {
  const userId = normalizeUserId(CookieHelper.get('userId'))
  if (busy.value) return
  if ((status === -1 && !canCancelUserOrder(order.value, userId)) ||
      (status === 4 && !canCompleteUserOrder(order.value, userId))) return
  if (status !== -1 && status !== 4) return
  if (status === -1 && !window.confirm('Bạn có chắc muốn huỷ đơn hàng này?')) return
  busy.value = true
  try {
    const action = status === -1 ? 'cancel' : 'complete'
    order.value = await requestJson(`${API_URL}/orders/${encodeURIComponent(order.value.id)}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    })
    notify(status === 4 ? 'Đã xác nhận nhận hàng.' : 'Đơn hàng đã được huỷ.')
  } catch (error) {
    if (error.message.includes('(409)')) {
      notify('Trạng thái đơn hàng đã thay đổi. Vui lòng tải lại trang.', 'warning')
    } else {
      notify('Không thể cập nhật đơn hàng.', 'danger')
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section>
    <router-link to="/orders" class="text-decoration-none"><i class="bi bi-arrow-left me-2"></i>Quay lại đơn hàng</router-link>
    <div v-if="loading" class="surface-card p-5 text-center mt-3"><div class="spinner-border text-primary"></div></div>
    <div v-else-if="!order" class="surface-card p-5 text-center mt-3"><h3 class="page-title">Không tìm thấy đơn hàng</h3><p class="text-secondary">Đơn hàng không tồn tại hoặc bạn không có quyền xem.</p></div>
    <article v-else class="surface-card p-4 p-md-5 mt-3">
      <div class="d-flex flex-wrap justify-content-between gap-3"><div><div class="eyebrow">Chi tiết đơn hàng</div><h1 class="page-title h3">#{{ order.id }}</h1><p class="text-secondary">{{ order.createdAt }}</p></div><span class="badge rounded-pill h-100 px-3 py-2" :class="ORDER_STATUS[order.status]?.badge">{{ ORDER_STATUS[order.status]?.text }}</span></div>
      <div v-if="order.status === -1" class="alert alert-danger mt-3">Đơn hàng này đã bị huỷ.</div>
      <div v-else class="order-progress my-4">
        <div v-for="(step, index) in steps" :key="step" class="progress-step" :class="{ complete: order.status >= step, current: order.status === step }">
          <div class="progress-dot"><i v-if="order.status > step || order.status === 4" class="bi bi-check"></i><span v-else>{{ index + 1 }}</span></div><small>{{ step === 0 ? 'Tiếp nhận' : ORDER_STATUS[step].text }}</small>
        </div>
      </div>
      <h5 class="page-title mt-4">Sản phẩm đã đặt</h5>
      <div v-for="item in order.items" :key="item.productId" class="d-flex justify-content-between border-bottom py-3 gap-3"><div><strong>{{ item.name }}</strong><div class="small text-secondary">Số lượng: {{ item.quantity }}</div></div><strong>{{ formatCurrency(item.price * item.quantity) }}</strong></div>
      <div class="row g-4 mt-2">
        <div class="col-md-6"><h6 class="fw-bold">Thông tin nhận hàng</h6><div>{{ order.customerName }}</div><div>{{ order.phone }}</div><div class="text-secondary">{{ order.address }}</div></div>
        <div class="col-md-6 text-md-end"><div class="text-secondary">Tổng thanh toán</div><div class="fs-3 fw-bold text-warning">{{ formatCurrency(order.totalAmount) }}</div></div>
      </div>
      <div class="d-flex justify-content-end gap-2 mt-4"><button v-if="canCancelUserOrder(order, CookieHelper.get('userId'))" class="btn btn-outline-danger" @click="updateStatus(-1)">Huỷ đơn</button><button v-if="canCompleteUserOrder(order, CookieHelper.get('userId'))" class="btn btn-success" @click="updateStatus(4)">Đã nhận hàng</button></div>
    </article>
  </section>
</template>

<style scoped>
.order-progress { display: flex; justify-content: space-between; position: relative; gap: .5rem; }
.order-progress::before { content: ''; position: absolute; top: 16px; left: 8%; right: 8%; height: 3px; background: #dce4ed; }
.progress-step { position: relative; flex: 1; text-align: center; color: #8995a4; }
.progress-step small { display: block; margin-top: .55rem; font-size: .72rem; }
.progress-dot { width: 34px; height: 34px; position: relative; z-index: 1; margin: 0 auto; border: 2px solid #dce4ed; border-radius: 50%; display: grid; place-items: center; background: #fff; }
.progress-step.complete { color: #198754; }.progress-step.complete .progress-dot { color: #fff; background: #198754; border-color: #198754; }
.progress-step.current { color: #e67e22; font-weight: 700; }.progress-step.current .progress-dot { background: #fff3e7; color: #e67e22; border-color: #e67e22; }
@media(max-width:575px) { .progress-step small { font-size: .61rem; } .order-progress::before { left: 7%; right: 7%; } }
</style>
