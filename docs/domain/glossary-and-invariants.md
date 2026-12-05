# Domain Glossary & Core Invariants (Nghiệp vụ Quản lý Phòng trọ)

> **Purpose**: Establish a strict Ubiquitous Language between the Human Harness Engineer and AI Coding Agents. Code identifiers use the **English Term**; UI and business discussions use the **Thuật ngữ Tiếng Việt**.

## 1. Ubiquitous Language (Từ điển Nghiệp vụ Chuẩn)

| Code Term (English) | Thuật ngữ Tiếng Việt | Definition / Meaning |
| :--- | :--- | :--- |
| `LandlordAccount` | Tài khoản Chủ trọ | Tài khoản quản trị duy nhất của chủ nhà trọ dùng để quản lý phòng, người thuê, quét OCR điện nước và xem thống kê doanh thu. |
| `Room` | Phòng trọ | Đơn vị cho thuê vật lý (ví dụ: `P1`, `P201`, `P702-BE`), thuộc một `floor` (Tầng 1–7), lưu giá phòng cơ bản hiện hành (`baseRentVnd`), đơn giá điện/nước mặc định và tùy chọn `utilityGroupCode` nếu dùng chung đồng hồ. |
| `SharedUtilityCluster` | Cụm dùng chung đồng hồ | Nhóm các phòng dùng chung đồng hồ phụ (ví dụ cụm `CLUSTER_702` gồm `P702 bé` và `P702 to` chia sẻ đồng hồ điện bếp và nước riêng cho 2 phòng). |
| `Tenancy` | Đợt thuê phòng | Giai đoạn một người thuê sử dụng một `Room` gắn liền với thông tin cơ bản và **Số điện thoại (`tenantPhone`)** dùng làm mật khẩu truy cập phòng đó. Có trạng thái `ACTIVE` (đang ở) hoặc `ENDED` (đã chuyển đi). |
| `MeterPhoto` | Ảnh chụp đồng hồ | Tệp ảnh thực tế chụp đồng hồ điện hoặc đồng hồ nước hàng tháng, lưu trên ổ cứng máy chủ / Docker Volume để đối chứng minh bạch cho khách xem. |
| `OcrScanResult` | Kết quả quét PaddleOCR | Chỉ số đồng hồ ứng viên được trích xuất tự động từ `MeterPhoto` qua mô hình PaddleOCR (`PP-OCR ONNX`), hiển thị để Chủ trọ xác nhận trước khi chốt. |
| `MeterReading` | Chốt chỉ số điện / nước | Bản ghi chỉ số đồng hồ (`previousIndex`, `currentIndex`, `consumption`) đã được Chủ trọ xác nhận kèm đường dẫn `MeterPhoto` của kỳ tính tiền. |
| `BillingFormula` | Công thức tính tiền trọ | Hàm nghiệp vụ thuần túy tính tổng tiền tháng. Giai đoạn 1 dùng công thức cơ bản: `Tiền phòng + Điện tiêu thụ × Giá điện + Nước tiêu thụ × Giá nước` (mở rộng công thức chi tiết ở giai đoạn sau). |
| `Invoice` | Hóa đơn tiền phòng tháng | Phiếu báo tiền hàng tháng thuộc về một `Tenancy` cụ thể và một kỳ `billingMonth` (`YYYY-MM`). Có loại `INITIAL_MOVE_IN` (chỉ gồm tiền phòng khi mới nhận phòng) và `MONTHLY_CYCLE` (tiền phòng + điện + nước). |
| `RevenueSummary` | Thống kê doanh thu | Tổng hợp tiền phòng của tất cả các phòng theo **Tháng (`YYYY-MM`)** và **Năm (`YYYY`)**, tính trên toàn bộ các `Invoice` hợp lệ của cả đợt thuê đang ở (`ACTIVE`) lẫn đã chuyển đi (`ENDED`). |

---

## 2. Baseline Domain Invariants (Bất biến Nghiệp vụ Nền tảng)

Agents MUST enforce these rules in domain models and automated tests whenever relevant features are built:

1. **Integer VND Arithmetic (Tiền tệ số nguyên)**:
   - Mọi giá trị tiền tệ (`VND`) phải lưu trữ và tính toán bằng kiểu số nguyên (`integer` / `bigint`), tuyệt đối không dùng số thực dấu phẩy động (`float`/`double`).

2. **Single Active Tenancy per Room & Non-Destructive Turnover (Đổi người thuê không mất lịch sử thống kê)**:
   - Tại một thời điểm, mỗi `Room` chỉ có tối đa **01** `Tenancy` ở trạng thái `ACTIVE`.
   - Khi Chủ trọ cập nhật người thuê mới (đổi SĐT mật khẩu mới cho phòng):
     - Hệ thống chuyển `Tenancy` cũ sang `ENDED` (**không xóa vật lý hóa đơn cũ** trong DB để bảo toàn số liệu `RevenueSummary` theo tháng/năm cho Chủ trọ).
     - Tạo `Tenancy` mới (`ACTIVE`) gắn với SĐT mới, lưu mốc chỉ số điện/nước bàn giao ban đầu (`initialElectricIndex`, `initialWaterIndex`) và tự động phát hành **01 hóa đơn tháng hiện tại (`INITIAL_MOVE_IN`) chỉ chứa duy nhất tiền phòng cơ bản** (`electricUsage = 0`, `waterUsage = 0`).
     - Khách thuê đăng nhập bằng `(Room + SĐT)` chỉ truy vấn được các `Invoice` thuộc đúng `Tenancy` đang `ACTIVE` khớp SĐT đó (nhìn thấy hóa đơn đã được reset sạch sẽ, chỉ còn hóa đơn tiền phòng tháng hiện tại của mình).

3. **Immutable Historical Tariffs on Invoices (Đóng băng đơn giá lịch sử)**:
   - Khi Chủ trọ thay đổi giá phòng hoặc đơn giá điện/nước, các `Invoice` đã phát hành ở các tháng trước **tuyệt đối không** bị tính lại. Mỗi `Invoice` lưu snapshot giá phòng, đơn giá điện, đơn giá nước tại thời điểm tạo.

4. **Monotonic Meter Readings & Human-Confirmed OCR (Chỉ số đồng hồ không lùi & Duyệt OCR)**:
   - Kết quả quét từ PaddleOCR (`OcrScanResult`) luôn phải qua bước Chủ trọ xem ảnh đối chiếu và bấm xác nhận (cho phép sửa tay nếu ảnh chói đèn hoặc dính số thập phân màu đỏ trên đồng hồ cơ) trước khi lưu `MeterReading` chính thức.
   - Ràng buộc cứng: `currentIndex >= previousIndex` (số tiêu thụ không bao giờ âm).

5. **Dual-Mode Authentication Boundary (Phân tách xác thực Chủ trọ & Khách thuê)**:
   - Chỉ tồn tại tài khoản quản trị dành riêng cho Chủ trọ (`LANDLORD`).
   - Khách thuê (`TENANT`) không cần đăng ký tài khoản: chỉ chọn phòng từ danh sách phòng đang có người ở và nhập đúng SĐT đăng ký của đợt thuê `ACTIVE` tại phòng đó để nhận phiên xem hóa đơn chỉ đọc (`read-only`) của riêng phòng/đợt thuê đó.
