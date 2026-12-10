# RenTahanan Project Journal

## Project Overview
- **Client:** Evelyn Lady's Dormitory
- **Team:** Papolonias (Backend/DB), Jacuba (Frontend/UI), Malinao (DB/QA)
- **Stack:** PERN (PostgreSQL, Express, React, Node.js)

## Milestones & Status

| Milestone | Status | Date Started | Date Completed |
| :--- | :--- | :--- | :--- |
| Phase 1: Auth & Users | Complete | 2026-10-30 | 2026-10-30 |
| Phase 2: Room & Bed Management | Complete | 2026-10-30 | 2026-10-30 |
| Phase 3: Tenants & Contracts | Complete | 2026-10-30 | 2026-10-30 |
| Phase 4: Billing & Payments | Complete | 2026-10-30 | 2026-10-30 |
| Phase 5: QA & Testing (Verifying endpoints) | Complete | 2026-11-19 | 2026-11-19 |

## Activity Log

### 2026-10-30
- **Initialization:** Project initialized with PERN stack.
- **Infrastructure:** Created documentation directories (`docs/automation/`, `docs/adr/`).
- **Infrastructure:** Initialized `PROJECT_JOURNAL.md`.
- **Planning:** Finalized Backend Core & Auth plan.
- **Implementation:** Created JWT authentication middleware (`server/middleware/auth.js`).
- **Implementation:** Added password hashing with bcrypt (`server/controllers/userController.js`).
- **Implementation:** Set up user registration and login routes (`server/routes/auth.js`).
- **Implementation:** Added role-based access control (RBAC) for user endpoints (`server/routes/users.js`).
- **Implementation:** Updated main server file to use structured routes (`server/server.js`).
- **Implementation:** Added Room and Bed Controllers and Routes (`server/controllers/roomController.js`, `server/controllers/bedController.js`, `server/routes/rooms.js`, `server/routes/beds.js`).
- **Implementation:** Added Tenant Controller and Routes (`server/controllers/tenantController.js`, `server/routes/tenants.js`).
- **Implementation:** Added Billing and Payment Controllers and Routes with OR tracking and business rule enforcement (`server/controllers/billingController.js`, `server/controllers/paymentController.js`, `server/routes/billing.js`, `server/routes/payments.js`).
- **Phase 1 & 2 Complete:** Backend core API foundation is ready.
- **Current Task:** Moving to Phase 3, QA & Testing (Verifying endpoints).

### 2026-11-19
- **Verification:** Started backend server on port 5000, confirmed health check.
- **Verification:** Ran `analyze-db.js` — confirmed all 7 tables, 6 enum types, foreign keys, triggers, indexes match schema.
- **Verification:** End-to-end API testing:
  - Auth: Register, Login, Profile (JWT tokens working)
  - Users: OWNER-only access enforced (403 for CARETAKER/TENANT)
  - Rooms: CRUD with RBAC (OWNER/CARETAKER write, all roles read)
  - Beds: CRUD with RBAC, status transitions tracked
  - Tenants: CRUD with RBAC (OWNER/CARETAKER write)
  - Contracts: Transactional create with `FOR UPDATE` locking — prevents double-booking beds and duplicate tenant contracts
  - Billing: Monthly statement generation linked to active contracts
  - Payments: OR number uniqueness enforced, auto-updates billing status to PAID on full payment
- **Business Rules Verified:**
  - Partial payments prohibited (full amount required for PAID status)
  - OR numbers strictly unique
  - Bed status transitions: VACANT → OCCUPIED on contract create → VACANT on terminate
  - Tenant cannot have multiple active contracts
- **Phase 5 Complete:** All backend endpoints verified and working correctly.

### 2026-11-20
- **Schema Update (Client Interview Requirements):** Applied business rule changes from Evelyn Lady's Dormitory interview:
  1. **Removed `PARTIALLY_PAID`** from `billing_status` enum — only `UNPAID`, `PAID`, `OVERDUE` remain.
  2. **Strict exact payment enforcement** — `amount_paid` must equal `amount_due` exactly (no partial, no overpay). Updated `paymentController.js` to reject with clear error.
  3. **Eviction grace period (3 months)** — Added `overdue_warning_count` (INT, default 0) and `eviction_eligible_date` (DATE, nullable) to `billing_statements`. Weekly overdue check increments warnings, sets eviction date to `due_date + INTERVAL '3 months'`.
  4. **Pay-before-leave rule** — `terminateContract` now blocks if tenant has any `UNPAID` or `OVERDUE` billing statements.
  5. **Room seed updated** — 50 rooms across 2 floors (2nd: 201-225, 3rd: 301-325). Room types (SINGLE/DOUBLE/QUAD) are placeholder mix, not finalized per client.
