<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { CookieHelper, formatCurrency } from "../config/constants.js";
import {
  globalState,
  notify,
  saveCartToStorage,
  syncCartStockWithApi,
} from "../config/store.js";
import { createOrderApi } from "../services/apiService.js";

const router = useRouter();
const submitting = ref(false);
const syncing = ref(false);
const form = reactive({
  customerName: globalState.currentUser?.fullName || "",
  phone: "",
  address: "",
});
const subtotal = computed(() =>
  globalState.cart.reduce(
    (sum, item) => sum + Number(item.price) * Number(item.quantity),
    0,
  ),
);
const shipping = computed(() =>
  subtotal.value >= 500000 || subtotal.value === 0 ? 0 : 30000,
);
const totalAmount = computed(() => subtotal.value + shipping.value);
let cartSyncPromise;

const syncCart = () => {
  if (cartSyncPromise) return cartSyncPromise;

  syncing.value = true;
  cartSyncPromise = syncCartStockWithApi().finally(() => {
    syncing.value = false;
    cartSyncPromise = null;
  });
  return cartSyncPromise;
};

const updateQty = (item, value) => {
  const stock = Number(item.stockQuantity);
  const max = Number.isFinite(stock) ? stock : 99;
  item.quantity = Math.min(max, Math.max(1, Math.floor(Number(value) || 1)));
  saveCartToStorage();
};
onMounted(() => {
  if (!globalState.cart.length) return;
  syncCart().catch((error) =>
    notify(
      error.message || "Không thể cập nhật giá và tồn kho giỏ hàng.",
      "danger",
    ),
  );
});
const removeItem = (productId) => {
  globalState.cart = globalState.cart.filter(
    (item) => item.productId !== productId,
  );
  saveCartToStorage();
  notify("Đã xoá sản phẩm khỏi giỏ.");
};

const checkout = async () => {
  if (submitting.value) return;
  const user = globalState.currentUser;
  const userId = CookieHelper.get("userId");
  if (!userId || !user || user.role !== "USER") {
    notify(
      "Vui lòng đăng nhập bằng tài khoản khách hàng để đặt hàng.",
      "warning",
    );
    return await router.push("/login");
  }
  if (!globalState.cart.length)
    return notify("Giỏ hàng của bạn đang trống.", "warning");
  if (!form.customerName.trim() || !form.phone.trim() || !form.address.trim()) {
    return notify(
      "Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ.",
      "warning",
    );
  }
  if (!/^[0-9+\s().-]{8,15}$/.test(form.phone.trim())) {
    return notify("Số điện thoại không hợp lệ.", "warning");
  }
  submitting.value = true;
  try {
    await syncCart();
    if (!globalState.cart.length) {
      notify(
        "Giỏ hàng không còn sản phẩm khả dụng. Vui lòng chọn sản phẩm khác.",
        "warning",
      );
      return;
    }
    await createOrderApi({
      userId,
      customerName: form.customerName.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      items: globalState.cart.map((item) => ({
        productId: String(item.productId),
        quantity: Number(item.quantity),
      })),
    });
    globalState.cart = [];
    saveCartToStorage();
    notify("Đặt hàng thành công! Đơn hàng đang chờ xác nhận.");
    await router.push("/orders");
  } catch (error) {
    const message =
      error.message || "Đặt hàng chưa thành công. Vui lòng thử lại.";
    const stockError =
      /hết hàng|chỉ còn|không đủ tồn kho|không được kinh doanh/i.test(message);
    const accountError = /tài khoản không thể đặt hàng/i.test(message);
    notify(message, stockError || accountError ? "warning" : "danger");
    if (stockError) {
      try {
        await syncCart();
      } catch (syncError) {
        notify(
          syncError.message || "Không thể làm mới tồn kho giỏ hàng.",
          "danger",
        );
      }
    }
  } finally {
    submitting.value = false;
  }
};
</script>

