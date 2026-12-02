# 📋 Documentation: Step 3 — Repository Layer Implementation

---

## Overview
Completed implementation of the **Data Access Layer** (Repository Pattern) for the RenTahanan backend. This layer provides type-safe, transaction-aware database operations for all 7 core entities, integrating with the transaction safety layer and RLS policies.

---

## Files Created

| File | Lines | Purpose |
|------|-------|---------|
| `server/repositories/baseRepository.js` | ~80 | Foundation class: query helpers, RLS context, transaction support |
| `server/repositories/userRepository.js` | ~70 | Authentication & admin user management |
| `server/repositories/tenantRepository.js` | ~180 | **Core entity** — PII decryption, bed assignment, balance tracking |
| `server/repositories/roomRepository.js` | ~100 | Room CRUD, capacity management |
| `server/repositories/bedRepository.js` | ~170 | **Critical** — double-booking prevention via `FOR UPDATE` locks |
| `server/repositories/contractRepository.js` | ~130 | Lease lifecycle, advance/deposit, billing generation |
| `server/repositories/billingRepository.js` | ~160 | Monthly statements, overdue tracking, revenue reports |
| `server/repositories/paymentRepository.js` | ~180 | Receipts, unique OR generation, collection reports |
| `server/repositories/index.js` | ~20 | Barrel export for all repositories |
| **Total** | **~1,090** | |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         REPOSITORY LAYER                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  BaseRepository (abstract)                                               │
│    ├─ query()           → Pool query (auto connect/release)             │
│    ├─ queryWithClient() → Transaction-aware query (uses existing client)│
│    ├─ setRlsContext()   → Sets myapp.user_role, myapp.user_id,         │
│    │                       myapp.encryption_key for RLS                 │
│    ├─ findById()        → Generic PK lookup                             │
│    ├─ findAll()         → Generic paginated list                        │
│    └─ getPkColumn()     → Override point (default: table_id)            │
│          │                                                                 │
│          ▼                                                                 │
│  ┌─────────┬─────────┬─────────┬─────────┬──────────┬───────────┬─────────┐│
│  │ User    │ Tenant  │ Room    │ Bed     │ Contract │ Billing   │ Payment ││
│  │ Repo    │ Repo    │ Repo    │ Repo    │ Repo     │ Repo      │ Repo    ││
│  └────┬────┴────┬────┴────┬────┴────┬────┴────┬────┴────┬─────┬────┴────┬───┘
│       │         │         │         │         │         │     │         │
│       └─────────┴─────────┴─────────┴─────────┴─────────┴─────┴─────────┘
│                              │
│                              ▼
│                    withTransaction() + RLS
│                    (server/utils/transaction.js)
│                              │
│                              ▼
│                    Supabase PostgreSQL
│                    (rentahanan_app role)
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Repository Details

### 1. `baseRepository.js` — Foundation

**Key Methods**:
```javascript
// Pool query — standalone operations
async query(sql, params = [])

// Transaction query — MUST use inside withTransaction()
queryWithClient(client, sql, params = [])

// RLS Context — call at transaction start
async setRlsContext(client, { userId, role, encryptionKey })

// Generic finders
async findById(id, client = null)
async findAll({ limit, offset, orderBy } = {}, client = null)
getPkColumn() // override in subclass
```

**Usage Pattern**:
```javascript
class MyRepository extends BaseRepository {
    constructor(pool) { super('my_table', pool); }
    getPkColumn() { return 'my_table_id'; }
}
```

---

### 2. `userRepository.js` — Authentication & Admin

**Table**: `users` (PK: `user_id`)

| Method | Parameters | Returns | Use Case |
|--------|------------|---------|----------|
| `findByUsername(username, client?)` | username | `{ user_id, username, password_hash, role, created_at }` | Login |
| `create({ username, passwordHash, role }, client?)` | credentials | Created row | Registration |
| `updateRole(userId, role, client?)` | userId, role | Updated row | Admin: promote/demote |
| `findAll({ limit, offset }, client?)` | pagination | User[] (no password_hash) | Admin listing |

---

### 3. `tenantRepository.js` — Core Entity + PII Decryption

**Table**: `tenants` (PK: `tenant_id`)

**Critical Feature**: Uses PII decryption views from security migration:
- `tenants_pii_self` — tenant sees own `contact_number`, `emergency_contact` (decrypted)
- `tenants_pii_staff` — OWNER/CARETAKER see all tenant PII (decrypted)

```javascript
const view = isStaff ? 'tenants_pii_staff' : 'tenants_pii_self';
```

