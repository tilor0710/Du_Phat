# Website Gia Dụng Dủ Phát

Ứng dụng Vue 3 + Vite. Không cần chạy backend hoặc API riêng.

## Chạy dự án

```bash
npm install
npm run dev
```

Chạy kiểm tra:

```bash
npm test
npm run build
```

## Lưu trữ dữ liệu

- Dữ liệu ban đầu được nạp từ `db.json`.
- Sau lần chạy đầu, sản phẩm, tài khoản và đơn hàng được lưu trong `localStorage` với khóa `duphat_database_v1`.
- Giỏ hàng dùng khóa `duphat_cart`; cookie `userId` chỉ lưu ID tài khoản đang đăng nhập.
- Thay đổi trên trình duyệt không ghi ngược vào `db.json`, không đồng bộ giữa thiết bị/trình duyệt.
- Muốn khởi tạo lại dữ liệu mẫu, xoá `duphat_database_v1` trong DevTools > Application > Local Storage rồi tải lại trang. Giỏ hàng có thể xoá riêng bằng khóa `duphat_cart`.

Đây là cách lưu phù hợp cho bản demo/chạy cục bộ. `localStorage` và cookie phía trình duyệt không cung cấp xác thực hay phân quyền an toàn cho môi trường triển khai thực tế.

## Tài khoản kiểm thử

- **Admin:** `admin` / `123`
- **User hoạt động:** `khach1` / `123`
- **User bị khoá:** `khach2` / `123`
