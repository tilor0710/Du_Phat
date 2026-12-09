import { createRouter, createWebHistory } from 'vue-router'
import { API_URL, CookieHelper, requestJson } from '../config/constants.js'
import { globalState, notify } from '../config/store.js'

import HomeView from '../views/HomeView.vue'
import ProductsView from '../views/ProductsView.vue'
import ProductDetailView from '../views/ProductDetailView.vue'
import AboutView from '../views/AboutView.vue'
import AuthView from '../views/AuthView.vue'
import CartView from '../views/CartView.vue'
import UserOrdersView from '../views/UserOrdersView.vue'
import UserOrderDetailView from '../views/UserOrderDetailView.vue'
import AdminDashboardView from '../views/admin/AdminDashboardView.vue'
import AdminProductsView from '../views/admin/AdminProductsView.vue'
import AdminOrdersView from '../views/admin/AdminOrdersView.vue'
import AdminUsersView from '../views/admin/AdminUsersView.vue'

const routes = [
  { path: '/', component: HomeView },
  { path: '/products', component: ProductsView },
  { path: '/product/:id', component: ProductDetailView },
  { path: '/about', component: AboutView },
  { path: '/login', component: AuthView },
  { path: '/cart', component: CartView },
  { path: '/orders', component: UserOrdersView, meta: { requiresAuth: true, role: 'USER' } },
  { path: '/orders/:id', component: UserOrderDetailView, meta: { requiresAuth: true, role: 'USER' } },
  { path: '/admin/dashboard', component: AdminDashboardView, meta: { requiresAuth: true, role: 'ADMIN' } },
  { path: '/admin/products', component: AdminProductsView, meta: { requiresAuth: true, role: 'ADMIN' } },
  { path: '/admin/orders', component: AdminOrdersView, meta: { requiresAuth: true, role: 'ADMIN' } },
  { path: '/admin/users', component: AdminUsersView, meta: { requiresAuth: true, role: 'ADMIN' } },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0, behavior: 'smooth' }
  }
})

router.beforeEach(async (to) => {
  const userId = CookieHelper.get('userId')
  if (userId) {
    try {
      const user = await requestJson(`${API_URL}/users/${encodeURIComponent(userId)}`)
      if (user?.status === 'ACTIVE') {
        globalState.currentUser = user
      } else {
        CookieHelper.remove('userId')
        globalState.currentUser = null
      }
    } catch (error) {
      CookieHelper.remove('userId')
      globalState.currentUser = null
      notify('Không thể xác thực phiên đăng nhập. Vui lòng đăng nhập lại.', 'danger')
    }
  }

  if (!to.meta.requiresAuth) return true
  if (!globalState.currentUser) {
    notify('Vui lòng đăng nhập để truy cập trang này.', 'warning')
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.meta.role && globalState.currentUser.role !== to.meta.role) {
    notify('Bạn không có quyền truy cập khu vực này.', 'danger')
    return '/'
  }
  return true
})

export default router
