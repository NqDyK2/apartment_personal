# FEAT-002: Upload ảnh đồng hồ, Quét chỉ số PaddleOCR và Tính hóa đơn hàng tháng

- **ID**: `FEAT-002`
- **Status**: `draft`
- **Created**: 2026-12-04
- **Related Plan**: [PLAN-001-mvp-roadmap.md](../plans/PLAN-001-mvp-roadmap.md)

## 1. Business Goal (Mục tiêu nghiệp vụ)
Giúp Chủ trọ chốt tiền điện nước hàng tháng nhanh chóng và minh bạch:
- Chụp/upload ảnh đồng hồ điện và ảnh đồng hồ nước của từng phòng.
- Hệ thống chạy mô hình **PaddleOCR (`PP-OCR ONNX` ngay trên Node.js)** tự động đọc chữ số trên đồng hồ và điền sẵn vào form.
- Chủ trọ nhìn ảnh đối chiếu chỉ số vừa quét (chỉnh lại nếu ảnh mờ/lóa đèn), sau đó bấm chốt để hệ thống tự động tính tổng tiền phòng tháng đó theo công thức cơ bản và phát hành hóa đơn kèm ảnh cho khách thuê xem.

## 2. Scope & Non-Goals (Phạm vi)
- **In Scope**:
  - Upload tệp ảnh đồng hồ điện & nước (`jpg`, `png`, `webp`, giới hạn `<= 10MB`/ảnh), lưu trữ trên ổ cứng máy chủ (`uploads/meters/YYYY-MM/`) và gắn Docker Volume khi deploy.
  - Cổng trừu tượng `MeterOcrPort` ở tầng `application` và bộ thực thi `PaddleOcrOnnxAdapter` ở tầng `infrastructure` trích xuất chuỗi chữ số chỉ số đồng hồ + độ tin cậy (`confidence`).
  - Màn hình Chốt Điện Nước cho Chủ trọ: Upload 2 ảnh -> Hiển thị kết quả PaddleOCR + chỉ số kỳ trước -> Tự động nhẩm trước số tiêu thụ & thành tiền -> Bấm **Xác nhận & Phát hành hóa đơn**.
  - Công thức tính tiền giai đoạn 1 (`SimpleMonthlyBillingFormula` trong `domain/`):
    $$\text{Tổng tiền} = \text{Tiền phòng} + (\text{Điện mới} - \text{Điện cũ}) \times \text{Đơn giá điện} + (\text{Nước mới} - \text{Nước cũ}) \times \text{Đơn giá nước}$$
    *(Lưu ý mở rộng: Cụm `CLUSTER_702` gồm `P702 bé` và `P702 to` có đồng hồ điện bếp & đồng hồ nước riêng chia đều cho 2 phòng).*
- **Out of Scope (Chưa làm ở phiên bản này)**:
  - Công thức tính điện nước bậc thang phức tạp, tính lẻ ngày hoặc phí phụ thu biến đổi (sẽ nâng cấp riêng trong module `BillingFormula` ở giai đoạn sau theo kế hoạch của chủ dự án).

## 3. Domain Rules & Invariants (Quy tắc nghiệp vụ bất biến)
Tham chiếu [glossary-and-invariants.md](../domain/glossary-and-invariants.md):
- **Rule 1 — Tự động lấy chỉ số kỳ trước (`previousIndex`)**:
  - Nếu đợt thuê `ACTIVE` chưa có kỳ chốt điện nước nào trước đó: lấy `initialElectricIndex` và `initialWaterIndex` lúc bàn giao phòng.
  - Nếu đã có kỳ chốt trước: lấy `currentIndex` của kỳ gần nhất làm `previousIndex` cho kỳ này.
