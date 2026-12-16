# FEAT-004: Thống kê tổng tiền phòng tất cả các phòng theo Tháng và Năm

- **ID**: `FEAT-004`
- **Status**: `done`
- **Created**: 2026-12-04
- **Updated**: 2026-12-15
- **Related Plan**: [PLAN-003-feat-004-revenue-analytics.md](../plans/PLAN-003-feat-004-revenue-analytics.md)

## 1. Business Goal (Mục tiêu nghiệp vụ)
Giúp Chủ trọ nắm bắt nhanh, chính xác bức tranh tài chính của toàn bộ khu trọ 7 tầng (19 phòng):
- Xem **tổng doanh thu theo Năm (`YYYY`)** và **từng Tháng (`01..12`)** trên **tất cả các phòng**, bóc tách rõ từng khoản: Tiền phòng, Dịch vụ chung, Phụ thu, Tiền điện, Tiền nước, cùng đối chiếu **Đã thực thu (`PAID`)** vs **Còn chưa thu (`UNPAID`)**.
- Bấm vào bất kỳ tháng nào (trên biểu đồ 12 tháng hoặc bảng tổng hợp) để xem **chi tiết từng phòng trong tháng đó** (hiển thị rõ khách thuê, trạng thái đợt thuê `ACTIVE` / `ENDED`, trạng thái thanh toán).
- Đảm bảo số liệu lịch sử toàn vẹn 100% ngay cả khi phòng đã nhiều lần đổi người thuê mới.

## 2. Baseline Đã Sẵn Sàng
- Bảng `invoices`, `tenancies` (`ACTIVE` & `ENDED`) và `rooms` đã có đầy đủ các cột số nguyên `bigint` (`room_rent_vnd`, `common_service_fee_vnd`, `extra_fee_vnd`, `electric_fee_vnd`, `water_fee_vnd`, `total_amount_vnd`, `payment_status`) — **không cần migration DB mới**.
- Thanh điều hướng cố định [LandlordShell.tsx](../../apps/web/src/components/LandlordShell.tsx) đã chuẩn bị sẵn nhánh `/landlord/analytics` và [LandlordHeader.tsx](../../apps/web/src/components/LandlordHeader.tsx) đã chừa sẵn tab `Thống kê`.
- CSDL local `motel_db` đã có sẵn dữ liệu mẫu trải dài `2025-10` đến `2026-12` cho 19 phòng.

## 3. Scope & Non-Goals (Phạm vi)
- **In Scope**:
  - Pure Domain Aggregator (`aggregateAnnualRevenue`) tính tổng hợp Năm & 12 Tháng bằng **số nguyên VND tuyệt đối**.
  - API bảo mật riêng cho `LANDLORD`:
    - `GET /api/v1/analytics/revenue?year=YYYY` — Trả về danh sách các năm có dữ liệu (`availableYears`), tổng hợp cả năm (Expected / Collected / Uncollected + bóc tách 5 khoản phí), mảng đủ 12 tháng (`01..12`), và chi tiết các hóa đơn theo từng tháng/phòng.
  - Trang `/landlord/analytics` (SSR tải sẵn dữ liệu, không nháy trang):
    1. Bộ chọn Năm (`SelectDropdown`, mặc định năm hiện tại) + 4 thẻ KPI tổng năm (**Tổng doanh thu phát sinh**, **Đã thực thu**, **Còn chưa thu**, **Số hóa đơn / Tỷ lệ thu**).
    2. **Biểu đồ cột tương tác 12 tháng** (cột chồng / phân biệt Đã thu vs Chưa thu; bấm vào cột tháng nào sẽ mở chi tiết tháng đó ngay bên dưới).
    3. **Bảng tổng hợp 12 tháng** (bóc tách Tiền phòng, Dịch vụ + Phụ thu, Điện, Nước, Tổng cộng, Đã thu / Chưa thu).
    4. **Chi tiết từng phòng trong tháng đang chọn** (có lọc theo Tầng hoặc trạng thái thanh toán, gắn nhãn rõ `Khách cũ đã chuyển đi` nếu đợt thuê là `ENDED`).
