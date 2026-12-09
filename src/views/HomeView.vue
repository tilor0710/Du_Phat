<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Carousel } from 'bootstrap'
import { API_URL, requestJson } from '../config/constants.js'
import { notify } from '../config/store.js'
import ProductCard from '../components/common/ProductCard.vue'

const products = ref([])
const loading = ref(true)
const heroCarouselEl = ref(null)
let heroCarousel
let carouselIsSliding = false
let disposeCarouselAfterSlide = false
const slides = [
  {
    eyebrow: 'Chăm chút tổ ấm mỗi ngày',
    title: 'Tiện nghi hơn,',
    subtitle: 'ấm áp hơn.',
    description: 'Khám phá giải pháp gia dụng bền đẹp, hữu ích và phù hợp với mọi gia đình Việt.',
    image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1800&q=85'
  },
  {
    eyebrow: 'Bữa cơm nhà thêm trọn vẹn',
    title: 'Nâng niu từng',
    subtitle: 'bữa cơm nhà.',
    description: 'Chọn thiết bị nhà bếp tiện dụng để mỗi ngày bên gia đình thêm nhiều niềm vui.',
    image: 'https://images.unsplash.com/photo-1556912172-45b7abe8b7e1?auto=format&fit=crop&w=1800&q=85'
  },
  {
    eyebrow: 'Chất lượng Dủ Phát',
    title: 'An tâm chọn lựa,',
    subtitle: 'vững bền dài lâu.',
    description: 'Bảo hành 24 tháng, đổi trả thuận tiện và đội ngũ luôn sẵn sàng hỗ trợ.',
    image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85'
  }
]
const categories = [
  { title: 'Thiết bị nhà bếp', icon: 'bi-thermometer-sun', text: 'Thiết bị tiện nghi cho căn bếp' },
  { title: 'Dụng cụ nấu nướng', icon: 'bi-fire', text: 'Bền đẹp trong từng bữa ăn' },
  { title: 'Đồ điện gia dụng', icon: 'bi-plug', text: 'Nhẹ nhàng việc nhà mỗi ngày' },
  { title: 'Đồ dùng bàn ăn', icon: 'bi-cup-hot', text: 'Gọn gàng cho mỗi bữa cơm' },
  { title: 'Dụng cụ vệ sinh', icon: 'bi-stars', text: 'Chăm sóc không gian sống' },
  { title: 'Thiết bị lọc nước', icon: 'bi-droplet-half', text: 'Tiện nghi cho sinh hoạt hằng ngày' }
]

onMounted(async () => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  heroCarousel = new Carousel(heroCarouselEl.value, {
    interval: reducedMotion ? false : 6000,
    pause: false,
    ride: reducedMotion ? false : 'carousel',
    wrap: true
  })
  heroCarouselEl.value.addEventListener('slide.bs.carousel', () => {
    carouselIsSliding = true
  })
  heroCarouselEl.value.addEventListener('slid.bs.carousel', () => {
    carouselIsSliding = false
    if (disposeCarouselAfterSlide) heroCarousel?.dispose()
  })
  if (!reducedMotion) heroCarousel.cycle()

  try {
    products.value = await requestJson(`${API_URL}/products?status=ACTIVE`)
  } catch (error) {
    notify('Không tải được danh sách sản phẩm. Vui lòng thử lại.', 'danger')
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  heroCarousel?.pause()
  if (carouselIsSliding) {
    disposeCarouselAfterSlide = true
    return
  }
  heroCarousel?.dispose()
  heroCarousel = null
})
</script>

