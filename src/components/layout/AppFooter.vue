<template>
  <footer class="site-footer">
    <div class="container py-5">
      <div class="row g-4">
        <div class="col-sm-6 col-lg-3">
          <router-link class="footer-brand" to="/">DỦ PHÁT</router-link>
          <p class="footer-copy mt-3">Đồ gia dụng chất lượng, đồng hành cùng tổ ấm Việt với sự tận tâm từ Cần Thơ.</p>
          <p class="footer-copy mb-1"><i class="bi bi-geo-alt me-2"></i>Ninh Kiều, Cần Thơ</p>
          <p class="footer-copy"><i class="bi bi-telephone me-2"></i>0292 386 8888</p>
        </div>
        <div class="col-sm-6 col-lg-3">
          <h6>Danh mục sản phẩm</h6>
          <router-link to="/products">Thiết bị nhà bếp</router-link>
          <router-link to="/products">Dụng cụ nấu nướng</router-link>
          <router-link to="/products">Đồ điện gia dụng</router-link>
          <router-link to="/products">Đồ dùng gia đình</router-link>
        </div>
        <div class="col-sm-6 col-lg-3">
          <h6>Hỗ trợ khách hàng</h6>
          <a href="#warranty">Chính sách bảo hành 24 tháng</a>
          <a href="#returns">Chính sách đổi trả 7 ngày</a>
          <a href="#shipping">Chính sách vận chuyển</a>
          <router-link to="/about">Liên hệ tư vấn</router-link>
        </div>
        <div class="col-sm-6 col-lg-3">
          <h6>Nhận ưu đãi mới</h6>
          <p class="footer-copy">Đăng ký để cập nhật sản phẩm và ưu đãi dành riêng cho bạn.</p>
          <form class="input-group mb-3" @submit.prevent>
            <input class="form-control" type="email" placeholder="Email của bạn" aria-label="Email của bạn">
            <button class="btn btn-accent" type="submit" aria-label="Đăng ký"><i class="bi bi-arrow-right"></i></button>
          </form>
          <div class="payment-badges"><span>VISA</span><span>ATM</span><i class="bi bi-wallet2"></i><i class="bi bi-truck"></i></div>
        </div>
      </div>
    </div>
    <div class="footer-bottom"><div class="container d-flex flex-column flex-md-row justify-content-between gap-2"><span>© 2026 Gia Dụng Dủ Phát. Chất lượng cho tổ ấm.</span><span>Thanh toán an toàn · Giao hàng tận tâm</span></div></div>
  </footer>
</template>
