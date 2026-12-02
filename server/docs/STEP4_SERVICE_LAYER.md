# 📋 Documentation: Step 4 — Service Layer Implementation

---

## Overview
Completed implementation of the **Business Logic Layer** (Service Pattern) for the RenTahanan backend. This layer enforces all domain business rules, orchestrates multi-repository transactions, and provides a clean API for controllers.

---

## Files Created

| File | Lines | Purpose |
|------|-------|---------|
| `server/services/authService.js` | ~60 | Authentication: login, register, token management |
| `server/services/roomService.js` | ~80 | Room CRUD, capacity management, validation |
| `server/services/bedService.js` | ~220 | **Core** — bed assignment, vacancy, transfer, maintenance |
| `server/services/tenantService.js` | ~70 | Tenant profile, bed coordination (delegates to BedService) |
| `server/services/contractService.js` | ~130 | Contract lifecycle, termination, billing generation |
| `server/services/billingService.js` | ~120 | Monthly billing, overdue tracking, penalty application |
| `server/services/paymentService.js` | ~80 | **Financial integrity** — full payment enforcement, OR generation |
| `server/services/index.js` | ~20 | Barrel export |
| **Total** | **~780** | |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         SERVICE LAYER                                    │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Controllers (HTTP)                                                     │
│       │                                                                  │
│       ▼                                                                  │
│  ┌─────────────┬─────────────┬─────────────┬─────────────┬────────────┐ │
│  │ AuthService │ RoomService │ BedService  │ TenantService│ContractServ│ │
│  └──────┬──────┴──────┬──────┴──────┬──────┴──────┬──────┴─────┬──────┘ │
│         │             │             │             │            │        │
│         ▼             ▼             ▼             ▼            ▼        │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │                    REPOSITORY LAYER (Step 3)                        │  │
│  │  UserRepo │ TenantRepo │ RoomRepo │ BedRepo │ ContractRepo        │  │
│  │  BillingRepo │ PaymentRepo                                        │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│         │             │             │             │            │        │
│         ▼             ▼             ▼             ▼            ▼        │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │              TRANSACTION SAFETY + RLS (Steps 1-2)                   │  │
│  │  withTransaction() │ FOR UPDATE locks │ generateUniqueOrNumber()  │  │
│  │  setRlsContext()   │ JWT/bcrypt        │ Audit triggers           │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│                              │                                            │
│                              ▼                                            │
│                    Supabase PostgreSQL                                    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Service Details

### 1. `AuthService` — Authentication

**Dependencies**: `UserRepository`, `password.js`, `jwt.js`

| Method | Purpose |
|--------|---------|
| `login(username, password)` | Find user, verify bcrypt password, return JWT + user |
| `registerTenant({ username, password, firstName, lastName, contactNumber, emergencyContact, bedId })` | Check username unique, hash password, create user (TENANT role), return JWT |
| `getProfile(userId, role, encryptionKey)` | Return user info (tenant PII via TenantService) |
| `verifyToken(token)` | Validate JWT signature & expiration |

**Business Rules**:
- Username must be unique
- Password hashed with bcrypt cost 12
- JWT expires in 1 day
- Only TENANT role on self-registration

---

### 2. `RoomService` — Room Management

**Dependencies**: `RoomRepository`, `BedRepository`

| Method | Purpose |
|--------|---------|
| `getAllActive({ limit, offset })` | Tenant-facing: only ACTIVE rooms |
| `getAll({ limit, offset })` | Staff: all rooms |
| `getById(roomId)` | Single room lookup |
| `getWithBedSummary(roomId)` | Room + bed counts (vacant/occupied) |
| `create({ roomNumber, type, capacity, floorLevel, status })` | Validate + create |
| `update(roomId, data)` | Validate + update |
| `delete(roomId)` | Block if beds exist |

**Validation Rules**:
- `roomNumber`, `type`, `capacity`, `floorLevel` required
- `capacity > 0`, `floorLevel > 0`
- `roomNumber` alphanumeric + hyphens only
- Cannot delete room with existing beds

---

### 3. `BedService` — **Critical: Assignment & Occupancy**

**Dependencies**: `BedRepository`, `RoomRepository`, `TenantRepository`, `ContractRepository`, `BillingRepository`, `transaction.js`

