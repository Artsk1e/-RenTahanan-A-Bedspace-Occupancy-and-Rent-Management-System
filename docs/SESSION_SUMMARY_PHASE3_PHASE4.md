# RenTahanan — Phase 3 & Phase 4 Session Summary

**Date:** 2027-01-02  
**Branch:** `main` (synced with `origin/main` through commit `b34354e`)  
**Scope:** Live Supabase connection, PR #33 merge, Phase 3 end-to-end smoke testing, pre-import SQL/audit hardening, dead-code cleanup, Phase 4 real dormitory CSV import, and flat-rate rent cleanup.

---

## 1. Overall Status

**Yes — nearly all core engineering, integration, database, security, smoke-testing, and real-data import work is complete and pushed to `main`.**

No critical or blocking bugs remain across the React/Vite client, Express API, or live Supabase PostgreSQL database. Only **hands-on UI testing**, **optional minor polish**, and **pre-production go-live prep** (swapping mock boarder contact info/passwords/signatures and rotating secrets) remain.

---

## 2. Immutable Guardrails Preserved

- **Pure 9-table ERD & Class Diagram intact** — zero schema or diagram changes.
- **Migration 006 NOT applied** (`server/schema/migrations/006_derived_occupancy_columns.sql` skipped; occupancy and unpaid balances remain derived via joins).
- **Flat-rate rent enforced** — no bundled utilities anywhere in the UI, types, or seed data.
- **Two-Moment Onboarding (no walk-ins)** — online self-registration + house rules acknowledgment, followed by on-site bed assignment and touch signature.
- **Tenant Portal strictly read-only** (except acknowledging house rules, changing own password, and reading/deleting own notifications).
- **Financial integrity enforced:**
  - Exact full payment only (`amount_paid === amount_due`; no partial payments or overpayments).
  - Official Receipt (`or_number`) numbers strictly unique (`409` on duplicate).
  - Advance rent (1–6 whole months) blocked if any `UNPAID`/`OVERDUE` bill or `FLAGGED_DEBT` exists.
  - Normal move-out requires `₱0` balance; Owner forced move-out offsets deposit oldest-first and flags remaining debt as `FLAGGED_DEBT`.
- **Least-privilege DB role & secret hygiene** — backend connects via Supabase IPv4 Session Pooler (`rentahanan_app.<project-ref>`, port `5432`) with RLS enforced; no secrets, connection URIs, or password hashes committed or printed.

---

## 3. Chronological Commit History (All Pushed to `main`)

| Commit | Date | Scope | Summary |
| --- | --- | --- | --- |
| `ddcad05` | 2027-01-02 | Merge PR #33 | Merged `chelsysweet`'s `ui/spell-out-and-occupancy-subtitle` (7 client copy fixes, zero conflicts) |
| `56cdaab` | 2027-01-02 | Phase 3 | Fixed 6 backend smoke-test bugs and updated `docs/CLIENT_SERVER_INTEGRATION_PLAN.md` with 37/37 live API results |
| `3c39954` | 2027-01-02 | Pre-CSV | Raised list limits (`500`/`1000`), fixed `createBedSlot()` `R###-X` collision, capped `firstName`/`lastName` to `50` chars |
| `bdf2702` | 2027-01-02 | Server Hardening | Guarded overdue/penalty checks to `ACTIVE` contracts only, fixed monthly report occupancy & `UTC+8` date shift, aligned audit route middleware order |
| `cdac6c3` | 2027-01-02 | Cleanup | Removed 5 orphaned/legacy files and cleaned barrel exports |
| `b34354e` | 2027-01-02 | Flat-Rate Rent | Removed all `bundled_utilities`, `BUNDLED_UTILITY_FEE`, and `BUNDLED_UTILITIES_LABEL` references across 7 client files |

*(Note: Prior baseline commits `b26d9cd`, `e574dee`, and `09e4747` completed Phases 1–2 before this session.)*

---

## 4. Detailed Work Completed

### 4.1 Cloud Environment & Live Supabase Wiring
- Verified client (`:3000`) and server (`:5000`) dependencies, TypeScript checks, Vite build, and backend syntax checks.
- Connected Express backend to live Supabase PostgreSQL via the **IPv4 Session Pooler** on port `5432` using least-privilege role `rentahanan_app.<project-ref>`.
- Verified Vite `/api` dev proxy (`http://localhost:3000/api` → `http://localhost:5000`).
- Applied live Supabase SQL patch (zero ERD changes) to fix `pgcrypto` resolution on tenant registration:
  ```sql
  ALTER FUNCTION public.encrypt_tenant_pii() SET search_path = public, extensions;
  ```

### 4.2 PR #33 Review & Merge (`ddcad05`)
- Reviewed `chelsysweet`'s pull request (`fix(client): spell out ampersands and remove redundant overdue suffix`, 7 client files).
- Confirmed no merge conflicts, valid UI copy improvements, and merged into `main`.

