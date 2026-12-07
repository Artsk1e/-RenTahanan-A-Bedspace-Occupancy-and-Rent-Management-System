# Entity Relationship Diagram (ERD) — RenTahanan

**Database:** `rentahanan_db`  
**Generated:** 2026-11-21  
**Source:** Live database analysis + `server/schema/init.sql`  
**Updated:** Added `room_status` enum + `rooms.status` column, `bed_status.UNAVAILABLE` per requirements clarification

---

## ERD (Mermaid)

```mermaid
erDiagram
    USERS ||--o| TENANTS : "user_id (1:1 optional)"
    USERS ||--o{ CONTRACTS : "created_by_user_id (N:1)"
    USERS ||--o{ PAYMENTS : "logged_by_user_id (N:1)"

    ROOMS ||--|{ BEDS : "room_id (1:N) CASCADE"
    BEDS ||--o{ CONTRACTS : "bed_id (1:N) RESTRICT"

    TENANTS ||--o{ CONTRACTS : "tenant_id (1:N) RESTRICT"
    TENANTS ||--o{ BILLING_STATEMENTS : "tenant_id (1:N) CASCADE"
    TENANTS ||--o{ PAYMENTS : "tenant_id (1:N) CASCADE"

    CONTRACTS ||--|{ BILLING_STATEMENTS : "contract_id (1:N) CASCADE"
    BILLING_STATEMENTS ||--|{ PAYMENTS : "billing_statement_id (N:1) RESTRICT"

    USERS ||--o{ ACTIVITY_LOGS : "user_id (1:N) SET NULL"
    USERS ||--o{ NOTIFICATIONS : "user_id (1:N) CASCADE"

    USERS {
        integer user_id PK
        varchar username UK
        varchar password_hash
        user_role role
        timestamp created_at
        timestamp updated_at
    }

    ACTIVITY_LOGS {
        integer log_id PK
        integer user_id FK
        varchar action
        varchar entity_type
        integer entity_id
        jsonb old_value
        jsonb new_value
        timestamp created_at
    }

    NOTIFICATIONS {
        integer notification_id PK
        integer user_id FK
        varchar title
        varchar message
        varchar type
        boolean is_read
        varchar linked_entity_type
        integer linked_entity_id
        timestamp created_at
    }

    ROOMS {
        integer room_id PK
        varchar room_number UK
        room_type type
        integer capacity
        integer floor_level
        room_status status
        timestamp created_at
        timestamp updated_at
    }

    BEDS {
        integer bed_id PK
        integer room_id FK
        varchar bed_code UK
        bed_status status
        timestamp created_at
        timestamp updated_at
    }

    TENANTS {
        integer tenant_id PK
        integer user_id FK, UK
        varchar first_name
        varchar last_name
        varchar contact_number
        varchar emergency_contact
        tenant_status status
        timestamp created_at
        timestamp updated_at
    }

    CONTRACTS {
        integer contract_id PK
        integer tenant_id FK
        integer bed_id FK
        integer created_by_user_id FK
        date start_date
        date end_date
        numeric monthly_rate
        numeric advance_rent_paid
        numeric deposit_paid
        text signature_base64
        contract_status status
        timestamp created_at
        timestamp updated_at
    }

    BILLING_STATEMENTS {
        integer billing_statement_id PK
        integer contract_id FK
        integer tenant_id FK
        date billing_date
        date due_date
        numeric amount_due
        billing_status status
        integer overdue_warning_count
        date eviction_eligible_date
        timestamp created_at
        timestamp updated_at
    }

    PAYMENTS {
        integer payment_id PK
        integer billing_statement_id FK, NOT NULL
        integer tenant_id FK
        integer logged_by_user_id FK
        numeric amount_paid
        varchar or_number UK
        timestamp payment_date
        boolean signature_verified
        text remarks
        timestamp updated_at
    }
```

---

## Table Summary

| Table | Rows (est.) | Purpose |
|-------|-------------|---------|
| `users` | ~3 | Authentication & roles |
| `rooms` | ~10-50 | Physical room definitions (with status for maintenance) |
| `beds` | ~50-200 | Individual bedspaces (with UNAVAILABLE status) |
| `tenants` | ~50-200 | Resident profiles |
| `contracts` | ~50-200 | Lease agreements |
| `billing_statements` | ~600-2400/yr | Monthly rent bills |
| `payments` | ~600-2400/yr | Cash collections + OR |
| `activity_logs` | High volume | Audit trail of sensitive actions (Owner only) |
| `notifications` | Medium volume | Overdue alerts & system messages |

