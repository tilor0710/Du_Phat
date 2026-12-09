# Báo cáo QA - Dủ Phát

## 1. Các file đã kiểm tra

- `package.json`
- `README.md`
- `db.json`
- `vite.config.js`
- `src/main.js`
- `src/App.vue`
- `src/router/index.js`
- `src/config/constants.js`
- `src/config/store.js`
- `src/assets/styles.css`
- `src/components/layout/AppHeader.vue`
- `src/components/layout/AppFooter.vue`
- `src/components/common/ProductCard.vue`
- `src/components/common/ToastNotification.vue`
- `src/views/HomeView.vue`
- `src/views/ProductsView.vue`
- `src/views/ProductDetailView.vue`
- `src/views/CartView.vue`
- `src/views/AuthView.vue`
- `src/views/AboutView.vue`
- `src/views/UserOrdersView.vue`
- `src/views/UserOrderDetailView.vue`
- `src/views/admin/AdminDashboardView.vue`
- `src/views/admin/AdminProductsView.vue`
- `src/views/admin/AdminOrdersView.vue`
- `src/views/admin/AdminUsersView.vue`

## 2. Lỗi phát hiện

Giai đoạn 1 hiện chỉ xác định baseline và lỗi tiềm ẩn ban đầu; chưa thực hiện chỉnh sửa hay kết luận bằng kiểm thử chạy máy.

| Mức | Vấn đề quan sát |
|---|---|
| P0 | Giỏ hàng lưu tên, giá và hình ảnh trong LocalStorage; trang thanh toán dùng trực tiếp giá lưu trong giỏ để tạo đơn và chưa lấy lại giá từ API `/products` để tính lại tổng tiền. |
| P0 | Phân quyền admin/user chủ yếu được thực thi bằng guard Vue Router và kiểm tra LocalStorage/cookie phía frontend; JSON Server không có cơ chế xác thực hoặc phân quyền phía máy chủ. |
| P1 | Thanh toán chưa kiểm tra định dạng số điện thoại, độ dài tên/địa chỉ và dữ liệu rỗng sau khi đã trim. |
| P1 | Đăng ký/đăng nhập kiểm tra trùng username ở API nhưng không có cơ chế xác thực hoặc chống race condition phía backend; mật khẩu được lưu và truyền qua JSON Server dạng plain text. |
| P2 | Liên kết chính sách ở footer (`#warranty`, `#returns`, `#shipping`) không trỏ tới vùng nội dung tương ứng trong trang hiện tại. |
| P2 | Bộ lọc giá chỉ kiểm tra bằng thuộc tính `min="0"` của input; không ngăn chặn một giá trị âm nếu dữ liệu nhập được thay đổi ngoài UI. |
| P2 | Không có script test trong `package.json`; chưa thể báo PASS/FAIL bằng Vitest hoặc Playwright từ cấu hình dự án hiện tại. |

## 3. Nguyên nhân

- Frontend tự ghi dữ liệu giỏ hàng vào LocalStorage và tái sử dụng dữ liệu đó trong luồng checkout.
- Thanh toán chỉ đối chiếu trạng thái `ACTIVE` của sản phẩm, không đối chiếu giá server.
- Router guard đọc cookie `userId`, truy xuất user từ JSON Server và kiểm tra role ở frontend.
- JSON Server chỉ là API giả lập, không cung cấp authorization hoặc server-side validation.
- Footer dùng anchor-link cứng chưa có element đích tương ứng.
- Dự án chưa tích hợp test runner hoặc test suite.

## 4. Các file đã sửa

- Chưa sửa file nghiệp vụ nào trong Giai đoạn 1.
- Đã tạo `docs/QA_REPORT.md` để ghi nhận baseline Giai đoạn 1.

## 5. Nội dung đã thay đổi

- Chưa thay đổi source code.
- Chưa thay đổi cấu trúc dự án, API contract, dữ liệu mẫu hoặc dependency.

## 6. Test case đã chạy

- Chưa chạy test case vì Giai đoạn 1 chỉ yêu cầu phân tích baseline.
- Chưa chạy `npm run build` hoặc API JSON Server trong giai đoạn này.

## 7. Kết quả PASS/FAIL

- Trạng thái kiểm thử: CHƯA CHẠY.
- Không có kết luận PASS/FAIL cho chức năng vì chưa thực hiện kiểm thử.

## 8. Lỗi chưa xử lý

- P0: tính lại giá đơn hàng từ dữ liệu server.
- P0: xác thực/quyền truy cập phía backend thực tế.
- P1: validation dữ liệu thanh toán.
- P1: bảo vệ dữ liệu tài khoản.
- P2: sửa liên kết chính sách footer.
- P2: bổ sung test infrastructure.

## 9. Rủi ro còn tồn tại

- Giá trong LocalStorage có thể bị người dùng thay đổi.
- JSON Server cho phép thay đổi dữ liệu trực tiếp qua API nếu biết endpoint.
- Cookie `userId` không phải cơ chế xác thực an toàn.
- Mật khẩu demo trong `db.json` không dùng được làm cơ chế bảo mật sản phẩm thực.
- Chưa có test tự động nên thay đổi UI/logic chưa có regression coverage.

## 10. Đề xuất bước tiếp theo

1. Chốt phạm vi Giai đoạn 2 trước khi sửa.
2. Ưu tiên xử lý P0 theo thứ tự: kiểm tra giá sản phẩm tại checkout và chấp nhận giới hạn của JSON Server.
3. Bổ sung validation đầu vào cho checkout/đăng ký/đăng ký tư vấn.
4. Kiểm tra toàn bộ luồng checkout, auth, order và admin bằng API + browser.
5. Chạy `npm run build`, API JSON Server và bổ sung test runner chỉ nếu phạm vi QA yêu cầu.
