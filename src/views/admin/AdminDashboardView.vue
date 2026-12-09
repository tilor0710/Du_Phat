<script setup>
import { computed, onMounted, ref } from 'vue'
import { API_URL, CookieHelper, formatCurrency, requestJson } from '../../config/constants.js'
import { notify } from '../../config/store.js'

const orders = ref([])
const products = ref([])
const users = ref([])
const loading = ref(true)
const completedOrders = computed(() => orders.value.filter((order) => order.status === 4))
const revenue = computed(() => completedOrders.value.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0))
const stats = computed(() => [
  { title: 'Doanh thu hoàn thành', value: formatCurrency(revenue.value), icon: 'bi-cash-stack', tone: 'success' },
  { title: 'Đơn hoàn thành', value: completedOrders.value.length, icon: 'bi-bag-check', tone: 'primary' },
  { title: 'Sản phẩm', value: products.value.length, icon: 'bi-box-seam', tone: 'warning' },
  { title: 'Khách hàng', value: users.value.length, icon: 'bi-people', tone: 'info' }
])

onMounted(async () => {
  try {
    const userId = CookieHelper.get('userId')
    if (!userId) throw new Error('Phiên đăng nhập không hợp lệ.')
    const [orderData, productData, userData] = await Promise.all([
      requestJson(`${API_URL}/orders?userId=${encodeURIComponent(userId)}`),
      requestJson(`${API_URL}/products`),
      requestJson(`${API_URL}/users?role=USER`)
    ])
    orders.value = orderData
    products.value = productData
    users.value = userData.filter((user) => user.role === 'USER')
  } catch (error) {
    notify('Không tải được dữ liệu thống kê.', 'danger')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section>
    <div class="eyebrow">Tổng quan cửa hàng</div><h1 class="page-title mb-4">Bảng điều khiển</h1>
    <div v-if="loading" class="surface-card p-5 text-center"><div class="spinner-border text-primary"></div><p class="text-secondary mt-3 mb-0">Đang tải thống kê...</p></div>
    <div v-else>
      <div class="row g-3">
        <div v-for="stat in stats" :key="stat.title" class="col-sm-6 col-xl-3"><article class="surface-card p-4 h-100"><div class="d-flex justify-content-between align-items-start"><div><div class="text-secondary small">{{ stat.title }}</div><div class="fs-4 fw-bold text-primary mt-2">{{ stat.value }}</div></div><span class="rounded-3 bg-light p-2"><i class="bi fs-4" :class="[`bi-${stat.icon.slice(3)}`, `text-${stat.tone}`]"></i></span></div></article></div>
      </div>
      <div class="row g-4 mt-2">
        <div class="col-lg-7"><article class="surface-card p-4 h-100"><h2 class="page-title h5">Doanh thu thực nhận</h2><p class="text-secondary">Chỉ tính các đơn hàng đã hoàn thành (trạng thái 4).</p><div class="display-5 fw-bold text-success">{{ formatCurrency(revenue) }}</div><div class="small text-secondary mt-2">{{ completedOrders.length }} đơn hàng hoàn thành</div></article></div>
        <div class="col-lg-5"><article class="surface-card p-4 h-100"><h2 class="page-title h5">Quản lý nhanh</h2><div class="d-grid gap-2"><router-link to="/admin/products" class="btn btn-outline-primary text-start"><i class="bi bi-box-seam me-2"></i>Quản lý sản phẩm</router-link><router-link to="/admin/orders" class="btn btn-outline-primary text-start"><i class="bi bi-receipt me-2"></i>Quản lý đơn hàng</router-link><router-link to="/admin/users" class="btn btn-outline-primary text-start"><i class="bi bi-people me-2"></i>Quản lý khách hàng</router-link></div></article></div>
      </div>
    </div>
  </section>
</template>
