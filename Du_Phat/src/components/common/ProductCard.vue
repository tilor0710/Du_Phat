<script setup>
import { addToCart } from '../../config/store.js'
defineProps({ product: { type: Object, required: true } })
</script>

<template>
  <article class="card product-card h-100">
    <div class="product-image-wrap">
      <img :src="product.image" :alt="product.name" class="product-image" loading="lazy">
      <span class="product-tag" :class="{ 'discount-tag': product.discountPercent || product.compareAtPrice > product.price }">
        {{ product.discountPercent ? `-${product.discountPercent}%` : product.compareAtPrice > product.price ? 'Ưu đãi' : product.featured ? 'Nổi bật' : 'Gia dụng chất lượng' }}
      </span>
      <router-link class="quick-view" :to="`/product/${product.id}`" :aria-label="`Xem ${product.name}`"><i class="bi bi-eye"></i></router-link>
    </div>
    <div class="card-body d-flex flex-column">
      <div class="product-category">{{ product.category }}</div>
      <h3 class="product-title"><router-link :to="`/product/${product.id}`">{{ product.name }}</router-link></h3>
      <p class="product-description">{{ product.description }}</p>
      <div class="mt-auto d-flex justify-content-between align-items-center gap-2">
        <strong class="product-price">{{ Number(product.price || 0).toLocaleString('vi-VN') }} ₫</strong>
        <button class="btn btn-accent btn-sm" :disabled="product.status !== 'ACTIVE' || Number(product.stockQuantity) <= 0" @click="addToCart(product)"><i class="bi bi-bag-plus me-1"></i>{{ product.status !== 'ACTIVE' ? 'Ngừng bán' : Number(product.stockQuantity) <= 0 ? 'Hết hàng' : 'Thêm' }}</button>
      </div>
    </div>
  </article>
</template>
