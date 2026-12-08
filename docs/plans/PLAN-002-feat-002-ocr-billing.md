# PLAN-002: Execution Plan & Resource Readiness for FEAT-002

- **Spec**: [FEAT-002-meter-ocr-and-monthly-billing.md](../specs/FEAT-002-meter-ocr-and-monthly-billing.md)
- **Status**: `completed`

## 1. Tài nguyên & Công cụ cần chuẩn bị (Resources Checklist)

### 1.1. NPM Packages cho `@motel/api` (sẽ cài ở Slice 2.2)
- **`ppu-paddle-ocr`**: SDK TypeScript chạy mô hình PaddleOCR (`PP-OCR` ONNX) trực tiếp trên Node.js (không cần cài Python trên máy Windows).
- **`onnxruntime-node`**: Runtime ONNX hiệu năng cao cho CPU trên Windows và Linux Docker.
- **`sharp`**: Tiền xử lý ảnh đồng hồ trước khi nhận diện (tự động xoay theo EXIF điện thoại, resize chiều rộng chuẩn ~1280px, tăng độ tương phản nhẹ giúp OCR đọc số rõ hơn).

### 1.2. Thư mục lưu trữ & Biến môi trường
- **Ảnh đồng hồ**: `uploads/meters/YYYY-MM/` (đã có `.gitignore` tránh commit ảnh thật).
- **Cache mô hình ONNX**: `models/paddleocr/` (cần thêm vào `.gitignore` và cấu hình biến `OCR_MODEL_DIR=./models/paddleocr` trong `.env.example` để không tải lại model mỗi lần khởi động server).
- **Chế độ vận hành OCR**: Biến `OCR_ENGINE=onnx|manual` (mặc định `onnx` ở dev/prod; trong môi trường test tự động CI có thể dùng mock `MeterOcrPort` để chạy nhanh `< 1s`).

### 1.3. Dữ liệu ảnh mẫu kiểm thử (Test Fixtures)
- Thư mục: `apps/api/src/infrastructure/ocr/__fixtures__/`
- Cần **2–3 ảnh chụp đồng hồ điện & đồng hồ nước thực tế** (do Chủ trọ cung cấp nếu có) + **1–2 ảnh tổng hợp (synthetic)** dùng để:
  - Tinh chỉnh bộ lọc chữ số `extractMeterReadingFromOcrTokens` sát với loại công tơ thực tế của nhà trọ (đồng hồ cơ 5 số, đồng hồ điện tử, vạch số đỏ).
  - Chạy smoke test đo tốc độ và độ chính xác của `PaddleOcrOnnxAdapter` ngay trên máy local.

### 1.4. Hạ tầng Production Docker
- Cập nhật `docker-compose.prod.yml` bổ sung 2 named volumes:
  - `uploads_meters:/app/uploads`
  - `ocr_models:/app/models`
- Kiểm tra base image trong `apps/api/Dockerfile` (ưu tiên `node:22-bookworm-slim` nếu `alpine`/musl gặp vấn đề tương thích native binary với `onnxruntime-node` hoặc `sharp`).

---

## 2. Architectural Touchpoints
- **Shared (`packages/shared/src/billing.ts`)**:
  - Mở rộng `OcrScanResult` thêm `candidates?: number[]` và `processingMs?: number`.
  - Bổ sung DTO cho chốt đồng hồ chung `CLUSTER_702` (`Cluster702MeterInput`, `Cluster702Preview`).
- **Domain (`apps/api/src/domain/`)**:
  - `services/meter-ocr-parser.ts`: Hàm thuần `extractMeterReadingFromOcrTokens(tokens, options)` lọc nhiễu và chọn ứng viên chỉ số hợp lý nhất (0 dependency ngoài).
  - `services/cluster-702-billing.ts`: Hàm thuần tính toán chia điện bếp chung & nước chung cho cụm `P702-BE` / `P702-TO` theo số nguyên VND.
