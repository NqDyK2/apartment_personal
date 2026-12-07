# FEAT-001: Xác thực hai vai trò, Quản lý phòng và Quy trình đổi người thuê mới

- **ID**: `FEAT-001`
- **Status**: `done`
- **Created**: 2026-12-04
- **Related Plan**: [PLAN-001-mvp-roadmap.md](../plans/PLAN-001-mvp-roadmap.md)

## 1. Business Goal (Mục tiêu nghiệp vụ)
Thiết lập cơ chế đăng nhập tối giản nhưng chặt chẽ cho hai nhóm người dùng:
1. **Chủ trọ (Người quản lý)**: Có duy nhất 01 tài khoản quản trị riêng biệt để toàn quyền tạo/sửa phòng, thêm người thuê mới, cập nhật lại SĐT mật khẩu khi phòng đổi người ở, chốt điện nước và xem thống kê.
2. **Người thuê phòng**: Không cần tạo tài khoản phức tạp — chỉ cần chọn phòng mình đang ở từ danh sách và nhập mật khẩu chính là **Số điện thoại (SĐT)** đã đăng ký với chủ trọ để vào xem hóa đơn.
3. **Đổi người thuê mới (Reset hóa đơn phòng)**: Khi chủ trọ cập nhật thông tin & SĐT của người thuê mới cho một phòng, toàn bộ hóa đơn của người cũ không còn xuất hiện ở phòng đó nữa (vẫn được lưu ngầm ở trạng thái lịch sử để phục vụ thống kê năm của chủ trọ), đồng thời hệ thống tự động khởi tạo duy nhất **01 hóa đơn của tháng hiện tại chỉ gồm tiền phòng cơ bản** cho người mới kèm mốc chỉ số điện/nước bàn giao.

## 2. Scope & Non-Goals (Phạm vi)
- **In Scope**:
  - Khởi tạo tài khoản Chủ trọ duy nhất (cấu hình từ biến môi trường seed ban đầu + mật khẩu băm an toàn `scrypt`/`bcrypt`, cấp phiên đăng nhập `HTTP-only cookie` / `JWT`).
  - API & Giao diện đăng nhập tách biệt hoàn toàn theo route: `/` cho Người thuê (`Chọn phòng` + `Nhập SĐT`), `/landlord/login` cho Chủ trọ.
  - Khởi tạo tự động sơ đồ tòa nhà chuẩn 7 tầng (`P1` ở tầng 1; `P201..P203` đến `P601..P603` ở tầng 2–6; `P701`, `P702 bé`, `P702 to` ở tầng 7 với `utilityGroupCode = CLUSTER_702`) để Chủ trọ không phải nhập tay từng phòng.
  - Quản lý danh mục Phòng (`Room`): Tạo phòng mới, sửa tên phòng, tầng (`floor`), nhóm đồng hồ (`utilityGroupCode`), giá phòng cơ bản (`baseRentVnd`), đơn giá điện (`electricUnitPriceVnd`), đơn giá nước (`waterUnitPriceVnd`).
  - Nghiệp vụ **Thêm / Đổi Người Thuê Mới (`AssignNewTenant`)**: Nhập thông tin cơ bản (Họ tên, SĐT dùng làm mật khẩu phòng, ngày vào ở, ghi chú/CCCD tùy chọn, chỉ số điện bàn giao `initialElectricIndex`, chỉ số nước bàn giao `initialWaterIndex`).
  - Nghiệp vụ **Người ở cùng (`CoTenant`)**: Cả **Chủ trọ** và **Người thuê** đều có thể thêm/xóa người ở cùng (Họ tên + SĐT chuẩn hóa) vào đợt thuê `ACTIVE` hiện tại. SĐT của người ở cùng cũng dùng để đăng nhập vào cổng Người thuê xem hóa đơn của phòng đó, và tự động mất quyền khi phòng đổi sang người thuê mới.
- **Out of Scope (Chưa làm ở phiên bản này)**:
  - Đăng ký nhiều tài khoản chủ trọ (multi-tenant SaaS) hoặc chức năng quên mật khẩu qua SMS OTP.

