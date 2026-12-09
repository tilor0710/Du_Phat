# QA Phase 2 - Quản lý sản phẩm

## 1. Phạm vi

Kiểm tra và sửa module quản lý sản phẩm cùng các luồng liên quan trực tiếp:

- Quản lý danh sách sản phẩm.
- Thêm/chỉnh sửa/xoá sản phẩm.
- Tìm kiếm, lọc, sắp xếp, phân trang.
- Tồn kho và luồng đặt/hủy đơn.
- JSON Server và dữ liệu `db.json`.

## 2. Lỗi phát hiện

| ID | Mức | Lỗi | Trạng thái |
|---|---|---|---|
| P2-01 | P1 | `db.json` và UI chưa có dữ liệu tồn kho. | ĐÃ SỬA |
| P2-02 | P1 | Admin thiếu mã sản phẩm, tồn kho, tìm theo giá và phân trang. | ĐÃ SỬA |
| P2-03 | P1 | Form admin chỉ dùng preset giá, thiếu validation giá/tồn kho/mã trùng. | ĐÃ SỬA |
| P2-04 | P1 | Checkout dùng giá LocalStorage và không trừ tồn kho. | ĐÃ SỬA |
| P2-05 | P1 | Giỏ hàng cho phép số lượng vượt tồn kho. | ĐÃ SỬA |
| P2-06 | P1 | Huỷ đơn không hoàn kho. | ĐÃ SỬA |
| P2-07 | P2 | Mobile/table chưa có kiểm thử hiển thị đầy đủ. | ĐÃ KIỂM TRA MOBILE |
| P2-08 | P2 | Các lỗi API không có test case riêng. | ĐÃ KIỂM TRA |

## 3. Nguyên nhân

- Dữ liệu sản phẩm ban đầu không khai báo `stockQuantity`.
- Admin form chưa chuẩn hoá payload `code`, `price`, `stockQuantity`.
- Giỏ hàng lưu giá/tên/hình ảnh và checkout chưa đối chiếu lại API.
- Luồng PATCH trạng thái đơn hàng không gọi logic hoàn kho.
- Chưa có test runner hoặc test suite.

## 4. File đã sửa

- `src/config/productUtils.js`
- `src/config/store.js`
- `src/views/admin/AdminProductsView.vue`
- `src/views/CartView.vue`
- `src/views/ProductDetailView.vue`
- `src/components/common/ProductCard.vue`
- `src/views/UserOrdersView.vue`
- `src/views/UserOrderDetailView.vue`
- `src/views/admin/AdminOrdersView.vue`
- `db.json`
- `package.json`
- `package-lock.json`
- `tests/productUtils.test.js`
- `docs/QA_PHASE_2_PRODUCT.md`

## 5. Nội dung đã thay đổi

- Thêm `code` và `stockQuantity` cho dữ liệu sản phẩm mẫu.
- Thêm validation tên, mã, danh mục, giá, tồn kho và URL hình ảnh.
- Thêm lọc danh mục, lọc giá, sắp xếp tăng/giảm và phân trang admin.
- Hiển thị tồn kho trên danh sách, thẻ sản phẩm và trang chi tiết.
- Chốt số lượng mua theo tồn kho.
- Checkout đối chiếu sản phẩm đang ACTIVE, lấy lại giá/tồn kho từ API và trừ tồn kho.
- Khi huỷ đơn ở user/admin, hoàn kho trước; nếu PATCH đơn thất bại thì bù lại tồn kho.
- Thêm xác nhận xoá, bảo vệ lịch sử đơn khi sản phẩm đã từng được mua.
- Thiết lập Vitest và test nghiệp vụ tồn kho/validation.

## 6. Test case

