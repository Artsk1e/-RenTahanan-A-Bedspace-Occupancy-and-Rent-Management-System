# Implementation Plan: Signup Rules Acknowledgment + Boarder Picker (client-only)

- Date: 2026-12-10
- Spec: `docs/superpowers/specs/2026-12-10-signup-rules-assignment-flow-design.md` (approved)
- Constraint: **do not touch `server/`** — backend acknowledgment insert is deferred (recorded in spec)
- Scope: `client/src` only. No schema changes. No new dependencies.
- Verification gate: `npm run lint --prefix client` (tsc `--noEmit`) + manual smoke. Client has no test framework — per spec, typecheck + smoke is the verification (no new test infra).

## Codebase facts (verified 2026-12-10)

- Rules gate: `client/src/components/AppShell.tsx` line 31 `const RULES_ACCEPTED_KEY = 'rentahanan_rules_accepted_users'`; helpers `loadRulesAcceptedUsers()` / `rememberRulesAccepted(userId)` keyed by **user id**; module-local, not exported (do not export — AppContext must not import from AppShell, it would invert the layering).
- Rules content: `client/src/data/dormRules.ts` exports `DORM_RULES: DormRule[]` where `DormRule = { code: string; description: string; highlights?: string[] }`.
- Signup: `client/src/screens/SignupScreen.tsx` — form fields as state; submit handler `handleSubmit` (line 21); submit button at lines 245–250; calls `registerBoarder` (AppContext).
- Context: `client/src/context/AppContext.tsx` — `registerBoarder` (lines 395–492) creates `newUser` (id `usr-tenant-${Date.now()}`) + `newTenant` (bed_id null, ACTIVE), then `setCurrentUser(newUser)` at line 485. `AssignBedContractPayload` (line 65) already has `mode: 'PENDING' | 'WALKIN'` + `tenant_id?`; `assignBedWithContract` (line 585) already implements the PENDING path incl. anti-double-booking on bed and tenant. **No changes to `assignBedWithContract`.** The WALKIN branch stays for backend parity; the modal just stops using it.
- Assign modal: `client/src/views/OccupancyView.tsx` — walk-in states lines 85–88; eligibility `canConfirmAssignment` lines 288–301; `handleAssignSubmit` lines 303–337 (calls `checkFlaggedDebt` + `assignBedWithContract({ mode: 'WALKIN', ... })`); JSX "Section 2 — Tenant profile" lines 1125–~1209; Section 3 (check-in & financials) starts ~1210. `tenants`, `contracts` already destructured from `useApp()` (lines 60–61).
- ⚠️ `OccupancyView.tsx` carries uncommitted user edits — confirm with user before Task 3.

---

## Task 1 — Demo bridge: signup marks rules accepted (AppContext)

File: `client/src/context/AppContext.tsx`, inside `registerBoarder`, immediately **before** `setCurrentUser(newUser);` (line 485). Insert:

```ts
      // Demo bridge: signup carries the rules acknowledgment (spec: signup is the
      // contract form's front page) — mark accepted so AppShell's gate doesn't fire.
      // shortcut: key + shape duplicated from AppShell.tsx until real auth returns rulesAcknowledged
      try {
        const parsed: unknown = JSON.parse(
          window.localStorage.getItem('rentahanan_rules_accepted_users') ?? '[]'
        );
        const accepted = Array.isArray(parsed)
          ? parsed.filter((id): id is string => typeof id === 'string')
          : [];
        window.localStorage.setItem(
          'rentahanan_rules_accepted_users',
          JSON.stringify(Array.from(new Set([...accepted, newUserId])))
        );
      } catch {
        // Storage unavailable (private mode): gate falls back to per-session
      }
```

Rationale for placement: runs only on the success path (after all early returns), and must precede `setCurrentUser(newUser)` because the AppShell gate re-evaluates on the current-user change.

Do **not** touch anything else in this function.

## Task 2 — Signup screen: Rules & Regulations section + required checkbox

File: `client/src/screens/SignupScreen.tsx`

1. Import rules data (after line 3):
   ```ts
   import { DORM_RULES } from '../data/dormRules';
   ```
2. Add state (after line 14, with the other form states):
   ```ts
   const [agreedToRules, setAgreedToRules] = useState(false);
   ```
3. Add validation in `handleSubmit`, after the password-match check (after line 45):
   ```ts
   if (!agreedToRules) {
     setFormError('Please read the House Rules & Regulations and tick the agreement box.');
     return;
   }
   ```
4. Insert the rules section in the JSX between the closing `</div>` of the field grid (line 243) and the submit `<button ...>` (line 245):

   ```tsx
           {/* Rules & Regulations — last page of the paper contract form */}
           <div className="mt-6 border-t border-[#1C1917]/[0.06] pt-4">
             <p className="text-left text-[12px] font-normal text-[#57534E]">
               House Rules &amp; Regulations
             </p>
             <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto rounded-xl bg-[#EFE9DA] p-4 text-left text-[13px] leading-relaxed text-[#1C1917]">
               {DORM_RULES.map((rule) => (
                 <li key={rule.code}>
                   <span className="font-semibold">{rule.code}.</span> {rule.description}
                 </li>
               ))}
             </ul>
             <label
               htmlFor="agree_rules"
               className="mt-3 flex items-start gap-3 text-left text-[13px] font-normal text-[#1C1917]"
             >
               <input
                 id="agree_rules"
                 type="checkbox"
                 checked={agreedToRules}
                 onChange={(e) => setAgreedToRules(e.target.checked)}
                 className="mt-0.5 h-5 w-5 min-h-[20px] min-w-[20px] shrink-0 accent-[#1C1917]"
               />
               <span>I have read and agree to the House Rules &amp; Regulations.</span>
             </label>
           </div>
   ```

   (Match the surrounding visual language: `#EFE9DA` chips, 12px labels, 48px touch targets. `max-h-56` + `overflow-y-auto` keeps the form one page with a scrollable rules block.)

