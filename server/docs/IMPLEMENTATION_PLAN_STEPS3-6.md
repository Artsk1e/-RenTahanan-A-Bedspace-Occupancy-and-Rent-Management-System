# Implementation Plan: Steps 3-6 — RenTahanan Backend

## Overview
This document outlines the implementation plan for completing the RenTahanan backend after Steps 1-2 (Database Migration + Auth/RBAC).

---

## Current State (Completed)

| Step | Component | Status |
|------|-----------|--------|
| 1 | Supabase PostgreSQL + Schema | ✅ |
| 1 | Transaction Safety Layer (`server/utils/transaction.js`) | ✅ |
| 2 | JWT Auth + RBAC Middleware | ✅ |
| 2 | Auth Routes (`/api/auth/*`) | ✅ |

---

## Class Diagram Requirements (from `IMPLEMENTATION_CLASS_DIAGRAM.md`)

### Repositories (Data Access Layer)
- `UserRepository`, `TenantRepository`, `RoomRepository`, `BedRepository`
- `ContractRepository`, `BillingRepository`, `PaymentRepository`

### Services (Business Logic Layer)
- `AuthService`, `RoomService`, `BedService`, `TenantService`
- `ContractService`, `BillingService`, `PaymentService`

### Controllers (HTTP Layer)
- `AuthController` ✅
- `RoomController`, `BedController`, `TenantController`
- `ContractController`, `BillingController`, `PaymentController`

---

## Step 3: Repository Classes

### 3.1 File Structure
```
server/
├── repositories/
│   ├── index.js                 # Export all repositories
│   ├── baseRepository.js        # Shared query helpers, RLS context
│   ├── userRepository.js
│   ├── tenantRepository.js
│   ├── roomRepository.js
│   ├── bedRepository.js
│   ├── contractRepository.js
│   ├── billingRepository.js
│   └── paymentRepository.js
```

### 3.2 Base Repository Pattern
```javascript
// baseRepository.js
class BaseRepository {
    constructor(tableName, pool) {
        this.tableName = tableName;
        this.pool = pool;
    }

    async query(sql, params) {
        const client = await this.pool.connect();
        try {
            const result = await client.query(sql, params);
            return result.rows;
        } finally {
            client.release();
        }
    }

    // Transaction-aware query (uses existing client from withTransaction)
    queryWithClient(client, sql, params) {
        return client.query(sql, params);
    }
}
```

### 3.3 Repository Responsibilities

| Repository | Key Methods | Transaction Safety |
|------------|-------------|-------------------|
| `UserRepository` | `findByUsername`, `findById`, `create`, `updateRole` | — |
| `TenantRepository` | `findByUserId`, `findByBedId`, `create`, `update`, `getWithPii` (decrypted view) | `lockTenantForUpdate` |
| `RoomRepository` | `findAll`, `findById`, `create`, `update`, `delete`, `getActive` | — |
| `BedRepository` | `findByRoomId`, `findById`, `findVacant`, `assignTenant`, `vacate`, `lockForAssignment` | `lockBedForAssignment`, `lockBedsForAssignment` |
| `ContractRepository` | `findByTenantId`, `findActiveByBedId`, `create`, `terminate`, `lockForUpdate` | `lockContractForUpdate` |
| `BillingRepository` | `findByContractId`, `findOverdue`, `create`, `updateStatus`, `lockForPayment` | `lockBillingStatementForPayment` |
| `PaymentRepository` | `findByBillingId`, `create`, `generateOrNumber`, `getByOrNumber` | `generateUniqueOrNumber` |

### 3.4 Integration Points
- All repositories accept optional `client` parameter for transaction-aware operations
- Use `withTransaction` from `server/utils/transaction.js` for multi-step operations
- Set RLS context: `SET myapp.user_role`, `SET myapp.user_id`, `SET myapp.encryption_key`
- Use `pgcrypto` decryption views for PII (`tenants_pii_self`, `tenants_pii_staff`)

