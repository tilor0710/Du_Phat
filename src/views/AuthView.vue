<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { API_URL, CookieHelper, requestJson } from '../config/constants.js'
import { globalState, notify } from '../config/store.js'

const route = useRoute()
const router = useRouter()
const isLogin = ref(true)
const loading = ref(false)
const loginForm = reactive({ username: '', password: '' })
const registerForm = reactive({ fullName: '', username: '', password: '' })

const handleLogin = async () => {
  loading.value = true
  try {
    const params = new URLSearchParams({ username: loginForm.username.trim(), password: loginForm.password })
    const users = await requestJson(`${API_URL}/users?${params}`)
    if (!users.length) return notify('Sai tên đăng nhập hoặc mật khẩu.', 'danger')
    const user = users[0]
    if (user.status === 'LOCKED') return notify('Tài khoản của bạn đã bị khoá. Vui lòng liên hệ hỗ trợ.', 'warning')
    CookieHelper.set('userId', user.id, 1)
    globalState.currentUser = user
    notify(`Chào mừng ${user.fullName}!`)
    const destination = typeof route.query.redirect === 'string' ? route.query.redirect : user.role === 'ADMIN' ? '/admin/dashboard' : '/'
    router.push(destination)
  } catch (error) {
    notify('Đăng nhập chưa thành công. Hãy kiểm tra kết nối API.', 'danger')
  } finally {
    loading.value = false
  }
}

const handleRegister = async () => {
  loading.value = true
  try {
    const params = new URLSearchParams({ username: registerForm.username.trim() })
    const users = await requestJson(`${API_URL}/users?${params}`)
    if (users.length) return notify('Tên đăng nhập đã tồn tại.', 'warning')
    await requestJson(`${API_URL}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: `u${Date.now()}`,
        fullName: registerForm.fullName.trim(),
        username: registerForm.username.trim(),
        password: registerForm.password,
        role: 'USER',
        status: 'ACTIVE'
      })
    })
    notify('Đăng ký thành công. Mời bạn đăng nhập.')
    isLogin.value = true
    Object.assign(registerForm, { fullName: '', username: '', password: '' })
  } catch (error) {
    notify('Không thể tạo tài khoản. Vui lòng thử lại.', 'danger')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="row g-0 surface-card overflow-hidden mx-auto" style="max-width:1000px">
    <div class="col-lg-5 d-none d-lg-flex flex-column justify-content-end p-5 text-white" style="min-height:570px;background:linear-gradient(180deg,#1e3a5f44,#142a46ee),url('https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1000&q=80') center/cover">
      <div class="eyebrow text-warning">Gia Dụng Dủ Phát</div><h2 class="fw-bold">Tổ ấm tiện nghi bắt đầu từ lựa chọn tốt.</h2><p class="mb-0 text-white-50">Đăng nhập để theo dõi đơn hàng và mua sắm dễ dàng hơn.</p>
    </div>
    <div class="col-lg-7 p-4 p-md-5">
      <div class="mb-4"><div class="eyebrow">{{ isLogin ? 'Chào mừng trở lại' : 'Trở thành khách hàng Dủ Phát' }}</div><h1 class="page-title">{{ isLogin ? 'Đăng nhập' : 'Tạo tài khoản' }}</h1><p class="text-secondary">Quản lý đơn hàng và khám phá sản phẩm gia dụng.</p></div>
      <div class="nav nav-pills nav-fill bg-light p-1 rounded-3 mb-4"><button class="nav-link" :class="{ active: isLogin }" @click="isLogin = true">Đăng nhập</button><button class="nav-link" :class="{ active: !isLogin }" @click="isLogin = false">Đăng ký</button></div>
      <form v-if="isLogin" @submit.prevent="handleLogin">
        <div class="mb-3"><label for="login-username" class="form-label fw-semibold">Tên đăng nhập</label><input id="login-username" v-model="loginForm.username" class="form-control" autocomplete="username" required></div>
        <div class="mb-4"><label for="login-password" class="form-label fw-semibold">Mật khẩu</label><input id="login-password" v-model="loginForm.password" class="form-control" type="password" autocomplete="current-password" required></div>
        <button type="submit" class="btn btn-accent btn-lg w-100" :disabled="loading">{{ loading ? 'Đang xử lý...' : 'Đăng nhập' }} <span v-if="loading" class="spinner-border spinner-border-sm ms-2"></span></button>
      </form>
      <form v-else @submit.prevent="handleRegister">
        <div class="mb-3"><label for="register-name" class="form-label fw-semibold">Họ và tên</label><input id="register-name" v-model="registerForm.fullName" class="form-control" autocomplete="name" required></div>
        <div class="mb-3"><label for="register-username" class="form-label fw-semibold">Tên đăng nhập</label><input id="register-username" v-model="registerForm.username" class="form-control" autocomplete="username" minlength="3" required></div>
        <div class="mb-4"><label for="register-password" class="form-label fw-semibold">Mật khẩu</label><input id="register-password" v-model="registerForm.password" class="form-control" type="password" autocomplete="new-password" minlength="3" required></div>
        <button type="submit" class="btn btn-accent btn-lg w-100" :disabled="loading">{{ loading ? 'Đang xử lý...' : 'Tạo tài khoản' }} <span v-if="loading" class="spinner-border spinner-border-sm ms-2"></span></button>
      </form>
    </div>
  </section>
</template>