- **Rule 2 — Ràng buộc không lùi (`Monotonic Index`)**: `currentElectricIndex >= previousElectricIndex` và `currentWaterIndex >= previousWaterIndex`. Nếu nhỏ hơn, từ chối tạo hóa đơn với mã lỗi `METER_INDEX_REGRESSED`.
- **Rule 3 — Snapshot đơn giá bất biến**: Hóa đơn phát hành phải lưu cứng `roomRentVnd`, `electricUnitPriceVnd`, `waterUnitPriceVnd` tại thời điểm chốt.
- **Rule 4 — Chống trùng hóa đơn kỳ (`Unique Monthly Cycle per Tenancy`)**: Mỗi đợt thuê `Tenancy` chỉ có tối đa 01 hóa đơn `MONTHLY_CYCLE` cho mỗi tháng `YYYY-MM` (cho phép cập nhật/chốt lại nếu chủ trọ sửa sai trong cùng tháng đó).

## 4. Acceptance Criteria & Edge Cases (Tiêu chí nghiệm thu & Ca biên)
| ID | Scenario (Tình huống) | Given | When | Then (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| AC-1 | Quét ảnh đồng hồ bằng PaddleOCR thành công | Chủ trọ upload ảnh đồng hồ điện rõ nét có dãy số `01458` | Gọi API quét OCR | `PaddleOcrOnnxAdapter` trích xuất giá trị số nguyên `1458` (kèm chuỗi gốc `01458`) trả về giao diện trong `< 3s` kèm đường dẫn ảnh đã lưu. |
| AC-2 | Ảnh đồng hồ bị mờ hoặc không đọc được số | Chủ trọ upload ảnh bị lóa sáng hoàn toàn | PaddleOCR không tìm thấy cụm chữ số hợp lệ | API vẫn lưu ảnh thành công, trả `recognizedIndex: null` kèm thông báo nhắc Chủ trọ nhập tay chỉ số từ ảnh chụp. |
| AC-3 | Tính toán và phát hành hóa đơn tháng chuẩn xác | Phòng giá `3.000.000đ`, điện `3.500đ/kWh` (cũ `120`, mới `170`), nước `20.000đ/m³` (cũ `45`, mới `50`) | Chủ trọ bấm Xác nhận chốt kỳ `2027-01` | Tiêu thụ điện = `50 kWh` (`175.000đ`), nước = `5 m³` (`100.000đ`), phát hành hóa đơn `2027-01` tổng cộng đúng `3.275.000 VND` kèm 2 ảnh đồng hồ. |
| AC-4 | Chặn nhập nhầm chỉ số mới thấp hơn chỉ số cũ | Chỉ số điện cũ là `170` | OCR đọc nhầm hoặc Chủ trọ gõ `160` và bấm lưu | Bị chặn bởi Domain Rule `METER_INDEX_REGRESSED` (`422`), yêu cầu kiểm tra lại chỉ số. |
| AC-5 | Chốt điện nước ngay trong tháng đầu người mới vừa vào | Tháng `2026-12` đã có hóa đơn `INITIAL_MOVE_IN` (chỉ có tiền phòng) của người mới | Cuối tháng `2026-12` Chủ trọ muốn cập nhật thêm điện nước cho chính tháng `2026-12` hoặc chốt sang tháng `2027-01` | Hệ thống hỗ trợ nâng cấp hóa đơn tháng hiện tại hoặc tạo mới hóa đơn tháng kế tiếp mà không bị nhân đôi tiền phòng trong cùng 1 tháng của cùng 1 người thuê. |

## 5. Verification Strategy (Chiến lược kiểm chứng cho Agent)
- [ ] Unit tests tầng `domain` cho `SimpleMonthlyBillingFormula` (kiểm tra số nguyên VND, biên tiêu thụ bằng `0`, lỗi chỉ số lùi).
- [ ] Unit/Integration tests với Mock `MeterOcrPort` và smoke test thực tế cho `PaddleOcrOnnxAdapter` trên ảnh đồng hồ mẫu.
- [ ] `node scripts/harness.mjs verify` passes cleanly.