| Method | Purpose |
|--------|---------|
| `getVacant({ limit })` | Available beds in active rooms |
| `getByRoom(roomId, { includeVacantOnly })` | Beds in specific room |
| `getById(bedId)` | Bed + room info |
| `create({ roomId, bedCode })` | Validate room + format + uniqueness |
| `updateStatus(bedId, status)` | VACANT/MAINTENANCE/RESERVED (not OCCUPIED) |
| `delete(bedId)` | Only if VACANT |
| `assignTenant(bedId, tenantId, auth)` | **Full assignment flow** |
| `vacateBed(bedId, auth)` | Move-out: vacate bed, tenant, terminate contract |
| `transferTenant(tenantId, newBedId, auth)` | Move tenant between beds |

**Assignment Flow** (`assignTenant`):
```javascript
return withTransaction(async (client) => {
    // 1. Set RLS context
    await setRlsContext(client, { userId, role, encryptionKey });

    // 2. Lock bed FOR UPDATE (prevents double-booking)
    const bed = await bedRepo.lockForAssignment(client, bedId);
    if (!bed || bed.status !== 'VACANT') throw Error('Bed not available');

    // 3. Lock tenant FOR UPDATE
    const tenant = await tenantRepo.lockForUpdate(client, tenantId);
    if (!tenant || tenant.status !== 'ACTIVE') throw Error('Tenant not eligible');
    if (tenant.bed_id) throw Error('Tenant already has a bed');

    // 4. Assign bed
    await bedRepo.assignTenant(client, bedId, tenantId);
    await tenantRepo.assignBed(client, tenantId, bedId);

    // 5. Create contract (1 month advance + 1 month deposit)
    const contract = await contractRepo.create(client, {
        tenantId, bedId, monthlyRate: 5000, // default rate
        advanceRentPaid: 1, depositPaid: 1
    });

    // 6. Generate first billing statement
    await billingRepo.create(client, {
        contractId: contract.contract_id,
        billingDate: new Date(),
        amountDue: monthlyRate,
        dueDate: calculateDueDate(), // 1st of next month
        advanceRentApplied: 1
    });

    return { bed, tenant, contract };
});
```

**Key Business Rules**:
- **Double-booking prevention**: `SELECT ... FOR UPDATE` on bed
- **Tenant eligibility**: Must be ACTIVE, no existing bed
- **Contract requirements**: 1 month advance rent + 1 month deposit
- **Billing auto-generation**: First statement created immediately
- **Status protection**: Cannot set OCCUPIED directly

---

### 4. `TenantService` — Profile & Coordination

**Dependencies**: `TenantRepository`, `UserRepository`, `BedRepository`, `BedService`

| Method | Purpose |
|--------|---------|
| `getProfile(userId, isStaff)` | Profile with PII (via decryption view) |
| `getById(tenantId, isStaff)` | Full tenant lookup |
| `updateProfile(tenantId, data, isStaff)` | Self: name/phone; Staff: all + bed/status/balance |
| `assignBed(tenantId, bedId, auth)` | **Delegates to BedService.assignTenant** |
| `vacateBed(tenantId, auth)` | **Delegates to BedService.vacateBed** |
| `getAll({ limit, offset, status })` | Staff listing with PII |
| `getByBed(bedId, isStaff)` | Tenant occupying bed |

**Design Note**: Thin wrapper — delegates bed operations to `BedService` to avoid duplication.

---

### 5. `ContractService` — Lease Lifecycle

**Dependencies**: `ContractRepository`, `TenantRepository`, `BedRepository`, `BillingRepository`, `transaction.js`

| Method | Purpose |
|--------|---------|
| `getActiveByTenant(tenantId)` | Current contract |
| `getActiveByBed(bedId)` | Bed's contract |
| `getById(contractId)` | Full details with tenant/bed/room |
| `getAllActive({ limit, offset })` | Staff listing |
| `create({ tenantId, bedId, monthlyRate, advanceRentPaid, depositPaid }, auth)` | Create lease |
| `terminate(contractId, auth)` | End lease, vacate bed, final billing |

**Create Flow**:
```javascript
return withTransaction(async (client) => {
    // Lock tenant + bed
    const tenant = await tenantRepo.lockForUpdate(client, tenantId);
    const bed = await bedRepo.lockForAssignment(client, bedId);
    
    // Validate no existing contracts
    if (await contractRepo.findActiveByTenantId(tenantId)) throw Error('Tenant has contract');
    if (await contractRepo.findActiveByBedId(bedId)) throw Error('Bed has contract');
    
    // Create contract
    const contract = await contractRepo.create(client, { ... });
    
    // Assign bed + generate billing
    await bedRepo.assignTenant(client, bedId, tenantId);
    await tenantRepo.assignBed(client, tenantId, bedId);
    await billingRepo.create(client, { contractId: contract.contract_id, ... });
    
    return contract;
});
```

