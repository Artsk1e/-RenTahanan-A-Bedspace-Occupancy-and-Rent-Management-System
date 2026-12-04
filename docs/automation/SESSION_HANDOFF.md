# Session Handoff — 2026-12-04 (Frontend UX Round: Views, Paging, Audit)

> Read this first in the next session. Everything below is committed and verified
> (`tsc --noEmit` PASS, `npm run build` PASS after every change).

## What was done (in order)

### 1. Typography — Public Sans everywhere
- Lora serif removed: `client/index.html` (font link), `client/src/index.css`
  (`--font-display` now points to Public Sans), `AppShell.tsx` (last `font-display` class removed).
- All headings/UI are Public Sans only.

### 2. Three view modes: Grid | Table | Cards (Occupancy + Billing)
- `ViewToggle.tsx` **deleted**. Replaced by `client/src/components/ViewSelect.tsx` —
  a custom dropdown (44px trigger, icon + label + one-line hint per option, check on
  active, closes on outside click / Escape). User explicitly rejected 3 side-by-side buttons.
- **Cards view restored** (the "original color-coded tiles"):
  - Occupancy cards: room header (rate, settings button, status label) + 2-col pastel bed
    tiles (green occupied / blue vacant / red overdue / gray unavailable), all beds shown.
  - Billing cards: statement cards (bed code + status pill, tenant, month · due date,
    amount, View Receipt / Record Cash, overdue final-deadline footer).
- **Cards is the DEFAULT** on both Occupancy and Billing (user request).
- Billing `viewType` default: `'cards'`; Occupancy `'cards'`.

### 3. Swipe paging with page dots (replaces Prev/Next buttons)
- User rejected a bottom pagination bar. Instead: **swipe left = next page, swipe right =
  previous**, with `client/src/components/PageDots.tsx` (tappable dots, filled = current)
  showing position out of total pages.
- `client/src/hooks/useSwipePages.ts` — 60px horizontal threshold, ignores mostly-vertical
  drags (won't fire while scrolling). **Not verifiable outside a real touchscreen.**
- Page sizes: Occupancy **4 rooms/page**, Billing **10 statements/page**, Move-Out **10 cards/page**.
- Page resets to 1 on search/filter/month change; page change scrolls to top.
- Table view pages via **tapping dots only** (its columns scroll horizontally; a swipe
  there would conflict).
- Applied to OccupancyView, BillingView, and MoveOutView.

### 4. Redesigned page headers (both screens)
- Pattern: **title + one live summary line** under it, controls right-aligned (`items-start`).
  - Occupancy: `Occupancy` + `N rooms · X occupied · Y vacant` (live from bed data) + ViewSelect.
  - Billing: `Billing` + `Dec 2026 · N entries · M unpaid` + month `<select>` + ViewSelect.
- Month switcher stays a native `<select>` (most familiar for non-tech users), defaults to newest month.

### 5. Start New Month (replaces "Generate Bills")
- `AppContext.computeNextBillingTarget()` (shared so preview and generation never disagree)
  and `previewNextBillingCycle()` — pure preview: `{ billingMonth, dueDate, pendingCount,
  totalAmount, complete }`.
- BillingView confirm modal shows the preview + "Already started" failsafe.
- Month generation stays **manual** (deliberate "new ledger page" act); auto-cron rejected by user.
- ⚠️ `BILLING_MONTH_SEQUENCE` in AppContext is a **hardcoded demo list** (Nov 2026 → Feb 2027).

### 6. Audit log — structured fields (fixes regex-parsing fragility)
- **Problem fixed:** logs were prose sentences and `AdminView.parseAuditLogEntry` ran ~10
  regexes per entry to guess bed/boarder/amount/OR#. One wording change would blank columns.
- `ActivityLog` (types/dorm.ts) now has optional structured fields:
  `or_number?, amount?, tenant_id?, bed_code?` (NFR-13 alignment).
- `appendLog` gained an 8th `meta` param; populated at 6 call sites: Assigned Bed & Contract,
  Generated Monthly Bills (total amount), Recorded Cash Payment (OR + amount + tenant + bed),
  Normal/Forced Move-Out, Settled Flagged Debt.
- `parseAuditLogEntry` now prefers structured fields, **falls back to regex for legacy/seed
  logs only**. CSV export unchanged (already tabled) but now populates reliably.
- Owner-only access per FR-06.1 (unchanged; lives in Settings → Reports).

### 7. Audit — "days with no cash logged" strip
- New amber strip in AdminView Reports: lists days of the selected month with no payment
  recorded (purpose: catch missed collection days vs the paper ledger). Caps at 10 + "+N more".

### 8. Overdue check now automatic (FR-05, follows updated activity diagram)
- `AppContext` runs `checkOverdueBills()` **once per session on mount** (`overdueAutoRanRef`).
  It no-ops when nothing is due. Manual button remains as backup.

## Decisions made this session (don't re-litigate)
- **Audit browsing stays by-month** (mirrors paper ledger pages + Start New Month flow).
  Rolling last-30-days rejected.
- **Cards default, Grid/Table secondary** on both dashboards.
- **Swipe + dots**, no Prev/Next buttons.
- Checkbox stands in for signatures now; **drawn-signature contract signing is deferred**
  (US-08 diagram) until contracts work.
- CSV export kept (not explicitly required but wanted by user; must stay properly tabled).
- **NEVER reuse "v2 pass 5" patterns** (that whole pass was reverted; its journal entry has
  been removed).

## Pending / next steps
1. **RBAC navigation pass** — Owner vs Caretaker distinct headers/actions; Owner-only
   Reports/Rates/Users per `docs/diagrams/owner screen.png` + `caretaker screen.png`.
2. **Caretaker rate visibility** — Occupancy room headers/cards currently show
   `formatPeso(room.monthly_rate)`; caretakers must NOT see rates. Fix during RBAC pass.
3. Tenant-facing screens not audited against `docs/diagrams/tenant screen.png` yet (user
   said focus Caretaker + Owner first).
4. No browser visual verification this round — user does quick visual checks on their side.
   Swipe threshold (60px) needs real-device tuning.
5. Backend parity (later): when logs move to Postgres, mirror the structured audit fields
   in the schema (`activity_logs` table + columns for or_number/amount/tenant_id/bed_code).

## Key files
| File | Role |
|---|---|
| `client/src/components/ViewSelect.tsx` | 3-way view dropdown (Grid/Table/Cards) |
| `client/src/components/PageDots.tsx` | tappable page-position dots |
| `client/src/hooks/useSwipePages.ts` | horizontal swipe → next/prev page |
| `client/src/context/AppContext.tsx` | previewNextBillingCycle, appendLog meta, auto overdue |
| `client/src/views/{Occupancy,Billing,MoveOut}View.tsx` | paging + 3 views + headers |
| `client/src/views/AdminView.tsx` | audit parser (structured-first), gap strip, CSV |
