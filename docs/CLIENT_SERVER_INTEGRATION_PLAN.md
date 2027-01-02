# RenTahanan — Client ↔ Server Integration Plan (Cloud Handoff)

> **Purpose:** Self-contained blueprint documenting **Phase 1 (Backend Alignment)**, **Phase 2 (Frontend ERD Alignment & Live API Wiring)**, **Live Supabase Database Patches**, and **Phase 3 (End-to-End Smoke Test & Real Data Readiness)**. Share or reference this file when resuming work in a fresh local or cloud agent session.

---

## 1. Immutable Guardrails & Domain Rules

- **Do NOT modify the ERD or Class Diagram.** The pure 9-table ERD (`docs/diagrams/ERD.md`, `RenTahanan Diagrams-Entity-Relationship Diagram.drawio.png`, `RenTahanan Diagrams-Class Diagram.drawio.png`, `RenTahanan Diagrams-Context Diagram (Level 0).drawio.png`) is the single source of truth.
- **Do NOT run Migration 006** (`server/schema/migrations/006_derived_occupancy_columns.sql`). It adds 3 non-ERD columns (`tenants.bed_id`, `tenants.unpaid_balance`, `beds.tenant_id`). Occupancy and unpaid balances are derived via `LEFT JOIN contracts` / `LATERAL` joins instead.
- **Flat-rate rent:** `bundled_utilities = 0` everywhere. Default tier rates: Quad ₱2,000, Double ₱3,500, Single ₱5,000. Caretakers can **view** room prices; only the **Owner** edits rates (with an opt-in checkbox to update active contracts).
- **No walk-ins (Two-Moment Onboarding):** Prospective boarders self-register online (2-step signup + house rules) → staff assigns a vacant bed and records contract + touch signature on-site.
- **Tenant Portal is strictly read-only** (except acknowledging rules, changing own password, and reading/deleting own notifications).
- **Financial integrity rules:**
  - Exact full payment only (`amount_paid === amount_due`; no partial payments, no overpayments).
  - Official Receipt (`or_number`) numbers are strictly unique (`409` on duplicate).
  - Advance rent (1–6 whole months) is blocked if the tenant has any `UNPAID`/`OVERDUE` bill or `FLAGGED_DEBT`.
  - Normal move-out requires `₱0` unpaid (`contract → COMPLETED`, `bed → VACANT`, `tenant → MOVED_OUT`, deposit refundable).
  - Forced move-out (Owner only) offsets deposit against oldest unpaid statements and leaves remaining debt as `FLAGGED_DEBT` (never marks unpaid debt as paid).
- **Git safety (`AGENTS.md`):** Always ask explicit user permission before running `git commit` or `git push`, showing exact staged files and proposed commit messages.

---

## 2. Live Supabase Database State (Verified 2027-01-02)

### Seeded Data Snapshot
| Table | Rows | Notes |
| --- | ---: | --- |
| `users` | `2` | `1: owner_evelyn (OWNER)`, `2: caretaker_mary (CARETAKER)` |
| `rooms` | `50` | Rooms `201`–`325`, Floors `2`–`3`, uppercase `SINGLE`/`DOUBLE`/`QUAD`, `ACTIVE` |
| `beds` | `100` | Codes `R###-A..D`, all `VACANT` |
| `tenants` | `0` | Clean slate |
| `contracts` | `0` | Clean slate |
| `billing_statements` | `0` | Clean slate |
| `payments` | `0` | Clean slate |
| `activity_logs` | `0` | Clean slate |
| `notifications` | `0` | Clean slate |

### Schema & Security Patches Applied Manually in Supabase SQL Editor
1. **Migration 005 already applied:** `payments.billing_statement_id` is `NOT NULL`.
2. **Migration 006 NOT applied:** Pure ERD preserved.
3. **Fixed `audit_trigger_fn()`:** Extracts PKs via `to_jsonb(OLD|NEW)` (prevents `record "new" has no field "tenant_id"` crashes on `users`, `rooms`, `beds`), strips `password_hash` and PII columns (`contact_number`, `emergency_contact`, `*_enc`), and returns `OLD` on `DELETE`.
4. **Fixed `encrypt_tenant_pii()` + nullable plaintext columns:**
   - Dropped `NOT NULL` on `tenants.contact_number` and `tenants.emergency_contact` so nulling plaintext after encryption never crashes `INSERT`.
   - Guarded `IF NEW.contact_number IS NOT NULL` / `IF NEW.emergency_contact IS NOT NULL` so non-PII updates (e.g., `status = 'MOVED_OUT'`) never wipe encrypted `*_enc` columns.
