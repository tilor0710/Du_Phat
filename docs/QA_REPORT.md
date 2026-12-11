# Báo cáo QA hiện tại

## Kiến trúc

- Ứng dụng chạy bằng Vue 3 + Vite, không cần Express, SQLite hoặc JSON Server.
- `db.json` là dữ liệu khởi tạo. Sau khi đọc lần đầu, ứng dụng lưu dữ liệu vào `localStorage` của trình duyệt.
- Giỏ hàng nằm trong `localStorage`; cookie chỉ lưu ID tài khoản hiện tại.
- Dữ liệu không được ghi ngược vào `db.json` và không chia sẻ giữa các trình duyệt.

## Kết quả kiểm tra

- `npm test`: PASS, 17 test.
- `npm run build`: PASS.
- Đã rà soát mã nguồn: không còn `fetch`, URL API hoặc package backend trong ứng dụng.
- Đã thay test backend cũ bằng test local database cho khởi tạo seed, đặt hàng, tồn kho, huỷ đơn và chuyển trạng thái.

## Giới hạn và dữ liệu cũ

- Local Storage có thể bị người dùng sửa/xoá; cookie ID không phải xác thực an toàn.
- Dữ liệu chỉ nằm trong profile trình duyệt hiện tại; không có đồng bộ hay transaction giữa nhiều tab/thiết bị.
- File SQLite cũ, nếu có, không được tự động chuyển đổi. Khi bắt đầu dùng Local Storage, dữ liệu nguồn là `db.json`.
- Để nạp lại dữ liệu mẫu, xoá `duphat_database_v1` trong DevTools > Application > Local Storage rồi tải lại trang.
