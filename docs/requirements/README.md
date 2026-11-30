# Requirements Documentation

This directory contains verified business requirements for the RenTahanan Boarding House Management System.

## Sources

- `REQUIREMENTS.md` (project root) — Original requirements
- Client interviews with Evelyn Lady's Dormitory
- UI mockups in `docs/*.png`

## Document Structure

| Document | Purpose |
|----------|---------|
| [business-rules.md](business-rules.md) | Verified business rules (no invented rules) |
| [user-stories.md](user-stories.md) | User stories with acceptance criteria |
| [open-questions.md](open-questions.md) | Unresolved decisions needing stakeholder input |

## Verification Process

1. **Only document verified rules** — from requirements or stakeholder confirmation
2. **Mark unconfirmed rules** with `⚠️ UNVERIFIED`
3. **Never invent rules** to fill gaps
4. **Cross-reference** with implementation and tests

## Business Rule Categories

### Occupancy
- One bed per tenant (enforced at DB + API level)
- Bed status transitions: VACANT → OCCUPIED → VACANT
- No double-booking (row-level locking with FOR UPDATE)

### Financial
- Flat-rate rent with bundled utilities (no metering)
- Cash-first payments only
- Official Receipt (OR) numbers mandatory and strictly unique
- No partial payments — full amount required to mark PAID
- Advance rent and security deposit tracked separately on contract
- Eviction grace period: 3 months (overdue warnings → eviction eligible date)
- Pay-before-leave rule: cannot terminate contract with UNPAID/OVERDUE bills

### Authentication & Authorization
- Roles: OWNER > CARETAKER > TENANT
- JWT Bearer tokens, 24-hour expiry
- No refresh tokens (re-login required)

### Data Integrity
- `created_at`/`updated_at` on all core tables
- Audit trail via `activity_logs`
- In-app notifications via `notifications` table