5. **RLS policies patched:**
   - Added `notifications_tenant_delete` (`FOR DELETE USING (user_id = current_app_user_id())`) so tenants can swipe-delete / delete-all notifications.
   - Updated `contracts_tenant` (`FOR SELECT`) so tenants can read their own historical `COMPLETED`/`TERMINATED` contracts as well as `ACTIVE`.
6. **DB-level double-booking guards (indexes only — zero ERD changes):**
   - `uq_active_contract_per_bed` (`UNIQUE` on `contracts(bed_id) WHERE status = 'ACTIVE'`).
   - `uq_active_contract_per_tenant` (`UNIQUE` on `contracts(tenant_id) WHERE status = 'ACTIVE'`).
7. **Staff password hashes updated:** Replaced literal `'hash'` placeholders on `owner_evelyn` and `caretaker_mary` with `pgcrypto` bcrypt hashes (`crypt(..., gen_salt('bf', 10))`).

---

## 3. Phase 1 — Backend Alignment (`server/`) ✅ Completed

All changes strictly follow the pure ERD and Class Diagram with zero schema edits:

- **Transaction & RLS layer (`server/utils/transaction.js`):**
  - Added `applyRlsContext()` and `withRls()` using transaction-local `set_config(..., true)` for `myapp.*` and `app.*`.
  - Added `resolveTenantIdForUser()`, deterministic sorted `lockBedsForAssignment()`, and pure-ERD `lockTenantForUpdate()` (removed non-ERD `bed_id`/`unpaid_balance`).
- **Repositories (`server/repositories/`):**
  - `roomRepository.js`: fixed `delete()` pool leak; added `countActiveContractsInRoom()`.
  - `bedRepository.js`: derived `tenant_id` via `LEFT JOIN contracts`; added `findAll()` for `GET /api/beds`; fixed `delete()` array handling.
  - `tenantRepository.js`: derived `bed_id` & `unpaid_balance` via `LATERAL` joins on `tenants_pii_staff`/`tenants_pii_self`; fixed `findAllWithPii` param indexing; added `updateStatus()`.
  - `contractRepository.js`: persists `created_by_user_id`, `start_date`, `end_date` (+6 mos default), `signature_base64`; added `complete()`, `findAll()`, and `updateActiveRatesByRoomType()`.
  - `billingRepository.js`: added `findAllWithDetails()`, `findOpenByTenantId()`; fixed `YYYY-MM` date parsing.
  - `paymentRepository.js`: removed non-existent `payments.created_at` from `RETURNING`; added `signature_verified`; fixed `YYYY-MM` date parsing.
  - `auditRepository.js`: added `'RULES_ACKNOWLEDGED'` to `VALID_ACTIONS`.
  - `notificationRepository.js` (new) + exported in `repositories/index.js`.
- **Services (`server/services/`):**
  - All wrapped in `withRls` with canonical lock ordering (tenant → bed → contract) and `TENANT` IDOR checks.
  - `bedService.js`: added `getAll()`, fixed swapped `(client, data)` args, masked other tenants' `tenant_id`, implemented pay-before-leave `vacateByTenant()`.
  - `tenantService.js`: added Owner `forceMoveOut()` (oldest-first deposit offset → `FLAGGED_DEBT`) and `settleFlaggedDebt()`.
  - `contractService.js`: fixed swapped args, `TENANT` IDOR checks, added `?all=true` history support and Owner-only `updateActiveRatesByRoomType()`.
  - `billingService.js`: added `getAll()` and `checkOverdue()` (`overdue_warning_count`, `eviction_eligible_date = due_date + 3 months`, bed `OVERDUE`, notifications).
  - `paymentService.js`: fixed `billing_statement_id`, exact full-payment enforcement, `409` on duplicate OR, added `recordAdvancePayment()` (1–6 months).