<template>
  <div>
    <section
      id="homeHeroCarousel"
      ref="heroCarouselEl"
      class="carousel slide carousel-fade home-carousel mb-5"
      aria-label="Khám phá Gia Dụng Dủ Phát"
    >
      <div class="carousel-indicators">
        <button v-for="(slide, index) in slides" :key="slide.title" type="button" data-bs-target="#homeHeroCarousel" :data-bs-slide-to="index" :class="{ active: index === 0 }" :aria-current="index === 0 ? 'true' : undefined" :aria-label="`Chuyển đến banner ${index + 1}`"></button>
      </div>
      <div class="carousel-inner rounded-4">
        <div v-for="(slide, index) in slides" :key="slide.title" class="carousel-item" :class="{ active: index === 0 }">
          <section class="hero-panel home-hero" :style="{ backgroundImage: `linear-gradient(110deg, #142a46f5 2%, #1e3a5fcc 56%, #1e3a5f40), url('${slide.image}')` }">
            <div class="hero-copy">
              <span class="eyebrow text-warning">{{ slide.eyebrow }}</span>
              <h1 class="mt-3">{{ slide.title }}<br>{{ slide.subtitle }}</h1>
              <p class="fs-5 mt-3">{{ slide.description }}</p>
              <router-link to="/products" class="btn btn-accent btn-lg mt-2">Khám phá sản phẩm <i class="bi bi-arrow-right ms-2"></i></router-link>
            </div>
          </section>
        </div>
      </div>
      <button class="carousel-control-prev" type="button" data-bs-target="#homeHeroCarousel" data-bs-slide="prev" aria-label="Banner trước"><span class="carousel-control-prev-icon" aria-hidden="true"></span></button>
      <button class="carousel-control-next" type="button" data-bs-target="#homeHeroCarousel" data-bs-slide="next" aria-label="Banner tiếp theo"><span class="carousel-control-next-icon" aria-hidden="true"></span></button>
    </section>

    <section class="row g-3 mb-5">
      <div class="col-md-4" v-for="promise in [
        { icon: 'bi-shield-check', title: 'Bảo hành 24 tháng', desc: 'An tâm sử dụng, hỗ trợ tận tình' },
        { icon: 'bi-arrow-repeat', title: 'Đổi trả trong 7 ngày', desc: 'Mua sắm dễ dàng, không lo lắng' },
        { icon: 'bi-truck', title: 'Freeship nội ô', desc: 'Giao hàng nhanh tại Cần Thơ' }
      ]" :key="promise.title">
        <div class="promise-card d-flex align-items-center gap-3">
          <i class="bi promise-icon" :class="promise.icon"></i>
          <div><h6 class="fw-bold mb-1">{{ promise.title }}</h6><small class="text-secondary">{{ promise.desc }}</small></div>
        </div>
      </div>
    </section>

    <section class="mb-5">
      <div class="d-flex justify-content-between align-items-end mb-3">
        <div><div class="eyebrow">Mua sắm theo nhu cầu</div><h2 class="page-title h3 mb-0">Danh mục nổi bật</h2></div>
        <router-link to="/products" class="text-decoration-none fw-semibold">Xem tất cả <i class="bi bi-arrow-right"></i></router-link>
      </div>
      <div class="row g-3">
        <div class="col-md-4" v-for="category in categories" :key="category.title">
          <router-link class="category-tile surface-card d-flex align-items-center gap-3 p-4 text-decoration-none h-100" :to="{ path: '/products', query: { category: category.title } }">
            <i class="bi fs-2 text-warning" :class="category.icon"></i>
            <div><h5 class="fw-bold text-primary mb-1">{{ category.title }}</h5><small class="text-secondary">{{ category.text }}</small></div>
            <i class="bi bi-arrow-up-right ms-auto text-secondary"></i>
          </router-link>
        </div>
      </div>
    </section>

    <section class="mb-5">
      <div class="d-flex justify-content-between align-items-end mb-3">
        <div><div class="eyebrow">Được tuyển chọn cho bạn</div><h2 class="page-title h3 mb-0">Sản phẩm gia dụng</h2></div>
        <router-link to="/products" class="text-decoration-none fw-semibold">Xem tất cả <i class="bi bi-arrow-right"></i></router-link>
      </div>
      <div v-if="loading" class="row g-4">
        <div v-for="n in 4" :key="n" class="col-sm-6 col-lg-3"><div class="surface-card p-3 placeholder-glow"><div class="placeholder col-12 rounded-3 mb-3" style="height:190px"></div><span class="placeholder col-7"></span><span class="placeholder col-5 mt-3"></span></div></div>
      </div>
      <div v-else-if="products.length" class="row g-4">
        <div v-for="product in products.slice(0, 8)" :key="product.id" class="col-sm-6 col-lg-3"><ProductCard :product="product" /></div>
      </div>
      <div v-else class="surface-card text-center p-5 text-secondary">Hiện chưa có sản phẩm đang bán.</div>
    </section>

    <section class="surface-card p-4 p-md-5 d-md-flex align-items-center justify-content-between gap-4">
      <div><div class="eyebrow">Gia Dụng Dủ Phát</div><h2 class="page-title">Chọn điều tốt lành cho ngôi nhà</h2><p class="text-secondary mb-md-0">Chúng tôi tin những sản phẩm tốt sẽ làm mỗi khoảnh khắc thường ngày trở nên trọn vẹn.</p></div>
      <router-link to="/about" class="btn btn-outline-primary mt-3 mt-md-0">Câu chuyện thương hiệu <i class="bi bi-arrow-right ms-2"></i></router-link>
    </section>
  </div>
</template>