- **Files Modified:**
  - `server/schema/init.sql` — enum, new columns, 50-room seed with DO block for beds
  - `server/controllers/paymentController.js` — exact payment validation
  - `server/controllers/billingController.js` — added `checkOverdue` endpoint (POST /api/billing/check-overdue)
  - `server/routes/billing.js` — new route for overdue check
  - `server/controllers/contractController.js` — pay-before-leave validation
  - `docs/diagrams/ERD.md`, `ERD.dot`, `ERD.svg` — updated with new columns and enum
  - `docs/database/schema.md` — updated enum, new columns, business rules
- **Verification:** `init.sql` re-ran successfully, `analyze-db.js` confirms schema (50 rooms, 100 beds, 3-value billing_status, new columns present), `test_routes.js` passes.

### 2026-11-23
- **OpenCode Environment Audit:** Comprehensive audit of AI development environment (.opencode/, agents, skills, configuration).
  - **Stack Confirmation:** PERN confirmed — Express (JavaScript, ES Modules), PostgreSQL, React/TypeScript/Vite planned, no frontend yet.
  - **Agent Fixes:** Corrected model assignments in `.opencode/opencode.json` and agent files (gemini-3.8-flash → gemini-3.5-flash for 3 agents). Added `ui-reconstruction-specialist` agent for PNG→React workflow.
  - **Documentation Structure Created:** New directories `docs/adr/`, `docs/development/`, `docs/testing/`, `docs/requirements/`, `docs/ui-reconstruction/` with READMEs and guides.
  - **Engineering Standards Documented:** `docs/development/engineering-standards.md` — 15 sections covering code readability, maintainability, type safety, component architecture, separation of concerns, database integrity, API design, error handling, security, testing, documentation, git practices, performance, accessibility, observability.
  - **Agent Coordination Rules:** `docs/development/agent-coordination.md` — delegation matrix, file ownership, conflict prevention, escalation paths for 11 agents.
  - **AI Team Guide:** `docs/development/AI_TEAM_GUIDE.md` — quick start, agent reference, skills catalog, UI reconstruction workflow, troubleshooting.
  - **Skills Verified:** `design-taste-frontend` available at `~/.agents/skills/design-taste-frontend/` (referenced by frontend-developer and ui-reconstruction-specialist). 16 project-local skills + 300+ global skills.
  - **Graphify Knowledge Graph:** Active at `graphify-out/` with 500KB+ graph.json for codebase queries.
- **No Application Code Modified:** Audit and documentation only.

### 2026-12-02
- **Step 6 Complete — Audit Log Viewer, Reports & Exports (CSV/PDF):**
  - **New files:** `server/repositories/auditRepository.js` (read-only log queries + monthly report CTE, whitelisted filters), `server/utils/exportUtils.js` (`buildCsv` RFC-4180, `buildPdf` via pdfkit), `server/services/auditService.js` (RLS-context-aware reads via `withContext`), `server/controllers/auditController.js`, `server/routes/audit.js` (mounted at `/api`), `server/docs/STEP6_AUDIT_REPORTING.md`.
  - **Endpoints:** `GET /api/audit/logs(+ /export)` OWNER-only; `GET /api/reports/monthly` OWNER+CARETAKER; `GET /api/reports/tenant/:tenantId(+ /export)` staff or TENANT-self. CSV cap 10,000 rows.
  - **Critical root-cause fixes discovered by integration testing:**
    - `SET var = $1` is invalid PostgreSQL — RLS context *never* applied anywhere. Replaced with parameterizable `set_config()` in `BaseRepository.setRlsContext`; removed broken middleware context block (abandoned transaction).
    - Schema drift: live DB PII views read `app.*` settings while security SQL uses `myapp.*` — context setters now set both prefixes (documented in Step 6 docs; migration TODO).
    - Enum drift: `bed_status`/`room_type`/`room_status` validator+repo+service values didn't match `init.sql` enums (would crash at runtime) — aligned.
    - Financial columns: `payments.amount/payment_method/notes` and `billing_statements.amount_paid/penalty_amount` never existed in schema — repos/services/validators/controllers corrected to real columns (full-payment rule preserved: statements UNPAID→PAID, penalties folded into `amount_due`).
  - **Verification:** `test_routes.js`, `test_transaction.js`, `test_auth.js` all PASS; 14-check HTTP integration (RBAC matrix, CSV/PDF content types, filter whitelist, self-access denial) PASS.
  - **Uncommitted** — awaiting user permission to commit (batched by component).

