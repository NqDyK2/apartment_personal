# PLAN-003: Execution Plan & Resource Readiness for FEAT-004

- **Spec**: [FEAT-004-landlord-revenue-analytics.md](../specs/FEAT-004-landlord-revenue-analytics.md)
- **Status**: `completed`

## 1. Tài nguyên & Hạ tầng (Resources Checklist)
- **NPM Packages mới cần cài**: **Không cần cài thêm gói nào**!
  - Biểu đồ 12 tháng dùng **SVG / Tailwind responsive chart thuần** (nhẹ, không xung đột React 19, tương tác click trực tiếp vào từng tháng, đồng bộ hoàn toàn bảng màu Teal `#0F766E` / Sky `#0369A1` / Rose `#BE123C`).
  - Chọn năm dùng sẵn `SelectDropdown` và icon `@phosphor-icons/react`.
- **Database Migration**: **Không cần migration mới** (bảng `invoices` + `tenancies` + `rooms` đã đủ toàn bộ cột cần thiết).
- **Dữ liệu test sẵn có**: CSDL local `motel_db` đã có sẵn 19 phòng hoạt động và dữ liệu hóa đơn từ `2025-10` đến `2026-12` (đủ test đa năm `2025` & `2026`).

---

## 2. Architectural Touchpoints
- **Shared (`packages/shared/src/contracts/analytics.ts`)**:
  - `RevenueInvoiceRowSchema` (mỗi hóa đơn gồm `roomCode`, `roomFloor`, `tenantName`, `tenancyStatus`, 5 khoản phí, `totalAmountVnd`, `paymentStatus`).
  - `MonthlyRevenueSummarySchema` (tổng hợp 1 tháng `01..12` + `invoiceCount`, `paidCount`).
  - `AnnualRevenueAnalyticsResponseSchema` (`year`, `availableYears`, `summary`, `months` [12 phần tử], `invoices`).
- **Domain (`apps/api/src/domain/services/revenue-aggregator.ts`)**:
  - Hàm thuần `aggregateAnnualRevenue(year, rows, availableYears)` tính tổng năm, bóc tách 5 khoản tiền, tỷ lệ thu và mảng chuẩn 12 tháng bằng số nguyên `VND` (0 dependency ngoài).
- **Application (`apps/api/src/application/`)**:
  - `ports/analytics-ports.ts`: `AnalyticsRepositoryPort` (`listInvoicesForYear`, `listAvailableBillingYears`).
  - `use-cases/analytics-use-cases.ts`: `GetAnnualRevenueAnalyticsUseCase`.
- **Infrastructure (`apps/api/src/infrastructure/db/drizzle-analytics-repo.ts`)**:
  - Query Drizzle JOIN `invoices` + `rooms` + `tenancies` (KHÔNG lọc `tenancies.status = 'ACTIVE'` để giữ đủ lịch sử `ENDED`!).
- **Presentation (`apps/api/src/presentation/` & `apps/web/src/`)**:
  - Backend: `routes/analytics-routes.ts` (`GET /api/v1/analytics/revenue?year=YYYY`, bảo vệ `requireRole('LANDLORD')`).
  - Frontend:
    - Mở khóa tab **Thống kê** trong `LandlordHeader.tsx` trỏ tới `/landlord/analytics`.
    - `apps/web/src/app/landlord/analytics/page.tsx` (SSR tải sẵn dữ liệu năm hiện tại).
    - `apps/web/src/components/LandlordAnalyticsView.tsx` (KPI năm + chọn năm + điều phối tháng đang chọn).
    - `apps/web/src/components/RevenueMonthlyChart.tsx` (biểu đồ cột 12 tháng Đã thu / Chưa thu tương tác click chọn tháng).
    - `apps/web/src/components/RevenueMonthDetailTable.tsx` (bảng chi tiết từng phòng của tháng đang chọn + lọc tầng/trạng thái).

---

## 3. Ordered Delivery Slices (Red -> Green -> Verify)

1. **Slice 4.1 — Shared Contracts & Pure Domain Revenue Aggregator (TDD)**
   - [ ] Tạo `packages/shared/src/contracts/analytics.ts` và export từ `@motel/shared`.
   - [ ] Viết unit tests cho `aggregateAnnualRevenue` (`AC-1`..`AC-3`, đổi người thuê giữa năm, năm trống, số nguyên VND).
   - [ ] Implement `apps/api/src/domain/services/revenue-aggregator.ts`.
   - [ ] Chạy `node scripts/harness.mjs verify`.

2. **Slice 4.2 — Backend Analytics Repository, Use-Case & Secured API Route**
   - [ ] Implement `AnalyticsRepositoryPort`, `GetAnnualRevenueAnalyticsUseCase`, `DrizzleAnalyticsRepository`, và in-memory test double.
   - [ ] Tạo `GET /api/v1/analytics/revenue?year=YYYY` bảo vệ bởi `requireRole('LANDLORD')`.
   - [ ] Viết integration tests qua `test-http.ts` kiểm chứng `AC-1`..`AC-4` (bao gồm kịch bản đổi người thuê & chặn `TENANT` với `403`).
   - [ ] Chạy `node scripts/harness.mjs verify`.

3. **Slice 4.3 — SSR `/landlord/analytics` Dashboard, 12-Month Chart & Room Drilldown**
   - [ ] Mở khóa nút **Thống kê** trên `LandlordHeader.tsx`.
   - [ ] Xây dựng `RevenueMonthlyChart.tsx`, `RevenueMonthDetailTable.tsx`, `LandlordAnalyticsView.tsx`, và SSR page `/landlord/analytics/page.tsx`.
   - [ ] Cập nhật `FEAT-004` thành `done` trong `docs/specs/backlog.json` và spec frontmatter.
   - [ ] Chạy kiểm tra cuối cùng `node scripts/harness.mjs verify`.
