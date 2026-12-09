<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CookieHelper } from '../../config/constants.js'
import { globalState } from '../../config/store.js'

const router = useRouter()
const keyword = ref('')
const cartTotalQty = computed(() => globalState.cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0))
const submitSearch = () => router.push({ path: '/products', query: keyword.value.trim() ? { q: keyword.value.trim() } : {} })
const logout = () => {
  CookieHelper.remove('userId')
  globalState.currentUser = null
  router.push('/login')
}
</script>

<template>
  <header>
    <div class="topbar text-center">Ưu đãi gia dụng mỗi ngày · Freeship nội ô Cần Thơ cho đơn từ 500.000₫</div>
    <nav class="navbar navbar-expand-lg navbar-dark site-navbar sticky-top">
      <div class="container">
        <router-link class="navbar-brand brand-lockup" to="/">
          <span class="brand-icon"><i class="bi bi-house-heart-fill"></i></span>
          <span>DỦ PHÁT<small>GIA DỤNG CHO NHÀ VIỆT</small></span>
        </router-link>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNavigation" aria-label="Mở menu">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div id="mainNavigation" class="collapse navbar-collapse">
          <form class="header-search mx-lg-4 my-3 my-lg-0" role="search" @submit.prevent="submitSearch">
            <input v-model="keyword" class="form-control" type="search" placeholder="Bạn đang tìm sản phẩm gì?" aria-label="Tìm sản phẩm">
            <button type="submit" aria-label="Tìm kiếm"><i class="bi bi-search"></i></button>
          </form>
          <ul class="navbar-nav me-auto align-items-lg-center">
            <li class="nav-item"><router-link class="nav-link" to="/">Trang chủ</router-link></li>
            <li class="nav-item"><router-link class="nav-link" to="/products">Sản phẩm</router-link></li>
            <li class="nav-item"><router-link class="nav-link" to="/about">Giới thiệu</router-link></li>
            <li v-if="globalState.currentUser?.role === 'USER'" class="nav-item"><router-link class="nav-link" to="/orders">Đơn hàng của tôi</router-link></li>
            <li v-if="globalState.currentUser?.role === 'ADMIN'" class="nav-item dropdown">
              <button class="nav-link dropdown-toggle" data-bs-toggle="dropdown">Menu Admin</button>
              <ul class="dropdown-menu">
                <li><router-link class="dropdown-item" to="/admin/dashboard">Tổng quan</router-link></li>
                <li><router-link class="dropdown-item" to="/admin/products">Sản phẩm</router-link></li>
                <li><router-link class="dropdown-item" to="/admin/orders">Đơn hàng</router-link></li>
                <li><router-link class="dropdown-item" to="/admin/users">Người dùng</router-link></li>
              </ul>
            </li>
          </ul>
          <div class="d-flex align-items-center gap-2 pb-3 pb-lg-0">
            <router-link v-if="globalState.currentUser?.role !== 'ADMIN'" to="/cart" class="btn btn-cart position-relative" aria-label="Giỏ hàng">
              <i class="bi bi-bag"></i><span class="d-lg-none ms-2">Giỏ hàng</span>
              <span v-if="cartTotalQty" class="cart-count">{{ cartTotalQty }}</span>
            </router-link>
            <div v-if="globalState.currentUser" class="dropdown">
              <button class="btn btn-account dropdown-toggle" data-bs-toggle="dropdown"><i class="bi bi-person-circle me-1"></i><span class="d-none d-xl-inline">{{ globalState.currentUser.fullName }}</span></button>
              <ul class="dropdown-menu dropdown-menu-end">
                <li><span class="dropdown-item-text small text-muted">{{ globalState.currentUser.role }}</span></li>
                <li><hr class="dropdown-divider"></li>
                <li><button class="dropdown-item text-danger" @click="logout">Đăng xuất</button></li>
              </ul>
            </div>
            <router-link v-else to="/login" class="btn btn-accent">Tài khoản</router-link>
          </div>
        </div>
      </div>
    </nav>
  </header>
</template>