- **Validators (`server/validators/`):**
  - Updated `authValidator.js` (`.strict()`, `validateChangePassword`, PH phone regex `^\+?[0-9]{10,15}$`), `bedValidator.js`, `tenantValidator.js` (replaced `'INACTIVE'` with ERD `['ACTIVE','MOVED_OUT','FLAGGED_DEBT']`, added `validateBedIdParam` & `validateForceMoveOut`), `contractValidator.js`, `paymentValidator.js` (required `orNumber`, `signatureVerified: true`, added `validateAdvancePayment`).
- **Controllers & Routes:**
  - Instantiated all 6 service classes (`new XService(pool)`) in `roomController.js`, `bedController.js`, `tenantController.js`, `contractController.js`, `billingController.js`, `paymentController.js`.
  - Fixed `authController.js` (transaction-local `set_config`, `FLAGGED_DEBT` blacklist on register, pure-ERD `getMe`, idempotent `acknowledgeRules`, `changePassword`).
  - Mounted `/api/notifications` (`server/server.js`, `notificationController.js`, `routes/notifications.js`).
  - Added `GET /api/beds`, `GET /api/contracts?all=true`, `PATCH /api/contracts/rates`, and `DELETE /api/users/:userId` (plus `GET /`, `POST /`, `PATCH /:userId/password` on `/api/users`).
  - Deleted dead legacy `server/controllers/userController.js`.
  - Ordered `requireRole(...)` before param validators; fixed 3 broken param validators (`tenants/bed/:bedId`, `contracts/tenant/:tenantId`, `contracts/bed/:bedId`).

---

## 4. Phase 2 — Client ERD Alignment & Live API Wiring (`client/`) ✅ Completed

- **Pure-ERD Type Alignment (`client/src/types/dorm.ts`):**
  - `RoomType` enum changed to uppercase ERD values (`SINGLE`, `DOUBLE`, `QUAD`) + `formatRoomType()` display helper.
  - Removed non-ERD `RoomStatus.UNAVAILABLE` and `TenantStatus.UNASSIGNED`.
  - Added `'COMPLETED'` to `Contract['status']`.
  - Made non-ERD `User` fields optional (`email?`, `password?`, `contact_number?`) and added `rulesAcknowledged?`.
- **View Alignment:**
  - `OccupancyView.tsx`, `UsersView.tsx`, `TenantHistoryView.tsx`, `TenantTabs.tsx`: updated enum references and labels; Assign Bed defaults `end_date` to +6 months.
  - `SignupScreen.tsx`: strips formatting spaces from phone numbers and keeps `emergency_contact` strictly 11-digit PH mobile (`VARCHAR(15)` + `CHECK`).
  - `TenantSettingsView.tsx` & `CaretakerSettingsView.tsx`: static `DORM_CONTACTS` constants (no longer depends on Owner-only `GET /api/users`).
  - `AdminView.tsx`: Add Staff modal aligned to ERD `users` (`username`, `role`, `password`).
- **Vite Proxy & API Client:**
  - `client/vite.config.ts`: added `/api` dev proxy → `http://localhost:5000` (override via `VITE_API_PROXY_TARGET`).
  - `client/src/services/api.ts` (new): JWT `Bearer` storage (`rentahanan_auth_token`), `ApiError`, `401` auto-logout hook, `snake_case ↔ camelCase` mappers, tier-rate defaults (`rentahanan_tier_rates`), and typed wrappers for every backend endpoint.