### 4.3 Phase 3 — End-to-End Live Smoke Testing (`56cdaab`)
- Ran **37/37 live API smoke checks** through Vite `/api` proxy → Express → Supabase (`rentahanan_app`) covering all roles (`OWNER`, `CARETAKER`, `TENANT`), RBAC/IDOR guards, signup + house rules, PII encryption/decryption, notifications under RLS, bed assignment + >100 KB touch signatures, monthly billing, exact cash payments + OR uniqueness, advance rent (1–6 mos), overdue checks + eviction eligibility, normal & forced move-out, `FLAGGED_DEBT` blacklist/settlement, and audit log integrity (zero PII/hash leaks).
- **6 backend bugs fixed:**
  1. `server/server.js`: raised `express.json` / `express.urlencoded` limits to `1mb` for touch signatures (`signatureBase64`).
  2. `server/validators/paymentValidator.js`: updated Zod v4 `z.literal(true, { error: ... })` (replaced deprecated `errorMap`).
  3. `server/services/contractService.js`: added `room.status === 'ACTIVE'` guard and `"Bed Assigned"` tenant notification in `create()`.
  4. `server/repositories/auditRepository.js` & `server/repositories/paymentRepository.js`: included `u.role` in audit logs and `u.role AS recorded_by_role` in payment queries.
  5. `server/services/billingService.js` & `server/services/paymentService.js`: returned `createdCount` + readable `billingMonth` on monthly billing generation, and receipt metadata (`bed_code`, `coveredUntil`, `nextUnpaidMonth`, `nextDueDate`, `remainingBalance`) on advance rent.
  6. `server/middleware/auth.js`: changed invalid/expired JWT status from `403` to `401` so client auto-logout fires properly.
- Cleaned up all dummy smoke-test records before Phase 4 import.
- Updated `docs/CLIENT_SERVER_INTEGRATION_PLAN.md` with Phase 3 completion results.

### 4.4 Pre-Import Audit, SQL Hardening & Dead-Code Cleanup (`3c39954`, `bdf2702`, `cdac6c3`)
- **Pagination / limits (`3c39954`):** Raised list limits (`?limit=500` for rooms/tenants/contracts, `?limit=1000` for billing/payments in `client/src/services/api.ts`; backend defaults raised to `500`, max `1000` in `tenantController.js`, `contractController.js`, `billingController.js`) so 158+ records never silently clip at 100.
- **Bed slot collision fix (`3c39954`):** Fixed `createBedSlot()` `R###-X` prefix collision in `client/src/context/AppContext.tsx`.
- **Input validation alignment (`3c39954`):** Capped `firstName`/`lastName` at `50` characters in `server/validators/authValidator.js` (matching DB `VARCHAR(50)`).
- **Hardcoded floor filter decision:** Confirmed keeping the 2nd & 3rd floor filter hardcoded in `client/src/views/OccupancyView.tsx` (Rooms `001`–`034` → Floor 2, Rooms `035`–`069` → Floor 3).
- **SQL & audit hardening (`bdf2702`):**
  - Guarded `checkOverdue()` and `applyPenalties()` to skip non-`ACTIVE` contracts (added `c.status AS contract_status` to `BillingRepository.findOverdue`).
  - Counted `status IN ('OCCUPIED', 'OVERDUE')` in `AuditRepository.getMonthlyReport`.
  - Fixed `UTC+8` month-start date shift in `AuditService.getMonthlyReport` and `currentMonthStart`.
  - Ordered `requireRole` before `validateTenantId` in `server/routes/audit.js`.
- **Dead-code cleanup (`cdac6c3`):**
  - Removed 5 orphaned files: `client/src/components/LedgerDrawer.tsx`, `server/services/authService.js`, `server/repositories/userRepository.js`, `server/analyze-db.js`, and `server/run_migration.js`.
  - Cleaned corresponding barrel exports in `server/services/index.js` and `server/repositories/index.js`.

### 4.5 Phase 4 — Real Dormitory CSV Import (Live Supabase)
- Imported `evelyns_ladies_dormitory_nov_2026.csv` inside a single atomic `withRls({ role: 'OWNER', userId: 1 })` transaction.
- **Verified Live Database Snapshot:**