| Method | Parameters | Transaction? | Use Case |
|--------|------------|--------------|----------|
| `findByUserId(userId, { isStaff }, client?)` | userId, isStaff | No | Profile lookup |
| `findByBedId(bedId, { isStaff }, client?)` | bedId, isStaff | No | Bed occupancy check |
| `findByIdWithPii(tenantId, { isStaff }, client?)` | tenantId, isStaff | No | Full profile |
| `create({ userId, firstName, lastName, contactNumber, emergencyContact, bedId, status }, client?)` | profile data | **Yes** | Registration |
| `update(tenantId, data, { isStaff }, client?)` | tenantId, fields | Optional | Profile update |
| `assignBed(client, tenantId, bedId)` | client, ids | **Yes** | Link tenant→bed |
| `vacateBed(client, tenantId)` | client, tenantId | **Yes** | Move-out |
| `updateBalance(client, tenantId, amountDelta)` | client, tenantId, delta | **Yes** | Billing/payment |
| `lockForUpdate(client, tenantId)` | client, tenantId | **Yes** | Prevent concurrent changes |
| `findAllWithPii({ limit, offset, status }, client?)` | filters | No | Staff listing |

**Transaction Flow (Bed Assignment)**:
```javascript
await withTransaction(async (client) => {
    await repo.setRlsContext(client, { userId, role, encryptionKey });
    
    const bed = await bedRepo.lockForAssignment(client, bedId);    // FOR UPDATE
    const tenant = await tenantRepo.lockForUpdate(client, tenantId); // FOR UPDATE
    
    await bedRepo.assignTenant(client, bedId, tenantId);
    await tenantRepo.assignBed(client, tenantId, bedId);
    await contractRepo.create(client, { tenantId, bedId, monthlyRate, ... });
});
```

---

### 4. `roomRepository.js` — Room Management

**Table**: `rooms` (PK: `room_id`)

| Method | Parameters | Use Case |
|--------|------------|----------|
| `findActive({ limit, offset }, client?)` | pagination | Tenant: available rooms |
| `findWithBedSummary(roomId, client?)` | roomId | Admin: room + bed counts |
| `create({ roomNumber, type, capacity, floorLevel, status }, client?)` | room data | Admin: add room |
| `update(roomId, data, client?)` | roomId, fields | Admin: modify room |
| `delete(roomId, client?)` | roomId | Admin: delete (blocks if beds exist) |

**Note**: `monthly_rate` column **does not exist** in `rooms` table — rate lives on `contracts.monthly_rate`.

---

### 5. `bedRepository.js` — Double-Booking Prevention (Critical)

**Table**: `beds` (PK: `bed_id`)

| Method | Parameters | Transaction? | Use Case |
|--------|------------|--------------|----------|
| `findByRoomId(roomId, { includeVacantOnly }, client?)` | roomId, filter | No | Room bed list |
| `findVacant({ limit }, client?)` | limit | No | Tenant: available beds |
| `lockForAssignment(client, bedId)` | client, bedId | **Yes** | **FOR UPDATE lock** |
| `lockMultipleForAssignment(client, bedIds)` | client, bedIds[] | **Yes** | Bulk operations |
| `assignTenant(client, bedId, tenantId)` | client, ids | **Yes** | Set OCCUPIED + tenant_id |
| `vacate(client, bedId)` | client, bedId | **Yes** | Set VACANT + tenant_id=NULL |
| `create({ roomId, bedCode, status }, client?)` | bed data | Optional | Admin: add bed |
| `updateStatus(bedId, status, client?)` | bedId, status | Optional | Admin: status change |
| `delete(bedId, client?)` | bedId | Optional | Admin: delete (if vacant) |
| `findWithRoom(bedId, client?)` | bedId | No | Display with room info |

**The Critical Lock**:
```sql
-- Inside transaction with REPEATABLE READ isolation
SELECT * FROM beds WHERE bed_id = $1 FOR UPDATE;
-- Other transactions BLOCK here until COMMIT/ROLLBACK
-- Guarantees no double-booking under concurrency
```

---

### 6. `contractRepository.js` — Lease Lifecycle

**Table**: `contracts` (PK: `contract_id`)

| Method | Parameters | Transaction? | Use Case |
|--------|------------|--------------|----------|
| `findActiveByTenantId(tenantId, client?)` | tenantId | No | Tenant's current lease |
| `findActiveByBedId(bedId, client?)` | bedId | No | Bed availability check |
| `create({ tenantId, bedId, monthlyRate, advanceRentPaid, depositPaid, startDate, endDate }, client?)` | lease data | **Yes** | Create lease (advance + deposit) |
| `terminate(client, contractId, endDate)` | client, contractId | **Yes** | Move-out |
| `lockForUpdate(client, contractId)` | client, contractId | **Yes** | Prevent concurrent billing |
| `findAllActive({ limit, offset }, client?)` | pagination | No | Staff: all active leases |
| `findWithDetails(contractId, client?)` | contractId | No | Billing/payment context |