---

### 6. `BillingService` — Monthly Statements & Penalties

**Dependencies**: `BillingRepository`, `ContractRepository`, `PaymentRepository`, `transaction.js`

| Method | Purpose |
|--------|---------|
| `getByTenant(tenantId, { limit, offset })` | Tenant portal: billing history |
| `getOverdue({ limit, offset })` | Staff: overdue with tenant/room |
| `getMonthlyRevenue(month)` | Report: billed/collected/pending |
| `generateMonthly(auth)` | **Batch**: create statements for ALL active contracts |
| `applyPenalties(auth, penaltyAmount)` | Add penalty to overdue statements |

**Monthly Generation** (`generateMonthly`):
```javascript
return withTransaction(async (client) => {
    const contracts = await contractRepo.findAllActive({ limit: 1000 }, client);
    const billingDate = new Date();
    const dueDate = calculateDueDate(); // 1st of next month

    for (const contract of contracts) {
        // Skip if already billed this month
        const existing = await billingRepo.findByContractId(contract.contract_id, client);
        if (hasCurrentMonth(existing)) continue;

        const amountDue = Math.max(0, contract.monthly_rate - (contract.advance_rent_paid || 0));
        
        await billingRepo.create(client, {
            contractId: contract.contract_id,
            billingDate,
            amountDue,
            dueDate,
            advanceRentApplied: contract.advance_rent_paid || 0,
            status: 'UNPAID'
        });
    }
});
```

**Penalty Application** (`applyPenalties`):
```javascript
return withTransaction(async (client) => {
    const overdue = await billingRepo.findOverdue({ limit: 1000 }, client);
    
    for (const stmt of overdue) {
        await billingRepo.lockForPayment(client, stmt.statement_id);
        await client.query(`
            UPDATE billing_statements 
            SET amount_due = amount_due + $1, 
                penalty_amount = COALESCE(penalty_amount, 0) + $1,
                status = 'OVERDUE', updated_at = NOW()
            WHERE statement_id = $2
        `, [penaltyAmount, stmt.statement_id]);
    }
});
```

---

### 7. `PaymentService` — **Financial Integrity**

**Dependencies**: `PaymentRepository`, `BillingRepository`, `ContractRepository`, `TenantRepository`, `transaction.js`

| Method | Purpose |
|--------|---------|
| `processPayment(billingStatementId, amount, orNumber, paymentMethod, auth)` | **Full payment enforcement** |
| `getByOrNumber(orNumber)` | Verify receipt |
| `getByTenant(tenantId, { limit, offset })` | Tenant payment history |
| `getByBillingStatement(billingStatementId)` | Statement payments |
| `getMonthlyCollections(month)` | Report: by payment method |
| `getAll({ startDate, endDate, paymentMethod, limit, offset })` | Staff listing |

**Full Payment Enforcement** (`processPayment`):
```javascript
return withTransaction(async (client) => {
    // Lock statement
    const statement = await billingRepo.lockForPayment(client, billingStatementId);
    if (!statement) throw Error('Statement not found');
    if (statement.status === 'PAID') throw Error('Already paid');

    // BUSINESS RULE: NO PARTIAL PAYMENTS
    const amountDue = Number(statement.amount_due) - Number(statement.amount_paid || 0);
    if (Number(amount) < amountDue) {
        throw Error(`Partial payments not allowed. Minimum due: ${amountDue.toFixed(2)}`);
    }

    // Generate OR if not provided
    const finalOr = orNumber || await generateUniqueOrNumber(client);

    // Create payment
    const payment = await paymentRepo.create(client, {
        billingStatementId: statement.statement_id,
        amount,
        orNumber: finalOr,
        paymentDate: new Date(),
        paymentMethod
    });

    // Mark paid + update tenant balance
    await billingRepo.markPaid(client, statement.statement_id);
    const contract = await contractRepo.findWithDetails(statement.contract_id, client);
    await tenantRepo.updateBalance(client, contract.tenant_id, -amountDue);

    return { payment, statement };
});
```

**Key Business Rules**:
- **No partial payments**: `amount >= amountDue` enforced
- **Unique OR numbers**: `generateUniqueOrNumber()` with advisory lock
- **Atomic**: Payment + statement update + balance adjustment in single transaction
- **Audit trail**: All changes logged via triggers

---

## Transaction & Security Integration

### Every Service Method Using Transactions Follows This Pattern:

