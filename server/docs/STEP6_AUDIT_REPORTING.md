# 📋 Detailed Documentation: Step 6 — Audit Log Viewer, Reports & Exports (CSV/PDF)

---

## 1. Overview & Architecture

Step 6 completes the backend by exposing the **tamper-proof audit trail** (auto-populated by `audit_trigger_fn()` from `server/security/03_p1_audit_triggers.sql`) and management reports through read-only REST endpoints, with **CSV and PDF exports**.

**Step 6 adds ZERO writes.** No new triggers, no schema changes, no direct writes to `activity_logs`. Everything is read-only; audit rows are created only by the existing database triggers.

### **The Request Pipeline**
```
Client Request (HTTP)
       │
       ▼
Express Router (`server/routes/audit.js`, mounted at /api in server.js)
       │
       ├─► 1. authenticateToken                (JWT → req.user)
       ├─► 2. requireRole('OWNER', ...)        (RBAC per endpoint, see table below)
       ├─► 3. validateTenantId                 (Zod, on /reports/tenant/:tenantId only)
       │
       ▼
Controller (`server/controllers/auditController.js`)
       ├─► Parses query filters (whitelisted, parseInt'd)
       ├─► For TENANT role: self-access check via getTenantIdByUserId()
       │
       ▼
Service (`server/services/auditService.js`)
       ├─► withContext(ctx, fn): opens a transaction, sets RLS context
       │   (myapp.* AND app.* session variables), runs reads on that client
       ├─► Composes repository queries + formats response
       └─► Delegates exports to buildCsv / buildPdf (`server/utils/exportUtils.js`)
```

### **RBAC Matrix**

| Endpoint | Method | OWNER | CARETAKER | TENANT |
|---|---|---|---|---|
| `/api/audit/logs` | GET | ✅ | ❌ 403 | ❌ 403 |
| `/api/audit/logs/export?format=csv\|pdf` | GET | ✅ | ❌ 403 | ❌ 403 |
| `/api/reports/monthly?month=YYYY-MM` | GET | ✅ | ✅ | ❌ 403 |
| `/api/reports/tenant/:tenantId` | GET | ✅ | ✅ | ✅ self only |
| `/api/reports/tenant/:tenantId/export?format=csv\|pdf` | GET | ✅ | ✅ | ✅ self only |

- Unauthenticated requests → **401** (middleware `authenticateToken`).
- TENANT self-access is enforced **in the controller**: the JWT's `userId` is resolved to a tenant profile and compared with the requested `:tenantId` (403 on mismatch). The repository layer's RLS (`tenants_pii_self`) enforces it again as defense-in-depth.

---

## 2. Component Breakdown

### **A. Repository (`server/repositories/auditRepository.js`)**
Read-only data access on `activity_logs` + report aggregates.

| Method | Purpose |
|---|---|
| `findLogs(filters, client?)` | Filterable, paginated log query. **All filters parameterized**; `entityType`/`action` validated against whitelists (never interpolated). Joins `users` for username. |
| `countLogs(filters, client?)` | Total count for pagination metadata (same filter logic). |
| `getMonthlyReport(month, client?)` | Single-CTE query: bed occupancy, active contracts, monthly collections (`payments.amount_paid`), overdue totals. |
| `getValidEntityTypes()` | Whitelist: `users, rooms, beds, tenants, contracts, billing_statements, payments` (matches the 7 trigger-covered tables). |
| `getValidActions()` | Whitelist: `INSERT, UPDATE, DELETE`. |

**Valid filters:** `startDate`, `endDate` (inclusive day, `YYYY-MM-DD`), `entityType`, `action`, `userId`, `limit` (default 50), `offset`.

### **B. Export Utilities (`server/utils/exportUtils.js`)**

| Function | Purpose |
|---|---|
| `buildCsv(columns, rows)` | RFC-4180 CSV: quotes fields containing commas/quotes/newlines, escapes `"` as `""`, `null` → empty cell. |
| `buildPdf(title, meta, columns, rows)` | Returns a **PDF Buffer** via `pdfkit` streamed into memory. Title + metadata block + table with header row and alternating row shading; multi-page safe. |