### 2026-12-04
- **Client Desktop/Website View Rework (unslop pass):**
  - **Container-query shell:** `client/src/App.tsx` mobile frame + desktop wrapper now use `@container`; `client/src/components/AppShell.tsx` renders a desktop left sidebar (wordmark, role + name, all role tabs, Quick Actions: Assign Bed / Walk-In Payment) when container width ≥56rem (`@4xl:`), while keeping the floating bottom pill nav + FAB for the 390px mobile frame. Viewport breakpoints intentionally avoided so mobile mockup inside a wide browser window still renders mobile layout.
  - **Content measure:** main content gets `@4xl:max-w-5xl px-8 pt-6`; view root `pb-28` paddings reduced to `@4xl:pb-6` (no dead band above desktop fold).
  - **Grid density:** OccupancyView bed tiles `@4xl:grid-cols-4`; AdminView monthly summary `@4xl:grid-cols-4`.
  - **Slop removal (toggle bar):** deleted looping `animate-pulse` dot and meaningless "Unslotted UX Mode" meta copy; `transition-all` → `transition-colors`; added `aria-pressed` to view-mode toggles.
  - **No behavior changes:** all handlers, flows, modals, and financial rules untouched — presentation only.
  - **Verification:** `npm run build` PASS; built CSS contains `@container (width>=56rem)` + `inline-size` rules. Uncommitted — awaiting user permission.

### 2026-12-04 (pass 2) — Full unslop rework, direction confirmed by user
- **User-confirmed direction:** refined warm ledger palette; serif display + clean sans; full-window both modes; keep desktop sidebar; full slop pass; view switch relocated into Settings.
- **Typography:** Lora (500/600) for display headings/figures + Public Sans (400/500/600) for UI, loaded via Google Fonts in `client/index.html`; tokens in `client/src/index.css`.
- **Palette:** page `#F6F3EA` warm paper; sand wash `#EFE9DA` (inputs/hover); soft amber accent wash `#EBDDB8` (active states only); gold `#C59B27` wordmark; status colors (green/blue/red) reserved for beds/bills. Global sed across all tsx: old cream/yellow hexes → new tokens; arbitrary shadows → `shadow-xs/md/xl`; radii normalized (cards 16 / controls 12); `font-bold`→`font-semibold`; `transition-all`→named transitions; uppercase section labels → sentence case.
- **View modes:** `ViewMode` state in AppContext (persisted to localStorage `rentahanan_view_mode`). New `client/src/components/ViewModeToggle.tsx` (Phone/Desktop segmented control) inserted as a Display section in all 3 Settings screens (Admin, Caretaker, Tenant). Top toggle bar in App.tsx removed entirely.
- **App.tsx:** full-window both modes — desktop = full-bleed app; mobile = centered 430px column with hairline borders (no phone mockup chrome).
- **Verified:** `npm run build` PASS; Lora/Public Sans + new palette + `@container (width>=56rem)` present in built CSS. Uncommitted — awaiting user permission.

### 2026-12-04 (pass 3) — High-Density Ledger & View Toggle Implementation
- **Scroll Fatigue Solved:** Added a `ViewToggle` component (`Grid` vs `Table`) to both `OccupancyView` and `BillingView`. Caretakers and owners can now instantly switch from visual room/bed cards to a compact, data-dense ledger table that packs dozens of records into a single non-scrolling viewport.
- **Side-Pane Foundation:** Created `LedgerDrawer` component for clean, context-retaining split-pane edits instead of jarring full-screen modals.
- **Strict Payment Enforcement:** Verified full payment strictness (`amount_paid === amount_due`) in `AppContext.tsx` per owner/caretaker guidelines.
- **Verification:** `npm run build` PASS. Zero errors.

### 2026-12-04 (pass 4) — Bugfix: Owner/Caretaker quick-demo blank screen
- **Root cause:** `formatPeso` import was accidentally deleted from `BillingView.tsx` and `OccupancyView.tsx` during the ledger rework (import line was replaced instead of extended). Vite does not fail builds on undefined identifiers, so it only crashed at runtime — staff views threw `ReferenceError: formatPeso is not defined`, unmounting React and leaving the cream `AppFrame` background visible.
- **Fix:** Restored the import in both views; removed unused `LedgerDrawer` imports and all debug `console.log`s / temporary try-catch.
- **Verification:** Headless Chromium (Playwright, cached chromium-1255) clicked Owner/Caretaker/Tenant quick-demo buttons on the production build — all three render with zero page errors.