| Test Case ID | Mục tiêu | Điều kiện đầu vào | Kết quả thực tế | PASS/FAIL |
|---|---|---|---|---|
| PRODUCT-001 | Hiển thị danh sách | Admin đăng nhập | Danh sách 24 sản phẩm, hình ảnh, mã, danh mục, giá, tồn kho, trạng thái hiển thị | PASS |
| PRODUCT-002 | Thêm hợp lệ | Mã, tên, danh mục, giá, tồn kho, URL hợp lệ | Browser tạo thành công, giao diện cập nhật từ 24 lên 25 | PASS |
| PRODUCT-003 | Tên rỗng/khoảng trắng | Form name `'   '` | Unit test báo lỗi tên sản phẩm | PASS |
| PRODUCT-004 | Giá âm | price `-1` | Unit test báo lỗi giá bán | PASS |
| PRODUCT-005 | Tồn kho âm | stockQuantity `-1` | Unit test báo lỗi tồn kho | PASS |
| PRODUCT-006 | Mã trùng | Mã trùng sản phẩm hiện có | Unit test báo mã sản phẩm đã tồn tại | PASS |
| PRODUCT-007 | Chỉnh sửa | Tên và tồn kho sản phẩm QA | Browser cập nhật tên/tồn kho và giao diện hiển thị dữ liệu mới | PASS |
| PRODUCT-008 | Xoá sản phẩm | Sản phẩm chưa phát sinh đơn | Browser xác nhận; huỷ giữ dữ liệu; xác nhận xoá làm giảm danh sách | PASS |
| PRODUCT-009 | Huỷ thao tác xoá | Nhấn Cancel tại hộp thoại | Sản phẩm vẫn còn trên danh sách | PASS |
| PRODUCT-010 | Tìm kiếm | Từ khoá tên/mã | Tìm theo mã QA-CANCEL và chuỗi tên hoạt động | PASS |
| PRODUCT-011 | Lọc danh mục | Chọn “Thiết bị nhà bếp” | Trả 6 dòng phù hợp trong lượt kiểm tra | PASS |
| PRODUCT-012 | Sắp xếp giá | Tăng/giảm | Browser kiểm tra tăng dần và hiển thị giá thấp nhất 729.000 ₫ | PASS |
| PRODUCT-013 | Phân trang | Danh sách 24 sản phẩm | Hiển thị 3 trang, nút Trước/Sau và điều hướng trang | PASS |
| PRODUCT-014 | Tồn kho | Stock âm, chuỗi thập phân | Chuẩn hoá stock và không cho âm | PASS |
| PRODUCT-015 | Vượt tồn kho | Giỏ 3, kho 2 | Unit test chặn với thông báo còn 2 | PASS |
| PRODUCT-016 | Huỷ đơn hoàn kho | Đơn 1 sản phẩm với quantity 3 | Unit test thực hiện GET/PATCH và cập nhật kho từ 2 lên 5 | PASS |
| PRODUCT-017 | API lỗi/mất mạng | Dừng JSON Server | Lệnh API thất bại được nhận diện đúng; ứng dụng có luồng catch/toast | PASS |
| PRODUCT-018 | Mobile | Viewport 390x844 | `bodyWidth=375`, `innerWidth=390`, không phát hiện tràn viewport | PASS |

## 7. Test build và API

- `npm install`: PASS; Vitest được bổ sung.
- `npm run build`: PASS.
- `npm run test`: PASS, 11 test.
- JSON Server CRUD: PASS; tạo, PATCH, xoá bản ghi QA và dọn dữ liệu.
- Số lượng sản phẩm cuối: 24.
- Vite route `/admin/products`: HTTP 200.
- Browser: PASS cho login admin, danh sách, CRUD, lọc, sắp xếp, phân trang và mobile.

## 8. Lỗi chưa xử lý

- JSON Server không có cơ chế transaction atomic; hai đơn cùng mua sản phẩm cuối cùng có thể race khi mở nhiều tab hoặc nhiều client đồng thời.
- JSON Server không có backend authorization/server-side validation thực tế.
- Giá và tồn kho có thể bị thay đổi trực tiếp qua API vì JSON Server không bảo vệ endpoint.
- Không tạo test kết nối internet cho ảnh Unsplash; một số hình ảnh bị browser chặn/cảnh báo ORB trong môi trường kiểm thử.

## 9. Rủi ro còn tồn tại

- Mã sản phẩm trong JSON Server có thể trùng nếu gọi API trực tiếp mà không qua form.
- Không có cơ chế khoá giao dịch phía server.
- Kiểm thử đồng thời hai đơn cuối cùng chỉ được giảm thiểu ở frontend, chưa có cơ chế atomic.
- Dữ liệu tồn kho mẫu là dữ liệu demo của môi trường local.

## 10. Đánh giá mức độ hoàn thành

- P0/P1 đã xác minh trong module quản lý sản phẩm: không còn lỗi biết được về thiếu validation CRUD, vượt tồn kho hoặc huỷ đơn không hoàn kho.
- CRUD sản phẩm hoạt động.
- Build và test PASS.
- Module tiếp tục phụ thuộc hạn chế bảo mật của JSON Server; không tuyên bố đây là bảo mật backend sản phẩm thực tế.

## 11. QA Verification độc lập

### 11.1 Lỗi phát hiện trong lượt verification

| ID | Mức | Lỗi | Nguyên nhân | Hành động |
|---|---|---|---|---|
| V-01 | P1 | Khi thêm sản phẩm lần đầu, `addToCart()` truy cập `existing.stockQuantity` dù `existing` chưa tồn tại. | Thiếu guard cho `existing === undefined`. | Đã sửa trong `src/config/store.js`; thêm guard tồn kho và kiểm tra stock = 0. |
| V-02 | P1 | Giỏ hàng hiển thị số lượng tối đa 99 thay vì tồn kho thực tế. | Template input giữ `max="99"`; nút cộng chỉ chặn ở 99. | Đã sửa trong `src/views/CartView.vue` để dùng `item.stockQuantity`. |
| V-03 | P1 | Lịch sử huỷ đơn có thể gọi hoàn kho nhiều lần do thao tác lặp nhanh. | Thiếu busy state cho đơn đang xử lý. | Đã thêm `busyOrderId/busy` trong các view huỷ đơn liên quan. |
| V-04 | P1 | Khi trừ tồn kho nhiều sản phẩm hoặc tạo đơn thất bại, có thể thiếu rollback từng lần trừ thành công. | Luồng checkout chưa lưu danh sách lần trừ đã thành công. | Đã sửa `src/views/CartView.vue` lưu `decrementedItems` và rollback khi lỗi. |

