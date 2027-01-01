# Frontend Logic & UI/UX Polish Summary

**Scope:** `client/` only (zero changes to `server/`)  
**Verification:** `npm run lint --prefix client` (`tsc --noEmit`) & `npm run build --prefix client` (`vite build`) passed with 0 errors.

---

## 1. Responsive Layout & 125% Laptop Scaling
- **[`client/src/index.css`](../client/src/index.css):** Added `box-sizing: border-box` and explicit `width: 100%; height: 100%; margin: 0; padding: 0` on `html, body, #root` to prevent unwanted horizontal shifts.
- **[`client/src/App.tsx`](../client/src/App.tsx):** Wrapped the `430px` mobile display frame in a full-viewport flex centering container (`flex h-dvh w-full items-center justify-center`) so it remains dead-center across 100%/125%/150% DPI scaling.
- **[`client/src/screens/LoginScreen.tsx`](../client/src/screens/LoginScreen.tsx):** Adjusted the mobile top photo band (`h-[32%] min-h-[160px] max-h-[260px]`) and tightened card spacing so the full form (including **Sign Up**) fits cleanly without clipping on compact laptop viewports; made the desktop card fluid (`w-full max-w-[420px]`, `max-h-[94dvh]`).
- **[`client/src/screens/SignupScreen.tsx`](../client/src/screens/SignupScreen.tsx):** Added missing vertical grid gap (`@4xl:gap-y-4`) on the desktop 2-column form and widened container to `max-w-[min(600px,100%)]`.
- **[`client/src/components/AppShell.tsx`](../client/src/components/AppShell.tsx) & [`client/src/components/SidePagers.tsx`](../client/src/components/SidePagers.tsx):** Made desktop sidebar (`@4xl:w-56 @6xl:w-64`) and `<main>` gutters (`clamp(...)`, `max-w-[1200px]`) fluid; adjusted `SidePagers` visibility (`@6xl:`) and offsets (`-left-10` / `-right-10`) to prevent clipping at 125% scaling.

---