- **Out of Scope**:
  - Sổ chi phí sửa chữa / tiền điện nước tổng nộp EVN để tính lợi nhuận ròng (để giai đoạn sau nếu cần).
  - Xuất file Excel/PDF (có thể bổ sung nhanh sau nếu Chủ trọ yêu cầu).

## 4. Domain Rules & Invariants (Quy tắc nghiệp vụ bất biến)
- **Rule 1 — Toàn vẹn dữ liệu lịch sử (`Historical Completeness`)**: Tổng hợp doanh thu tính trên tất cả các hóa đơn phát sinh của **cả đợt thuê `ACTIVE` lẫn `ENDED`**.
- **Rule 2 — Đổi người trong cùng 1 tháng**: Nếu trong cùng 1 tháng phòng có cả hóa đơn của người cũ (`ENDED`) và hóa đơn của người mới (`ACTIVE`), tổng tháng cộng đủ cả hai hóa đơn và hiển thị rõ tên từng khách thuê + trạng thái đợt thuê.
- **Rule 3 — Số nguyên `VND` tuyệt đối**: Mọi phép cộng dồn dùng `addVnd` / `assertIntegerVnd`, không dùng số thực trôi dấu phẩy; tháng/năm không có dữ liệu trả về `0` (không `null`, không chia cho `0`).
- **Rule 4 — Phân quyền tuyệt đối**: Chỉ tài khoản `LANDLORD` mới được truy cập `/api/v1/analytics/revenue` và `/landlord/analytics`; `TENANT` hoặc chưa đăng nhập bị chặn `401`/`403`.

## 5. Acceptance Criteria & Edge Cases (Tiêu chí nghiệm thu & Ca biên)
| ID | Scenario (Tình huống) | Given | When | Then (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| AC-1 | Thống kê tổng doanh thu Tháng & đối chiếu Đã thu / Chưa thu | Tháng `2026-12` có `P301` (`3.500.000đ`, `PAID`) và `P302` (`2.800.000đ`, `UNPAID`) | Chủ trọ gọi API thống kê năm `2026` | Tháng `2026-12` trả tổng phát sinh `6.300.000 ₫`, đã thu `3.500.000 ₫`, chưa thu `2.800.000 ₫`, kèm chi tiết từng phòng. |
| AC-2 | Giữ nguyên doanh thu của người thuê cũ đã chuyển đi (`ENDED`) | `P101` có khách A (`ENDED`, 6 tháng × `3.000.000đ`) và khách B (`ACTIVE`, 6 tháng × `3.200.000đ`) trong cùng năm | Chủ trọ xem thống kê năm đó | Tổng năm của `P101` = `37.200.000 ₫` (không bị mất `18.000.000 ₫` của khách A). |
| AC-3 | Năm chưa có hóa đơn nào | Chủ trọ chọn năm `2024` chưa có dữ liệu | Gọi API `GET /api/v1/analytics/revenue?year=2024` | Trả về `totalExpectedVnd: 0`, `collectionRatePct: 0` và đúng 12 tháng (`01..12`) giá trị `0`. |
| AC-4 | Phân quyền bảo mật | Người thuê (`TENANT`) gọi API thống kê | Gọi `GET /api/v1/analytics/revenue?year=2026` | Bị từ chối ngay với mã `403 FORBIDDEN`. |

## 6. Verification Strategy (Chiến lược kiểm chứng)
- [x] Unit tests tầng `domain` cho `aggregateAnnualRevenue` (đủ 12 tháng, đổi người giữa năm, năm trống, số nguyên VND).
- [x] Integration tests qua zero-socket `test-http.ts` kiểm chứng `AC-1`..`AC-4` (bao gồm kịch bản đổi người thuê & phân quyền `403` cho `TENANT`).
- [x] Kiểm tra hiển thị SSR `/landlord/analytics`, biểu đồ 12 tháng, lọc tháng/phòng, và chuyển tab không nháy.
- [x] `node scripts/harness.mjs verify` pass 100%.