### 3.5 Test Strategy
- Unit tests with mocked pool/client
- Integration tests against Supabase (separate test DB)
- Test `FOR UPDATE` locking behavior
- Test RLS context propagation

---

## Step 4: Service Classes

### 4.1 File Structure
```
server/
├── services/
│   ├── index.js
│   ├── authService.js
│   ├── roomService.js
│   ├── bedService.js
│   ├── tenantService.js
│   ├── contractService.js
│   ├── billingService.js
│   └── paymentService.js
```

### 4.2 Service Responsibilities

| Service | Dependencies | Key Business Logic |
|---------|-------------|-------------------|
| `AuthService` | UserRepository, PasswordUtil, JwtUtil | Login, register, token refresh |
| `RoomService` | RoomRepository, BedRepository | CRUD + capacity management |
| `BedService` | BedRepository, RoomRepository, TenantRepository | Assignment with locking, vacancy management |
| `TenantService` | TenantRepository, UserRepository, BedRepository | Profile management, bed assignment coordination |
| `ContractService` | ContractRepository, TenantRepository, BedRepository, BillingRepository | Contract lifecycle, billing generation |
| `BillingService` | BillingRepository, ContractRepository, PaymentRepository | Monthly billing, overdue detection, penalties |
| `PaymentService` | PaymentRepository, BillingRepository, ContractRepository | Full payment enforcement, OR generation, receipt |

### 4.3 Critical Business Rules Implementation

#### **Bed Assignment (BedService.assignTenant)**
```javascript
async assignTenant(bedId, tenantId) {
    return withTransaction(async (client) => {
        // Lock bed FOR UPDATE
        const bed = await bedRepository.lockForAssignment(client, bedId);
        if (!bed || bed.status !== 'VACANT') {
            throw new Error('Bed not available');
        }
        // Lock tenant FOR UPDATE
        const tenant = await tenantRepository.lockForUpdate(client, tenantId);
        // Update bed + tenant + create contract
        await bedRepository.assignTenant(client, bedId, tenantId);
        await tenantRepository.assignBed(client, tenantId, bedId);
        // Create contract with advance + deposit
        await contractRepository.create(client, { tenantId, bedId, ... });
    });
}
```

#### **Payment Processing (PaymentService.processPayment)**
```javascript
async processPayment(billingStatementId, amount, orNumber) {
    return withTransaction(async (client) => {
        // Lock billing statement
        const bill = await billingRepository.lockForPayment(client, billingStatementId);
        // Enforce full payment rule
        if (amount < bill.amountDue) {
            throw new Error('Partial payments not allowed. Minimum: ' + bill.amountDue);
        }
        // Generate OR number if not provided
        const finalOr = orNumber || await generateUniqueOrNumber(client);
        // Create payment record
        await paymentRepository.create(client, { ... });
        // Update billing status
        await billingRepository.markPaid(client, billingStatementId);
        // Update tenant unpaid balance
        await tenantRepository.updateBalance(client, bill.tenantId);
    });
}
```

### 4.4 Test Strategy
- Unit tests with mocked repositories
- Integration tests with real DB transactions
- Business rule validation tests
- Concurrency tests for bed assignment

---

## Step 5: Controller Classes

### 5.1 File Structure
```
server/
├── controllers/
│   ├── index.js
│   ├── authController.js      ✅ Done
│   ├── roomController.js
│   ├── bedController.js
│   ├── tenantController.js
│   ├── contractController.js
│   ├── billingController.js
│   └── paymentController.js
```

### 5.2 Controller Responsibilities

| Controller | Routes | Service Dependencies | Validation |
|------------|--------|---------------------|------------|
| `RoomController` | GET/POST/PUT/DELETE `/api/rooms` | RoomService | Zod schemas |
| `BedController` | GET/POST/PUT/DELETE `/api/beds` | BedService | Zod schemas |
| `TenantController` | GET/POST/PUT/DELETE `/api/tenants` | TenantService | Zod schemas |
| `ContractController` | GET/POST/PUT `/api/contracts` | ContractService | Zod schemas |
| `BillingController` | GET/POST `/api/billing` | BillingService | Zod schemas |
| `PaymentController` | GET/POST `/api/payments` | PaymentService | Zod schemas |

