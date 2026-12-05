# Cẩm nang Thực hành Harness Engineer (Motel Management Project)

Tài liệu này dành riêng cho **bạn (Human Harness Engineer)** để làm chủ bộ Kit vừa xây dựng và rèn luyện kỹ năng thiết kế hệ thống điều khiển AI Agent thông qua dự án Quản lý Kinh doanh Phòng trọ.

---

## 1. Tư duy Cốt lõi: `Agent = Model + Harness`

Khi làm việc ở vai trò **Harness Engineer**, sản phẩm chính bạn chế tạo không chỉ là ứng dụng quản lý phòng trọ, mà là **cỗ máy sản xuất phần mềm tự hành an toàn** bao quanh mô hình ngôn ngữ (LLM):

| Tầng điều khiển | Thành phần trong Bộ Kit | Giải quyết vấn đề gì của LLM? |
| :--- | :--- | :--- |
| **1. Feedforward (Định hướng trước)** | [AGENTS.md](../AGENTS.md), [glossary-and-invariants.md](./domain/glossary-and-invariants.md), [overview.md](./architecture/overview.md) | Chống "ngộ độc ngữ cảnh" (context bloat) nhờ Progressive Disclosure và chống hiểu sai thuật ngữ nghiệp vụ nhà trọ (cọc, điện nước, VND nguyên). |
| **2. Procedural (Quy trình chuẩn)** | `.agents/skills/*` (`spec-driven-feature`, `tdd-delivery`, `harness-doctor`, `architecture-gardener`) | Dạy Agent quy trình làm việc từng bước khi cần (on-demand) mà không tốn token ở mọi câu chat. |
| **3. Feedback & Guardrails (Phản hồi & Chốt chặn)** | `.agents/hooks.json`, `scripts/harness.mjs`, [harness.config.json](../harness.config.json) | Chặn lệnh phá hoại (`PreToolUse`), kiểm tra ngân sách dòng `AGENTS.md`, link tài liệu, biên kiến trúc `domain` và ép kiểm chứng trước khi kết thúc lượt (`Stop`). |
| **4. Continuous Evolution (Tiến hóa liên tục)** | [friction-log.md](./quality/friction-log.md), `.harness/logs/events.jsonl` | Biến mọi sai lầm của Agent thành một luật kiểm tra cơ học vĩnh viễn. |

---

## 2. Quy trình Vận hành Chuẩn khi Bắt đầu Dự án

### Bước 0: Chốt Tech Stack (Chỉ làm 1 lần khi bạn sẵn sàng code)
Hiện tại `project.stackSelected = false` trong [harness.config.json](../harness.config.json). Khi bạn muốn chọn công nghệ (ví dụ: Next.js + Prisma, hoặc NestJS + PostgreSQL, hoặc FastAPI...):
- Chỉ cần bảo Agent: *"Hãy dùng skill `architecture-gardener` để cùng tôi chốt tech stack và cấu hình vào harness."*
- Agent sẽ tạo `ADR-0002`, khởi tạo khung `src/` theo 4 tầng Clean Architecture và gắn lệnh `lint`, `typecheck`, `test`, `build` vào `harness.config.json`.

### Bước 1: Đưa ý tưởng tính năng -> Biến thành Spec chặt chẽ
Khi bạn muốn thêm tính năng mới (chưa cần nghĩ hết chi tiết ngay từ đầu):
- Hãy nói: *"Tôi muốn làm tính năng quản lý danh sách phòng và hợp đồng thuê mới."* (Bạn cũng có thể kết hợp lệnh `/grill-me` hoặc `/plan` trên thanh chat để Agent phỏng vấn sâu hơn).
- Agent sẽ kích hoạt skill `spec-driven-feature`, hỏi bạn các ca biên dễ sót (như ở ghép, giữ cọc, tính lẻ ngày), sau đó chạy `new-spec` tạo file `docs/specs/FEAT-001-*.md` và ghi vào [backlog.json](./specs/backlog.json).

