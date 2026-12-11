# QA Phase 2 - Quản lý sản phẩm

## Kiến trúc hiện tại

- Ứng dụng không chạy Express, SQLite hoặc JSON Server.
- `db.json` được đóng gói làm dữ liệu khởi tạo; lần đọc dữ liệu đầu tiên sao chép dữ liệu vào `localStorage` với khóa `duphat_database_v1`.
- CRUD sản phẩm, tài khoản, đơn hàng, tồn kho và doanh thu được xử lý trong trình duyệt.
- Giỏ hàng dùng khóa `duphat_cart`; cookie `userId` giữ ID tài khoản đang đăng nhập.
- Thay đổi lưu trong trình duyệt không ghi ngược vào file `db.json` và không đồng bộ giữa người dùng/thiết bị.

## Các luồng được kiểm tra tự động

Vitest kiểm tra:

- Nạp dữ liệu mẫu và tạo đơn theo giá trong dữ liệu sản phẩm.
- Trừ tồn kho và lưu đơn trong Local Storage.
- Không trừ một phần tồn kho khi có sản phẩm không hợp lệ.
- Hoàn kho khi huỷ đơn và không cho huỷ lặp lại.
- Không xoá sản phẩm đã có trong lịch sử đơn.
- Chỉ admin được tiến trạng thái theo từng bước và có thể huỷ đơn đã xác nhận.
- Các helper kiểm tra quyền xem, huỷ và hoàn thành đơn của user.

## Giới hạn

- Local Storage và cookie là dữ liệu phía trình duyệt, có thể bị người dùng sửa; không dùng cách này làm bảo mật/phân quyền cho sản phẩm triển khai thật.
- Dữ liệu chỉ thuộc một profile trình duyệt và có thể bị xoá khi dọn dữ liệu site.
- Không có transaction hoặc đồng bộ đa tab/đa thiết bị như database server.
- Cơ sở dữ liệu SQLite cũ (nếu còn trong thư mục `data`) không được tự động chuyển sang Local Storage; dữ liệu mẫu nguồn là `db.json`.

Để quay về dữ liệu mẫu, xoá `duphat_database_v1` trong DevTools > Application > Local Storage rồi tải lại ứng dụng.