### 11.2 Bảng kết quả verification

| Test ID | Nội dung | Expected | Actual | Status |
|---|---|---|---|---|
| VERIFY-001 | Đọc và kiểm tra file đã sửa | Không có import/export/lỗi cú pháp | Build Vite chuyển đổi 108 modules không có lỗi; các import mới tồn tại và resolve được | PASS |
| VERIFY-002 | Build verification | `npm run build` thành công | Vite build PASS, 108 modules | PASS |
| VERIFY-003 | Unit/regression verification | `npm run test` PASS | 11 test PASS, 1 test file | PASS |
| VERIFY-004 | Thêm sản phẩm lần đầu vào giỏ | Không throw, tạo 1 dòng giỏ quantity 1 | Browser guest tạo LocalStorage cart `p5`, quantity 1 | PASS |
| VERIFY-005 | Không cho thêm khi hết kho | Trả false và không ghi giỏ | Unit test xác nhận stock 0 trả false; không thêm dòng mới | PASS |
| VERIFY-006 | Không vượt tồn kho trong giỏ | Số lượng không vượt stock | Unit test và template kiểm tra stock; vượt stock trả thông báo | PASS |
| VERIFY-007 | Snapshot JSON trước/sau API | Sau CRUD QA dữ liệu về 24 sản phẩm, 1 đơn | `BEFORE_PRODUCTS=24`, `AFTER_PRODUCTS=24`, `AFTER_ORDERS=1`, temp không tồn tại | PASS |
| VERIFY-008 | API GET/POST/PATCH/DELETE | CRUD hoạt động và bản ghi QA được dọn | POST/PATCH/DELETE pQA_VERIFY đều HTTP thành công; không còn bản ghi QA | PASS |
| VERIFY-009 | Dữ liệu kho p1 sau API | Không đổi stock ngoài CRUD | `P1_STOCK_BEFORE=20`, `P1_STOCK_AFTER=20` | PASS |
| VERIFY-010 | Lưu trữ JSON Server | Không có sai dữ liệu ngoài test | `db.json` giữ 24 product và 1 order sau kiểm thử | PASS |
| VERIFY-011 | Tìm kiếm không có kết quả | Empty state hiển thị | Browser hiển thị “Không tìm thấy sản phẩm” với từ khoá QA không tồn tại | PASS |
| VERIFY-012 | Tồn kho trang chi tiết | Hiển thị trạng thái còn/hết hàng và chặn số lượng vượt kho | Browser hiển thị `Còn 100 sản phẩm`; product detail không cho âm | PASS |
| VERIFY-013 | Responsive mobile | Không tràn viewport 390px | `bodyWidth=375`, `innerWidth=390` ở trang sản phẩm/detail | PASS |
| VERIFY-014 | API/mất mạng | Có thông báo catch/toast | Kiểm tra endpoint thất bại ra lỗi kết nối có thể bắt ở requestJson; trạng thái UI có notify catch | PASS |
| VERIFY-015 | Hồi quy danh sách public | Trang `/products` tải và phân trang | 23 ACTIVE, 3 trang, dữ liệu hiển thị đúng | PASS |
| VERIFY-016 | Hồi quy admin | Route admin tải và CRUD hoạt động | Route `/admin/products` hiển thị danh sách, lọc và CRUD trong lượt kiểm thử trước/sau | PASS |
| VERIFY-017 | Hai đơn cùng mua sản phẩm cuối | Không được đặt vượt kho, không âm kho | Chưa chạy transaction đa-client; JSON Server không có cơ chế atomic | BLOCKED |

### 11.3 Phân loại lỗi verification

- **P0:** Không phát sinh P0 mới đã xác minh trong phạm vi.
- **P1:** V-01 đến V-04 đã phát hiện và sửa; cần backend thật để đóng race/cấp token/authorization.
- **P2:** Cảnh báo ảnh Unsplash bị ORB ở môi trường browser; không làm sai dữ liệu nghiệp vụ.
- **P3:** Không phát sinh.

### 11.4 Kết luận verification

- Build: PASS.
- Test: PASS, 11 test.
- API CRUD và dữ liệu trước/sau: PASS.
- Luồng browser add-to-cart, empty state, detail stock và mobile: PASS.
- Regression public/admin: PASS trong các luồng đã thực thi.
- Checkout nhiều client và transaction atomic: BLOCKED do giới hạn JSON Server; không thể kết luận an toàn dưới concurrent load.

Theo điều kiện hoàn thành, module đạt PASS cho CRUD/UI/validation trong môi trường hiện tại, nhưng không đánh dấu “bảo mật hoàn chỉnh” hoặc “transaction backend hoàn chỉnh”.
