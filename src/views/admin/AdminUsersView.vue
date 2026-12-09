<script setup>
import { onMounted, ref } from 'vue'
import { API_URL, requestJson } from '../../config/constants.js'
import { notify } from '../../config/store.js'

const users = ref([])
const loading = ref(true)
const busyUserId = ref(null)
const loadUsers = async () => {
  try {
    const result = await requestJson(`${API_URL}/users?role=USER`)
    users.value = result.filter((user) => user.role === 'USER')
  } catch (error) {
    notify('Không tải được danh sách người dùng.', 'danger')
  } finally {
    loading.value = false
  }
}
onMounted(loadUsers)

const toggleLock = async (user) => {
  if (user.role !== 'USER' || busyUserId.value) return
  busyUserId.value = user.id
  const nextStatus = user.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE'
  try {
    await requestJson(`${API_URL}/users/${encodeURIComponent(user.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus })
    })
    user.status = nextStatus
    notify(nextStatus === 'LOCKED' ? 'Đã khoá tài khoản.' : 'Đã mở khoá tài khoản.')
  } catch (error) {
    notify('Không thể thay đổi trạng thái tài khoản.', 'danger')
  } finally {
    busyUserId.value = null
  }
}
</script>

<template>
  <section>
    <div class="eyebrow">Khu vực quản trị</div><h1 class="page-title h2 mb-4">Quản lý khách hàng</h1>
    <div class="surface-card p-3 p-md-4">
      <div v-if="loading" class="text-center p-5"><div class="spinner-border text-primary"></div><p class="text-secondary mt-3 mb-0">Đang tải người dùng...</p></div>
      <div v-else class="table-responsive"><table class="table align-middle mb-0"><thead><tr><th>Khách hàng</th><th>Tên đăng nhập</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
        <tr v-for="user in users" :key="user.id" v-show="user.role === 'USER'">
          <td><div class="d-flex align-items-center gap-2"><span class="rounded-circle bg-light text-primary d-grid place-items-center" style="width:40px;height:40px"><i class="bi bi-person"></i></span><div class="fw-semibold">{{ user.fullName }}</div></div></td>
          <td>{{ user.username }}</td><td><span class="badge" :class="user.status === 'ACTIVE' ? 'text-bg-success' : 'text-bg-danger'">{{ user.status }}</span></td>
          <td><button class="btn btn-sm" :class="user.status === 'ACTIVE' ? 'btn-outline-danger' : 'btn-outline-success'" :disabled="busyUserId === user.id" @click="toggleLock(user)"><i class="bi me-1" :class="user.status === 'ACTIVE' ? 'bi-lock' : 'bi-unlock'"></i>{{ user.status === 'ACTIVE' ? 'Khoá tài khoản' : 'Mở khoá' }}</button></td>
        </tr>
        <tr v-if="!users.length"><td colspan="4" class="text-center p-4 text-secondary">Chưa có khách hàng.</td></tr>
      </tbody></table></div>
      <p class="small text-secondary mt-3 mb-0">Chỉ tài khoản khách hàng USER được hiển thị và quản lý.</p>
    </div>
  </section>
</template>