---

## Key Relationships

### 1. Room → Bed (1:N, CASCADE)
- Room deleted → Beds deleted
- Bed knows its room via `room_id`

### 2. Tenant ↔ Contract (1:N, RESTRICT)
- One tenant → multiple contracts over time
- **Only ONE active contract per tenant** (enforced at API level)
- Tenant cannot be deleted if active contract exists

### 3. Bed ↔ Contract (1:N, RESTRICT)
- One bed → multiple contracts over time
- **Only ONE active contract per bed** (enforced via `FOR UPDATE` lock)
- Bed cannot be deleted if active contract exists

### 4. Contract → Billing (1:N, CASCADE)
- Contract deleted → Billings deleted
- Billing knows its contract + tenant

### 5. Billing ↔ Payment (1:N, RESTRICT)
- Payment MUST link to a billing statement (contract-based workflow only)
- Full payment (`amount_paid == amount_due`) → Billing = `PAID`
- No walk-in payments allowed — all boarders must have signed contract

### 6. User → Tenant (1:1 optional, SET NULL)
- User deleted → Tenant profile preserved
- Tenant can have portal access via `user_id`

### 7. User → Contract/Payment (N:1, SET NULL)
- Staff who created contract / logged payment
- User deleted → Contract/Payment preserved, link cleared

### 8. User → Activity Log (1:N, SET NULL)
- User who performed the action
- User deleted → Log preserved with null user_id (Audit integrity)

### 9. User → Notification (1:N, CASCADE)
- Recipient of the notification
- User deleted → Notifications deleted

---

## ENUM Definitions

| Enum | Values | Used In |
|------|--------|---------|
| `user_role` | `OWNER`, `CARETAKER`, `TENANT` | `users.role` |
| `room_type` | `SINGLE`, `DOUBLE`, `QUAD` | `rooms.type` |
| `room_status` | `ACTIVE`, `UNDER_MAINTENANCE`, `DECOMMISSIONED` | `rooms.status` |
| `bed_status` | `VACANT`, `OCCUPIED`, `OVERDUE`, `UNAVAILABLE` | `beds.status` |
| `tenant_status` | `ACTIVE`, `MOVED_OUT`, `FLAGGED_DEBT` | `tenants.status` |
| `contract_status` | `ACTIVE`, `COMPLETED`, `TERMINATED` | `contracts.status` |
| `billing_status` | `UNPAID`, `PAID`, `OVERDUE` | `billing_statements.status` |

---

## Critical Constraints

| Constraint | Tables | Purpose |
|------------|--------|---------|
| `beds.bed_code` UNIQUE | `beds` | Unique bed identifier (e.g., `R101-A`) |
| `rooms.room_number` UNIQUE | `rooms` | Unique room label |
| `payments.or_number` UNIQUE | `payments` | Official Receipt uniqueness |
| `tenants.user_id` UNIQUE | `tenants` | One tenant profile per user |
| `contracts.bed_id` RESTRICT | `contracts` → `beds` | Prevent bed deletion with active contract |
| `contracts.tenant_id` RESTRICT | `contracts` → `tenants` | Prevent tenant deletion with active contract |
| `beds.status` CHECK (enum) | `beds` | Valid status only |
| `payments.amount_paid > 0` CHECK | `payments` | Positive amounts only |

---

## Trigger: `updated_at` Auto-Update

All 7 tables have:
```sql
CREATE TRIGGER update_<table>_updated_at
    BEFORE UPDATE ON <table>
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

Function:
```sql
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';
```

---

## Indexes

| Index | Table | Columns | Purpose |
|-------|-------|---------|---------|
| `idx_beds_status` | `beds` | `status` | Fast vacant/occupied lookup |
| `idx_billing_status` | `billing_statements` | `status` | Overdue/unpaid filtering |
| `idx_payments_or` | `payments` | `or_number` | OR number lookup |
| `idx_contracts_tenant` | `contracts` | `tenant_id` | Tenant contract history |
| *PK indexes* | All tables | `<table>_id` | Primary key lookups |
| *UK indexes* | Various | Unique columns | Uniqueness enforcement |

---

## Business Rules Enforced at DB Level

1. **Unique OR numbers** — `payments.or_number` UNIQUE
2. **No double-booking** — `contracts.bed_id` RESTRICT + API `FOR UPDATE` lock
3. **One active contract per bed** — `beds.status` + API validation
4. **No partial payments** — API validates `amount_paid == amount_due` (exact full payment only)
5. **Cascade cleanup** — Room delete → Beds deleted; Contract delete → Billings deleted
6. **Audit trail** — `created_by_user_id`, `logged_by_user_id`, `updated_at` triggers
7. **Room lifecycle** — `rooms.status` (`ACTIVE`/`UNDER_MAINTENANCE`/`DECOMMISSIONED`) per FR-06.6
8. **Bed lifecycle** — `beds.status` includes `UNAVAILABLE` for maintenance per FR-06.7

---

## Visual Reference (PlantUML Alternative)

```plantuml
@startuml
entity USERS {
  * user_id : integer <<PK>>
  * username : varchar <<UK>>
  * password_hash : varchar
  * role : user_role
  * created_at : timestamp
  * updated_at : timestamp
}