**Business Rules**:
- `monthly_rate > 0` (DB constraint)
- `advance_rent_paid >= 0`, `deposit_paid >= 0` (DB constraints)
- `created_by_user_id` = staff creator

---

### 7. `billingRepository.js` — Monthly Statements

**Table**: `billing_statements` (PK: `billing_statement_id`)

**Status Enum**: `UNPAID` | `PAID` | `OVERDUE` (no PENDING/PARTIAL — partial payments prohibited)

| Method | Parameters | Transaction? | Use Case |
|--------|------------|--------------|----------|
| `findByContractId(contractId, client?)` | contractId | No | Contract billing history |
| `findLatestByContractId(contractId, client?)` | contractId | No | Most recent statement |
| `findOverdue({ limit, offset }, client?)` | pagination | No | Staff: overdue with tenant/room |
| `create({ contractId, billingDate, amountDue, dueDate, advanceRentApplied, penaltyAmount, status }, client?)` | statement data | **Yes** | Monthly generation |
| `updateStatus(client, statementId, status, amountPaid)` | client, statementId, status, paid | **Yes** | Payment application |
| `markPaid(client, statementId)` | client, statementId | **Yes** | Full payment |
| `lockForPayment(client, statementId)` | client, statementId | **Yes** | Prevent concurrent payment |
| `findByTenantId(tenantId, { limit, offset }, client?)` | tenantId, pagination | No | Tenant portal |
| `getMonthlyRevenue(month, client?)` | month | No | Report: billed/collected/pending |

**Schema Note**: Uses `billing_date` (DATE), not `billing_month`. Monthly grouping via `DATE_TRUNC('month', billing_date)`.

---

### 8. `paymentRepository.js` — Receipts & OR Numbers

**Table**: `payments` (PK: `payment_id`)

**Unique Constraint**: `or_number` unique (enforced by `generateUniqueOrNumber` with advisory lock)

| Method | Parameters | Transaction? | Use Case |
|--------|------------|--------------|----------|
| `create({ billingStatementId, amount, orNumber, paymentDate, paymentMethod, notes }, client?)` | payment data | **Yes** | Record payment (generates OR) |
| `findByOrNumber(orNumber, client?)` | orNumber | No | Verify receipt |
| `findByBillingStatementId(billingStatementId, client?)` | statementId | No | Statement payments |
| `findByTenantId(tenantId, { limit, offset }, client?)` | tenantId, pagination | No | Tenant payment history |
| `getMonthlyCollections(month, client?)` | month | No | Report: by payment method |
| `findAll({ startDate, endDate, paymentMethod, limit, offset }, client?)` | filters | No | Staff: filtered list |
| `orNumberExists(orNumber, client?)` | orNumber | Internal | OR uniqueness check |

**OR Number Format**: `OR-YYYYMMDD-NNNN` (e.g., `OR-20261202-0001`)
- Generated via `generateUniqueOrNumber(client)` in `transaction.js`
- Uses PostgreSQL advisory lock (`pg_advisory_xact_lock`) for concurrency safety

---

## Integration with Existing Layers

### Transaction Safety Layer (`server/utils/transaction.js`)

All repositories use these locking functions **inside transactions**:

| Lock Function | Repository | Purpose |
|---------------|------------|---------|
| `lockBedForAssignment(client, bedId)` | `BedRepository` | Prevent double-booking |
| `lockBedsForAssignment(client, bedIds)` | `BedRepository` | Bulk bed operations |
| `lockTenantForUpdate(client, tenantId)` | `TenantRepository` | Prevent concurrent balance/status changes |
| `lockContractForUpdate(client, contractId)` | `ContractRepository` | Prevent concurrent billing/termination |
| `lockBillingStatementForPayment(client, statementId)` | `BillingRepository` | Prevent concurrent payment |
| `generateUniqueOrNumber(client)` | `PaymentRepository` | Unique OR with advisory lock |

### RLS Context Propagation

Every transaction starts with:
```javascript
await repo.setRlsContext(client, {
    userId: req.user.userId,
    role: req.user.role,
    encryptionKey: process.env.MASTER_KEY
});
```

This sets PostgreSQL GUCs for RLS policies:
- `myapp.user_role` → `current_app_role()`
- `myapp.user_id` → `current_app_user_id()`
- `myapp.encryption_key` → PII decryption

### Security Integration

| Security Feature | Repository Usage |
|------------------|------------------|
| Least-privilege role (`rentahanan_app`) | All queries run as this role |
| RLS policies (26 policies) | Enforced via `current_app_role()` |
| PII encryption (pgcrypto) | `tenantRepository` uses `tenants_pii_self`/`tenants_pii_staff` views |
| Immutable audit logs | All DML triggers `audit_trigger_fn()` automatically |