- **`AppContext.tsx` Live Mode + Async Call Sites:**
  - Defaults to **live API mode** (`VITE_DEMO_MODE=true` enables offline seeded demo fallback).
  - Exports `IS_DEMO_MODE` and `getTodayIsoDate()`.
  - Restores session on mount via `GET /api/auth/me` and hydrates role-scoped workspace data.
  - Auto-retries `409` username collisions on signup with `-2` through `-10` suffixes.
  - Added `acknowledgeHouseRules()` wired to `POST /api/auth/acknowledge-rules` in `AppShell.tsx`.
  - Converted all mutations to `async/await` across `LoginScreen.tsx`, `SignupScreen.tsx`, `AppShell.tsx`, `AccountSecurityModals.tsx`, `UsersView.tsx`, `OccupancyView.tsx`, `BillingView.tsx`, `TenantHistoryView.tsx`, and `AdminView.tsx`.

---

## 5. Phase 3 — End-to-End Smoke Test & Real Data Readiness ✅ Completed (2027-01-02)

### Required `server/.env` Keys (Names Only — Never Commit Values)
- `DATABASE_URL` — Must start with `DATABASE_URL=` and use Supabase's **IPv4 Session Pooler** URI on port `5432` (not `6543`, and not direct IPv6 `db.<ref>.supabase.co` on IPv4-only networks). Recommended role: `rentahanan_app.<project-ref>` (preserves RLS least-privilege).
- `SUPABASE_URL` *(optional for PostgreSQL smoke testing; used only by `supabaseStorage.js`)*
- `SUPABASE_SERVICE_ROLE_KEY` *(optional for PostgreSQL smoke testing; used only by `supabaseStorage.js`)*
- `JWT_SECRET`
- `PORT` (set `5000` to match Vite proxy)
- `MASTER_KEY` (base64 key used by `encrypt_tenant_pii()` and `tenants_pii_*` decryption views)

### Start Commands
```bash
# Terminal 1 — Backend (port 5000)
PORT=5000 node server/server.js

# Terminal 2 — Frontend (port 3000, proxies /api → localhost:5000)
npm run dev --prefix client
```

### Verification Commands
```bash
# Backend syntax & module load
find server -maxdepth 3 -name "*.js" ! -path "*/node_modules/*" -exec node --check {} +

# Frontend TypeScript & production build
npm run lint --prefix client && npm run build --prefix client
```

### Smoke-Test Checklist (37/37 Live API Checks Passed via Vite `/api` Proxy → Express → Supabase `rentahanan_app`)
- [x] Backend logs confirm Supabase PostgreSQL connected via IPv4 Session Pooler (`rentahanan_app.hseedaysdtldwisgkcok`, port `5432`, PostgreSQL `17.12`, no `ENETUNREACH`/`SASL`/auth error).
- [x] Log in as `owner_evelyn` and verify `50` rooms + `100` vacant beds load.
- [x] Add a test caretaker account (`smoke_caretaker`), log in as that caretaker, and verify RBAC (`rooms` readable, `PATCH /api/contracts/rates` → `403`, `POST /api/tenants/:id/force-move-out` → `403`).
- [x] Sign up Dummy Boarder 1 (2-step signup + house rules) — verify duplicate username returns `409` and `-2` suffix succeeds for Dummy Boarder 2.
- [x] Log in as Dummy Boarder 1 → verify strictly read-only portal + IDOR blocks (`403`), `rulesAcknowledged: true`, decrypted PII, and notifications read/single-delete/delete-all work under RLS.
- [x] Assign Dummy Boarder 1 to `R201-A` with >100 KB touch signature — verify bed flips to `OCCUPIED`, `"Bed Assigned"` notification arrives, and double-booking bed/tenant is blocked (`409`).
- [x] Generate monthly bill (`POST /api/billing/generate-monthly`) — returns `createdCount` and readable `billingMonth` (`January 2027`), flat-rate `₱5,000.00`.
- [x] Record exact cash payment with OR number — verify partial (`400`), overpay (`400`), unchecked signature (`400` Zod v4 message), duplicate OR (`409`), and accurate `recorded_by_role`.
- [x] Record advance rent (1–6 months) — verify blocked (`409`) when `UNPAID`/`OVERDUE` bills exist, succeeds when clear with receipt metadata (`coveredMonths`, `coveredUntil`, `nextUnpaidMonth`, `nextDueDate`, `bed_code`).
- [x] Run **Check Overdue** (`POST /api/billing/check-overdue`) — verified `markedCount`, `overdue_warning_count = 1`, `eviction_eligible_date = due_date + 3 months` (`2027-04-01`), bed `OVERDUE`, and notifications.
- [x] Test normal move-out clearance (pay-before-leave rule `409` when owed; clears when `₱0` unpaid: `MOVED_OUT`, `COMPLETED`, `R201-A` → `VACANT`, `₱5,000` deposit refundable) on Dummy Boarder 1.
- [x] Test Owner forced move-out (`₱1,000` deposit offset → `₱4,000` remaining debt, `FLAGGED_DEBT`, bill stays `OVERDUE`, `R202-A` → `VACANT`) + `FLAGGED_DEBT` re-registration blacklist (`403`) + settle debt (`MOVED_OUT`) on Dummy Boarder 2.
- [x] Confirm Owner Audit Log records triggers across tables (`beds`, `billing_statements`, `contracts`, `payments`, `tenants`, `users`, `RULES_ACKNOWLEDGED`) with accurate `role` and **0** PII/hash leaks.
- [x] Dummy test records deleted (`users: 2`, `rooms: 50`, `beds: 100` all `VACANT`, `tenants/contracts/billing_statements/payments/notifications: 0`; `activity_logs` immutable for `rentahanan_app`, currently `50` rows — optional `TRUNCATE activity_logs RESTART IDENTITY;` in Supabase SQL Editor if you want a 0-row audit log).

