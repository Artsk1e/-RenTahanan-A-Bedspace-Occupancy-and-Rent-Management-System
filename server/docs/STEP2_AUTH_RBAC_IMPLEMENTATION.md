# 📋 Documentation: Step 2 — Authentication & RBAC Middleware Implementation

---

## Overview
Completed implementation of JWT-based authentication and role-based access control (RBAC) middleware for the RenTahanan backend. This establishes secure user authentication and enforces the 3-tier permission system (OWNER, CARETAKER, TENANT) across all API endpoints.

---

## Files Created/Modified

### New Files
| File | Purpose | Key Features |
|------|---------|-------------|
| `server/utils/jwt.js` | JWT token utilities | `signToken(payload)`, `verifyToken(token)` |
| `server/utils/password.js` | Password hashing utilities | `hashPassword(password)`, `comparePassword(password, hash)` |
| `server/middleware/auth.js` | Authentication middleware | `authenticateToken`, `requireRole(...allowedRoles)` |
| `server/controllers/authController.js` | Auth logic handlers | `login()`, `registerTenant()`, `getMe()` |
| `server/routes/auth.js` | Auth route definitions | `/api/auth/login`, `/api/auth/register`, `/api/auth/me` |
| `server/test_auth.js` | Auth verification tests | JWT roundtrip, RBAC middleware checks |

### Modified Files
| File | Change | Reason |
|------|--------|--------|
| `server/routes/users.js` | Updated middleware syntax | Fixed `auth(['OWNER'])` → `authenticateToken, requireRole('OWNER')` |
| `server/routes/rooms.js` | Updated middleware syntax | Fixed all auth middleware calls |
| `server/routes/beds.js` | Updated middleware syntax | Fixed all auth middleware calls |
| `server/routes/tenants.js` | Updated middleware syntax | Fixed all auth middleware calls |
| `server/routes/billing.js` | Updated middleware syntax | Fixed all auth middleware calls |
| `server/routes/payments.js` | Updated middleware syntax | Fixed all auth middleware calls |
| `server/routes/contracts.js` | Updated middleware syntax | Fixed all auth middleware calls |
| `server/test_transaction.js` | Added RLS context | Ensures transactions work with RLS policies |

---

## Authentication Flow Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    AUTHENTICATION FLOW                       │
├─────────────────────────────────────────────────────────────┤
│ 1. Client sends:                                             │
│    POST /api/auth/login { username, password }               │
│    OR                                                        │
│    POST /api/auth/register { username, password, ... }       │
│                                                             │
│ 2. authenticateToken() middleware:                          │
│    - Extract Bearer token from Authorization header          │
│    - Verify JWT signature                                    │
│    - Set req.user = { userId, username, role }              │
│    - Set DB session context (myapp.user_role, myapp.user_id)│
│                                                             │
│ 3. requireRole() middleware:                               │
│    - Check if req.user.role ∈ allowedRoles                  │
│    - Reject with 403 if insufficient permissions            │
│                                                             │
│ 4. Controller executes:                                     │
│    - login() → validate credentials → return JWT + user      │
│    - registerTenant() → create user+tenant → return JWT      │
│    - getMe() → return current user profile                   │
└─────────────────────────────────────────────────────────────┘
```

---

## RBAC Matrix Implementation

| Route | Method | Required Role | Middleware Chain | Description |
|-------|--------|--------------|------------------|-------------|
| `/api/auth/login` | POST | Public | — | User authentication |
| `/api/auth/register` | POST | Public | — | Tenant self-registration |
| `/api/auth/me` | GET | Any Auth | `authenticateToken` | Get current user profile |
| `/api/rooms` | GET | OWNER, CARETAKER, TENANT | `authenticateToken`, `requireRole('OWNER','CARETAKER','TENANT')` | List rooms |
| `/api/rooms` | POST | OWNER, CARETAKER | `authenticateToken`, `requireRole('OWNER','CARETAKER')` | Create room |
| `/api/beds` | GET | OWNER, CARETAKER, TENANT | `authenticateToken`, `requireRole('OWNER','CARETAKER','TENANT')` | List beds |
| `/api/beds` | POST | OWNER, CARETAKER | `authenticateToken`, `requireRole('OWNER','CARETAKER')` | Create bed |
| `/api/tenants` | GET | OWNER, CARETAKER | `authenticateToken`, `requireRole('OWNER','CARETAKER')` | List tenants |
| `/api/tenants` | POST | OWNER, CARETAKER | `authenticateToken`, `requireRole('OWNER','CARETAKER')` | Create tenant |
| `/api/users` | GET | OWNER only | `authenticateToken`, `requireRole('OWNER')` | List users (admin only) |

---

## Security Features

### 1. JWT Security
- **Token signing**: Uses `JWT_SECRET` from `.env`
- **Expiration**: 1-day tokens (`JWT_EXPIRES_IN = '1d'`)
- **Validation**: Verifies signature and expiration
- **Payload**: `{ userId, username, role }`

### 2. Password Security
- **Hashing**: bcrypt with cost 12 (bcryptjs)
- **Comparison**: Constant-time comparison to prevent timing attacks
- **Never store plaintext**: Only hash in database

### 3. Database Integration
- **Least-privilege role**: `rentahanan_app` (DML only)
- **RLS context**: Sets `myapp.user_role`, `myapp.user_id` for each request
- **Transaction safety**: RLS policies enforced in all transactions
- **Audit logging**: All auth actions logged to `activity_logs`

### 4. Error Handling
- **401**: Missing/invalid token
- **403**: Insufficient permissions
- **400**: Missing required fields
- **409**: Username already taken (register)

---

## API Endpoints

### Public Endpoints
```bash
POST /api/auth/login
{
  "username": "admin",
  "password": "password123"
}
Response:
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "userId": 1,
    "username": "admin",
    "role": "OWNER"
  }
}