<template>
  <section>
    <div class="eyebrow">Mua sắm của bạn</div>
    <h1 class="page-title mb-4">Giỏ hàng</h1>
    <div v-if="!globalState.cart.length" class="surface-card p-5 text-center">
      <i class="bi bi-bag fs-1 text-secondary"></i>
      <h4 class="page-title mt-3">Giỏ hàng đang trống</h4>
      <p class="text-secondary">
        Khám phá các sản phẩm gia dụng được tuyển chọn cho bạn.
      </p>
      <router-link to="/products" class="btn btn-accent"
        >Tiếp tục mua sắm</router-link
      >
    </div>
    <form v-else class="row g-4" @submit.prevent="checkout">
      <div class="col-lg-8">
        <div class="surface-card p-3 p-md-4">
          <div v-if="syncing" class="small text-secondary mb-2" role="status">
            <span class="spinner-border spinner-border-sm me-2"></span>Đang cập
            nhật giá và tồn kho...
          </div>
          <div
            v-for="item in globalState.cart"
            :key="item.productId"
            class="d-flex flex-wrap align-items-center gap-3 py-3 border-bottom"
          >
            <img
              :src="item.image"
              :alt="item.name"
              class="rounded-3 bg-light"
              style="width: 92px; height: 92px; object-fit: cover"
            />
            <div class="flex-grow-1">
              <router-link
                :to="`/product/${item.productId}`"
                class="fw-bold text-decoration-none text-primary"
                >{{ item.name }}</router-link
              >
              <div class="text-warning fw-semibold mt-1">
                {{ formatCurrency(item.price) }}
              </div>
            </div>
            <div class="input-group" style="width: 130px">
              <button
                class="btn btn-outline-secondary"
                type="button"
                :disabled="item.quantity <= 1"
                @click="updateQty(item, item.quantity - 1)"
              >
                −</button
              ><input
                :value="item.quantity"
                class="form-control text-center"
                type="number"
                min="1"
                :max="item.stockQuantity || 99"
                @change="updateQty(item, $event.target.value)"
              /><button
                class="btn btn-outline-secondary"
                type="button"
                :disabled="item.quantity >= (item.stockQuantity || 99)"
                @click="updateQty(item, item.quantity + 1)"
              >
                +
              </button>
            </div>
            <strong class="text-nowrap">{{
              formatCurrency(item.price * item.quantity)
            }}</strong>
            <button
              type="button"
              class="btn btn-sm btn-outline-danger"
              :aria-label="`Xoá ${item.name}`"
              @click="removeItem(item.productId)"
            >
              <i class="bi bi-trash"></i>
            </button>
          </div>
          <router-link
            to="/products"
            class="btn btn-link text-decoration-none px-0 mt-3"
            ><i class="bi bi-arrow-left me-2"></i>Tiếp tục mua sắm</router-link
          >
        </div>
      </div>
      <div class="col-lg-4">
        <div class="surface-card p-4">
          <h4 class="page-title h5">Thông tin giao hàng</h4>
          <div class="mb-3">
            <label for="delivery-name" class="form-label">Người nhận</label
            ><input
              id="delivery-name"
              v-model="form.customerName"
              class="form-control"
              autocomplete="name"
              required
            />
          </div>
          <div class="mb-3">
            <label for="delivery-phone" class="form-label">Số điện thoại</label
            ><input
              id="delivery-phone"
              v-model="form.phone"
              class="form-control"
              type="tel"
              autocomplete="tel"
              required
            />
          </div>
          <div class="mb-3">
            <label for="delivery-address" class="form-label"
              >Địa chỉ nhận hàng</label
            ><textarea
              id="delivery-address"
              v-model="form.address"
              class="form-control"
              rows="3"
              autocomplete="street-address"
              required
            ></textarea>
          </div>
          <hr />
          <div class="d-flex justify-content-between mb-2">
            <span class="text-secondary">Tạm tính</span
            ><span>{{ formatCurrency(subtotal) }}</span>
          </div>
          <div class="d-flex justify-content-between mb-2">
            <span class="text-secondary">Phí giao hàng</span
            ><span>{{ shipping ? formatCurrency(shipping) : "Miễn phí" }}</span>
          </div>
          <div class="d-flex justify-content-between fs-5 fw-bold mt-3">
            <span>Tổng cộng</span
            ><span class="text-warning">{{ formatCurrency(totalAmount) }}</span>
          </div>
          <small class="text-secondary d-block mt-2"
            >Miễn phí giao hàng cho đơn từ 500.000₫.</small
          >
          <button
            type="submit"
            class="btn btn-accent btn-lg w-100 mt-4"
            :disabled="submitting || syncing"
          >
            {{
              syncing
                ? "Đang kiểm tra tồn kho..."
                : submitting
                  ? "Đang đặt hàng..."
                  : "Đặt hàng"
            }}
            <span
              v-if="submitting || syncing"
              class="spinner-border spinner-border-sm ms-2"
            ></span>
          </button>
        </div>
      </div>
    </form>
  </section>
</template>