### Phase 3 Fixes Applied
- **Backend (`server/`):**
  1. `server/server.js`: raised `express.json` / `express.urlencoded` limits to `1mb` so touch signatures (`signatureBase64`) never hit `413 Payload Too Large`.
  2. `server/validators/paymentValidator.js`: updated Zod v4 `z.literal(true, { error: ... })` (replaced deprecated `errorMap`).
  3. `server/services/contractService.js`: added `room.status === 'ACTIVE'` guard and `"Bed Assigned"` tenant notification in `create()` to match `BedService.assignTenant()`.
  4. `server/repositories/auditRepository.js` & `server/repositories/paymentRepository.js`: included `u.role` in audit logs and `u.role AS recorded_by_role` in payment queries.
  5. `server/services/billingService.js` & `server/services/paymentService.js`: returned `createdCount` + readable `billingMonth` on monthly billing generation, and `bed_code`, `coveredUntil`, `nextUnpaidMonth`, `nextDueDate`, and `remainingBalance` on advance rent.
  6. `server/middleware/auth.js`: changed invalid/expired JWT response from `403` to `401` so client auto-logout fires.
- **Live Supabase SQL Patch (Zero ERD Changes):**
  - Executed `ALTER FUNCTION public.encrypt_tenant_pii() SET search_path = public, extensions;` because Supabase installs `pgcrypto` in `extensions`.

### Live Browser UI Verification Note
- Landing (`/`) and Login (`/login`) screens rendered cleanly on `http://localhost:3000` with zero app errors (minor cosmetic `404` on `/favicon.ico`). Automated login submission inside the sandboxed browser subagent was blocked by the sandbox proxy (`403`), while identical `POST http://localhost:3000/api/auth/login` requests with browser `Origin`/`Referer`/`Sec-Fetch-*` headers returned `200 OK` JSON directly through Vite → Express → Supabase.

---

## 6. Phase 4 — Ready for Real Evelyn Lady's Dormitory Data ✅

All Phase 1–3 gates passed with the pure 9-table ERD intact and Migration 006 NOT applied. **Before onboarding real tenants:**
1. Rotate `rentahanan_app`'s password and `MASTER_KEY` if you used dev/shared values (older docs/SQL files in the repo contain legacy dev credentials). Keep `MASTER_KEY` identical between local `server/.env` and any cloud deployment once real boarder records exist.
2. *(Optional)* Run `TRUNCATE activity_logs RESTART IDENTITY;` in Supabase SQL Editor to clear the 50 smoke-test audit rows.
3. Update `server/security/02_p0_column_encryption.sql` if re-initializing from scratch so `encrypt_tenant_pii()` includes `SET search_path = public, extensions;`.