entity ROOMS {
  * room_id : integer <<PK>>
  * room_number : varchar <<UK>>
  * type : room_type
  * capacity : integer
  * floor_level : integer
  * status : room_status
}

entity BEDS {
  * bed_id : integer <<PK>>
  * room_id : integer <<FK>>
  * bed_code : varchar <<UK>>
  * status : bed_status
}

entity TENANTS {
  * tenant_id : integer <<PK>>
  * user_id : integer <<FK, UK>>
  * first_name : varchar
  * last_name : varchar
  * contact_number : varchar
  * emergency_contact : varchar
  * status : tenant_status
}

entity CONTRACTS {
  * contract_id : integer <<PK>>
  * tenant_id : integer <<FK>>
  * bed_id : integer <<FK>>
  * created_by_user_id : integer <<FK>>
  * start_date : date
  * end_date : date
  * monthly_rate : numeric
  * advance_rent_paid : numeric
  * deposit_paid : numeric
  * signature_base64 : text
  * status : contract_status
}

entity BILLING_STATEMENTS {
  * billing_statement_id : integer <<PK>>
  * contract_id : integer <<FK>>
  * tenant_id : integer <<FK>>
  * billing_date : date
  * due_date : date
  * amount_due : numeric
  * status : billing_status
  * overdue_warning_count : integer
  * eviction_eligible_date : date
}

entity PAYMENTS {
  * payment_id : integer <<PK>>
  * billing_statement_id : integer <<FK>>
  * tenant_id : integer <<FK>>
  * logged_by_user_id : integer <<FK>>
  * amount_paid : numeric
  * or_number : varchar <<UK>>
  * payment_date : timestamp
  * signature_verified : boolean
  * remarks : text
}

entity ACTIVITY_LOGS {
  * log_id : integer <<PK>>
  * user_id : integer <<FK>>
  * action : varchar
  * entity_type : varchar
  * entity_id : integer
  * old_value : jsonb
  * new_value : jsonb
  * created_at : timestamp
}

entity NOTIFICATIONS {
  * notification_id : integer <<PK>>
  * user_id : integer <<FK>>
  * title : varchar
  * message : varchar
  * type : varchar
  * is_read : boolean
  * linked_entity_type : varchar
  * linked_entity_id : integer
  * created_at : timestamp
}

USERS ||--o| TENANTS
USERS ||--o{ CONTRACTS
USERS ||--o{ PAYMENTS
USERS ||--o{ ACTIVITY_LOGS
USERS ||--o{ NOTIFICATIONS
ROOMS ||--|{ BEDS
BEDS ||--o{ CONTRACTS
TENANTS ||--o{ CONTRACTS
TENANTS ||--o{ BILLING_STATEMENTS
TENANTS ||--o{ PAYMENTS
CONTRACTS ||--|{ BILLING_STATEMENTS
BILLING_STATEMENTS ||--o{ PAYMENTS
@enduml
```

---

## Verification Checklist

- [x] All 7 tables exist with correct columns
- [x] All 7 ENUMs defined and used (`user_role`, `room_type`, `room_status`, `bed_status`, `tenant_status`, `contract_status`, `billing_status`)
- [x] All 10 FKs with correct delete rules
- [x] 7 triggers for `updated_at` auto-update
- [x] 15 indexes (PK, UK, custom)
- [x] All CHECK constraints in place
- [x] Seed data present (2 users, 50 rooms across 2 floors, ~50+ beds)
- [x] Connection pool working (`pg.Pool`)

---

*Generated from live database `rentahanan_db` on 2026-11-18*