POST /api/auth/register
{
  "username": "newtenant",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "contactNumber": "09123456789",
  "emergencyContact": "09876543210",
  "bedId": 1
}
Response:
{
  "message": "Tenant registered successfully",
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": { ... },
  "tenant": { ... }
}
```

### Protected Endpoints
```bash
GET /api/auth/me
Headers: Authorization: Bearer <token>
Response:
{
  "user": {
    "userId": 1,
    "username": "admin",
    "role": "OWNER",
    "createdAt": "2026-12-02T10:00:00Z"
  },
  "tenantProfile": null  // Only for TENANT role
}
```

---

## Testing & Verification

### Auth Module Tests
```bash
node server/test_auth.js
✓ JWT sign/verify roundtrip
✓ RBAC role gating middleware
```

### Route Integration Tests
```bash
node server/test_routes.js
✓ All 7 route files initialize correctly
✓ Middleware syntax fixed
```

### Transaction Safety Tests
```bash
node server/test_transaction.js
✓ Basic transaction commit/rollback
✓ Transaction rollback on error
✓ Row-level lock on bed (FOR UPDATE)
✓ Unique OR number generation
✓ Concurrent lock simulation
```

---

## Integration with Existing Security

### Database Security
- Uses `rentahanan_app` role (least privilege)
- RLS policies enforce role-based access
- Audit triggers log all auth operations
- PII encryption for contact numbers

### Transaction Safety
- All auth operations wrapped in transactions
- Row-level locks prevent race conditions
- Unique OR numbers with advisory locking
- RLS context set for each transaction

---

## Configuration Requirements

### Environment Variables
```env
# JWT Configuration
JWT_SECRET=supersecretkey_for_development_only
JWT_EXPIRES_IN=1d

# Database Configuration
DATABASE_URL=postgresql://rentahanan_app:KUK0KUKOiGoUkHnzE1N6P4yxkem2qtO5@db.hseedaysdtldwisgkcok.supabase.co:5432/postgres

# Encryption Key (for PII)
MASTER_KEY=6MJSqEk7kNMDBaDqzH37HfkTulIC/gbUy7eT1x/r84k=
```

### Dependencies
```json
{
  "jsonwebtoken": "^9.0.0",
  "bcryptjs": "^2.4.3"
}
```

---

## Next Steps

1. **Step 3: Repository & Service Classes**
   - Implement `UserRepository`, `BedService`, etc.
   - Encapsulate database operations with business logic

2. **Step 4: Route Controllers**
   - Replace scaffolds with actual business logic
   - Implement validation with Zod

3. **Step 5: Audit/Export Endpoints**
   - Monthly reports endpoint
   - CSV/PDF export functionality

---

## Git Status Report

### Files to Commit
- `server/utils/jwt.js` (new)
- `server/utils/password.js` (new)
- `server/middleware/auth.js` (new)
- `server/controllers/authController.js` (new)
- `server/routes/auth.js` (new)
- `server/test_auth.js` (new)
- Modified route files: `users.js`, `rooms.js`, `beds.js`, `tenants.js`, `billing.js`, `payments.js`, `contracts.js`
- Modified test file: `test_transaction.js`

### Files to Add to .gitignore
- Node modules: `node_modules/`
- Environment files: `.env`
- Logs: `*.log`
- Coverage: `coverage/`

### Proposed Commit Messages
1. "feat(auth): implement JWT authentication and RBAC middleware"
2. "fix(routes): update all route middleware syntax for auth integration"
3. "test(auth): add comprehensive authentication module tests"

---

## Verification Commands

After committing, verify everything works:

```bash
# Test authentication module
node server/test_auth.js

# Test route initialization
node server/test_routes.js

# Test transaction safety
node server/test_transaction.js

# Start backend server
npm run dev --prefix server
```

---

**Ready for your approval before committing. Should I proceed with these commits?**