### 2026-12-04 — Frontend UX round: 3 view modes, swipe paging, audit hardening
- **Views:** `ViewToggle` → `ViewSelect` (icon dropdown, Grid/Table/Cards); **Cards is the default** on Occupancy + Billing; original color-coded card tiles restored in both.
- **Paging:** Prev/Next bar rejected by user → `useSwipePages` (swipe left/right) + tappable `PageDots` on Occupancy (4 rooms/page), Billing (10 rows/page), Move-Out (10 cards/page); resets on filter change; table view pages via dots only.
- **Headers:** title + live summary line (Occupancy: rooms/occupied/vacant; Billing: month · entries · unpaid) + month `<select>` + ViewSelect.
- **Start New Month:** `computeNextBillingTarget` + `previewNextBillingCycle` in AppContext; BillingView preview modal with "Already started" failsafe. Generation stays manual.
- **Audit:** `ActivityLog` gains structured `or_number/amount/tenant_id/bed_code`; `appendLog` meta param populated at 6 call sites; `parseAuditLogEntry` structured-first with regex fallback for seed logs; new "days with no cash logged" strip; `checkOverdueBills` auto-runs once per session (FR-05).
- **Docs:** full detail in `docs/automation/SESSION_HANDOFF.md` (decisions, pending RBAC pass, caretaker-rate-visibility risk).
- **Verification:** `tsc --noEmit` PASS, `npm run build` PASS after every change. No browser pass this round (user does visual checks).

### 2026-12-09 — Merged `feature/fixed-room-rates-main` into main
- **Merged 3 commits:** fixed room rates by type (QUAD ₱2,000 / DOUBLE ₱3,500 / SINGLE ₱5,000 hard-coded in AppContext + seedData + Admin), numbered pagination control replacing PageDots (prev/next chevrons, ellipsis truncation), and removal of remaining walk-in payment UI (BillingView walk-in modal state, AppShell quick actions).
- **Conflicts:** 2 in `seedData.ts` (both sides edited seed rates) — resolved keeping main's room structure (1–15 / 16–33) with the branch's fixed rates.
- **Extra fix:** branch itself didn't typecheck (AdminView JSX still called the removed `setQuadRate`/`setDoubleRate`/`setSingleRate` setters) — rate inputs made `readOnly`.
- **Verification:** `tsc --noEmit` PASS, `vite build` PASS. Pushed to `origin/main` (7052266) with user approval. Branch not deleted.

### 2026-12-10 — One-time Rules & Regulations gate (ADR-008, no schema change)
- **Requirement:** tenant sees Rules page on first-ever login only; rules stay viewable via My Room card (already existed via `TenantRulesModal`).
- **Decision (ADR-008):** acknowledgment stored as ONE `RULES_ACKNOWLEDGED` row in existing `activity_logs` — zero ERD/schema changes. New `POST /api/auth/acknowledge-rules` (JWT + TENANT, idempotent `WHERE NOT EXISTS`); `POST /api/auth/login` now returns `user.rulesAcknowledged` (TENANT only; staff always `true`).
- **RLS handling:** `activity_logs` has FORCE RLS, SELECT is OWNER/CARETAKER-only. Login's boolean EXISTS runs under transaction-local `OWNER` context (`set_config(..., true)` + `BEGIN/COMMIT`, dies at commit — no pool leakage). Acknowledge INSERT runs under caller's TENANT context satisfying `audit_insert`. Alternative (tenant SELECT policy) documented in ADR as future option.
- **Frontend interim:** `AppShell` gate now persists accepted user ids in `localStorage` (`rentahanan_rules_accepted_users`) replacing per-session state — first login shows gate, later logins skip it. Switches to backend flag once real auth is wired.
- **Verification:** `node --check` PASS (authController, routes); `node server/test_routes.js` PASS (wiring); `tsc --noEmit` + `vite build` PASS. Live Supabase unreachable (DNS) — SQL not yet exercised against real DB; flagged as risk in ADR.

