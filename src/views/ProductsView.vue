<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { API_URL, requestJson } from '../config/constants.js'
import { notify } from '../config/store.js'
import ProductCard from '../components/common/ProductCard.vue'

const route = useRoute()
const products = ref([])
const loading = ref(true)
const keyword = ref(String(route.query.q || ''))
const category = ref(String(route.query.category || ''))
const minPrice = ref('')
const maxPrice = ref('')
const sort = ref('asc')
const page = ref(1)
const pageSize = 8

watch(() => route.query, (query) => {
  keyword.value = String(query.q || '')
  category.value = String(query.category || '')
})
watch([keyword, category, minPrice, maxPrice, sort], () => {
  page.value = 1
})

const filteredProducts = computed(() => {
  const search = keyword.value.trim().toLocaleLowerCase('vi')
  const result = products.value.filter((product) =>
    (!category.value || product.category === category.value) &&
    (!search || `${product.name} ${product.description || ''} ${product.category}`.toLocaleLowerCase('vi').includes(search)) &&
    (!minPrice.value || Number(product.price) >= Number(minPrice.value)) &&
    (!maxPrice.value || Number(product.price) <= Number(maxPrice.value))
  )
  if (sort.value === 'asc') result.sort((a, b) => Number(a.price) - Number(b.price))
  if (sort.value === 'desc') result.sort((a, b) => Number(b.price) - Number(a.price))
  return result
})
const categoryOptions = computed(() => [...new Set(products.value.map((product) => product.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')))
const pageCount = computed(() => Math.max(1, Math.ceil(filteredProducts.value.length / pageSize)))
const visibleProducts = computed(() => {
  const start = (page.value - 1) * pageSize
  return filteredProducts.value.slice(start, start + pageSize)
})
const pageNumbers = computed(() => {
  let start = Math.max(1, page.value - 2)
  let end = Math.min(pageCount.value, start + 4)
  start = Math.max(1, end - 4)
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
})

onMounted(async () => {
  try {
    products.value = await requestJson(`${API_URL}/products?status=ACTIVE`)
  } catch (error) {
    notify('Không tải được sản phẩm. Vui lòng thử lại.', 'danger')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section>
    <div class="mb-4"><div class="eyebrow">Bộ sưu tập Dủ Phát</div><h1 class="page-title">Sản phẩm gia dụng</h1><p class="text-secondary">Tìm những món đồ hữu ích cho căn bếp và tổ ấm của bạn.</p></div>
    <div class="surface-card p-3 p-lg-4 mb-4">
      <div class="row g-3 align-items-end">
        <div class="col-md-5"><label class="form-label fw-semibold">Tìm kiếm</label><div class="input-group"><span class="input-group-text bg-white"><i class="bi bi-search"></i></span><input v-model="keyword" class="form-control" placeholder="Tên hoặc mô tả sản phẩm"></div></div>
        <div class="col-md-3"><label class="form-label fw-semibold">Danh mục</label><select v-model="category" class="form-select"><option value="">Tất cả danh mục</option><option v-for="item in categoryOptions" :key="item" :value="item">{{ item }}</option></select></div>
        <div class="col-md-2"><label class="form-label fw-semibold">Giá từ</label><input v-model.number="minPrice" type="number" min="0" class="form-control" placeholder="Tối thiểu"></div>
        <div class="col-md-2"><label class="form-label fw-semibold">Đến giá</label><input v-model.number="maxPrice" type="number" min="0" class="form-control" placeholder="Tối đa"></div>
        <div class="col-md-2"><label class="form-label fw-semibold">Sắp xếp giá</label><select v-model="sort" class="form-select"><option value="">Mặc định</option><option value="asc">Thấp đến cao</option><option value="desc">Cao đến thấp</option></select></div>
      </div>
    </div>
    <div class="d-flex justify-content-between align-items-center mb-3"><span class="text-secondary">{{ filteredProducts.length }} sản phẩm</span><button class="btn btn-link text-decoration-none" @click="keyword = ''; category = ''; minPrice = ''; maxPrice = ''; sort = ''">Xoá bộ lọc</button></div>
    <div v-if="loading" class="row g-4"><div v-for="n in 4" :key="n" class="col-sm-6 col-lg-3"><div class="surface-card p-3 placeholder-glow"><div class="placeholder col-12 rounded-3 mb-3" style="height:190px"></div><span class="placeholder col-8"></span><span class="placeholder col-5 mt-3"></span></div></div></div>
    <div v-else-if="filteredProducts.length" class="row g-4"><div v-for="product in visibleProducts" :key="product.id" class="col-sm-6 col-lg-3"><ProductCard :product="product" /></div></div>
    <div v-else class="surface-card text-center p-5"><i class="bi bi-search fs-2 text-secondary"></i><h5 class="mt-3">Không tìm thấy sản phẩm</h5><p class="text-secondary mb-0">Thử thay đổi từ khoá hoặc bộ lọc.</p></div>
    <nav v-if="!loading && pageCount > 1" class="mt-4 d-flex justify-content-center" aria-label="Phân trang sản phẩm">
      <ul class="pagination mb-0">
        <li class="page-item" :class="{ disabled: page === 1 }"><button class="page-link" :disabled="page === 1" aria-label="Trang trước" @click="page--"><i class="bi bi-chevron-left"></i></button></li>
        <li v-for="number in pageNumbers" :key="number" class="page-item" :class="{ active: page === number }"><button class="page-link" :aria-current="page === number ? 'page' : undefined" @click="page = number">{{ number }}</button></li>
        <li class="page-item" :class="{ disabled: page === pageCount }"><button class="page-link" :disabled="page === pageCount" aria-label="Trang sau" @click="page++"><i class="bi bi-chevron-right"></i></button></li>
      </ul>
    </nav>
  </section>
</template>
