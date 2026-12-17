<script setup>
import { reactive } from "vue";
import { notify } from "../config/store.js";

const contact = reactive({ name: "", phone: "", message: "" });
const submitContact = () => {
  notify(
    "Cảm ơn bạn đã gửi thông tin. Dủ Phát sẽ sớm liên hệ tư vấn.",
    "success",
  );
  Object.assign(contact, { name: "", phone: "", message: "" });
};
</script>

<template>
  <div>
    <section
      class="hero-panel mb-5"
      style="
        min-height: 300px;
        background-image:
          linear-gradient(100deg, #142a46f5, #1e3a5fb8),
          url(&quot;https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80&quot;);
      "
    >
      <div>
        <div class="eyebrow text-warning">Câu chuyện thương hiệu</div>
        <h1>Gia Dụng Dủ Phát</h1>
        <p class="fs-5">
          Mang sự tiện nghi và niềm vui vào từng góc nhỏ của tổ ấm Việt.
        </p>
      </div>
    </section>
    <section class="row g-4 mb-5 align-items-center">
      <div class="col-lg-6">
        <div class="eyebrow">Khởi nguồn từ sự thấu hiểu</div>
        <h2 class="page-title">Tốt hơn mỗi ngày, cho gia đình mình</h2>
        <p class="text-secondary">
          Dủ Phát được xây dựng với mong muốn lựa chọn đồ gia dụng trở nên đơn
          giản và đáng tin cậy. Chúng tôi tuyển chọn sản phẩm thiết thực, bền bỉ
          và phù hợp với nhịp sống gia đình hiện đại.
        </p>
        <p class="text-secondary">
          Từ Cần Thơ, đội ngũ Dủ Phát luôn lắng nghe, tư vấn chân thành và đồng
          hành cùng khách hàng sau mỗi lần mua sắm.
        </p>
      </div>
      <div class="col-lg-6">
        <img
          class="img-fluid rounded-4 shadow-sm"
          src="https://images.unsplash.com/photo-1556912172-45b7abe8b7e1?auto=format&fit=crop&w=1200&q=80"
          alt="Không gian bếp gia đình"
        />
      </div>
    </section>
    <section class="row g-3 mb-5">
      <div class="col-md-4">
        <div class="surface-card p-4 h-100">
          <i class="bi bi-eye fs-2 text-warning"></i>
          <h4 class="page-title mt-3">Tầm nhìn</h4>
          <p class="text-secondary mb-0">
            Trở thành thương hiệu gia dụng được gia đình Việt tin yêu.
          </p>
        </div>
      </div>
      <div class="col-md-4">
        <div class="surface-card p-4 h-100">
          <i class="bi bi-heart fs-2 text-warning"></i>
          <h4 class="page-title mt-3">Sứ mệnh</h4>
          <p class="text-secondary mb-0">
            Giúp cuộc sống mỗi ngày tiện nghi hơn bằng sản phẩm chất lượng và
            dịch vụ tử tế.
          </p>
        </div>
      </div>
      <div class="col-md-4">
        <div class="surface-card p-4 h-100">
          <i class="bi bi-stars fs-2 text-warning"></i>
          <h4 class="page-title mt-3">Giá trị cốt lõi</h4>
          <p class="text-secondary mb-0">
            Chân thành, trách nhiệm, chất lượng và luôn đặt khách hàng làm trọng
            tâm.
          </p>
        </div>
      </div>
    </section>
    <section class="row g-4">
      <div class="col-lg-5">
        <div class="eyebrow">Ghé thăm chúng tôi</div>
        <h2 class="page-title">Showroom Cần Thơ</h2>
        <div class="surface-card p-4">
          <p>
            <i class="bi bi-geo-alt text-warning me-2"></i>Ninh Kiều, Thành phố
            Cần Thơ
          </p>
          <p><i class="bi bi-telephone text-warning me-2"></i>0292 386 8888</p>
          <p class="mb-0">
            <i class="bi bi-clock text-warning me-2"></i>Thứ 2 – Chủ nhật, 8:00
            – 20:00
          </p>
        </div>
      </div>
      <div class="col-lg-7">
        <form class="surface-card p-4" @submit.prevent="submitContact">
          <h4 class="page-title mb-3">Đăng ký tư vấn</h4>
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label">Họ tên</label
              ><input v-model="contact.name" class="form-control" required />
            </div>
            <div class="col-md-6">
              <label class="form-label">Số điện thoại</label
              ><input
                v-model="contact.phone"
                class="form-control"
                type="tel"
                required
              />
            </div>
            <div class="col-12">
              <label class="form-label">Bạn cần tư vấn gì?</label
              ><textarea
                v-model="contact.message"
                class="form-control"
                rows="3"
                required
              ></textarea>
            </div>
            <div class="col-12">
              <button class="btn btn-accent" type="submit">
                Gửi yêu cầu <i class="bi bi-send ms-2"></i>
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  </div>
</template>