Export safety: audit log exports are capped at **10,000 rows** (`MAX_EXPORT_ROWS` in the service) to prevent memory abuse.

### **C. Service (`server/services/auditService.js`)**
All reads run inside a transaction with the caller's RLS context (see §3):

| Method | Purpose |
|---|---|
| `getLogs(filters, ctx)` | Whitelist validation → `findLogs` + `countLogs` → `{ logs, total, limit, offset }`. |
| `exportLogsCsv/Pdf(filters, ctx)` | Fetch up to 10k rows → CSV string / PDF buffer. |
| `getMonthlyReport(month, ctx)` | Accepts `YYYY-MM` or defaults to current month; computes occupancy rate. |
| `getTenantStatement(tenantId, ctx)` | Composes tenant PII view + active contract + billing + payments; summary totals (billed / paid / outstanding). |
| `getTenantIdByUserId(userId, ctx)` | Resolves JWT user → tenant id for the TENANT self-access check. |
| `exportTenantStatementCsv/Pdf(tenantId, ctx)` | Statement → CSV string / PDF buffer. |

### **D. Controller & Routes**
- `auditController.js` — thin handlers: parse filters, validate `format` (`csv`/`pdf`, else 400), set download headers (`Content-Type`, `Content-Disposition` with dated filenames), map errors (`Invalid …` → 400, `Tenant not found` → 404, else 500).
- `routes/audit.js` — single router mounted at `/api`; per-route `requireRole` chains as per the RBAC matrix.

---

## 3. RLS Context (Critical Fix)

RLS policies (`server/security/01_p0_hardening.sql`) read session variables via `current_setting('myapp.user_role')`, `current_app_user_id()`, and the encrypted-PII views decrypt with `current_setting('myapp.encryption_key')`.

**Root-cause fixes made in this step:**

1. **`SET ... = $1` is invalid PostgreSQL** — parameters are not accepted in `SET`. All previous RLS-context code (middleware + `BaseRepository.setRlsContext`) silently failed with a syntax error that was caught and logged, meaning the audit context was *never* applied. Replaced with the parameterizable `SELECT set_config(name, value, is_local)`:
   - `BaseRepository.setRlsContext` → `is_local = true` (transaction-scoped).
   - Transactions now also set **both prefixes** (`myapp.*` and `app.*`) because the **live database's PII views (`tenants_pii_self`, `tenants_pii_staff`) read `app.current_user_id` / `app.encryption_key`** while the security SQL files use `myapp.*`. This drift is documented here; a future migration should align the views to one prefix.
2. **`server/middleware/auth.js`** — removed the broken set-context block (it opened a transaction it never committed and used the invalid `SET = $1` syntax). RLS context is now set **inside service transactions** (`setRlsContext`), which is the only safe place: a pooled connection must never carry one user's context into another request.
3. **Enum drift fixes** (runtime crashes waiting to happen):
   - `bed_status` is `VACANT/OCCUPIED/OVERDUE/UNAVAILABLE` (not `MAINTENANCE/RESERVED`) — fixed in `bedValidator`, `bedRepository`, `bedService`, `auditRepository`.
   - `room_type` is `SINGLE/DOUBLE/QUAD`, `room_status` is `ACTIVE/UNDER_MAINTENANCE/DECOMMISSIONED` — fixed in `roomValidator`.
4. **Financial schema alignment** (columns that never existed would crash payment/billing flows):
   - `payments` has `amount_paid`, `tenant_id`, `logged_by_user_id`, `remarks` — no `amount`/`payment_method`/`notes`. Fixed in `paymentRepository`, `paymentService`, `paymentValidator`, `paymentController`.
   - `billing_statements` has no `amount_paid`/`penalty_amount` — statements are UNPAID or fully PAID; penalties are added to `amount_due`. Fixed in `billingRepository`, `billingService`, audit report queries, and tenant-statement summaries.