---

## Testing & Verification

```bash
# All existing tests pass
node server/test_transaction.js   # ✅ Transaction safety + locks
node server/test_routes.js        # ✅ Route initialization
node server/test_auth.js          # ✅ JWT + RBAC

# Repository instantiation & basic queries
node -e "
const { Pool } = require('pg');
require('dotenv').config({ path: 'server/.env' });
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const { UserRepository, TenantRepository, RoomRepository, BedRepository, ContractRepository, BillingRepository, PaymentRepository } = require('./server/repositories');

const repos = { user: new UserRepository(pool), tenant: new TenantRepository(pool), room: new RoomRepository(pool), bed: new BedRepository(pool), contract: new ContractRepository(pool), billing: new BillingRepository(pool), payment: new PaymentRepository(pool) };

async function test() {
    console.log('Users:', (await repos.user.findAll({limit:5})).length);
    console.log('Rooms:', (await repos.room.findActive({limit:5})).length);
    console.log('Beds:', (await repos.bed.findVacant({limit:5})).length);
    console.log('Contracts:', (await repos.contract.findAllActive({limit:5})).length);
    console.log('Overdue:', (await repos.billing.findOverdue({limit:5})).length);
    console.log('Payments:', (await repos.payment.findAll({limit:5})).length);
    await pool.end();
}
test();
"
// Output: All repositories instantiate and query Supabase successfully
```

---

## Schema Compliance Fixes Applied

| Issue | Fix |
|-------|-----|
| `rooms.monthly_rate` column doesn't exist | Removed from all RoomRepository queries |
| `billing_status` enum: UNPAID/PAID/OVERDUE (no PENDING/PARTIAL) | Updated `findOverdue`, `create`, `getMonthlyRevenue` |
| `billing_statements.billing_date` not `billing_month` | Changed all ORDER BY/WHERE to use `billing_date` |
| `billing_statements` PK is `billing_statement_id` not `statement_id` | Fixed `getPkColumn()` |
| `billing_statements` join column is `billing_statement_id` | Fixed all PaymentRepository joins |

---

## Usage in Services (Step 4)

```javascript
// services/bedService.js
const { BedRepository, TenantRepository, ContractRepository, BillingRepository } = require('../repositories');
const { withTransaction } = require('../utils/transaction');

const bedRepo = new BedRepository(pool);
const tenantRepo = new TenantRepository(pool);
const contractRepo = new ContractRepository(pool);
const billingRepo = new BillingRepository(pool);

async function assignTenant(bedId, tenantId, userId, role, encryptionKey) {
    return withTransaction(async (client) => {
        await bedRepo.setRlsContext(client, { userId, role, encryptionKey });
        
        const bed = await bedRepo.lockForAssignment(client, bedId);
        if (!bed || bed.status !== 'VACANT') throw new Error('Bed not available');
        
        const tenant = await tenantRepo.lockForUpdate(client, tenantId);
        
        await bedRepo.assignTenant(client, bedId, tenantId);
        await tenantRepo.assignBed(client, tenantId, bedId);
        
        const contract = await contractRepo.create(client, {
            tenantId, bedId,
            monthlyRate: bed.room_monthly_rate, // from findWithRoom
            advanceRentPaid: 1, // 1 month advance
            depositPaid: 1      // 1 month deposit
        });
        
        await billingRepo.create(client, {
            contractId: contract.contract_id,
            billingDate: new Date(),
            amountDue: contract.monthly_rate,
            dueDate: calculateDueDate(),
            advanceRentApplied: contract.advance_rent_paid
        });
        
        return { bed, tenant, contract };
    });
}
```

---

## Next Step: Step 4 — Service Classes

| Service | Repositories Used | Key Business Logic |
|---------|-------------------|-------------------|
| `AuthService` | UserRepository | Login, register, token refresh |
| `RoomService` | RoomRepository, BedRepository | CRUD + capacity |
| `BedService` | BedRepository, RoomRepository, TenantRepository, ContractRepository | **Assignment with locking**, vacancy |
| `TenantService` | TenantRepository, UserRepository, BedRepository | Profile, bed coordination |
| `ContractService` | ContractRepository, TenantRepository, BedRepository, BillingRepository | Lifecycle, billing generation |
| `BillingService` | BillingRepository, ContractRepository, PaymentRepository | Monthly billing, overdue, penalties |
| `PaymentService` | PaymentRepository, BillingRepository, ContractRepository, TenantRepository | **Full payment enforcement**, OR generation |

---

## Git Commit

```bash
git log --oneline -1
# 70ab9e7 feat(repositories): implement data access layer (Step 3)
```

**Files Committed**: 10 files in `server/repositories/` + `server/docs/IMPLEMENTATION_PLAN_STEPS3-6.md`