### 5.3 Controller Pattern
```javascript
// roomController.js
const roomService = require('../services/roomService');
const { validateRoomCreate, validateRoomUpdate } = require('../validators/roomValidator');

async function getAllRooms(req, res) {
    try {
        const rooms = await roomService.getAllActive();
        res.json(rooms);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function createRoom(req, res) {
    try {
        const data = validateRoomCreate(req.body);
        const room = await roomService.create(data);
        res.status(201).json(room);
    } catch (error) {
        if (error.name === 'ZodError') {
            return res.status(400).json({ error: 'Validation failed', details: error.errors });
        }
        res.status(500).json({ error: error.message });
    }
}
```

### 5.4 Route Updates
- Replace scaffold route handlers with controller methods
- Add Zod validation middleware
- Ensure proper RBAC middleware chains

### 5.5 Test Strategy
- HTTP integration tests with Supertest
- Auth + RBAC integration tests
- Validation error handling tests
- Controller → Service → Repository flow tests

---

## Step 6: Audit/Export Endpoints

### 6.1 File Structure
```
server/
├── controllers/
│   └── auditController.js
├── routes/
│   └── audit.js
├── services/
│   └── auditService.js
└── utils/
    └── exportUtils.js          # CSV/PDF generation
```

### 6.2 Endpoints

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/audit/logs` | GET | OWNER | Paginated audit log with filters |
| `/api/audit/export` | GET | OWNER | Export audit logs (CSV/PDF) |
| `/api/reports/monthly` | GET | OWNER, CARETAKER | Monthly occupancy + revenue report |
| `/api/reports/tenant/:id` | GET | OWNER, CARETAKER, TENANT (self) | Individual tenant statement |

### 6.3 Export Features
- **CSV**: Direct query → stream response
- **PDF**: Generate with `pdfkit` or similar
- **Filters**: Date range, entity type, user, action
- **Monthly Report**: Occupancy rate, revenue, overdue amounts, bed assignments

### 6.4 Test Strategy
- Export format validation
- Large dataset performance
- RBAC enforcement on export endpoints

---

## Dependency Graph

```
Controllers (Step 5)
    ↓
Services (Step 4)
    ↓
Repositories (Step 3)
    ↓
Transaction Safety + DB Pool (Step 1)
    ↓
Auth/RBAC Middleware (Step 2)
```

---

## Priority Order & Timeline

| Priority | Task | Estimated Effort | Dependencies |
|----------|------|-----------------|--------------|
| P0 | Repository classes (7 files) | 4-6 hrs | Step 1, 2 |
| P0 | Service classes (7 files) | 6-8 hrs | Repositories |
| P0 | Controller classes (6 files) | 4-6 hrs | Services |
| P1 | Zod validators (7 files) | 2-3 hrs | Controllers |
| P1 | Route updates (7 files) | 1-2 hrs | Controllers |
| P2 | Audit/Export endpoints | 3-4 hrs | Repositories, Services |
| P2 | Integration tests | 4-6 hrs | All above |

---

## Integration Checklist

- [ ] All repositories use `withTransaction` for multi-step operations
- [ ] All services enforce business rules (full payment, unique OR, bed locking)
- [ ] All controllers use Zod validation
- [ ] All routes have correct RBAC middleware chains
- [ ] RLS context propagated in all transactions
- [ ] Audit triggers fire for all DML operations
- [ ] PII decryption views used in tenant controllers
- [ ] Tests cover: happy path, validation errors, RBAC, concurrency

---

## Next Actions

1. **Start Step 3**: Create `server/repositories/baseRepository.js` + 7 repository files
2. **Run tests** after each repository to verify RLS + transaction integration
3. **Proceed to Step 4** once repositories are verified

---

*This plan aligns with the Class Diagram, Transaction Safety Layer, and RBAC implementation.*