# ADR-008: Rules & Regulations Acknowledgment via Activity Logs (No Schema Change)

## Status
Accepted

## Context
Tenants must see the Rules & Regulations page once on their first-ever login and acknowledge it; subsequent logins go straight to the portal, while the rules remain viewable anytime from the My Room tab. The acceptance state must survive across logins and devices.

Tracking a per-tenant acknowledgment normally implies a new column (e.g., `rules_acknowledged_at` on `users`/`tenants`), which would change the documented ERD. The team wants to avoid any change to the database diagram. The frontend is currently demo-state (login mocked against seed data, no API calls), so the user-facing gate must also work without a backend today.

## Decision
Record the acknowledgment as **one row in the existing `activity_logs` table** — no new tables, columns, or enums:

- **Write:** `POST /api/auth/acknowledge-rules` (JWT, `TENANT` role) inserts an idempotent row:
  - `action = 'RULES_ACKNOWLEDGED'`
  - `entity_type = 'users'` (matches `AuditRepository.VALID_ENTITY_TYPES` casing)
  - `entity_id = <user_id>`, `user_id = <user_id>`
  - `new_value = {"source": "tenant_portal"}`
  - `WHERE NOT EXISTS (...)` prevents duplicate rows on repeated calls.
- **Read:** `POST /api/auth/login` returns `user.rulesAcknowledged` (boolean) for TENANT role users, computed as `SELECT EXISTS (... WHERE user_id = $1 AND action = 'RULES_ACKNOWLEDGED')`. Non-tenant roles return `true` (the gate is tenant-only).
- **Frontend (interim):** `AppShell` persists acceptance per user id in `localStorage` (`rentahanan_rules_accepted_users`) so the demo app shows the gate on first login only. When real auth is wired, the gate switches to the `rulesAcknowledged` flag from the login response.

## Alternatives Considered
1. **New column `rules_acknowledged_at`** — Textbook clean, but changes the ERD (rejected per team constraint).
2. **Tenant RLS SELECT policy on `activity_logs`** — RLS-pure read path, but is a security-SQL change and an extra migration step against Supabase (rejected for now; revisit if the OWNER-context read is deemed unacceptable).
3. **`notifications` table as the flag store** — Wrong semantics; notifications are user-dismissable messaging, not audit facts.

## Consequences
### Positive
- Zero ERD/schema changes; reuses an indexed table (`idx_activity_logs_user_id`, `idx_activity_logs_action`).
- Free timestamped audit record of acceptance (`created_at`).
- Follows the existing acknowledgment pattern (`payments.signature_verified`).

### Negative
- Login must run an extra `EXISTS` query (trivially cheap, indexed).
- `activity_logs` has **FORCE RLS** with SELECT policies for `OWNER`/`CARETAKER` only — there is no tenant-SELECT policy. The login check therefore runs under a transaction-local `OWNER` context (`set_config('myapp.user_role', 'OWNER', true)` inside an explicit `BEGIN`/`COMMIT`). The local setting dies at `COMMIT`, so it cannot leak into the pooled connection, and only a boolean (never log content) is exposed. The acknowledge INSERT runs under the caller's own TENANT context, satisfying `audit_insert` as designed.

### Risks
- The login read's OWNER-context override is a deliberate, contained exception; reviewers should ensure it stays a single parameterized boolean query and does not become a pattern for reading tenant-invisible audit data.
- Schema drift: live Supabase policies could differ from `server/security/01_p0_hardening.sql` (documented drift exists between `myapp.*` and `app.*` prefixes). If the live DB lacks the `audit_insert` TENANT policy, acknowledgment inserts would fail at runtime.
- Duplicate rows are possible under concurrent first-acceptance races; harmless (EXISTS remains true), no integrity rule involved.

### Migration Needs
- None (no schema change).

## References
- `server/controllers/authController.js` — `login` (flag read), `acknowledgeRules` (write)
- `server/routes/auth.js` — `POST /api/auth/acknowledge-rules`
- `server/security/01_p0_hardening.sql` — RLS policies for `activity_logs`
- `client/src/components/AppShell.tsx` — interim localStorage gate
- `client/src/components/TenantRulesViews.tsx` — `TenantRulesGate` UI
