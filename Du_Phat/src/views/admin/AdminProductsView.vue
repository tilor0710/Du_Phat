<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { PRODUCT_CATEGORIES, formatCurrency } from '../../config/constants.js'
import { notify } from '../../config/store.js'
import { getStockQuantity, validateProduct } from '../../config/productUtils.js'
import { createProductApi, deleteProductApi, fetchOrders, fetchProducts, updateProductApi } from '../../services/apiService.js'

const products = ref([])
const purchasedProductIds = ref(new Set())
const loading = ref(true)
const loadError = ref(false)
const saving = ref(false)
const deletingProductId = ref(null)
const showForm = ref(false)
const searchQuery = ref('')
const statusFilter = ref('ALL')
const categoryFilter = ref('')
const minPrice = ref('')
const maxPrice = ref('')
const sortDirection = ref('asc')
const page = ref(1)
const pageSize = 8
const formError = ref('')
const productNameInput = ref(null)
const previousFocus = ref(null)
const specificationRows = ref([])
const presetPrices = [99000, 129000, 159000, 189000, 229000, 279000, 320000, 329000, 389000, 459000, 529000, 629000, 729000, 829000, 850000, 949000, 1090000, 1250000, 1290000, 1490000, 1790000, 1890000, 2090000, 2690000]
const priceOptions = computed(() => [...new Set([...presetPrices, ...products.value.map((product) => Number(product.price)).filter(Number.isFinite)])].sort((a, b) => a - b))
const filteredProducts = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase('vi')
  const result = products.value.filter((product) => {
    const matchesQuery = !query || [product.name, product.id, product.category].some((value) => String(value || '').toLocaleLowerCase('vi').includes(query))
    const matchesStatus = statusFilter.value === 'ALL' || product.status === statusFilter.value
    const matchesCategory = !categoryFilter.value || product.category === categoryFilter.value
    const matchesMin = minPrice.value === '' || Number(product.price) >= Number(minPrice.value)
    const matchesMax = maxPrice.value === '' || Number(product.price) <= Number(maxPrice.value)
    return matchesQuery && matchesStatus && matchesCategory && matchesMin && matchesMax
  })
  result.sort((a, b) => sortDirection.value === 'desc'
    ? Number(b.price) - Number(a.price)
    : Number(a.price) - Number(b.price))
  return result
})
const pageCount = computed(() => Math.max(1, Math.ceil(filteredProducts.value.length / pageSize)))
const visibleProducts = computed(() => filteredProducts.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const form = reactive({ id: '', code: '', name: '', category: PRODUCT_CATEGORIES[0], price: presetPrices[0], stockQuantity: 0, image: '', description: '', status: 'ACTIVE', specifications: {}, features: [] })
watch([searchQuery, categoryFilter, statusFilter, minPrice, maxPrice, sortDirection], () => { page.value = 1 })

const addSpecification = () => specificationRows.value.push({ label: '', value: '' })
const removeSpecification = (index) => specificationRows.value.splice(index, 1)
const addFeature = () => form.features.push('')
const removeFeature = (index) => form.features.splice(index, 1)

const loadProducts = async () => {
  loading.value = true
  try {
    const [allProducts, orders] = await Promise.all([fetchProducts(), fetchOrders()])
    if (!Array.isArray(allProducts) || !Array.isArray(orders)) {
      throw new Error('Dữ liệu quản lý sản phẩm không hợp lệ.')
    }

    products.value = allProducts.sort((a, b) => Number(a.price) - Number(b.price))
    purchasedProductIds.value = new Set(orders.flatMap((order) => (order.items || []).map((item) => String(item.productId))))
    page.value = Math.min(page.value, pageCount.value)
    loadError.value = false
    return true
  } catch (error) {
    loadError.value = true
    notify(error.message || 'Không tải được dữ liệu quản lý sản phẩm.', 'danger')
    return false
  } finally {
    loading.value = false
  }
}
onMounted(loadProducts)

const showEditor = async () => {
  previousFocus.value = document.activeElement
  showForm.value = true
  await nextTick()
  productNameInput.value?.focus()
}
const openCreate = () => {
  formError.value = ''
  Object.assign(form, { id: '', code: '', name: '', category: PRODUCT_CATEGORIES[0], price: priceOptions.value[0] || presetPrices[0], stockQuantity: 0, image: '', description: '', status: 'ACTIVE', specifications: {}, features: [] })
  specificationRows.value = []
  showEditor()
}
const openEdit = (product) => {
  formError.value = ''
  const specifications = product.specifications || product.technicalSpecs || product.specs || {}
  specificationRows.value = Array.isArray(specifications)
    ? specifications.map((item, index) => ({
      label: String(item.label || item.name || `Thông số ${index + 1}`),
      value: String(item.value ?? item.content ?? '')
    }))
    : Object.entries(specifications).map(([label, value]) => ({
      label,
      value: Array.isArray(value) ? value.join(', ') : String(value ?? '')
    }))
  Object.assign(form, { id: '', code: '', name: '', category: PRODUCT_CATEGORIES[0], price: presetPrices[0], stockQuantity: 0, image: '', description: '', status: 'ACTIVE', specifications: {}, features: [] }, product, {
    code: String(product.code || product.id),
    price: Number(product.price),
    stockQuantity: getStockQuantity(product),
    specifications: {},
    features: Array.isArray(product.features) ? product.features.map(String) : []
  })
  showEditor()
}
const closeForm = async () => {
  if (saving.value) return
  showForm.value = false
  await nextTick()
  if (previousFocus.value?.isConnected) previousFocus.value.focus()
}
const saveProduct = async () => {
  if (saving.value || deletingProductId.value !== null) return
  formError.value = validateProduct(form, products.value, Boolean(form.id))
  if (formError.value) {
    notify(formError.value, 'warning')
    return
  }
  saving.value = true
  try {
    const code = String(form.code).trim()
    const specifications = Object.fromEntries(specificationRows.value
      .map(({ label, value }) => [String(label).trim(), String(value).trim()])
      .filter(([label, value]) => label && value))
    const features = form.features.map((feature) => String(feature).trim()).filter(Boolean)
    const payload = { ...form, code, id: form.id || code, price: Number(form.price), stockQuantity: Number(form.stockQuantity), specifications, features }
    if (form.id) {
      await updateProductApi(form.id, payload)
    } else {
      const product = { ...payload, id: `p${Date.now()}` }
      await createProductApi(product)
    }
    showForm.value = false
    await nextTick()
    if (previousFocus.value?.isConnected) previousFocus.value.focus()
    const refreshed = await loadProducts()
    notify(
      refreshed ? 'Đã lưu sản phẩm.' : 'Đã lưu sản phẩm nhưng chưa thể tải lại danh sách.',
      refreshed ? 'success' : 'warning'
    )
  } catch (error) {
    const message = error.message || 'Không thể lưu sản phẩm. Vui lòng kiểm tra dữ liệu.'
    notify(message, /đã tồn tại|đã có/i.test(message) ? 'warning' : 'danger')
  } finally {
    saving.value = false
  }
}
const deleteProduct = async (product) => {
  if (saving.value || deletingProductId.value !== null) return
  if (!window.confirm(`Bạn có chắc muốn xoá sản phẩm "${product.name}"?`)) return
  const productId = String(product.id)
  deletingProductId.value = productId
  try {
    await deleteProductApi(productId)
    const refreshed = await loadProducts()
    notify(
      refreshed ? 'Đã xoá sản phẩm.' : 'Đã xoá sản phẩm nhưng chưa thể tải lại danh sách.',
      refreshed ? 'success' : 'warning'
    )
  } catch (error) {
    const message = error.message || 'Không thể xoá sản phẩm.'
    if (/đơn hàng|xuất hiện/i.test(message)) {
      purchasedProductIds.value = new Set([...purchasedProductIds.value, productId])
      notify(`${message} Hãy chuyển trạng thái sang INACTIVE thay vì xoá.`, 'warning')
    } else {
      notify(message, 'danger')
    }
  } finally {
    deletingProductId.value = null
  }
}
</script>

<template>
  <section>
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div><div class="eyebrow">Khu vực quản trị</div><h1 class="page-title h2 mb-0">Quản lý sản phẩm</h1><p class="text-secondary mb-0 mt-2">{{ products.length }} sản phẩm · {{ products.filter((product) => product.status === 'ACTIVE').length }} đang bán</p></div>
      <button class="btn btn-accent" :disabled="loading || saving || deletingProductId !== null" @click="openCreate"><i class="bi bi-plus-lg me-2"></i>Thêm sản phẩm</button>
    </div>
    <div class="surface-card p-3 p-md-4">
      <div v-if="loading" class="text-center p-5"><div class="spinner-border text-primary"></div><p class="text-secondary mt-3 mb-0">Đang tải dữ liệu...</p></div>
      <div v-else>
        <div class="row g-2 mb-3">
          <div class="col-md"><label class="visually-hidden" for="product-search">Tìm sản phẩm</label><div class="input-group"><span class="input-group-text bg-white"><i class="bi bi-search"></i></span><input id="product-search" v-model="searchQuery" class="form-control" placeholder="Tìm theo tên, mã hoặc danh mục"></div></div>
          <div class="col-md-3"><label class="visually-hidden" for="product-category-filter">Lọc danh mục</label><select id="product-category-filter" v-model="categoryFilter" class="form-select"><option value="">Tất cả danh mục</option><option v-for="category in PRODUCT_CATEGORIES" :key="category" :value="category">{{ category }}</option></select></div>
          <div class="col-md-2"><label class="visually-hidden" for="product-status-filter">Lọc trạng thái</label><select id="product-status-filter" v-model="statusFilter" class="form-select"><option value="ALL">Tất cả trạng thái</option><option value="ACTIVE">Đang bán</option><option value="INACTIVE">Ngừng bán</option></select></div>
        </div>
        <div class="row g-2 mb-3">
          <div class="col-6 col-md-3"><label for="product-min-price" class="form-label small">Giá từ</label><input id="product-min-price" v-model.number="minPrice" type="number" min="0" class="form-control"></div>
          <div class="col-6 col-md-3"><label for="product-max-price" class="form-label small">Giá đến</label><input id="product-max-price" v-model.number="maxPrice" type="number" min="0" class="form-control"></div>
          <div class="col-md-3"><label for="product-sort" class="form-label small">Sắp xếp giá</label><select id="product-sort" v-model="sortDirection" class="form-select"><option value="asc">Tăng dần</option><option value="desc">Giảm dần</option></select></div>
          <div class="col-md-3 d-flex align-items-end"><button type="button" class="btn btn-outline-secondary w-100 mb-0" @click="searchQuery = ''; categoryFilter = ''; statusFilter = 'ALL'; minPrice = ''; maxPrice = ''; sortDirection = 'asc'">Xoá bộ lọc</button></div>
        </div>
        <div class="table-responsive"><table class="table align-middle mb-0"><thead><tr><th>Sản phẩm</th><th>Danh mục</th><th>Giá</th><th>Tồn kho</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
        <tr v-for="product in visibleProducts" :key="product.id">
          <td><div class="d-flex align-items-center gap-3"><img :src="product.image" :alt="product.name" class="rounded-3" style="width:54px;height:54px;object-fit:cover"><div><div class="fw-semibold">{{ product.name }}</div><small class="text-secondary">#{{ product.id }}</small></div></div></td>
          <td>{{ product.category }}</td><td class="fw-bold text-warning">{{ formatCurrency(product.price) }}</td><td :class="{ 'text-danger fw-bold': getStockQuantity(product) === 0 }">{{ getStockQuantity(product) }}</td>
          <td><span class="badge" :class="product.status === 'ACTIVE' ? 'text-bg-success' : 'text-bg-secondary'">{{ product.status }}</span></td>
          <td class="text-nowrap"><button class="btn btn-sm btn-outline-primary me-2" :disabled="saving || deletingProductId !== null" @click="openEdit(product)"><i class="bi bi-pencil me-1"></i>Sửa</button><button class="btn btn-sm btn-outline-danger" :disabled="purchasedProductIds.has(String(product.id)) || saving || deletingProductId !== null" :title="purchasedProductIds.has(String(product.id)) ? 'Đã có trong đơn hàng; chuyển sang INACTIVE' : 'Xoá sản phẩm'" @click="deleteProduct(product)"><span v-if="deletingProductId === String(product.id)" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span><i v-else class="bi bi-trash me-1"></i>{{ deletingProductId === String(product.id) ? 'Đang xoá...' : 'Xoá' }}</button><small v-if="purchasedProductIds.has(String(product.id))" class="d-block text-secondary mt-1">Đã bán · chỉ chuyển INACTIVE</small></td>
        </tr>
        <tr v-if="!filteredProducts.length"><td colspan="6" class="text-center text-secondary p-4">{{ loadError && !products.length ? 'Không tải được danh sách sản phẩm. Hãy thử tải lại trang.' : products.length ? 'Không tìm thấy sản phẩm phù hợp.' : 'Chưa có sản phẩm nào.' }}</td></tr>
        </tbody></table></div>
        <nav v-if="pageCount > 1" class="mt-3 d-flex justify-content-center" aria-label="Phân trang sản phẩm quản trị"><ul class="pagination mb-0"><li class="page-item" :class="{ disabled: page === 1 }"><button class="page-link" :disabled="page === 1" @click="page--">Trước</button></li><li v-for="number in pageCount" :key="number" class="page-item" :class="{ active: page === number }"><button class="page-link" @click="page = number">{{ number }}</button></li><li class="page-item" :class="{ disabled: page === pageCount }"><button class="page-link" :disabled="page === pageCount" @click="page++">Sau</button></li></ul></nav>
      </div>
    </div>
    <div v-if="showForm" class="admin-modal-backdrop" @click.self="closeForm">
      <form class="admin-product-modal" role="dialog" aria-modal="true" aria-labelledby="product-editor-title" @submit.prevent="saveProduct" @keydown.esc.stop.prevent="closeForm">
        <header class="admin-product-modal__header"><div><div class="eyebrow">{{ form.id ? 'Chỉnh sửa thông tin' : 'Tạo mặt hàng mới' }}</div><h2 id="product-editor-title" class="page-title h4 mb-0">{{ form.id ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm' }}</h2></div><button type="button" class="btn-close" aria-label="Đóng" :disabled="saving" @click="closeForm"></button></header>
        <div class="admin-product-modal__body">
          <div class="row g-3">
            <div class="col-md-3"><label for="product-code" class="form-label">Mã sản phẩm</label><input id="product-code" v-model.trim="form.code" class="form-control" :disabled="Boolean(form.id)" maxlength="50" required></div>
            <div class="col-md-5"><label for="product-name" class="form-label">Tên sản phẩm</label><input id="product-name" ref="productNameInput" v-model.trim="form.name" class="form-control" maxlength="120" required></div>
            <div class="col-md-4"><label for="product-category" class="form-label">Danh mục</label><select id="product-category" v-model="form.category" class="form-select"><option v-for="category in PRODUCT_CATEGORIES" :key="category">{{ category }}</option></select></div>
            <div class="col-md-4"><label for="product-price" class="form-label">Giá bán</label><input id="product-price" v-model.number="form.price" class="form-control" type="number" min="1" step="1" required></div>
            <div class="col-md-4"><label for="product-stock" class="form-label">Số lượng tồn kho</label><input id="product-stock" v-model.number="form.stockQuantity" class="form-control" type="number" min="0" step="1" required></div>
            <div class="col-md-4"><label for="product-status" class="form-label">Trạng thái</label><select id="product-status" v-model="form.status" class="form-select"><option value="ACTIVE">Đang bán</option><option value="INACTIVE">Ngừng bán</option></select></div>
            <div class="col-12"><label for="product-image" class="form-label">URL hình ảnh</label><input id="product-image" v-model.trim="form.image" class="form-control" type="url" maxlength="2048" required></div>
            <div class="col-12"><label for="product-description" class="form-label">Mô tả</label><textarea id="product-description" v-model.trim="form.description" class="form-control" rows="4" maxlength="1000"></textarea></div>
            <div class="col-12"><hr class="my-1"><h3 class="h6 mb-0">Thông số kỹ thuật</h3></div>
            <div v-for="(specification, index) in specificationRows" :key="index" class="col-12">
              <div class="row g-2 align-items-center">
                <div class="col-5"><label :for="`product-specification-label-${index}`" class="visually-hidden">Tên thông số</label><input :id="`product-specification-label-${index}`" v-model.trim="specification.label" class="form-control" placeholder="Tên thông số"></div>
                <div class="col-5"><label :for="`product-specification-value-${index}`" class="visually-hidden">Giá trị</label><input :id="`product-specification-value-${index}`" v-model.trim="specification.value" class="form-control" placeholder="Giá trị"></div>
                <div class="col-2"><button type="button" class="btn btn-outline-danger w-100" :aria-label="`Xoá thông số ${index + 1}`" @click="removeSpecification(index)"><i class="bi bi-trash"></i></button></div>
              </div>
            </div>
            <div class="col-12"><button type="button" class="btn btn-sm btn-outline-primary" @click="addSpecification"><i class="bi bi-plus-lg me-1"></i>Thêm thông số</button></div>
            <div class="col-12"><hr class="my-1"><h3 class="h6 mb-0">Điểm nổi bật</h3></div>
            <div v-for="(feature, index) in form.features" :key="index" class="col-12">
              <div class="input-group">
                <label :for="`product-feature-${index}`" class="visually-hidden">Điểm nổi bật {{ index + 1 }}</label>
                <input :id="`product-feature-${index}`" v-model.trim="form.features[index]" class="form-control" placeholder="Nhập điểm nổi bật">
                <button type="button" class="btn btn-outline-danger" :aria-label="`Xoá điểm nổi bật ${index + 1}`" @click="removeFeature(index)"><i class="bi bi-trash"></i></button>
              </div>
            </div>
            <div class="col-12"><button type="button" class="btn btn-sm btn-outline-primary" @click="addFeature"><i class="bi bi-plus-lg me-1"></i>Thêm điểm nổi bật</button></div>
          </div>
        </div>
        <footer class="admin-product-modal__footer"><button class="btn btn-accent" :disabled="saving"><span v-if="saving" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>{{ saving ? 'Đang lưu...' : 'Lưu sản phẩm' }}</button><button class="btn btn-outline-secondary" type="button" :disabled="saving" @click="closeForm">Huỷ</button></footer>
      </form>
    </div>
  </section>
</template>
