<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  ORDER_STATUS,
  CookieHelper,
  formatCurrency,
} from "../config/constants.js";
import { globalState, notify } from "../config/store.js";
import {
  canCancelUserOrder,
  canCompleteUserOrder,
  filterOrdersForUser,
  normalizeUserId,
} from "../config/orderUtils.js";
import {
  cancelOrderApi,
  completeOrderApi,
  fetchOrders,
} from "../services/apiService.js";

const orders = ref([]);
const loading = ref(true);
const loadError = ref(false);
const selectedOrder = ref(null);
const busyOrderId = ref(null);
const statusSteps = [0, 1, 2, 3, 4];
let loadRequestId = 0;

const loadOrders = async () => {
  const requestId = ++loadRequestId;
  const userId = normalizeUserId(
    CookieHelper.get("userId") || globalState.currentUser?.id,
  );
  if (!userId) {
    orders.value = [];
    selectedOrder.value = null;
    loadError.value = false;
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const data = await fetchOrders(userId);
    if (!Array.isArray(data)) throw new Error("Dữ liệu đơn hàng không hợp lệ.");
    if (requestId !== loadRequestId) return;

    const userOrders = filterOrdersForUser(data, userId).reverse();
    orders.value = userOrders;
    if (selectedOrder.value) {
      selectedOrder.value =
        userOrders.find(
          (order) => String(order.id) === String(selectedOrder.value.id),
        ) || null;
    }
    loadError.value = false;
  } catch (error) {
    if (requestId === loadRequestId) {
      loadError.value = true;
      notify(error.message || "Không tải được đơn hàng của bạn.", "danger");
    }
  } finally {
    if (requestId === loadRequestId) loading.value = false;
  }
};

const handleKeydown = (event) => {
  if (event.key === "Escape") selectedOrder.value = null;
};
onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  void loadOrders();
});
onBeforeUnmount(() => window.removeEventListener("keydown", handleKeydown));
watch(
  () => globalState.currentUser?.id,
  () => void loadOrders(),
);

const patchStatus = async (order, status) => {
  const userId = normalizeUserId(CookieHelper.get("userId"));
  if (
    (status === -1 && !canCancelUserOrder(order, userId)) ||
    (status === 4 && !canCompleteUserOrder(order, userId))
  )
    return;
  if (status !== -1 && status !== 4) return;
  const orderId = String(order.id);
  if (busyOrderId.value !== null) return;
  if (status === -1 && !window.confirm("Bạn có chắc muốn huỷ đơn hàng này?"))
    return;
  busyOrderId.value = orderId;
  try {
    const updated =
      status === -1
        ? await cancelOrderApi(orderId, userId)
        : await completeOrderApi(orderId, userId);
    Object.assign(order, updated);
    if (String(selectedOrder.value?.id) === orderId)
      Object.assign(selectedOrder.value, updated);
    await loadOrders();
    notify(
      status === -1
        ? "Đơn hàng đã được huỷ."
        : "Đã xác nhận nhận hàng. Cảm ơn bạn!",
    );
  } catch (error) {
    if (error.status === 409) {
      notify(
        "Trạng thái đơn hàng đã thay đổi. Vui lòng tải lại danh sách.",
        "warning",
      );
      await loadOrders();
    } else {
      notify(
        error.message || "Không thể cập nhật đơn hàng. Vui lòng thử lại.",
        "danger",
      );
    }
  } finally {
    if (busyOrderId.value === orderId) busyOrderId.value = null;
  }
};
</script>

