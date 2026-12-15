<script setup>
import AppHeader from './components/layout/AppHeader.vue'
import AppFooter from './components/layout/AppFooter.vue'
import ToastNotification from './components/common/ToastNotification.vue'
</script>

<template>
  <div class="app-shell">
    <AppHeader />
    <main class="page-content">
      <router-view v-slot="{ Component, route }">
        <Transition name="dp-fade" mode="out-in">
          <component :is="Component" :key="route.fullPath" />
        </Transition>
      </router-view>
    </main>
    <AppFooter />
    <ToastNotification />
  </div>
</template>
