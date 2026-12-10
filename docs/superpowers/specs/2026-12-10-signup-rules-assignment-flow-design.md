# Design: Signup = Contract Form's Front Page (Rules at Signup, Bed at Desk)

Date: 2026-12-10
Status: Proposed
Related: ADR-008 (Rules acknowledgment via activity_logs)

## Intent & Why

Real practice at Evelyn Lady's: a boarder fills a contract form (details at the top, Rules & Regulations at the end) and signs. Today the digital system scatters this across three places — signup (details only), assign-bed walk-in form (duplicate profile inputs + money), and a first-login rules gate. This design collapses it into the paper form's two real-world moments and kills the duplicate profile input.

## The Two Moments (core model)

1. **Boarder, online (Sign Up)** — *identity + agreement*: credentials, profile details, Rules & Regulations + required "I agree" checkbox. No money, no bed. Result: registered boarder waiting for a bed.
2. **Caretaker, at the desk (Assign Bed)** — *lodging + money*: boarder search, bed, start date, rate, deposit, OR#, signature, contract. Money is collected in person; boarders never touch financial fields.

## Approaches Considered

- **A. Signup carries rules (CHOSEN)** — rules section at the bottom of signup, acknowledgment logged at signup. Matches the existing signup copy ("caretaker will assign your bed after approval") and the paper form's page order. Every boarder registers online first (user confirmed: no walk-ins), so this covers everyone.
- **B. Acknowledge at the desk only** — rejected: leaves signup without the agreement step that the paper form ends with, and the caretaker would own an identity step that belongs to the boarder.

## Decisions (agreed in conversation)

- **Signup screen** (`client/src/screens/SignupScreen.tsx`): add Rules & Regulations section at the bottom of the form + required "I have read and agree" checkbox; Sign Up stays the confirm button.
- **Backend** — **DEFERRED (user constraint, 2026-12-10: server folder untouched for this feature)**. When real auth wiring lands, `registerTenant` (`server/controllers/authController.js`) should insert the `RULES_ACKNOWLEDGED` row into `activity_logs` in the same transaction that creates the user + tenant (ADR-008 semantics: `action='RULES_ACKNOWLEDGED'`, `entity_type='users'`, `entity_id=user_id`). Signup is public, so the row must be written by the registration transaction itself, not via the JWT-gated endpoint. Until then the demo bridge below carries the behavior.
- **Assign-bed modal** (`client/src/views/OccupancyView.tsx`, `AppContext.assignBedWithContract`): remove the walk-in profile inputs (first/last/phone/emergency). Replace with a **boarder search** over registered-but-unassigned boarders. Keep bed, start date, monthly rate, deposit, OR#, signature, contract creation unchanged.
- **Rules gate** (`AppShell.tsx` + `POST /api/auth/acknowledge-rules`): unchanged, stays as safety net. Normal boarders never see it (acknowledged at signup).

## Goals

- One profile-input place (signup); one money place (assign modal)
- Rules read + acknowledged exactly once per boarder, at signup, mirroring the paper form
- Zero schema changes (ADR-008 still holds; no new tables/columns/enums)

## Non-Goals / Anti-Goals

- No bed selection, rate, deposit, or payment fields in signup (anti-goal: unauthenticated users declaring money facts)
- No caretaker-side account creation (no walk-in flow exists by business rule)
- No new tenant status enum value — "waiting for bed" = `status='ACTIVE'` with no `bed_id` and no active contract

## Constraints

- Demo-state frontend: no API wiring, so `AppContext.registerBoarder` must mirror the backend behavior (mark rules accepted client-side so the gate doesn't fire for demo signups) until real auth lands
- Financial rules unchanged: OR# strictly unique, `amount_paid >= amount_due`, deposits tracked
- RLS: registration transaction already runs an elevated context (`OWNER`-like) in `registerTenant` — the acknowledgment insert rides the same transaction

## Left to the Builder

- Where the rules text comes from in signup (reuse the content already rendered by `TenantRulesViews`) and whether it's collapsible/scrollable (builder's UI call; checkbox is required regardless)
- Boarder search UX in the assign modal (dropdown/search field; data = tenants with no active contract/bed — demo: filter `AppContext.tenants`; backend: existing `GET /api/tenants` + filter, no new endpoint required)
- Exact demo bridge for "rules accepted at signup" (e.g., reuse the localStorage accepted-users list from AppShell)
- Updated copy on the signup screen if needed (e.g., checkbox label wording)