<template>
  <section>
    <div class="eyebrow">Tài khoản của bạn</div>
    <h1 class="page-title mb-4">Đơn hàng của tôi</h1>
    <div v-if="loading && !orders.length" class="surface-card p-5 text-center">
      <div class="spinner-border text-primary"></div>
      <p class="mt-3 mb-0 text-secondary">Đang tải đơn hàng...</p>
    </div>
    <div
      v-else-if="loadError && !orders.length"
      class="surface-card p-5 text-center"
    >
      <p class="text-secondary mb-3">Không thể tải đơn hàng lúc này.</p>
      <button class="btn btn-outline-primary" @click="loadOrders">
        Thử lại
      </button>
    </div>
    <div v-else-if="!orders.length" class="surface-card p-5 text-center">
      <i class="bi bi-receipt fs-1 text-secondary"></i>
      <h4 class="page-title mt-3">Chưa có đơn hàng</h4>
      <router-link to="/products" class="btn btn-accent mt-2"
        >Bắt đầu mua sắm</router-link
      >
    </div>
    <div
      v-if="loading && orders.length"
      class="small text-secondary mb-3"
      role="status"
    >
      <span class="spinner-border spinner-border-sm me-2"></span>Đang cập nhật
      đơn hàng...
    </div>
    <article
      v-for="order in orders"
      :key="order.id"
      class="surface-card p-3 p-md-4 mb-3"
    >
      <div
        class="d-flex flex-wrap justify-content-between align-items-center gap-2 border-bottom pb-3"
      >
        <div>
          <strong class="text-primary">Đơn hàng #{{ order.id }}</strong>
          <div class="small text-secondary mt-1">{{ order.createdAt }}</div>
        </div>
        <span
          class="badge rounded-pill px-3 py-2"
          :class="ORDER_STATUS[order.status]?.badge"
          >{{ ORDER_STATUS[order.status]?.text || "Không xác định" }}</span
        >
      </div>
      <div class="py-3">
        <div
          v-for="item in order.items"
          :key="item.productId"
          class="d-flex justify-content-between gap-3 py-1"
        >
          <span
            >{{ item.name }}
            <span class="text-secondary">× {{ item.quantity }}</span></span
          ><span class="text-nowrap">{{
            formatCurrency(item.price * item.quantity)
          }}</span>
        </div>
      </div>
      <div
        class="d-flex flex-wrap justify-content-between align-items-center border-top pt-3 gap-3"
      >
        <strong
          >Tổng thanh toán:
          <span class="text-warning">{{
            formatCurrency(order.totalAmount)
          }}</span></strong
        >
        <div class="d-flex gap-2">
          <button
            class="btn btn-outline-primary btn-sm"
            @click="selectedOrder = order"
          >
            Chi tiết</button
          ><button
            v-if="canCancelUserOrder(order, CookieHelper.get('userId'))"
            class="btn btn-outline-danger btn-sm"
            :disabled="busyOrderId !== null"
            @click="patchStatus(order, -1)"
          >
            Huỷ đơn</button
          ><button
            v-if="canCompleteUserOrder(order, CookieHelper.get('userId'))"
            class="btn btn-success btn-sm"
            :disabled="busyOrderId !== null"
            @click="patchStatus(order, 4)"
          >
            Đã nhận hàng
          </button>
        </div>
      </div>
    </article>
    <div
      v-if="selectedOrder"
      class="dp-modal-backdrop"
      @click.self="selectedOrder = null"
    >
      <section
        class="dp-order-dialog surface-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-dialog-title"
      >
        <header
          class="d-flex justify-content-between align-items-start gap-3 border-bottom pb-3"
        >
          <div>
            <div class="eyebrow">Chi tiết đơn hàng</div>
            <h2 id="order-dialog-title" class="page-title h4 mb-1">
              #{{ selectedOrder.id }}
            </h2>
            <small class="text-secondary">{{ selectedOrder.createdAt }}</small>
          </div>
          <button
            type="button"
            class="btn-close"
            aria-label="Đóng chi tiết"
            @click="selectedOrder = null"
          ></button>
        </header>
        <div
          class="d-flex justify-content-between align-items-center gap-2 mt-3"
        >
          <span class="text-secondary">Trạng thái</span>
          <span
            class="badge rounded-pill px-3 py-2"
            :class="ORDER_STATUS[selectedOrder.status]?.badge"
            >{{
              ORDER_STATUS[selectedOrder.status]?.text || "Không xác định"
            }}</span
          >
        </div>
        <div
          v-if="selectedOrder.status === -1"
          class="alert alert-danger mt-3 mb-0"
        >
          Đơn hàng này đã bị huỷ.
        </div>
        <div v-else class="order-progress my-4">
          <div class="progress-track">
            <span
              class="progress-fill"
              :style="{ width: `${selectedOrder.status * 25}%` }"
            ></span>
          </div>
          <div
            v-for="(step, index) in statusSteps"
            :key="step"
            class="progress-step"
            :class="{
              complete: selectedOrder.status >= step,
              current: selectedOrder.status === step,
            }"
          >
            <div class="progress-dot">
              <i v-if="selectedOrder.status > step" class="bi bi-check"></i
              ><span v-else>{{ index + 1 }}</span>
            </div>
            <small>{{ ORDER_STATUS[step].text }}</small>
          </div>
        </div>
        <h3 class="page-title h6 mt-4">Sản phẩm đã đặt</h3>
        <div
          v-for="item in selectedOrder.items || []"
          :key="item.productId"
          class="d-flex justify-content-between gap-3 border-bottom py-2"
        >
          <span
            >{{ item.name }}
            <small class="text-secondary">× {{ item.quantity }}</small></span
          ><strong class="text-nowrap">{{
            formatCurrency(item.price * item.quantity)
          }}</strong>
        </div>
        <div class="row g-3 mt-2">
          <div class="col-md-7">
            <h3 class="page-title h6">Thông tin nhận hàng</h3>
            <div>{{ selectedOrder.customerName }}</div>
            <div>{{ selectedOrder.phone }}</div>
            <div class="text-secondary">{{ selectedOrder.address }}</div>
          </div>
          <div class="col-md-5 text-md-end">
            <small class="text-secondary">Tổng thanh toán</small>
            <div class="fs-4 fw-bold text-warning">
              {{ formatCurrency(selectedOrder.totalAmount) }}
            </div>
          </div>
        </div>
        <footer
          class="d-flex flex-wrap justify-content-end gap-2 border-top pt-3 mt-3"
        >
          <router-link
            :to="`/orders/${selectedOrder.id}`"
            class="btn btn-outline-primary"
            >Mở trang chi tiết</router-link
          >
          <button
            v-if="canCancelUserOrder(selectedOrder, CookieHelper.get('userId'))"
            class="btn btn-outline-danger"
            :disabled="busyOrderId !== null"
            @click="patchStatus(selectedOrder, -1)"
          >
            Huỷ đơn
          </button>
          <button
            v-if="
              canCompleteUserOrder(selectedOrder, CookieHelper.get('userId'))
            "
            class="btn btn-success"
            :disabled="busyOrderId !== null"
            @click="patchStatus(selectedOrder, 4)"
          >
            Đã nhận hàng
          </button>
        </footer>
      </section>
    </div>
  </section>
