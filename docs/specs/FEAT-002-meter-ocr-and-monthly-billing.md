# FEAT-002: Upload ảnh đồng hồ, Quét chỉ số PaddleOCR và Tính hóa đơn hàng tháng

- **ID**: `FEAT-002`
- **Status**: `done`
- **Created**: 2026-12-04
- **Updated**: 2026-12-08
- **Related Plan**: [PLAN-002-feat-002-ocr-billing.md](../plans/PLAN-002-feat-002-ocr-billing.md)

## 1. Business Goal (Mục tiêu nghiệp vụ)
Giúp Chủ trọ chốt tiền điện nước hàng tháng nhanh chóng, chính xác và minh bạch cho toàn bộ 19 phòng:
- Chụp/upload ảnh đồng hồ điện và ảnh đồng hồ nước của từng phòng (và đồng hồ chung cụm `CLUSTER_702` gồm `P702 bé` & `P702 to`).
- Hệ thống chạy mô hình **PaddleOCR (`PP-OCR ONNX` ngay trên Node.js)** tự động tiền xử lý ảnh, nhận diện chữ số trên mặt đồng hồ và gợi ý chỉ số mới vào form.
- Chủ trọ nhìn ảnh đối chiếu trực tiếp với kết quả OCR (chỉnh tay nếu ảnh bị lóa đèn/mờ), sau đó bấm chốt để hệ thống tính tổng tiền tháng bằng **số nguyên VND tuyệt đối** và phát hành hóa đơn kèm ảnh lên cổng Người thuê.

## 2. Baseline Đã Sẵn Sàng (Từ FEAT-001 & FEAT-003)
Các hạ tầng nền dưới đây đã được xây dựng, kiểm thử và đang hoạt động:
- API upload ảnh đồng hồ (`POST /api/v1/billing/upload-meter-photo`) dùng `multer`, lưu cục bộ tại `uploads/meters/YYYY-MM/` và phát ảnh có xác thực qua `GET /api/v1/uploads/meters/:month/:filename`.
- Công thức tính hóa đơn cơ bản `SimpleMonthlyBillingFormula` (đã hỗ trợ `roomRentVnd`, `commonServiceFeeVnd`, `extraFeeVnd`, `extraFeeNote`, tiền điện & nước).
- Giao diện nền `/landlord/billing`, `IssueInvoiceModal`, `MeterUploadCard` và trạng thái thanh toán `UNPAID` / `PAID` đồng bộ 2 chiều giữa Chủ trọ và Người thuê.
- Cổng `MeterOcrPort` đã tách biệt khỏi domain (hiện đang dùng `PaddleOcrAdapter` ở chế độ manual-confirm fallback).

## 3. Scope & Non-Goals cho FEAT-002
- **In Scope**:
  1. **PaddleOCR ONNX thật trên Node.js (`PaddleOcrOnnxAdapter`)**:
     - Cài đặt `ppu-paddle-ocr` + `onnxruntime-node` (kèm `sharp` để tự động xoay EXIF, cân chỉnh tương phản và chuẩn hóa kích thước ảnh trước khi đưa vào OCR).
     - Bộ lọc thuần domain (`extractMeterReadingFromOcrTokens`) để tách đúng dãy số chỉ số tiêu thụ (4–6 chữ số nguyên, loại bỏ số sê-ri, mã model công tơ, hoặc chữ số thập phân màu đỏ trên đồng hồ nước/điện cơ) và trả kèm `confidence`, `rawText`, `candidates`.
     - Cơ chế cache model ONNX cục bộ (`models/paddleocr/`) và khởi động an toàn (không chặn app nếu ảnh mờ/không đọc được -> trả `recognizedIndex: null` để Chủ trọ nhập tay).
  2. **Quy trình chốt đồng hồ chung Cụm `CLUSTER_702` (`P702 bé` & `P702 to`)**:
     - Cho phép Chủ trọ upload ảnh đồng hồ **điện bếp chung** và **nước chung** của cụm `702`, quét OCR/xác nhận chỉ số chung, sau đó tự động chia đều 50/50 vào hóa đơn tháng của cả `P702-BE` và `P702-TO` (xử lý làm tròn số nguyên VND minh bạch, có hiển thị rõ khoản điện bếp chung / nước chung trên hóa đơn).
  3. **Trải nghiệm đối chiếu ảnh & OCR trên `/landlord/billing`**:
     - Hiển thị badge độ tin cậy OCR (cao/trung bình/cần kiểm tra), cho phép chọn nhanh ứng viên số khác nếu ảnh có nhiều cụm số, phóng to ảnh đồng hồ ngay trong modal chốt số.
  4. **Sẵn sàng triển khai Production (Docker Volumes)**:
     - Gắn persistent volumes `uploads_meters:/app/uploads` và `ocr_models:/app/models` trong `docker-compose.prod.yml` và cấu hình `apps/api/Dockerfile` tương thích `onnxruntime-node` trên Linux.
- **Out of Scope**:
  - Công thức tính điện nước bậc thang phức tạp hoặc tính lẻ ngày giữa tháng.
  - Tính hao hụt điện tổng EVN toàn tòa nhà (Chủ dự án xác nhận chỉ tập trung đối chiếu chỉ số điện/nước thực tế từng phòng trong tháng).

## 4. Domain Rules & Invariants (Quy tắc nghiệp vụ bất biến)
Tham chiếu [glossary-and-invariants.md](../domain/glossary-and-invariants.md):
- **Rule 1 — Tự động lấy chỉ số kỳ trước (`previousIndex`)**:
  - Đợt thuê `ACTIVE` chưa có kỳ chốt trước: lấy `initialElectricIndex` / `initialWaterIndex`.
  - Đã có kỳ chốt trước: lấy `currentIndex` của kỳ gần nhất.