5. Copy tweak (optional, aligns with the new flow): line 81 subtitle stays as-is — it already says the caretaker assigns the bed later.

## Task 3 — Assign-bed modal: boarder picker instead of walk-in inputs

File: `client/src/views/OccupancyView.tsx` (⚠️ has uncommitted user edits — get user OK first)

1. Replace the four walk-in states (lines 85–88) with one:
   ```ts
   const [pickerTenantId, setPickerTenantId] = useState('');
   ```
2. Add an eligibility memo next to `pickerRoom`/`pickerBed` (after line ~286). Eligibility = registered, unassigned, not flagged-debt, no active contract — the same conditions `assignBedWithContract` enforces, mirrored so the picker only shows assignable boarders:
   ```ts
   const unassignedBoarders = useMemo(
     () =>
       tenants.filter(
         (t) =>
           !t.bed_id &&
           t.status === TenantStatus.ACTIVE &&
           !contracts.some((c) => c.tenant_id === t.id && c.status === 'ACTIVE')
       ),
     [tenants, contracts]
   );

   const selectedBoarder = useMemo(
     () => unassignedBoarders.find((t) => t.id === pickerTenantId) ?? null,
     [unassignedBoarders, pickerTenantId]
   );
   ```
   (`TenantStatus` is already imported — used at line 630 pattern in AppContext and imported in OccupancyView for bed/room statuses; verify import, add if missing.)
3. In `canConfirmAssignment` (lines 288–301): replace the four `walkIn*.trim() &&` lines with:
   ```ts
       pickerTenantId &&
       selectedBoarder &&
   ```
4. In `handleAssignSubmit` (lines 303–337):
   - Delete the modal-level `checkFlaggedDebt(walkInFirst, ...)` block (lines 307–314) — flagged-debt boarders are excluded by the memo filter, and `assignBedWithContract` still validates.
   - Change the payload to:
     ```ts
     const res = assignBedWithContract({
       bed_id: pickerBed.id,
       mode: 'PENDING',
       tenant_id: selectedBoarder.id,
       start_date: startDate,
       end_date: null,
       monthly_rate: Number(monthlyRate),
       advance_rent_paid: Number(advancePaid),
       deposit_paid: Number(depositPaid),
       signature_base64: signatureBase64,
     });
     ```
   - On success, before closing the modal: `setPickerTenantId('');`
5. JSX: replace the whole "Section 2 — Tenant profile" inputs block (lines 1126–~1209, from the `<div className="space-y-3 border-t ... pt-4">` containing the four inputs, up to and including its closing `</div>` before `{/* Section 3`) with:
   ```tsx
                 {/* Section 2 — Boarder (registered online, awaiting a bed) */}
                 <div className="space-y-3 border-t border-[#1C1917]/[0.06] pt-4">
                   <p className="text-[12px] font-medium text-[#57534E]">
                     Boarder
                   </p>
                   <div>
                     <label
                       htmlFor="assign-boarder"
                       className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
                     >
                       Registered boarder
                     </label>
                     <select
                       id="assign-boarder"
                       value={pickerTenantId}
                       onChange={(e) => {
                         setPickerTenantId(e.target.value);
                         setAssignError(null);
                       }}
                       className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                     >
                       <option value="">
                         {unassignedBoarders.length
                           ? 'Select a boarder…'
                           : 'No registered boarders awaiting a bed'}
                       </option>
                       {unassignedBoarders.map((t) => (
                         <option key={t.id} value={t.id}>
                           {t.first_name} {t.last_name} · {t.contact_number}
                         </option>
                       ))}
                     </select>
                   </div>
                 </div>
   ```
6. After edits, grep the file for leftovers: `grep -n "walkIn\|WALKIN" client/src/views/OccupancyView.tsx` must return **nothing**. (`WALKIN` stays in `AppContext.tsx` — untouched.)

## Task 4 — Verify, journal, graphify, commit (ask user)

1. `npm run lint --prefix client` — must pass with 0 errors.
2. Manual smoke (dev server):
   - Sign up a fresh boarder **without** ticking the box → blocked with the new error.
   - Tick box, sign up → lands in app, **no rules gate shown**.
   - Log out, log back in as that boarder → still no gate.
   - As caretaker: Assign Bed → picker lists the new boarder; select bed, fill date/rate/deposit/OR#/signature → assignment succeeds; boarder no longer appears in the picker afterward.
   - Regression: existing seeded tenant logins behave as before (gate only for users not in the localStorage list).
3. `graphify update .` (AGENTS.md rule, after code changes).
4. Append a dated entry to `docs/automation/PROJECT_JOURNAL.md` (feature + verification results).
5. Proposed commits — **ask user permission first (AGENTS.md); show staged changes**:
   - `feat(client): require House Rules acknowledgment at boarder signup and mark acceptance in demo state`
   - `feat(client): replace walk-in tenant inputs in assign-bed modal with registered-boarder picker`
   - `docs: add signup/assignment flow design spec and implementation plan`
   (The spec/plan files `docs/superpowers/specs/2026-12-10-...` and this plan are currently untracked.)

## Out of scope (explicit)

- `server/` — untouched (user constraint). Backend `RULES_ACKNOWLEDGED` insert at registration is deferred; tracked in the spec.
- Deleting the WALKIN branch in `AppContext.assignBedWithContract` — kept for backend parity.
- Any new endpoint, schema, or test framework.