</template>

<style scoped>
.dp-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1055;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: #10233bb8;
}
.dp-order-dialog {
  width: min(760px, 100%);
  max-height: calc(100vh - 2rem);
  overflow-y: auto;
  padding: clamp(1.25rem, 3vw, 2rem);
}
.order-progress {
  display: flex;
  justify-content: space-between;
  position: relative;
  gap: 0.25rem;
}
.progress-track {
  position: absolute;
  top: 16px;
  left: 10%;
  right: 10%;
  height: 3px;
  background: #dce4ed;
}
.progress-fill {
  display: block;
  height: 100%;
  background: #198754;
  transition: width 0.3s ease;
}
.progress-step {
  position: relative;
  z-index: 1;
  flex: 1;
  text-align: center;
  color: #8995a4;
}
.progress-step small {
  display: block;
  margin-top: 0.55rem;
  font-size: 0.68rem;
}
.progress-dot {
  width: 34px;
  height: 34px;
  margin: 0 auto;
  border: 2px solid #dce4ed;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #fff;
}
.progress-step.complete {
  color: #198754;
}
.progress-step.complete .progress-dot {
  color: #fff;
  background: #198754;
  border-color: #198754;
}
.progress-step.current {
  color: #e67e22;
  font-weight: 700;
}
.progress-step.current .progress-dot {
  background: #fff3e7;
  color: #e67e22;
  border-color: #e67e22;
}
@media (max-width: 575px) {
  .progress-step small {
    font-size: 0.58rem;
  }
}
</style>
