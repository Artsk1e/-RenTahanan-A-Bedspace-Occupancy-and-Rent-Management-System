# RenTahanan Permission Matrix

## Overview
This document defines the role-based access control (RBAC) for the RenTahanan Boarding House Management System. The system uses three primary roles derived from the PostgreSQL `user_role` enum: `OWNER`, `CARETAKER`, and `TENANT`.

The permission matrix is enforced via the JWT middleware in `server/middleware/auth.js`, which checks `req.user.role` against required role arrays for each endpoint.

---

## Role Definitions

| Role | Description | Typical User |
|------|-------------|--------------|
| **OWNER** | System administrator / dormitory owner | Evelyn (dormitory owner) |
| **CARETAKER** | Staff member managing daily operations | Mary (caretaker) |
| **TENANT** | Resident occupying a bedspace | Student/boarder |

---

## Permission Matrix by API Endpoint

### 1. **Auth API** (`server/routes/auth.js`)

| Endpoint | HTTP Method | Required Roles | Access Description |
|----------|-------------|----------------|---------------------|
| `/register` | POST | `[]` (no auth) | Public: Register new user account |
| `/login` | POST | `[]` (no auth) | Public: Login and obtain JWT token |
| `/profile` | GET | `[]` (auth required, any role) | Authenticated: Get current user's profile |

---

### 2. **Users API** (`server/routes/users.js`)

| Endpoint | HTTP Method | Required Roles | Access Description |
|----------|-------------|----------------|---------------------|
| `/` | GET | `['OWNER']` | Owner-only: View all user accounts in the system |

---

### 3. **Beds API** (`server/routes/beds.js`)

| Endpoint | HTTP Method | Required Roles | Access Description |
|----------|-------------|----------------|---------------------|
| `/` | GET | `['OWNER', 'CARETAKER', 'TENANT']` | All roles: View available beds |
| `/:id` | GET | `['OWNER', 'CARETAKER', 'TENANT']` | All roles: View specific bed details |
| `/` | POST | `['OWNER', 'CARETAKER']` | Staff-only: Create new bed entry |
| `/:id` | PUT | `['OWNER', 'CARETAKER']` | Staff-only: Update bed status/info |
| `/:id` | DELETE | `['OWNER']` | Owner-only: Delete bed (rare operation) |

---

### 4. **Rooms API** (`server/routes/rooms.js`)

| Endpoint | HTTP Method | Required Roles | Access Description |
|----------|-------------|----------------|---------------------|
| `/` | GET | `['OWNER', 'CARETAKER', 'TENANT']` | All roles: View available rooms |
| `/:id` | GET | `['OWNER', 'CARETAKER', 'TENANT']` | All roles: View specific room details |
| `/` | POST | `['OWNER', 'CARETAKER']` | Staff-only: Create new room |
| `/:id` | PUT | `['OWNER', 'CARETAKER']` | Staff-only: Update room info/status |
| `/:id` | DELETE | `['OWNER']` | Owner-only: Delete room |

---

### 4. **Tenants API** (`server/routes/tenants.js`)

| Endpoint | HTTP Method | Required Roles | Access Description |
|----------|-------------|----------------|---------------------|
| `/` | GET | `['OWNER', 'CARETAKER']` | Staff-only: View all tenant profiles |
| `/:id` | GET | `['OWNER', 'CARETAKER', 'TENANT']` | Staff + Tenant: View specific tenant by ID |
| `/` | POST | `['OWNER', 'CARETAKER']` | Staff-only: Create new tenant profile |
| `/:id` | PUT | `['OWNER', 'CARETAKER']` | Staff-only: Update tenant profile |
| `/:id` | DELETE | `['OWNER']` | Owner-only: Delete tenant account |

---

### 5. **Contracts API** (`server/routes/contracts.js`)

| Endpoint | HTTP Method | Required Roles | Access Description |
|----------|-------------|----------------|---------------------|
| `/` | GET | `['OWNER', 'CARETAKER']` | Staff-only: View all contracts/leases |
| `/` | POST | `['OWNER', 'CARETAKER']` | Staff-only: Create new contract (lease) |
| `/:id/terminate` | PUT | `['OWNER', 'CARETAKER']` | Staff-only: Terminate active contract |

---

### 6. **Billing API** (`server/routes/billing.js`)

| Endpoint | HTTP Method | Required Roles | Access Description |
|----------|-------------|----------------|---------------------|
| `/` | GET | `['OWNER', 'CARETAKER']` | Staff-only: View all billing statements |
| `/` | POST | `['OWNER', 'CARETAKER']` | Staff-only: Create new billing statement |
| `/check-overdue` | POST | `['OWNER', 'CARETAKER']` | Staff-only: Check overdue billing status |

