# FEAT-XXX: <Feature Title>

- **ID**: `FEAT-XXX`
- **Status**: `draft` | `approved` | `in_progress` | `done`
- **Created**: YYYY-MM-DD
- **Related Plan**: `docs/plans/PLAN-XXX.md` (optional for small features)

## 1. Business Goal (Mục tiêu nghiệp vụ)
Mô tả ngắn gọn bài toán thực tế của chủ trọ / khách thuê mà tính năng này giải quyết.

## 2. Scope & Non-Goals (Phạm vi)
- **In Scope**:
  - ...
- **Out of Scope (Chưa làm ở phiên bản này)**:
  - ...

## 3. Domain Rules & Invariants (Quy tắc nghiệp vụ bất biến)
Liệt kê các quy tắc bắt buộc (tham chiếu [glossary-and-invariants.md](../domain/glossary-and-invariants.md)):
- **Rule 1**: ...
- **Rule 2**: ...

## 4. Acceptance Criteria & Edge Cases (Tiêu chí nghiệm thu & Ca biên)
| ID | Scenario (Tình huống) | Given | When | Then (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| AC-1 | Happy path | ... | ... | ... |
| AC-2 | Edge case / Boundary | ... | ... | ... |
| AC-3 | Invalid input / Error | ... | ... | ... |

## 5. Verification Strategy (Chiến lược kiểm chứng cho Agent)
- [ ] Domain unit tests covering AC-1..AC-N
- [ ] Integration / API / UI verification (if applicable)
- [ ] `node scripts/harness.mjs verify` passes cleanly
