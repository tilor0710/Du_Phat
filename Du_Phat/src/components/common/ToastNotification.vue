<script setup>
import { globalState, dismissToast } from '../../config/store.js'
</script>

<template>
  <div class="toast-stack" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="toast">
      <div v-for="toast in globalState.toasts" :key="toast.id" class="toast show border-0 shadow" role="status">
        <div class="d-flex align-items-center p-3" :class="`toast-${toast.type}`">
          <i class="bi me-2" :class="toast.type === 'danger' ? 'bi-exclamation-circle-fill' : toast.type === 'warning' ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill'"></i>
          <div class="flex-grow-1">{{ toast.message }}</div>
          <button type="button" class="btn-close ms-3" aria-label="Đóng" @click="dismissToast(toast.id)"></button>
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>