---

## 4. API Reference

### **Audit Logs (OWNER only)**

```
GET /api/audit/logs?startDate=2026-11-01&endDate=2026-11-30&entityType=payments&action=UPDATE&userId=1&limit=50&offset=0
Authorization: Bearer <OWNER JWT>

200 → { logs: [{ log_id, user_id, username, action, entity_type, entity_id, old_value, new_value, created_at }],
        total: 123, limit: 50, offset: 0 }
```

```
GET /api/audit/logs/export?format=csv|pdf   (same filters)

200 CSV  → Content-Type: text/csv, Content-Disposition: attachment; filename="audit_logs_YYYY-MM-DD.csv"
200 PDF  → Content-Type: application/pdf, Content-Disposition: attachment; filename="audit_logs_YYYY-MM-DD.pdf"
```

### **Monthly Report (OWNER, CARETAKER)**

```
GET /api/reports/monthly?month=2026-12       (month optional, defaults to current)

200 → {
  month: "2026-12",
  occupancy: { totalBeds, occupiedBeds, vacantBeds, occupancyRate: "83%" },
  contracts: { active: 12 },
  revenue:   { collected: 45200.00, paymentCount: 11 },
  overdue:   { count: 2, amount: 8600.00 }
}
```

### **Tenant Statement (OWNER/CARETAKER any tenant; TENANT self only)**

```
GET /api/reports/tenant/:tenantId
200 → { tenant: {...}, contract: {...} | null, billing: [...], payments: [...],
        summary: { totalBilled, totalPaid, outstanding } }

GET /api/reports/tenant/:tenantId/export?format=csv|pdf
200 → text/csv or application/pdf download ("tenant_statement_<id>_<date>.<ext>")
```

**Error codes:** 400 invalid filter/format · 401 no/invalid token · 403 role or self-access violation · 404 tenant not found · 500 unexpected.

---

## 5. Verification Evidence

All commands run from repo root (Node deps live in `server/node_modules`):

| Check | Command | Result |
|---|---|---|
| Route scaffolding | `node server/test_routes.js` | ✅ PASS |
| Transaction safety | `node server/test_transaction.js` | ✅ PASS |
| Auth & RBAC | `node server/test_auth.js` | ✅ PASS |
| CSV escaping (RFC-4180) | unit check — commas, quotes, nulls | ✅ PASS |
| PDF magic bytes | `%PDF` header check on generated buffer | ✅ PASS |
| Live DB queries | `findLogs`, `countLogs`, `getMonthlyReport` against Supabase | ✅ PASS |
| **HTTP integration (14 checks)** | RBAC (200/401/403/404/400 matrix), CSV/PDF content types, filter whitelist, self-access denial | ✅ PASS |

Integration checks include:
- OWNER `200` on audit logs; CARETAKER/TENANT `403`; unauthenticated `401`.
- Export endpoints return correct `text/csv` / `application/pdf` headers; `format=exe` → `400`.
- `entityType=evil` → `400`; `entityType=payments&action=INSERT` → `200`.
- CARETAKER `200` on monthly report; TENANT `403`.
- Nonexistent tenant → `404` (staff), `403` (TENANT blocked from others' statements).

---

## 6. Known Limitations / Next Steps

1. **`app.*` vs `myapp.*` drift** — the live PII views read `app.*`; a migration should rename one side and drop the dual-prefix workaround in `setRlsContext`.
2. **Non-transactional read endpoints** (e.g., plain room/bed listings) run pool queries with no RLS context (`current_app_role()` = `ANONYMOUS`) — RLS may filter them to zero rows. Only service-transactional endpoints (payments, contracts, audit — including all of Step 6) set context. A follow-up should wrap remaining read services in `withContext` like Step 6 does.
3. **Pagination cap** — audit log CSV/PDF exports truncate at 10,000 rows; acceptable for the dormitory's data volume, and documented behavior.
4. **Frontend buildout is paused** — these endpoints are API-only for now.
