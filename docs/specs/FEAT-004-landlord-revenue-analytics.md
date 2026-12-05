# FEAT-004: Thống kê tổng tiền phòng tất cả các phòng theo Tháng và Năm

- **ID**: `FEAT-004`
- **Status**: `draft`
- **Created**: 2026-12-04
- **Related Plan**: [PLAN-001-mvp-roadmap.md](../plans/PLAN-001-mvp-roadmap.md)

## 1. Business Goal (Mục tiêu nghiệp vụ)
Giúp Chủ trọ nắm bắt chính xác bức tranh tài chính của toàn bộ khu trọ:
- Xem tổng tiền phòng (gồm tiền thuê phòng + tiền điện + tiền nước) của **tất cả các phòng** gom nhóm theo từng **Tháng** trong năm và tổng kết theo **Năm**.
- Đảm bảo số liệu thống kê luôn đầy đủ, chính xác ngay cả khi các phòng đã nhiều lần đổi người thuê mới (nhờ cơ chế lưu trữ lịch sử `Tenancy` `ENDED`).

## 2. Scope & Non-Goals (Phạm vi)
- **In Scope**:
  - API & Màn hình Báo cáo Thống kê Doanh thu dành riêng cho Chủ trọ (`LANDLORD`).
  - Bộ lọc chọn Năm (`YYYY`, mặc định năm hiện tại) hiển thị:
    1. **Tổng doanh thu cả năm** của toàn khu trọ (bóc tách rõ: Tổng tiền phòng cơ bản + Tổng tiền điện + Tổng tiền nước = Tổng cộng `VND`).
    2. **Bảng thống kê theo 12 Tháng** trong năm (tháng nào có bao nhiêu phòng phát sinh hóa đơn, tổng tiền từng tháng).
    3. **Chi tiết từng Phòng trong một Tháng được chọn** (xem phòng nào thu bao nhiêu, của đợt thuê/khách nào trong tháng đó).
- **Out of Scope (Chưa làm ở phiên bản này)**:
  - Quản lý sổ chi phí sửa chữa/điện nước tổng nộp cho nhà nước để tính lợi nhuận ròng (có thể mở rộng ở giai đoạn 2).

## 3. Domain Rules & Invariants (Quy tắc nghiệp vụ bất biến)
- **Rule 1 — Toàn vẹn dữ liệu lịch sử (`Historical Completeness`)**: Phép cộng thống kê doanh thu tính trên tất cả các `Invoice` hợp lệ (`status != VOIDED`) của cả `Tenancy` đang `ACTIVE` lẫn `Tenancy` đã `ENDED`.
- **Rule 2 — Trường hợp 1 phòng đổi người ngay trong cùng 1 tháng**: Nếu trong cùng tháng `2026-12`, người cũ trả phòng đầu tháng (có hóa đơn tất toán) và người mới dọn vào giữa tháng (có hóa đơn `INITIAL_MOVE_IN`), thống kê tháng `2026-12` của phòng đó cộng chính xác cả hai hóa đơn thực tế phát sinh và hiển thị rõ từng đợt thuê.
- **Rule 3 — Toán học số nguyên `VND`**: Toàn bộ phép `SUM` trong SQL và tổng hợp tầng `domain` trả về kiểu số nguyên chính xác (`number` an toàn từ `bigint`), không sai lệch 1 đồng.

## 4. Acceptance Criteria & Edge Cases (Tiêu chí nghiệm thu & Ca biên)
| ID | Scenario (Tình huống) | Given | When | Then (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| AC-1 | Thống kê theo Tháng của tất cả các phòng | Tháng `2026-12` có `P.101` (`3.275.000đ`) và `P.102` (`2.850.000đ`) | Chủ trọ xem thống kê tháng `2026-12` | Tổng doanh thu tháng hiển thị đúng `6.125.000 ₫` kèm bảng chi tiết từng phòng. |
| AC-2 | Thống kê theo Năm giữ nguyên doanh thu của người thuê cũ đã chuyển đi | `P.101` có khách A ở từ tháng `01..06` (mỗi tháng `3.000.000đ`), tháng `07` đổi sang khách B (reset hóa đơn phòng cho khách B, khách B ở từ `07..12` mỗi tháng `3.200.000đ`) | Chủ trọ xem thống kê cả năm | Doanh thu năm của `P.101` tính đủ 12 tháng = `6 × 3.000.000 + 6 × 3.200.000 = 37.200.000 ₫` (không bị mất `18.000.000 ₫` của 6 tháng đầu). |
| AC-3 | Năm/Tháng chưa có hóa đơn nào | Chủ trọ chọn năm `2025` chưa có dữ liệu | Gọi API thống kê | Trả về tổng `0 ₫` và danh sách 12 tháng giá trị `0 ₫` (không trả `null` hay lỗi chia cho 0). |
| AC-4 | Phân quyền bảo mật | Người thuê (`TENANT`) cố truy cập API thống kê doanh thu | Gọi `GET /api/v1/analytics/revenue` | Bị từ chối ngay với mã `401`/`403` (chỉ `LANDLORD` được xem). |

## 5. Verification Strategy (Chiến lược kiểm chứng cho Agent)
- [ ] Unit/Integration tests kiểm chứng kịch bản đổi người thuê giữa năm vẫn giữ nguyên tổng thống kê năm (`AC-2`).
- [ ] Kiểm tra hiển thị biểu đồ/bảng thống kê Tháng & Năm trên giao diện Chủ trọ.
- [ ] `node scripts/harness.mjs verify` passes cleanly.