```javascript
async someMethod(params, userId, role, encryptionKey) {
    return withTransaction(async (client) => {
        // 1. Set RLS context for ALL repositories used
        await this.repo1.setRlsContext(client, { userId, role, encryptionKey });
        await this.repo2.setRlsContext(client, { userId, role, encryptionKey });
        // ...

        // 2. Lock critical rows FIRST (FOR UPDATE)
        const locked = await this.repo.lockForUpdate(client, id);

        // 3. Validate business rules
        if (!locked || locked.status !== 'EXPECTED') {
            throw new Error('Business rule violation');
        }

        // 4. Execute changes
        await this.repo1.update(client, ...);
        await this.repo2.create(client, ...);

        // 5. Return results
        return { ... };
    });
}
```

### RLS Context Propagation

| GUC Variable | Set By | Used By |
|--------------|--------|---------|
| `myapp.user_role` | `setRlsContext()` | `current_app_role()` in RLS policies |
| `myapp.user_id` | `setRlsContext()` | `current_app_user_id()` in RLS policies |
| `myapp.encryption_key` | `setRlsContext()` | PII decryption in views |

---

## Business Rules Summary

| Rule | Enforced In | Method |
|------|-------------|--------|
| Username unique | `AuthService` | `registerTenant` |
| Password bcrypt cost 12 | `AuthService` | `registerTenant` / `login` |
| JWT 1-day expiry | `AuthService` | `login` / `registerTenant` |
| Room capacity > 0 | `RoomService` | `create` / `update` |
| Cannot delete room with beds | `RoomService` | `delete` |
| Bed code format R###-X | `BedService` | `create` |
| **Double-booking prevention** | `BedService` | `assignTenant` (FOR UPDATE) |
| Tenant must be ACTIVE | `BedService` | `assignTenant` |
| Tenant no existing bed | `BedService` | `assignTenant` |
| Contract: advance >= 1 month | `BedService` / `ContractService` | `create` |
| Contract: deposit >= 1 month | `BedService` / `ContractService` | `create` |
| Auto-generate first billing | `BedService` / `ContractService` | `create` |
| **No partial payments** | `PaymentService` | `processPayment` |
| **Unique OR numbers** | `PaymentService` | `processPayment` |
| Monthly billing batch | `BillingService` | `generateMonthly` |
| Penalty on overdue | `BillingService` | `applyPenalties` |

---

## Testing & Verification

```bash
# All existing tests pass
node server/test_transaction.js   # ✅ Transaction safety + locks
node server/test_routes.js        # ✅ Route initialization
node server/test_auth.js          # ✅ JWT + RBAC

# Service instantiation & basic queries
node -e "
const { Pool } = require('pg');
require('dotenv').config({ path: 'server/.env' });
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const { AuthService, RoomService, BedService, TenantService, ContractService, BillingService, PaymentService } = require('./server/services');

const services = {
    auth: new AuthService(pool),
    room: new RoomService(pool),
    bed: new BedService(pool),
    tenant: new TenantService(pool),
    contract: new ContractService(pool),
    billing: new BillingService(pool),
    payment: new PaymentService(pool)
};
console.log('All services instantiated successfully!');
pool.end();
"
# Output: All services instantiated successfully!
```

---

## Usage in Controllers (Step 5 Preview)

```javascript
// controllers/bedController.js
const bedService = require('../services/bedService');
const { validateBedAssign } = require('../validators/bedValidator');

async function assignTenant(req, res) {
    try {
        const { bedId, tenantId } = validateBedAssign(req.body);
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;

        const result = await bedService.assignTenant(bedId, tenantId, userId, role, encryptionKey);
        
        res.status(201).json({
            message: 'Tenant assigned successfully',
            bed: result.bed,
            tenant: result.tenant,
            contract: result.contract
        });
    } catch (error) {
        if (error.message.includes('not available')) return res.status(409).json({ error: error.message });
        if (error.message.includes('not eligible')) return res.status(400).json({ error: error.message });
        res.status(500).json({ error: 'Assignment failed' });
    }
}
```

---

## Next Step: Step 5 — Controllers & Routes

| Component | Files | Purpose |
|-----------|-------|---------|
| **Validators** | `server/validators/*.js` | Zod schemas for request validation |
| **Controllers** | `server/controllers/*.js` | HTTP handlers (thin, delegate to services) |
| **Routes** | `server/routes/*.js` | Express routes with RBAC middleware |
| **Auth Routes** | `server/routes/auth.js` | ✅ Already done |

**Ready for Step 5 implementation.**