---

### 7. **Payments API** (`server/routes/payments.js`)

| Endpoint | HTTP Method | Required Roles | Access Description |
|----------|-------------|----------------|---------------------|
| `/` | GET | `['OWNER', 'CARETAKER']` | Staff-only: View all payment records |
| `/` | POST | `['OWNER', 'CARETAKER']` | Staff-only: Record new payment (cash collection + OR number) |

---

## Role Capability Summary

| Capability | OWNER | CARETAKER | TENANT |
|------------|-------|-----------|--------|
| **Auth** | | | |
| Register new account | ✅ | ✅ | ✅ (public) |
| Login | ✅ | ✅ | ✅ (public) |
| View own profile | ✅ | ✅ | ✅ |
| **Rooms** | | | |
| View all rooms | ✅ | ✅ | ✅ |
| View room details | ✅ | ✅ | ✅ |
| Create room | ✅ | ✅ | ❌ |
| Update room | ✅ | ✅ | ❌ |
| Delete room | ✅ | ❌ | ❌ |
| **Beds** | | | |
| View all beds | ✅ | ✅ | ✅ |
| View bed details | ✅ | ✅ | ✅ |
| Create bed | ✅ | ✅ | ❌ |
| Update bed | ✅ | ✅ | ❌ |
| Delete bed | ✅ | ❌ | ❌ |
| **Tenants** | | | |
| View all tenants | ✅ | ✅ | ❌ |
| View tenant details | ✅ | ✅ | ✅ (own profile only) |
| Create tenant | ✅ | ✅ | ❌ |
| Update tenant | ✅ | ✅ | ❌ |
| Delete tenant | ✅ | ❌ | ❌ |
| **Contracts** | | | |
| View all contracts | ✅ | ✅ | ❌ |
| Create contract | ✅ | ✅ | ❌ |
| Terminate contract | ✅ | ✅ | ❌ |
| **Billing** | | | |
| View all billing | ✅ | ✅ | ❌ |
| Create billing | ✅ | ✅ | ❌ |
| Check overdue | ✅ | ✅ | ❌ |
| **Payments** | | | |
| View all payments | ✅ | ✅ | ❌ |
| Record payment | ✅ | ✅ | ❌ |
| **Users (System)** | | | |
| View all users | ✅ | ❌ | ❌ |

---

## Access Control Logic

The `auth` middleware in `server/middleware/auth.js` implements the following access control:

```javascript
// Middleware logic (simplified)
if (roles.length && !roles.includes(decoded.role)) {
  return res.status(403).json({ error: 'Access denied. Insufficient permissions.' });
}
```

- **`roles` parameter**: Empty array `[]` means authentication is required but no role restriction (all authenticated users access)
- **Non-empty `roles` array**: The decoded user's role must be **exactly one** of the roles in the array
- **403 response**: Returned when the authenticated user's role is not in the required roles list
- **401 response**: Returned when no token is provided or token is invalid

---

## Key Security Principles

1. **Least Privilege**: Each endpoint requires only the minimum roles needed to perform its function
2. **Financial Protection**: All payment-related operations (billing, payments) are restricted to OWNER and CARETAKER only
3. **Data Isolation**: Tenants can only access their own profile data (implementation dependent on query logic)
4. **Audit Trail**: Activity logs and notifications have their own access patterns (typically staff-facing)
5. **OR Number Uniqueness**: Official Receipt numbers are globally unique and managed only by staff

---

## Notes & Observations

- **No public TENANT-only write operations**: All create/update/delete operations on core data models are restricted to staff (OWNER/CARETAKER)
- **Tenant self-view**: The `GET /tenants/:id` endpoint allows TENANT role, but in practice this would be used for viewing one's own profile (tenant_id matching user_id)
- **Owner exclusivity**: Only the OWNER role can delete beds/tenants and view the full users list
- **CARETAKER as middle tier**: The CARETAKER role has nearly all staff permissions except user management (users listing is OWNER-only) and bed/deletion
- **All 3 roles can view beds**: Bed information appears to be non-sensitive and visible to all residents

---
*Matrix generated from codebase analysis of server/middleware/auth.js, server/routes/*. Roles verified against `user_role` enum in `server/schema/init.sql` (OWNER, CARETAKER, TENANT). Access control enforced by `server/middleware/auth.js`. Last updated: 2026-11-23*