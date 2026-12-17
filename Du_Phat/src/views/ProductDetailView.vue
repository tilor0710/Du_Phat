<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { formatCurrency } from '../config/constants.js'
import { fetchProductById, fetchProducts } from '../services/apiService.js'
import { addToCart, notify } from '../config/store.js'
import ProductCard from '../components/common/ProductCard.vue'

const route = useRoute()
const product = ref(null)
const related = ref([])
const loading = ref(true)
const quantity = ref(1)
const gallery = computed(() => product.value ? (product.value.images?.length ? product.value.images : [product.value.image]) : [])
const featureList = computed(() => Array.isArray(product.value?.features) ? product.value.features : [])
const specificationRows = computed(() => {
  const source = product.value?.specifications || product.value?.technicalSpecs || product.value?.specs
  if (Array.isArray(source)) {
    const rows = source.map((item, index) => ({
      label: item.label || item.name || `Thông số ${index + 1}`,
      value: item.value ?? item.content
    })).filter((item) => item.value !== undefined && item.value !== null && item.value !== '')
    if (rows.length) return rows
  } else if (source && typeof source === 'object') {
    const rows = Object.entries(source).map(([label, value]) => ({
      label,
      value: Array.isArray(value) ? value.join(', ') : value
    })).filter((item) => item.value !== undefined && item.value !== null && item.value !== '')
    if (rows.length) return rows
  }
  return [
    { label: 'Thương hiệu', value: product.value?.brand || 'Dủ Phát' },
    { label: 'Danh mục', value: product.value?.category },
    { label: 'Bảo hành', value: product.value?.warranty || '24 tháng' }
  ]
})

onMounted(async () => {
  try {
    const [item, all] = await Promise.all([
      fetchProductById(route.params.id),
      fetchProducts({ status: 'ACTIVE' })
    ])
    if (item?.status !== 'ACTIVE') return
    product.value = item
    related.value = all.filter((candidate) => candidate.category === item.category && candidate.id !== item.id).slice(0, 4)
  } catch (error) {
    notify('Không tải được thông tin sản phẩm.', 'danger')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-if="loading" class="surface-card p-5 text-center"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Đang tải...</span></div><p class="text-secondary mt-3 mb-0">Đang tải sản phẩm</p></div>
  <div v-else-if="!product" class="surface-card p-5 text-center"><i class="bi bi-box-seam fs-1 text-secondary"></i><h3 class="page-title mt-3">Không tìm thấy sản phẩm</h3><p class="text-secondary">Sản phẩm không tồn tại hoặc hiện không được kinh doanh.</p><router-link to="/products" class="btn btn-accent">Quay lại sản phẩm</router-link></div>
  <div v-else>
    <nav aria-label="breadcrumb"><ol class="breadcrumb"><li class="breadcrumb-item"><router-link to="/">Trang chủ</router-link></li><li class="breadcrumb-item"><router-link to="/products">Sản phẩm</router-link></li><li class="breadcrumb-item active">{{ product.name }}</li></ol></nav>
    <section class="surface-card p-3 p-lg-5">
      <div class="row g-5">
        <div class="col-lg-6">
          <div class="product-detail-image rounded-4 overflow-hidden bg-light">
            <img :src="gallery[0]" :alt="product.name" class="w-100 h-100" loading="eager">
          </div>
          <div v-if="gallery.length > 1" class="d-flex gap-2 mt-3"><img v-for="(image, index) in gallery" :key="image" :src="image" :alt="`${product.name} ${index + 1}`" class="rounded-3" style="width:76px;height:76px;object-fit:cover"></div>
        </div>
        <div class="col-lg-6">
          <span class="badge rounded-pill text-bg-light text-primary mb-3">{{ product.category }}</span>
          <h1 class="page-title">{{ product.name }}</h1>
          <div class="d-flex align-items-center gap-2 text-warning mb-3"><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-half"></i><span class="text-secondary small">Được khách hàng tin chọn</span></div>
          <div class="display-6 fw-bold text-warning mb-3">{{ formatCurrency(product.price) }}</div>
          <div class="mb-3"><span class="badge" :class="Number(product.stockQuantity) > 0 ? 'text-bg-success' : 'text-bg-danger'">{{ Number(product.stockQuantity) > 0 ? `Còn ${product.stockQuantity} sản phẩm` : 'Hết hàng' }}</span></div>
          <h6 class="fw-bold">Mô tả sản phẩm</h6>
          <p class="text-secondary">{{ product.description }}</p>
          <div v-if="featureList.length" class="mb-4">
            <h6 class="fw-bold">Điểm nổi bật</h6>
            <ul class="list-unstyled mb-0">
              <li v-for="feature in featureList" :key="feature" class="mb-2"><i class="bi bi-check-circle-fill text-success me-2"></i>{{ feature }}</li>
            </ul>
          </div>
          <hr>
          <h6 class="fw-bold">Thông số kỹ thuật</h6>
          <div class="table-responsive"><table class="table table-sm align-middle"><tbody><tr v-for="spec in specificationRows" :key="spec.label"><th scope="row" class="text-secondary fw-semibold">{{ spec.label }}</th><td>{{ spec.value }}</td></tr></tbody></table></div>
          <div class="d-flex align-items-center gap-3 mt-4">
            <span class="fw-semibold">Số lượng</span>
            <div class="input-group" style="width:136px"><button class="btn btn-outline-secondary" type="button" aria-label="Giảm số lượng" :disabled="quantity <= 1" @click="quantity--">−</button><input v-model.number="quantity" class="form-control text-center" type="number" min="1" :max="product.stockQuantity" aria-label="Số lượng" @change="quantity = Math.min(Number(product.stockQuantity) || 1, Math.max(1, Number(quantity) || 1))"><button class="btn btn-outline-secondary" type="button" aria-label="Tăng số lượng" :disabled="quantity >= product.stockQuantity" @click="quantity++">+</button></div>
          </div>
          <div class="d-flex flex-wrap gap-2 mt-4"><button class="btn btn-accent btn-lg" :disabled="product.status !== 'ACTIVE' || Number(product.stockQuantity) <= 0" @click="addToCart(product, quantity)"><i class="bi bi-bag-plus me-2"></i>{{ product.status !== 'ACTIVE' ? 'Ngừng bán' : Number(product.stockQuantity) <= 0 ? 'Hết hàng' : 'Thêm vào giỏ hàng' }}</button><router-link to="/cart" class="btn btn-outline-primary btn-lg"><i class="bi bi-bag me-2"></i>Xem giỏ</router-link></div>
          <div id="warranty" class="mt-4 p-3 rounded-3 bg-light"><div class="fw-bold"><i class="bi bi-shield-check text-success me-2"></i>Bảo hành Dủ Phát 24 tháng</div><small class="text-secondary">Đổi trả trong 7 ngày · Hỗ trợ tận tâm · Giao hàng an toàn</small></div>
        </div>
      </div>
    </section>
    <section v-if="related.length" class="mt-5"><div class="eyebrow">Có thể bạn sẽ thích</div><h2 class="page-title h3 mb-4">Sản phẩm cùng danh mục</h2><div class="row g-4"><div v-for="item in related" :key="item.id" class="col-sm-6 col-lg-3"><ProductCard :product="item" /></div></div></section>
  </div>
</template>