- **Application (`apps/api/src/application/`)**:
  - Mở rộng `MeterOcrPort` (tùy chọn truyền `previousIndex` gợi ý để parser chấm điểm ứng viên tốt hơn).
  - Use-case chốt cụm `CLUSTER_702` trong `BillingService`.
- **Infrastructure (`apps/api/src/infrastructure/`)**:
  - `ocr/paddle-ocr-onnx-adapter.ts`: Thực thi `MeterOcrPort` bằng `sharp` + `ppu-paddle-ocr` + `onnxruntime-node`, singleton warmup, fallback an toàn khi lỗi.
  - Migration DB (nếu lưu thêm thông tin chia cụm `CLUSTER_702` trên bảng `invoices` hoặc bảng `shared_meter_readings`).
- **Presentation (`apps/api/src/presentation/` & `apps/web/src/components/billing/`)**:
  - Nâng cấp `MeterUploadCard.tsx` hiển thị độ tin cậy OCR, chọn nhanh `candidates`, xem ảnh phóng to khi đối chiếu.
  - Thêm thẻ/modal chốt đồng hồ chung **Cụm 702 (`P702 bé` & `P702 to`)** trên `/landlord/billing`.

---

## 3. Ordered Delivery Slices (Red -> Green -> Verify)

1. **Slice 2.1 — Domain OCR Digit Parser & Cluster 702 Split Math (Pure TDD)**
   - [ ] Viết unit tests cho `extractMeterReadingFromOcrTokens` (nhiễu chữ `kWh`, số sê-ri dài, số 0 đầu chuỗi, gợi ý gần `previousIndex`, ảnh rỗng).
   - [ ] Viết unit tests cho `calculateCluster702Split` (chia 50/50 số nguyên VND, xử lý số lẻ, trường hợp 1 phòng trống).
   - [ ] Implement 2 module thuần trong `apps/api/src/domain/services/`.
   - [ ] Chạy `node scripts/harness.mjs verify`.

2. **Slice 2.2 — Real PaddleOCR ONNX Adapter (`ppu-paddle-ocr` + `onnxruntime-node` + `sharp`)**
   - [ ] Cài đặt dependencies cho `@motel/api`, cấu hình `.gitignore` & `.env.example` cho `models/paddleocr/`.
   - [ ] Implement `PaddleOcrOnnxAdapter` với tiền xử lý `sharp`, gọi `ppu-paddle-ocr`, lọc kết quả qua domain parser và có fallback an toàn.
   - [ ] Thêm ảnh mẫu vào `__fixtures__/` và viết smoke test xác nhận nhận diện đúng trên máy local.
   - [ ] Chạy `node scripts/harness.mjs verify`.

3. **Slice 2.3 — Cluster 702 Shared Meter Workflow & Enhanced Billing OCR UI**
   - [ ] Cập nhật schema DB (nếu cần), API endpoints và `@motel/shared` DTOs.
   - [ ] Nâng cấp `MeterUploadCard` (hiển thị badge độ tin cậy, chọn nhanh ứng viên số, phóng to ảnh đối chiếu).
   - [ ] Thêm luồng chốt điện bếp & nước chung cho cụm `CLUSTER_702` trên `/landlord/billing` và hiển thị rõ ràng trên hóa đơn Người thuê.
   - [ ] Viết integration tests qua `test-http.ts` và chạy `node scripts/harness.mjs verify`.

4. **Slice 2.4 — Docker Volume & Deployment Hardening + Backlog Update**
   - [ ] Cập nhật `docker-compose.prod.yml` (`uploads_meters`, `ocr_models`) và kiểm tra tương thích `apps/api/Dockerfile`.
   - [ ] Cập nhật trạng thái `FEAT-002` thành `done` trong `docs/specs/backlog.json`.
   - [ ] Chạy kiểm tra cuối cùng `node scripts/harness.mjs verify`.
