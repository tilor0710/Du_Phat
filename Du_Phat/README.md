# Website Gia Dụng Dủ Phát

Ứng dụng Vue 3 + Vite, dùng json-server làm API cục bộ.

## Chạy dự án

Chạy từ thư mục gốc `ASM`, mở hai terminal:

```bash
npm --prefix db run api
```

```bash
npm --prefix db run dev
```

Vite proxy `/api` sang json-server tại `http://localhost:3001`. Cấu hình Vite nằm ở `db/vite.config.js`; `Du_Phat/vite.config.js` chuyển tiếp tới cấu hình này.

Chạy kiểm tra:

```bash
npm --prefix db test
npm --prefix db run build
```

## Lưu trữ dữ liệu

- Dữ liệu API được lưu trong `db/db.json` và phục vụ qua json-server.
- Giỏ hàng dùng khóa `duphat_cart`; cookie `userId` chỉ lưu ID tài khoản đang đăng nhập.
- `AuthView`, `CartView`, `UserOrdersView` và `AdminProductsView` dùng `apiService.js`. `HomeView`, `ProductsView`, `ProductDetailView`, `UserOrderDetailView`, `AdminDashboardView`, `AdminOrdersView` và `AdminUsersView` vẫn còn dùng `localDatabase.js` trong giai đoạn chuyển tiếp.

Đây là cách lưu phù hợp cho bản demo/chạy cục bộ. `localStorage` và cookie phía trình duyệt không cung cấp xác thực hay phân quyền an toàn cho môi trường triển khai thực tế.