## 3. Domain Rules & Invariants (Quy tắc nghiệp vụ bất biến)
Tham chiếu [glossary-and-invariants.md](../domain/glossary-and-invariants.md):
- **Rule 1 — Chuẩn hóa SĐT mật khẩu**: SĐT người thuê được chuẩn hóa (bỏ khoảng trắng/dấu gạch ngang, ví dụ `0901 234 567` -> `0901234567`, độ dài 9-11 chữ số) để tránh lỗi gõ thừa khoảng trắng khi đăng nhập.
- **Rule 2 — Đóng đợt thuê cũ không xóa vật lý**: Khi gán người thuê mới vào phòng đang có `Tenancy` trạng thái `ACTIVE`, hệ thống tự động chuyển `Tenancy` cũ sang `ENDED` (`endedAt = now()`). SĐT cũ lập tức hết quyền đăng nhập vào phòng đó.
- **Rule 3 — Khởi tạo Hóa đơn đầu kỳ gồm tiền phòng + dịch vụ chung**: Ngay trong cùng một giao dịch Database (`DB Transaction`) khi tạo `Tenancy` mới ở tháng `YYYY-MM`, hệ thống tự động tạo `Invoice` đầu tiên (`invoiceType = INITIAL_MOVE_IN`) với:
  - `roomRentVnd = room.baseRentVnd`
  - `commonServiceFeeVnd = room.commonServiceFeeVnd` (mặc định `300.000 VND`)
  - `electricUsage = 0`, `electricFeeVnd = 0`
  - `waterUsage = 0`, `waterFeeVnd = 0`
  - `totalAmountVnd = room.baseRentVnd + room.commonServiceFeeVnd`
- **Rule 4 — Số nguyên VND & Chỉ số không âm**: `baseRentVnd > 0`, `electricUnitPriceVnd >= 0`, `waterUnitPriceVnd >= 0`, `initialElectricIndex >= 0`, `initialWaterIndex >= 0` (tất cả đều là số nguyên).

## 4. Acceptance Criteria & Edge Cases (Tiêu chí nghiệm thu & Ca biên)
| ID | Scenario (Tình huống) | Given | When | Then (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| AC-1 | Chủ trọ đăng nhập hợp lệ | Tài khoản chủ trọ đã được khởi tạo | Nhập đúng tên đăng nhập & mật khẩu | Cấp token/cookie phiên `LANDLORD` và chuyển vào trang Quản trị. |
| AC-2 | Tạo phòng & gán người thuê đầu tiên | Phòng `P.101` giá `3.000.000 VND`, trống | Chủ trọ nhập khách `Nguyễn Văn A`, SĐT `0912345678`, điện đầu `120`, nước đầu `45` ở kỳ `2026-12` | Phòng `P.101` chuyển sang `OCCUPIED`, tạo `Tenancy` `ACTIVE` và tạo 01 `Invoice` kỳ `2026-12` tổng tiền đúng `3.000.000 VND` (điện `0`, nước `0`). |
| AC-3 | Khách thuê đăng nhập bằng Phòng + SĐT | `P.101` đang có `Tenancy` `ACTIVE` với SĐT `0912345678` | Khách chọn `P.101` và nhập `0912 345 678` | Đăng nhập thành công với phiên chỉ đọc (`TENANT`) gắn chặt với `tenancyId` hiện tại của `P.101`. |
| AC-4 | Đổi người thuê mới (Reset hóa đơn phòng) | `P.101` có khách cũ `0912345678` với 5 hóa đơn các tháng trước | Chủ trọ cập nhật người mới `Trần Thị B`, SĐT mới `0988777666` ở tháng `2026-12`, điện bàn giao `350`, nước bàn giao `80` | 1) `Tenancy` cũ chuyển thành `ENDED` (SĐT `0912345678` không đăng nhập được nữa); 2) 5 hóa đơn cũ vẫn còn trong DB cho thống kê Chủ trọ nhưng bị ẩn hoàn toàn khỏi `P.101` của người mới; 3) SĐT `0988777666` đăng nhập chỉ thấy duy nhất 01 hóa đơn tháng `2026-12` gồm tiền phòng `3.000.000 VND`. |
| AC-5 | Khách nhập sai SĐT hoặc chọn phòng trống | `P.102` đang trống hoặc có SĐT khác | Nhập SĐT không khớp | Trả lỗi `401 INVALID_ROOM_CREDENTIALS` ("Số điện thoại không khớp với phòng đã chọn"), không tiết lộ SĐT thật của phòng. |

## 5. Verification Strategy (Chiến lược kiểm chứng cho Agent)
- [x] Unit tests tầng `domain` cho chuẩn hóa SĐT, chuyển trạng thái `Tenancy` và tạo `INITIAL_MOVE_IN` invoice.
- [x] Integration tests tầng `presentation` (Express in-memory HTTP) cho đăng nhập Chủ trọ, đăng nhập Khách thuê và luồng đổi người thuê mới.
- [x] `node scripts/harness.mjs verify` passes cleanly.