| Entity | Count | Breakdown / Notes |
| --- | ---: | --- |
| Rooms | `68` | `001`–`069` (skipping `013`); Floor 2 (`001`–`034`) = `33`, Floor 3 (`035`–`069`) = `35`; `32` `QUAD`, `11` `DOUBLE`, `24` `SINGLE`, `1` `DECOMMISSIONED` (`015` House Helpers) |
| Beds | `174` | `156` `OCCUPIED`, `18` `VACANT` (`90%` occupancy) |
| Tenants | `158` | `156` `ACTIVE`, `2` `MOVED_OUT` (`Ana Kate Signapan`, `Cielo Anabel Lagua`); mock 11-digit PH phone/emergency numbers encrypted via `encrypt_tenant_pii()` and verified decrypting cleanly; shared test password `Boarder123!`; 1×1 placeholder signatures |
| Contracts | `158` | `156` `ACTIVE`, `2` `COMPLETED` |
| Billing Statements (Nov 2026) | `157` | `49` `PAID`, `108` `UNPAID` (`Sittie Omara Cawad` skipped — `start_date = 2026-12-09`) |
| OR Payments | `49` | `0` duplicates; total `₱135,750.00` (`2026-11`: `36` / `₱96,250.00`, `2026-12`: `13` / `₱39,500.00`); `recorded_by_role = OWNER` |
| Staff Accounts | `2` | `owner_evelyn` (`user_id=1`) and `caretaker_mary` (`user_id=2`) preserved untouched |

- **Verified Live Sample Tenant Logins** (shared test password `Boarder123!`):
  - Paid tenant: `samantha.galacio`
  - Unpaid tenant: `kristine.carpo`
  - Moved-out tenant: `ana.signapan`

### 4.6 Flat-Rate Rent Alignment — Bundled Utilities Removal (`b34354e`)
- Removed all `bundled_utilities`, `BUNDLED_UTILITY_FEE`, `BUNDLED_UTILITIES_LABEL`, and `"Bundled utilities"` UI/code references across 7 files (`+7 / -38`):
  - `client/src/context/AppContext.tsx`
  - `client/src/data/seedData.ts`
  - `client/src/services/api.ts`
  - `client/src/types/dorm.ts`
  - `client/src/views/BillingView.tsx`
  - `client/src/views/TenantHistoryView.tsx`
  - `client/src/views/TenantTabs.tsx`
- **Verification:** `rg` scan confirmed `0` remaining matches in `client/src/`; `tsc --noEmit` returned `0` errors; `vite build` succeeded cleanly.

---

## 5. What Remains (Next Steps Checklist)

### 5.1 Hands-On UI Testing (Using the **RenTahanan Live App** Preview)
- [ ] **Tenant Portal (read-only):** Verify Paid (`samantha.galacio`), Unpaid (`kristine.carpo`), and Moved-Out (`ana.signapan`) views — confirm flat-rate rent displays with zero bundled utilities.
- [ ] **Floor Filters:** Verify Floor 2 (`001`–`034`) and Floor 3 (`035`–`069`) filters in Occupancy View.
- [ ] **Record Cash Payment & Receipt:** Record exact full payment on an unpaid bill, verify printable OR receipt and duplicate OR rejection (`409`).
- [ ] **Advance Rent (1–6 mos):** Confirm allowed for a fully paid tenant and blocked (`409`) when unpaid/overdue bills exist.
- [ ] **Check Overdue:** Test overdue transition on the `108` unpaid Nov 2026 statements.
- [ ] **Bed Assignment + Touch Signature:** Test assigning one of the `18` vacant beds with signature capture.
- [ ] **Move-Out Flows:** Test normal move-out (`₱0` balance clearance) and Owner forced move-out (`FLAGGED_DEBT` offset).
- [ ] **Owner Audit Log & Monthly Report:** Verify actions log accurately with zero PII/hash leakage.

### 5.2 Optional Minor Polish Items (Non-Blocking)
- [ ] Fix cosmetic `404` on `/favicon.ico` (`client/index.html` / `client/public/`).
- [ ] Sync `server/security/02_p0_column_encryption.sql` with `SET search_path = public, extensions;` on `encrypt_tenant_pii()`.
- [ ] Scrub legacy dev credentials from `server/security/01_p0_hardening.sql` and `server/docs/STEP2_AUTH_RBAC_IMPLEMENTATION.md`.
- [ ] Remove unused template dependencies from `client/package.json` (`@google/genai`, `express`, `dotenv`) and replace `__dirname` in `client/vite.config.ts` with `import.meta.dirname`.
- [ ] Confirm desired `FLAGGED_DEBT` login behavior (currently allows read-only portal login to view unpaid balance while blocking re-registration with `403`).
- [ ] Update `docs/CLIENT_SERVER_INTEGRATION_PLAN.md` to record the completed Phase 4 CSV import results.

### 5.3 Pre-Production / Go-Live Prep
- [ ] Replace mock tenant phone/emergency numbers, shared `Boarder123!` passwords, and 1×1 placeholder signatures with real boarder details (or prompt boarders to update/register).
- [ ] Rotate production `rentahanan_app` password, `JWT_SECRET`, and `MASTER_KEY` (keeping `MASTER_KEY` synced with deployment `.env` once real records exist).
- [ ] *(Optional)* Run `TRUNCATE activity_logs RESTART IDENTITY;` in Supabase SQL Editor before go-live to clear test audit rows.
- [ ] Deploy Express backend and static Vite build.