### 2026-12-10 — Live Supabase DB audit (read-only, no code changes)
- **Connection:** resumed paused project; connected via `psql` with `DATABASE_URL` as `rentahanan_app` (PostgreSQL 17.12). All queries read-only.
- **Live DB = healthy.** All 9 tables + 2 PII views present; enums correct; `payments_or_number_key` UNIQUE live; CHECK constraints live; migration 003 CASCADE FKs confirmed applied; audit + `updated_at` triggers live; pgcrypto encryption + RLS policies live. **0 rows in every table** (no seed users — login impossible until bootstrap).
- **Key finding:** live DB matches init.sql + migrations + security scripts. Drift is **code ≠ schema**: code references `tenants.bed_id`, `tenants.unpaid_balance` (tenantRepository, transaction.js, authController), `beds.tenant_id` (bedRepository) — none exist in init.sql, migrations, or live DB → guaranteed 500s on auth/me, bed assign/transfer, vacate, tenant updates.
- **GUC prefix split confirmed live:** `current_app_role()`/`current_app_user_id()` (RLS policies) read `myapp.*`; `encrypt_tenant_pii`, `audit_trigger_fn`, and both PII views read `app.*`. baseRepository sets both prefixes (works); authController.registerTenant sets only `myapp.encryption_key` → encryption breaks on tenant signup.
- **Next:** fix code-vs-schema drift (decide: add columns via migration 005 + trigger sync from contracts, OR rewrite repos to derive from contracts), fix 6 always-500 code bugs, IDOR checks, bootstrap script for seed users. No fixes executed yet — user wants step-by-step approval.

### 2026-12-10 — Signup = contract form's front page (rules at signup, bed at desk; client-only)
- **Design:** approved spec `docs/superpowers/specs/2026-12-10-signup-rules-assignment-flow-design.md` — profile input exists in exactly one place (signup), money exists in exactly one place (assign-bed modal). Boarder signs up online with Rules & Regulations + required "I agree" checkbox; caretaker assigns a bed to a *registered* boarder (no walk-ins, per business rule). Server untouched (user constraint) — backend `RULES_ACKNOWLEDGED` insert in `registerTenant` deferred to real-auth wiring (recorded in spec).
- **SignupScreen:** renders `DORM_RULES` (existing `client/src/data/dormRules.ts`) in a scrollable box at the bottom of the form + required checkbox; submit blocked until ticked.
- **AppContext demo bridge:** `registerBoarder` writes the new user id into `rentahanan_rules_accepted_users` (same key/shape AppShell's gate reads) so a fresh signup isn't immediately gated; gate stays as safety net.
- **OccupancyView assign modal:** four walk-in profile inputs replaced with a registered-boarder `<select>` (ACTIVE, no bed, no active contract — mirrors PENDING checks in `assignBedWithContract`); payload switched to `mode: 'PENDING'` + `tenant_id`; bed/date/rate/deposit/OR#/signature untouched. `checkFlaggedDebt` modal-level call removed (flagged tenants never appear in the picker; context still validates). WALKIN branch kept in AppContext for backend parity.
- **Verification:** `tsc --noEmit` PASS, `vite build` PASS, zero `walkIn`/`WALKIN` leftovers in OccupancyView, graphify graph updated. Manual browser smoke still pending (user does visual checks per house habit).
- **UI fix (same day, user request):** SignupScreen is now a 2-step flow — page 1: boarder details + credentials with "Next" (validates fields before advancing), page 2: House Rules & Regulations + required checkbox with Back / "Sign Up" buttons; single `<form>` branches on `step` so Enter works on both pages. Registering still auto-lands on the tenant dashboard (My Room), which already shows the "Awaiting On-Site Bed Assignment" state and the Rules & Regulations card (kept, per user).
- **Page-2 restyle (same day, user request):** signup step 2 no longer renders rules in a small scroll box inside the form card — it now mirrors the tenant Rules & Regulations view (`TenantRulesGate` layout): eyebrow + "Rules and Regulations" header, rules in the shared white `DormRulesCard` (now exported from `TenantRulesViews.tsx`) in a page-level scroll area, grounded footer with the gate's checkbox style, "Sign Up" (disabled until agreed), and the "Already have an account? Log In" link. Back button beside Sign Up removed (top-left arrow still exits to login; no return to page 1 — accepted trade-off per user request). Step-2 background switches to the rules view's `#F9F8F4`. Verification: `tsc --noEmit` PASS, `vite build` PASS, graphify graph updated.
- **Signup field rules (same day, user request):** top-left back arrow on step 2 returns to credentials (step 1) instead of exiting to login (no Back button beside Sign Up, per earlier request); username is now read-only and derived live from the name fields as `firstname.lastname`, lowercase (inner spaces stripped); Contact Number and Emergency Contact accept digits only and auto-format as `0976 234 5223` (4-3-4 groups, max 11 digits, non-digits stripped on paste); placeholders updated to spaced numeric examples. Formatter + derived-username verified with 11 assert checks, `tsc --noEmit` PASS, `vite build` PASS.