- **Rule 2 — Ràng buộc không lùi (`Monotonic Index`)**: `currentElectricIndex >= previousElectricIndex` và `currentWaterIndex >= previousWaterIndex` (lỗi `422 METER_INDEX_REGRESSED`).
- **Rule 3 — Snapshot đơn giá bất biến**: Hóa đơn phát hành phải lưu cứng `roomRentVnd`, `commonServiceFeeVnd`, `extraFeeVnd`, `electricUnitPriceVnd`, `waterUnitPriceVnd` tại thời điểm chốt.
- **Rule 4 — Chống trùng hóa đơn kỳ (`Unique Monthly Cycle per Tenancy`)**: Mỗi đợt thuê `Tenancy` có tối đa 01 hóa đơn cho mỗi tháng `YYYY-MM` (cho phép chốt lại/cập nhật trong cùng tháng).
- **Rule 5 — Chia cụm `CLUSTER_702` chính xác số nguyên VND**: Tổng tiền điện bếp chung và nước chung khi chia cho các phòng đang `ACTIVE` trong cụm phải dùng phép chia nguyên rõ ràng (không dùng số thực IEEE-754 trôi dấu phẩy).
- **Rule 6 — Domain không phụ thuộc OCR SDK**: Mọi logic lọc chuỗi chữ số và kiểm tra biên chỉ số phải nằm trong `apps/api/src/domain/` thuần TypeScript, không import `onnxruntime-node` hay `ppu-paddle-ocr`.

## 5. Acceptance Criteria & Edge Cases (Tiêu chí nghiệm thu & Ca biên)
| ID | Scenario (Tình huống) | Given | When | Then (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| AC-1 | Quét ảnh đồng hồ bằng PaddleOCR ONNX thành công | Chủ trọ upload ảnh đồng hồ điện rõ nét có dãy số `01458` | Gọi API upload & scan OCR | `PaddleOcrOnnxAdapter` trích xuất giá trị số nguyên `1458` (kèm `rawText`, `confidence`) trả về giao diện trong `< 5s` kèm URL ảnh đã lưu. |
| AC-2 | Ảnh đồng hồ bị mờ, lóa hoặc nhiều chữ nhiễu | Ảnh chứa chữ `kWh 220V 10(40)A` và số sê-ri `202300981234` bên cạnh chỉ số `02345` | Bộ lọc domain phân tích token OCR | Loại bỏ thông số kỹ thuật/số sê-ri quá dài, ưu tiên ứng viên gần `previousIndex` hoặc khớp định dạng 4–6 chữ số; nếu không có kết quả tin cậy thì trả `recognizedIndex: null` và vẫn lưu ảnh thành công. |
| AC-3 | Tính toán và phát hành hóa đơn tháng chuẩn xác | Phòng giá `3.000.000đ`, dịch vụ chung `300.000đ`, điện `3.500đ/kWh` (cũ `120`, mới `170`), nước `20.000đ/m³` (cũ `45`, mới `50`) | Chủ trọ xác nhận chốt kỳ `2027-01` | Điện `175.000đ`, nước `100.000đ`, tổng cộng đúng `3.575.000 VND` kèm ảnh đồng hồ. |
| AC-4 | Chặn nhập nhầm chỉ số mới thấp hơn chỉ số cũ | Chỉ số điện cũ là `170` | OCR đọc nhầm hoặc Chủ trọ gõ `160` và bấm lưu | Bị chặn bởi Domain Rule `METER_INDEX_REGRESSED` (`422`), yêu cầu kiểm tra lại chỉ số. |
| AC-5 | Chốt điện nước chung Cụm `CLUSTER_702` | Cả `P702-BE` và `P702-TO` đều đang có người thuê `ACTIVE` | Chủ trọ nhập/quét đồng hồ điện bếp chung (`+40 kWh`) và nước chung (`+6 m³`) | Mỗi phòng nhận đúng 50% phần tiêu thụ/tiền chung theo số nguyên VND, không sai lệch tổng và hiển thị minh bạch trên hóa đơn của cả 2 phòng. |
| AC-6 | Trường hợp chỉ 1 phòng trong `CLUSTER_702` có người thuê | `P702-BE` đang ở (`ACTIVE`), `P702-TO` đang trống (`VACANT`) | Chủ trọ chốt cụm `702` | Hệ thống cảnh báo rõ tỷ lệ chia (100% cho phòng đang ở hoặc giữ nguyên chia 2 theo lựa chọn Chủ trọ) thay vì chia nhầm âm thầm. |

## 6. Verification Strategy (Chiến lược kiểm chứng)
- [x] Unit tests tầng `domain` cho `extractMeterReadingFromOcrTokens` (nhiễu thông số công tơ, số có số 0 đứng đầu, số thập phân đỏ, ảnh rỗng).
- [x] Unit tests tầng `domain` cho công thức chia cụm `CLUSTER_702` (số chẵn, số lẻ 1 VND, 1 phòng trống).
- [x] Smoke test thực tế cho `PaddleOcrOnnxAdapter` trên bộ ảnh đồng hồ mẫu trong `apps/api/src/infrastructure/ocr/__fixtures__/`.
- [x] Integration tests qua zero-socket `test-http.ts` cho luồng upload -> OCR -> chốt hóa đơn -> đồng bộ `/tenant/invoices`.
- [x] `node scripts/harness.mjs verify` pass 100% (bao gồm boundary check, `<= 400` dòng/file, TypeScript, ESLint, Vitest, Next.js build).