### Bước 2: Duyệt Spec -> Giao Agent thực thi TDD tự động
- Sau khi bạn đọc lướt bảng `Acceptance Criteria` trong file Spec và gật đầu duyệt, Agent sẽ kích hoạt `tdd-delivery`:
  1. Viết test cho các ca biên nghiệp vụ trước (`Red`).
  2. Viết logic thuần trong `src/domain/` không dính dáng DB/UI (`Green`).
  3. Chạy `node scripts/harness.mjs verify` kiểm tra toàn bộ quy tắc kiến trúc và test (`Verify`).

### Bước 3: Luyện phản xạ "Sửa Harness, Đừng Chỉ Sửa Code"
Đây là kỹ năng phân biệt một Senior Harness Engineer với người dùng AI thông thường:
- Mỗi khi Agent làm sai ý bạn (ví dụ: dùng kiểu `float` tính tiền điện, tạo file dài 800 dòng, hoặc import thẳng ORM vào `domain`), **đừng chỉ bảo Agent sửa dòng code đó**.
- Hãy gọi: *"Dùng skill `harness-doctor` ghi nhận lỗi này và nâng cấp bộ kiểm tra để không lặp lại."*

---

## 3. Các Lệnh Điều khiển Nhanh cho Bạn

Bạn có thể chạy trực tiếp bằng PowerShell hoặc nhờ Agent chạy:

```powershell
# 1. Xem bảng điều khiển sức khỏe của Harness & tiến độ Backlog
.\harness.ps1 status

# 2. Chạy toàn bộ bộ kiểm định (JSON, ngân sách AGENTS.md, link Markdown, Clean Architecture, Test)
.\harness.ps1 verify

# 3. Tạo nhanh một đặc tả tính năng mới
.\harness.ps1 new-spec utility-billing "Chốt chỉ số điện nước và phát hành hóa đơn tháng"

# 4. Tạo bản ghi quyết định kiến trúc (ADR)
.\harness.ps1 new-adr "Chon co so du lieu va ORM"

# 5. Ghi nhận một điểm nghẽn/lỗi của Agent để cải tiến Harness
.\harness.ps1 log-friction "Agent quên kiểm tra chỉ số đồng hồ mới nhỏ hơn chỉ số cũ"

# 6. Đổi chế độ siết của Guardrails: observe (chỉ quan sát) | balanced (mặc định) | strict (bắt buộc chạy full verify sau mọi chỉnh sửa)
.\harness.ps1 mode strict
```

---

## 4. 5 Bài Tập Thực Chiến Để Nâng Trình Harness Engineer

Khi bắt đầu đi vào tính năng phòng trọ, bạn hãy lần lượt thử 5 thử thách này:
1. **Custom Domain Linter**: Viết thêm một rule nhỏ trong `scripts/harness-lib.mjs` cấm xuất hiện phép chia tiền tệ không qua hàm làm tròn chuẩn trong thư mục `src/domain/`.
2. **Context Scoping**: Khi thư mục `src/presentation/` bắt đầu có UI phức tạp, hãy tạo thêm file `src/presentation/AGENTS.md` chứa quy ước giao diện riêng để giữ file [AGENTS.md](../AGENTS.md) gốc luôn dưới 100 dòng.
3. **Telemetry Review**: Mở file `.harness/logs/events.jsonl` sau vài phiên làm việc để xem `Stop` hook đã tự động chặn bao nhiêu lần Agent định kết thúc sớm khi chưa pass kiểm tra.
4. **Strict Autonomous Run**: Chuyển sang `.\harness.ps1 mode strict` và dùng lệnh `/goal` giao cho Agent hoàn thành trọn vẹn 1 Spec từ đầu đến cuối mà không cần bạn can thiệp giữa chừng.
5. **Adversarial Edge-Case Spec**: Đưa bài toán hóc búa nhất của nhà trọ (khách chuyển từ phòng đơn sang phòng đôi vào ngày 12 giữa tháng, đồng hồ điện phòng cũ vừa thay mới ngày 05) để kiểm chứng sức mạnh của `spec-driven-feature` + `tdd-delivery`.
