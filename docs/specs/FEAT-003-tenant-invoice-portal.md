# FEAT-003: Cổng tra cứu hóa đơn và ảnh đồng hồ điện nước cho Người thuê

- **ID**: `FEAT-003`
- **Status**: `draft`
- **Created**: 2026-12-04
- **Related Plan**: [PLAN-001-mvp-roadmap.md](../plans/PLAN-001-mvp-roadmap.md)

## 1. Business Goal (Mục tiêu nghiệp vụ)
Cung cấp trải nghiệm minh bạch, dễ dùng trên điện thoại cho Người thuê phòng:
- Chỉ cần chọn phòng đang ở và nhập mật khẩu là **Số điện thoại** của mình.
- Xem chi tiết hóa đơn tiền trọ hàng tháng (tiền phòng, số điện cũ -> mới, số nước cũ -> mới, thành tiền từng khoản và tổng cộng).
- Xem trực tiếp **ảnh chụp đồng hồ điện & đồng hồ nước** của từng tháng để tự đối chiếu không cần hỏi lại chủ trọ.
- Xem lại danh sách lịch sử tiền trọ qua các tháng kể từ lúc người đó bắt đầu thuê phòng (không bao giờ lẫn hóa đơn của người thuê cũ trước đó).

## 2. Scope & Non-Goals (Phạm vi)
- **In Scope**:
  - Trang đăng nhập dành cho Người thuê: Dropdown chọn Phòng đang có người thuê + Ô nhập Số điện thoại.
  - Trang Chi tiết Hóa đơn tháng mới nhất & Danh sách lịch sử hóa đơn các tháng theo SĐT/Đợt thuê hiện tại.
  - Trình xem ảnh phóng to (`Lightbox` / xem rõ nét trên di động) cho ảnh chụp đồng hồ điện và ảnh chụp đồng hồ nước của mỗi kỳ hóa đơn (nếu là hóa đơn `INITIAL_MOVE_IN` đầu kỳ chưa có ảnh chốt tháng thì hiển thị chú thích *"Hóa đơn nhận phòng mới — chỉ tính tiền phòng cơ bản"*).
  - Bảo mật truy cập ảnh & hóa đơn: Endpoint trả dữ liệu hóa đơn và ảnh đồng hồ kiểm tra quyền phiên đăng nhập để phòng A không xem trộm được hóa đơn/ảnh của phòng B.
- **Out of Scope (Chưa làm ở phiên bản này)**:
  - Tích hợp cổng thanh toán tự động webhook ngân hàng (giai đoạn sau có thể bổ sung mã VietQR động trên hóa đơn).

## 3. Domain Rules & Invariants (Quy tắc nghiệp vụ bất biến)
- **Rule 1 — Cô lập dữ liệu theo `Tenancy` (`Tenancy Scope Isolation`)**: Truy vấn danh sách hóa đơn của Người thuê bắt buộc lọc theo `tenancyId` gắn với cặp `(roomId, normalizedPhone, status = ACTIVE)`.
- **Rule 2 — Quyền chỉ đọc (`Read-Only`)**: Phiên đăng nhập `TENANT` tuyệt đối không được gọi bất kỳ API ghi/sửa/xóa nào của hệ thống.

## 4. Acceptance Criteria & Edge Cases (Tiêu chí nghiệm thu & Ca biên)
| ID | Scenario (Tình huống) | Given | When | Then (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| AC-1 | Xem hóa đơn tháng mới nhất kèm ảnh đồng hồ | Người thuê phòng `P.101` đăng nhập bằng SĐT hợp lệ | Mở trang Hóa đơn của tôi | Hiển thị nổi bật hóa đơn tháng gần nhất (chi tiết tiền phòng, số điện/nước cũ-mới, đơn giá, tổng tiền VND) kèm 2 ảnh chụp đồng hồ điện & nước bấm phóng to được. |
| AC-2 | Xem lịch sử tiền trọ qua nhiều tháng | Người thuê đã ở 4 tháng (`2026-09` đến `2026-12`) | Chuyển đổi hoặc cuộn xem danh sách các tháng | Hiển thị đầy đủ 4 hóa đơn sắp xếp từ mới nhất đến cũ nhất kèm tổng tiền từng tháng. |
| AC-3 | Người thuê mới vừa vào sau khi đổi chủ phòng | Phòng `P.101` vừa được Chủ trọ đổi sang SĐT người mới | Người mới đăng nhập vào `P.101` | Chỉ nhìn thấy duy nhất 01 hóa đơn tiền phòng của tháng hiện tại (`INITIAL_MOVE_IN`), hoàn toàn không thấy 4 hóa đơn của người cũ. |
| AC-4 | Ngăn truy cập chéo giữa các phòng | Người thuê đang đăng nhập phiên của `P.101` | Cố tình gọi API lấy hóa đơn hoặc ảnh đồng hồ thuộc `P.102` | Bị chặn với mã lỗi `403 FORBIDDEN`. |

## 5. Verification Strategy (Chiến lược kiểm chứng cho Agent)
- [ ] API Integration tests kiểm chứng cô lập dữ liệu giữa người thuê cũ / người thuê mới và giữa `P.101` / `P.102`.
- [ ] Kiểm tra giao diện responsive trên màn hình điện thoại & máy tính (`Next.js` build sạch).
- [ ] `node scripts/harness.mjs verify` passes cleanly.
