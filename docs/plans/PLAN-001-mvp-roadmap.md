# PLAN-001: Kế hoạch Kiến trúc Dữ liệu & Lộ trình Thực thi MVP

- **Specs bao phủ**:
  - [FEAT-001-auth-and-room-tenancy.md](../specs/FEAT-001-auth-and-room-tenancy.md)
  - [FEAT-002-meter-ocr-and-monthly-billing.md](../specs/FEAT-002-meter-ocr-and-monthly-billing.md)
  - [FEAT-003-tenant-invoice-portal.md](../specs/FEAT-003-tenant-invoice-portal.md)
  - [FEAT-004-landlord-revenue-analytics.md](../specs/FEAT-004-landlord-revenue-analytics.md)
- **Status**: `ready`

---

## 1. Thiết kế Cơ sở Dữ liệu PostgreSQL (Drizzle Schema)

Thiết kế tối giản gồm **4 bảng cốt lõi** đảm bảo giải quyết trọn vẹn bài toán *"đổi người thuê mới thì reset hóa đơn trên cổng phòng nhưng vẫn giữ nguyên lịch sử thống kê tháng/năm cho Chủ trọ"*:

1. **`landlord_accounts`** (Tài khoản Chủ trọ duy nhất):
   - `id`, `username` (unique), `password_hash`, `display_name`, `created_at`.
2. **`rooms`** (Danh mục Phòng):
   - `id`, `code` (ví dụ `P.101`, unique), `name`, `base_rent_vnd` (`bigint`), `electric_unit_price_vnd` (`bigint`), `water_unit_price_vnd` (`bigint`), `status` (`AVAILABLE` | `OCCUPIED`), `created_at`, `updated_at`.
3. **`tenancies`** (Đợt thuê phòng — Chìa khóa cô lập lịch sử theo SĐT người thuê):
   - `id`, `room_id` (FK -> `rooms.id`), `tenant_name`, `tenant_phone` (chuẩn hóa chữ số, dùng làm mật khẩu phòng), `tenant_note`, `initial_electric_index` (`integer`), `initial_water_index` (`integer`), `status` (`ACTIVE` | `ENDED`), `start_date`, `ended_at`, `created_at`.
   - *Ràng buộc Partial Unique Index*: Mỗi `room_id` chỉ có tối đa 01 bản ghi `WHERE status = 'ACTIVE'`.
4. **`invoices`** (Hóa đơn tiền phòng hàng tháng):
   - `id`, `room_id` (FK -> `rooms.id`), `tenancy_id` (FK -> `tenancies.id`), `billing_month` (`varchar(7)` dạng `YYYY-MM`), `invoice_type` (`INITIAL_MOVE_IN` | `MONTHLY_CYCLE`).
   - Snapshot tiền phòng & điện nước (tất cả tiền là `bigint` số nguyên `VND`):
     - `room_rent_vnd`
     - `prev_electric_index`, `curr_electric_index`, `electric_usage`, `electric_unit_price_vnd`, `electric_fee_vnd`, `electric_photo_path`
     - `prev_water_index`, `curr_water_index`, `water_usage`, `water_unit_price_vnd`, `water_fee_vnd`, `water_photo_path`
     - `total_amount_vnd`
   - `created_at`, `updated_at`.

---

## 2. Thiết kế Phân tầng Clean Architecture & Tích hợp PaddleOCR

- **`packages/shared` (`@motel/shared`)**:
  - Hợp đồng Zod DTO cho Đăng nhập (`LandlordLoginSchema`, `TenantRoomLoginSchema`), Phòng, Đợt thuê, Quét OCR, Hóa đơn và Báo cáo doanh thu Tháng/Năm.
- **`apps/api/src/domain/`**:
  - `phone-normalizer.ts`: Chuẩn hóa và kiểm tra SĐT mật khẩu phòng.
  - `billing-formula.ts`: `SimpleMonthlyBillingFormula` (tách biệt độc lập để giai đoạn sau dễ nâng cấp lên công thức chi tiết/bậc thang mà không chạm vào Controller hay DB).
  - `tenancy-turnover.ts`: Quy tắc nghiệp vụ đóng `Tenancy` cũ + sinh hóa đơn `INITIAL_MOVE_IN` chỉ gồm tiền phòng cho người thuê mới.
- **`apps/api/src/application/`**:
  - Các cổng `AuthTokenPort`, `RoomRepositoryPort`, `TenancyRepositoryPort`, `InvoiceRepositoryPort`, `PhotoStoragePort`, và `MeterOcrPort`.
- **`apps/api/src/infrastructure/`**:
  - `ocr/paddle-ocr-adapter.ts`: Chạy mô hình **PaddleOCR (`PP-OCR ONNX`)** trực tiếp trên Node.js trích xuất dãy chữ số từ ảnh đồng hồ.
  - `storage/local-photo-storage.ts`: Lưu ảnh đồng hồ vào thư mục `uploads/meters/YYYY-MM/` (đồng thời gắn volume bền vững trong `docker-compose.prod.yml`).
- **`apps/web` (Next.js App Router)**:
  - `/` — Trang chọn cổng đăng nhập nhanh: Tab **Người thuê xem hóa đơn** (Chọn phòng + Nhập SĐT) & Link **Quản lý khu trọ (Chủ trọ)**.
  - `/tenant/invoices` — Cổng Người thuê xem hóa đơn tháng hiện tại, bấm xem ảnh chụp đồng hồ điện/nước rõ nét và lịch sử tiền trọ các tháng của mình.
  - `/landlord/*` — Bảng điều khiển Chủ trọ: Quản lý Phòng & Đổi người thuê mới, Upload ảnh & Quét PaddleOCR chốt hóa đơn tháng, và Thống kê doanh thu Tháng & Năm.

---

## 3. Lộ trình Triển khai Theo Lát Cắt Kiểm Chứng (`tdd-delivery`)

Mỗi lát cắt hoàn thành đều phải vượt qua `node scripts/harness.mjs verify` (`lint + typecheck + test + build`):

1. **Slice 1 — Thực thi `FEAT-001` (Auth + Quản lý Phòng + Đổi người thuê mới)**:
   - Xây dựng Schema Drizzle & Migration, JWT/Cookie Auth 2 vai trò, Domain & API quản lý Phòng + Đổi người thuê (tự sinh hóa đơn đầu kỳ chỉ có tiền phòng), cùng Giao diện Quản lý Phòng & Đăng nhập.
2. **Slice 2 — Thực thi `FEAT-002` (Upload Ảnh + PaddleOCR ONNX + Chốt Hóa đơn Tháng)**:
   - Tích hợp `PaddleOcrOnnxAdapter` + Local Storage, Domain `SimpleMonthlyBillingFormula`, API upload/scan/issue invoice và Màn hình Chủ trọ chốt điện nước có đối chiếu ảnh.
3. **Slice 3 — Thực thi `FEAT-003` (Cổng Hóa đơn & Ảnh đồng hồ cho Người thuê)**:
   - Hoàn thiện API bảo mật theo `tenancyId` (bao gồm bảo vệ route xem ảnh đồng hồ) và Giao diện di động cho Người thuê xem hóa đơn + lịch sử các tháng.
4. **Slice 4 — Thực thi `FEAT-004` (Thống kê Doanh thu Tháng & Năm cho Chủ trọ)**:
   - Xây dựng truy vấn tổng hợp theo Tháng/Năm (bao gồm cả đợt thuê cũ `ENDED`), unit/integration tests kiểm chứng không mất doanh thu khi đổi khách và Màn hình Thống kê trực quan.