## 2. Core State, RBAC, Auth & Shared Shell Fixes
- **[`client/src/context/AppContext.tsx`](../client/src/context/AppContext.tsx):**
  - Fixed `updateRoomRatesByType` to actually persist validated Quad / Double / Single rates instead of hardcoding `2000/3500/5000`.
  - Fixed `processForcedMoveOut` so unpaid bills remain `UNPAID`/`OVERDUE` when the deposit does not cover total debt (while flagging the tenant `FLAGGED_DEBT`).
  - Added centralized `requireRole` RBAC guards across Owner-only and Staff-only mutations.
  - Added `changeOwnPassword` (available to Owner, Caretaker, and Tenant) and `recordAdvanceRentPayment` (1–6 whole months, editable `payment_date`, anchored due dates, unique OR#, strictly blocked when a tenant has any unpaid/overdue bills or flagged debt, creating pre-paid future statements automatically skipped by **Start New Month**).
  - Updated `previewNextBillingCycle` to report `skippedCount` for boarders already paid in advance.
  - Fixed `nextSuggestedOrNumber` (`max + 1`), removed the 4-month billing cap, stopped reload-time overdue notification spam, preserved earliest `eviction_eligible_date`, and cleared `selectedTenantForHistory` on logout.
- **[`client/src/screens/SignupScreen.tsx`](../client/src/screens/SignupScreen.tsx) & [`client/src/screens/LaunchScreen.tsx`](../client/src/screens/LaunchScreen.tsx):**
  - Kept Username `readOnly` (preventing inappropriate custom usernames) with automatic `-2`/`-3` collision suffixing (`firstname.lastname-2`).
  - Added Step 1 validation for 11-digit Philippine mobile numbers (`09XXXXXXXXX`) and flagged-debt checks before advancing to Step 2.
  - Fixed browser Back-button trap on `LaunchScreen` using `replace: true`.
- **[`client/src/components/AppShell.tsx`](../client/src/components/AppShell.tsx), [`client/src/components/NotificationPanel.tsx`](../client/src/components/NotificationPanel.tsx), [`client/src/components/TenantRulesViews.tsx`](../client/src/components/TenantRulesViews.tsx), [`client/src/components/Modal.tsx`](../client/src/components/Modal.tsx), [`client/src/components/LedgerDrawer.tsx`](../client/src/components/LedgerDrawer.tsx), [`client/src/components/AccountSecurityModals.tsx`](../client/src/components/AccountSecurityModals.tsx), [`client/src/data/dormRules.ts`](../client/src/data/dormRules.ts):**
  - Mobile center `+` FAB now opens **Assign Bed** directly (removed redundant 1-item menu).
  - Scoped mobile notification sheet strictly inside the `430px` phone frame (`absolute inset-0 z-50`).
  - Upgraded notification cards to Messenger-style in-place expand/collapse with top-right `ChevronDown`/`ChevronUp` and renamed `"Clear"` → `"Mark all read"`.
  - Added **Log Out** escape button on `TenantRulesGate`.
  - Portaled `LedgerDrawer` with backdrop click, `Escape`, and dialog a11y; added modal ref-counting in `Modal.tsx` so nested modals cleanly restore body scroll.
  - Created shared `ChangePasswordModal` and `PrivacyAboutModal` (RA 10173 notice + app info).
  - Aligned `dormRules.ts` copy with the app's 3-month eviction grace period and refundable move-out deposit clearance model.

---

## 3. Staff Views (`Occupancy`, `Billing`, `Users`, `TenantHistory`, `Admin`, `CaretakerSettings`)
- **[`client/src/views/OccupancyView.tsx`](../client/src/views/OccupancyView.tsx):**
  - Kept monthly room rates visible to Caretakers (Owner-only editing lives in Owner Settings).
  - Aligned header & KPI occupied counts (`OCCUPIED + OVERDUE`), styled `UNAVAILABLE` beds neutral gray in Table/Grid views, and hid non-matching rooms when status filters are active.
  - Redesigned the **Assign Bed** modal into 4 clearly separated warm-tinted section cards with bold headers and crisp white inputs.
  - Added **"View Tenant History & Ledger"** in the Occupied Bed modal, an in-page **Assign Bed** trigger, advance/deposit `>= 0` validation, and an occupied-bed guard on room status changes.
- **[`client/src/views/BillingView.tsx`](../client/src/views/BillingView.tsx):**
  - Sorted billing months chronologically newest-first and scoped Hero KPI totals & status chips to the selected month.
  - Renamed `Check Overdue` → **`Scan Late Bills`**, removed duplicate status filter pills and dead walk-in payment branches.
  - Fixed Digital Receipt to display actual `remainingBalance`, replaced `.txt` download with clean **`Print / Save as PDF`** (`print:hidden` background), and displayed `Paid in advance (skipped)` in the **Start New Month** preview.
- **[`client/src/views/UsersView.tsx`](../client/src/views/UsersView.tsx):**
  - Added horizontally scrollable, live-counted status filter tabs (**All**, **Active**, **Pending**, **Flagged Debt**, **Moved Out**) and Owner-only **Settle Debt** modal.
- **[`client/src/views/TenantHistoryView.tsx`](../client/src/views/TenantHistoryView.tsx):**
  - Replaced duplicate Billing Statements + Payment History lists with a **Unified Monthly Ledger** (unpaid months click to **Record Payment**; paid months show inline `OR #` and click to printable **Official Digital Receipt**).
  - Added **"Record Advance Rent"** full-width primary action (only shown when the tenant is `ACTIVE` and **₱0 Cleared**, hidden whenever unpaid/overdue/flagged debt exists) with `1`–`6` month buttons, editable **Date of Payment**, explicit **Months Covered** summary, OR#, and acknowledgement checkbox.
  - Split Normal vs. Forced Move-Out confirmation states and aligned Caretaker's normal move-out lock with the pay-before-leave rule (`unpaidTotal > 0`).
- **[`client/src/views/AdminView.tsx`](../client/src/views/AdminView.tsx) & [`client/src/views/CaretakerSettingsView.tsx`](../client/src/views/CaretakerSettingsView.tsx):**
  - Made Owner **Room Rates** genuinely editable with validation; removed dead `deleteTenantTarget` modal; derived Reports default month dynamically and made CSV/Print respect `auditFilter`.
  - Upgraded Owner **Settings → Users** to show **full name + `@username` + role**, search, **`PageDots` pagination**, **`+ Add Caretaker`** modal (with strict `4-3-4` max-11-digit phone formatting), and staff **Reset Password**.
  - Added **Change Password**, **House Rules & Regulations**, and **Privacy Policy & About** to Owner & Caretaker Settings; removed placebo notification toggles from Caretaker Settings.

---

## 4. Read-Only Tenant Portal
- **[`client/src/views/TenantTabs.tsx`](../client/src/views/TenantTabs.tsx)** *(replaced deleted `PlaceholderTabs.tsx`)* & **[`client/src/views/TenantSettingsView.tsx`](../client/src/views/TenantSettingsView.tsx):**
  - **`My Room`:** Displays the tenant's **bold full name** above the room/bed subtitle.
  - **`My Bills`:** Displays `Warning #N` and `eviction_eligible_date` on overdue bills plus a **Cash Payment Only** reminder to pay at the Caretaker's Reception Desk.
  - **`History`:** Separated **Security Deposit Held (Refundable)** into its own top summary card with a plain-English explanation; made every payment row clickable to open an **Official Digital Receipt** showing **Months covered** with **Print / Save as PDF**.
  - **Tenant Settings:** Removed placebo notification toggles and added **Change Password**, **House Rules & Regulations**, and **Privacy Policy & About**.

---

## 5. Groupmate Audit Resolutions (P0 / P1 / P2 / P3) & Notification Shade Upgrades

### P0 — Critical Data & Financial Integrity
- **Independent Dorm Billing Cycle ([`client/src/context/AppContext.tsx`](../client/src/context/AppContext.tsx)):** Added `dormBillingCycle` independent of advance-rent future statements so one tenant paying ahead never causes **Start New Month** to skip intermediate months for the rest of the dorm (`P0-01`).
- **Flat-Rate Rent (`₱0` Bundled Utilities) ([`client/src/context/AppContext.tsx`](../client/src/context/AppContext.tsx), [`client/src/data/seedData.ts`](../client/src/data/seedData.ts)):** Set `BUNDLED_UTILITY_FEE = 0` and `bundled_utilities: 0` everywhere and aligned seeded notifications/logs to ₱2,000 / ₱3,500 / ₱5,000 (`P0-02`).
- **Forced Move-Out & Debt Settlement Sync ([`client/src/context/AppContext.tsx`](../client/src/context/AppContext.tsx)):** `processForcedMoveOut` now credits the security deposit oldest-first against open statements (with `DEPOSIT-OFFSET` audit/payment logging), and `settleFlaggedDebt` closes remaining open statements so `getTenantUnpaidTotal()` returns `₱0` (`P0-03`).
- **Multi-Month Advance Receipts & Shared Modal ([`client/src/components/DigitalReceiptModal.tsx`](../client/src/components/DigitalReceiptModal.tsx), [`client/src/types/dorm.ts`](../client/src/types/dorm.ts), [`client/src/views/BillingView.tsx`](../client/src/views/BillingView.tsx), [`client/src/views/TenantHistoryView.tsx`](../client/src/views/TenantHistoryView.tsx), [`client/src/views/TenantTabs.tsx`](../client/src/views/TenantTabs.tsx)):** Added `billing_statement_ids` and `covered_months` on `Payment` and consolidated all 3 receipt modals into one shared `<DigitalReceiptModal />` so months 2–6 of advance payments resolve cleanly (`P0-04`, `P3-28`).
- **Caretaker Phone Persisted & Advance Rent Audit Category ([`client/src/views/AdminView.tsx`](../client/src/views/AdminView.tsx), [`client/src/context/AppContext.tsx`](../client/src/context/AppContext.tsx)):** Passed and stored `AddStaffPayload.contact_number` (`P0-05`) and categorized `'Recorded Advance Rent Payment'` under `PAYMENTS` in `parseAuditLogEntry()` (`P0-06`).

### P1 / P2 / P3 — UX, Flows, Security & Layout
- **Scroll & Navigation:** Wired `<main>` `mainRef` + `rentahanan:scroll-top` for pagination (`P1-07`), fixed mobile bottom scroll clearance (`min-h-full pb-32 @4xl:pb-12`) in [`client/src/components/AppShell.tsx`](../client/src/components/AppShell.tsx) so Owner Settings' Phone/Desktop toggle is never covered by the floating nav, removed duplicate view-level bottom padding (`P3-32`), lowered `SidePagers` to `@5xl` (`P2-26`), and shortened page-swipe animations to `0.25s` (`P2-25`).
- **Auth, Accounts & Security:** Enabled Owner password resets for Tenant accounts (`P1-08`) with an Admin Desk helper note on [`client/src/screens/LoginScreen.tsx`](../client/src/screens/LoginScreen.tsx); redirected authenticated users away from `/login` and `/signup` to `/app` (`P1-11`); trimmed whitespace-only passwords (`P1-17`); neutralized CSV formula injection (`=`, `+`, `-`, `@`) in `AdminView` (`P1-17`); renamed staff tab `Users` → **`Boarders`** and Owner sub-tab `Users` → **`Accounts`** (`P2-19`).
- **Occupancy, Billing, Rates & Signup:** Removed dead `WALKIN` path, added optional Contract End Date & wider Assign Bed modal, added Room Status button in Occupancy Table view, clarified Occupancy KPI labels (`On-Time` + `Unavailable` count) (`P1-09`, `P1-10`, `P1-14`, `P2-18`); added opt-in *"Also apply new rates to existing active contracts"* checkbox (default off) (`P1-12`); split Emergency Contact on [`client/src/screens/SignupScreen.tsx`](../client/src/screens/SignupScreen.tsx) into Name/Relationship + 4-3-4 Mobile and sanitized usernames to `[a-z0-9]`; replaced `opacity-0` date overlay in `BillingView` with native `<input type="date" />`; sorted & linked paid bills in `MyBillsTab`.
- **Visual & Accessibility Consistency:** Removed leftover `Lora` serif override in [`client/src/index.css`](../client/src/index.css) (`P1-13`); fixed modal background scroll lock (`data-modal-open`) and Login nested scroll (`P1-15`); made Audit Log filter chips scrollable (`P1-16`); fixed [`client/src/components/SignaturePad.tsx`](../client/src/components/SignaturePad.tsx) `ResizeObserver` scaling drift (`P2-21`); unified warm-ledger palette across `TenantRulesViews` and Signup Step 2 (`P2-22`).

### Notification Shade Upgrades
- **[`client/src/context/AppContext.tsx`](../client/src/context/AppContext.tsx), [`client/src/components/AppShell.tsx`](../client/src/components/AppShell.tsx), [`client/src/components/NotificationPanel.tsx`](../client/src/components/NotificationPanel.tsx):**
  - Added role-safe `deleteNotification` and `deleteAllNotifications`.
  - Added left/right swipe-to-delete (Pointer Events + red trash underlay), desktop per-item `X` delete button (non-nested semantic buttons), and a pinned Android-style circular `X` delete-all button at the bottom.
  - Added semantic category stripes/icons/pills and inline message token highlighting (names, peso amounts, OR numbers, room/bed codes, dates, and red/green statuses).
  - Removed the redundant header `Mark all read` button and `unread` badge, and made the mobile notification shade fill the entire phone screen (`h-full w-full`).
