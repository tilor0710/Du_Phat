# Website Thương Mại Điện Tử Gia Dụng Dủ Phát (Vue 3 + Vite + Bootstrap 5)

## Hướng dẫn chạy dự án trên VS Code

1. Giải nén và mở thư mục `du-phat` bằng VS Code.
2. Mở Terminal (`Ctrl + ~`) và cài đặt các thư viện:
   ```bash
   npm install
   ```
3. Chạy API Express/SQLite (Terminal 1):
   ```bash
   npm run api
   ```
4. Chạy giao diện Vue Vite (Terminal 2):
   ```bash
   npm run dev
   ```

## Cấu trúc giao diện
- `src/components/layout/`: header và footer dùng chung.
- `src/components/common/`: thẻ sản phẩm và thông báo Toast.
- `src/views/`: trang mua sắm, tài khoản và đơn hàng; `src/views/admin/` chứa trang quản trị.
- `src/config/`: cấu hình API, trạng thái giỏ hàng và tiện ích dùng chung.
- API Express chạy tại `http://localhost:3001/api`; lần đầu khởi động, dữ liệu mẫu trong `db.json` được import vào SQLite tại `data/ecommerce.sqlite`.
- `npm run api:json` chỉ chạy JSON Server cũ trên cổng 3000 để tham khảo dữ liệu; giao diện hiện dùng API Express.

Sản phẩm công khai chỉ lấy trạng thái `ACTIVE`. Đơn hàng của khách được giới hạn theo `userId`; tài khoản mẫu `khach2` đang bị khoá để kiểm tra luồng đăng nhập.

## Tài khoản kiểm thử
- **Admin:** `admin` / `123`
- **User hoạt động:** `khach1` / `123`
- **User bị khoá:** `khach2` / `123`
