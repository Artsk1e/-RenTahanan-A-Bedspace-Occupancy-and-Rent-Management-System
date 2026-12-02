# 📋 Detailed Documentation: Step 5 — HTTP Layer (Validators, Controllers, and Routes)

---

## 1. Overview & Architecture

Step 5 implements the complete **HTTP Layer** of the RenTahanan backend. This layer sits at the boundary of the application, translating HTTP requests into service calls and returning structured JSON responses.

### **The Request Pipeline**
```
Client Request (HTTP)
       │
       ▼
Express Router (`server/routes/*.js`)
       │
       ├─► 1. `authenticateToken`     (Verifies JWT signature, sets `req.user`)
       ├─► 2. `requireRole(...)`      (Enforces Role-Based Access Control: OWNER, CARETAKER, TENANT)
       ├─► 3. `validateXxx(...)`      (Zod schema validation for body/params/query)
       │
       ▼
Controller (`server/controllers/*.js`)
       │
       ├─► Extracts `req.validated` and `req.user`
       ├─► Calls Business Service (`server/services/*.js`)
       └─► Maps domain errors → HTTP status codes (200, 201, 400, 403, 404, 409, 500)
```

---

## 2. Component Breakdown

### **A. Validators (`server/validators/`)**
Built using **Zod**, validators ensure incoming data conforms strictly to domain rules before reaching controllers or services.

| Validator File | Schemas / Middleware | Purpose |
|----------------|----------------------|---------|
| `authValidator.js` | `validateLogin`, `validateRegister` | Username length, password strength, tenant details |
| `roomValidator.js` | `validateCreateRoom`, `validateUpdateRoom`, `validateRoomId` | Room number format (`[A-Z0-9-]+`), capacity > 0, floor > 0 |
| `bedValidator.js` | `validateCreateBed`, `validateAssignTenant`, `validateTransferTenant`, `validateUpdateStatus`, `validateBedId` | Bed code format (`R###-X`), positive IDs, status enums |
| `tenantValidator.js` | `validateUpdateProfile`, `validateTenantId`, `validateAssignBed` | Name length, contact formats, self vs. staff allowlists |
| `contractValidator.js` | `validateCreateContract`, `validateTerminateContract`, `validateContractId` | Monthly rate > 0, advance/deposit minimums |
| `billingValidator.js` | `validateGenerateMonthly`, `validateApplyPenalties`, `validateMonth` | Penalty amount, `YYYY-MM` month query format |
| `paymentValidator.js` | `validateProcessPayment`, `validateOrNumber`, `validateFilters` | Statement ID, positive amounts, payment methods (`CASH`, `GCASH`, etc.) |

---

### **B. Controllers (`server/controllers/`)**
Controllers are **thin glue**. They contain zero business logic or SQL queries. Their sole responsibilities are:
1. Extracting validated data (`req.validated`) and auth context (`req.user`).
2. Invoking the appropriate service method.
3. Catching errors and returning appropriate HTTP responses (e.g., domain errors like `"Bed not available"` map to `409 Conflict`, while `"Tenant not found"` maps to `404 Not Found`).

| Controller File | Key Handlers |
|-----------------|--------------|
| `roomController.js` | `getAllActive`, `getAll`, `getById`, `getWithBedSummary`, `create`, `update`, `delete` |
| `bedController.js` | `getVacant`, `getByRoom`, `getById`, `create`, `assignTenant`, `transferTenant`, `updateStatus`, `delete` |
| `tenantController.js` | `getProfile`, `getById`, `updateProfile`, `assignBed`, `vacateBed`, `getAll`, `getByBed` |
| `contractController.js` | `getActiveByTenant`, `getActiveByBed`, `getById`, `getAllActive`, `create`, `terminate` |
| `billingController.js` | `getOverdue`, `getMonthlyRevenue`, `getByTenant`, `generateMonthly`, `applyPenalties` |
| `paymentController.js` | `processPayment`, `getByOrNumber`, `getByTenant`, `getByBillingStatement`, `getMonthlyCollections`, `getAll` |

---

### **C. Routes & RBAC (`server/routes/`)**
Every route file mounts Express routers, applying authentication and role-based access control (RBAC) middleware.

| Route File | Base Path | Protected By | Roles Allowed |
|------------|-----------|--------------|---------------|
| `auth.js` | `/api/auth` | JWT (on `/me`) | Public (login/register), Any Auth (`/me`) |
| `rooms.js` | `/api/rooms` | JWT + RBAC | All Roles (GET active), OWNER/CARETAKER (Staff CRUD) |
| `beds.js` | `/api/beds` | JWT + RBAC | All Roles (GET vacant/room/id), OWNER/CARETAKER (Staff actions) |
| `tenants.js` | `/api/tenants` | JWT + RBAC | All Roles (GET profile/self), OWNER/CARETAKER (Staff management) |
| `contracts.js` | `/api/contracts`| JWT + RBAC | All Roles (GET self), OWNER/CARETAKER (Staff lifecycle) |
| `billing.js` | `/api/billing` | JWT + RBAC | All Roles (GET self), OWNER/CARETAKER (Staff generation/penalties)|
| `payments.js` | `/api/payments` | JWT + RBAC | All Roles (GET self), OWNER/CARETAKER (Staff processing/reports)|

---

## 3. Complete Endpoint Matrix

| Method | Endpoint | Access Roles | Validator | Controller Handler | Description |
|--------|----------|--------------|-----------|--------------------|-------------|
| **POST** | `/api/auth/login` | Public | `validateLogin` | `authController.login` | Authenticate user & return JWT |
| **POST** | `/api/auth/register` | Public | `validateRegister` | `authController.registerTenant` | Register new tenant account |
| **GET** | `/api/auth/me` | Authenticated | — | `authController.getMe` | Get current user info |
| **GET** | `/api/rooms` | All Roles | — | `roomController.getAllActive` | List active rooms (tenant view) |
| **GET** | `/api/rooms/all` | Staff (`OWNER`, `CARETAKER`) | — | `roomController.getAll` | List all rooms (staff view) |
| **GET** | `/api/rooms/:roomId` | All Roles | `validateRoomId` | `roomController.getById` | Get room details |
| **GET** | `/api/rooms/:roomId/summary`| Staff | `validateRoomId` | `roomController.getWithBedSummary`| Room occupancy summary |
| **POST** | `/api/rooms` | Staff | `validateCreateRoom` | `roomController.create` | Create a new room |
| **PATCH**| `/api/rooms/:roomId` | Staff | `validateUpdateRoom` | `roomController.update` | Update room details |
| **DELETE**| `/api/rooms/:roomId` | `OWNER` | `validateRoomId` | `roomController.delete` | Delete room (blocks if beds exist)|
| **GET** | `/api/beds/vacant` | All Roles | — | `bedController.getVacant` | List all vacant beds |
| **GET** | `/api/beds/room/:roomId` | All Roles | `validateRoomId` | `bedController.getByRoom` | List beds in a specific room |
| **GET** | `/api/beds/:bedId` | All Roles | `validateBedId` | `bedController.getById` | Get bed details |
| **POST** | `/api/beds` | Staff | `validateCreateBed` | `bedController.create` | Add a bed to a room |
| **POST** | `/api/beds/assign` | Staff | `validateAssignTenant` | `bedController.assignTenant` | **Assign bed to tenant (locks + contract)** |
| **POST** | `/api/beds/transfer` | Staff | `validateTransferTenant` | `bedController.transferTenant`| **Transfer tenant to new bed** |
| **PATCH**| `/api/beds/:bedId/status` | Staff | `validateUpdateStatus` | `bedController.updateStatus` | Update bed status (Maintenance/Reserved) |
| **DELETE**| `/api/beds/:bedId` | `OWNER` | `validateBedId` | `bedController.delete` | Delete bed (blocks if occupied) |
| **GET** | `/api/tenants/profile` | Authenticated | — | `tenantController.getProfile` | Get own tenant profile |
| **GET** | `/api/tenants` | Staff | — | `tenantController.getAll` | List all tenants (with PII) |
| **GET** | `/api/tenants/:tenantId` | Staff / Self | `validateTenantId` | `tenantController.getById` | Get tenant by ID |
| **GET** | `/api/tenants/bed/:bedId` | Staff / Self | `validateTenantId` | `tenantController.getByBed` | Get tenant occupying a bed |
| **PATCH**| `/api/tenants/:tenantId` | Staff / Self | `validateUpdateProfile` | `tenantController.updateProfile` | Update tenant profile |
| **POST** | `/api/tenants/:tenantId/assign-bed`| Staff | `validateAssignBed` | `tenantController.assignBed` | Assign bed to tenant |
| **POST** | `/api/tenants/:tenantId/vacate` | Staff | `validateTenantId` | `tenantController.vacateBed` | Vacate tenant bed |
| **GET** | `/api/contracts` | Staff | — | `contractController.getAllActive` | List all active contracts |
| **GET** | `/api/contracts/tenant/:tenantId`| Staff / Self | `validateContractId` | `contractController.getActiveByTenant`| Get tenant's contract |
| **GET** | `/api/contracts/bed/:bedId` | Staff / Self | `validateContractId` | `contractController.getActiveByBed` | Get bed's contract |
| **GET** | `/api/contracts/:contractId` | Staff | `validateContractId` | `contractController.getById` | Get contract details |
| **POST** | `/api/contracts` | Staff | `validateCreateContract` | `contractController.create` | Create contract (advance + deposit) |
| **POST** | `/api/contracts/:contractId/terminate` | Staff | `validateTerminateContract` | `contractController.terminate` | Terminate contract & vacate bed |
| **GET** | `/api/billing/overdue` | Staff | — | `billingController.getOverdue` | List overdue billing statements |
| **GET** | `/api/billing/revenue` | Staff | `validateMonth` | `billingController.getMonthlyRevenue` | Get monthly revenue report |
| **GET** | `/api/billing/tenant/:tenantId`| Staff / Self | `validateTenantId` | `billingController.getByTenant` | Get tenant billing history |
| **POST** | `/api/billing/generate-monthly` | Staff | `validateGenerateMonthly` | `billingController.generateMonthly` | **Batch generate monthly statements** |
| **POST** | `/api/billing/apply-penalties` | Staff | `validateApplyPenalties` | `billingController.applyPenalties` | Apply penalties to overdue |
| **GET** | `/api/payments` | Staff | `validateFilters` | `paymentController.getAll` | Filtered payment list |
| **GET** | `/api/payments/or/:orNumber` | Staff | `validateOrNumber` | `paymentController.getByOrNumber` | Verify receipt by OR number |
| **GET** | `/api/payments/tenant/:tenantId`| Staff / Self | `validateTenantId` | `paymentController.getByTenant` | Get tenant payment history |
| **GET** | `/api/payments/collections` | Staff | `validateMonth` | `paymentController.getMonthlyCollections`| Collections by payment method |
| **GET** | `/api/payments/statement/:statementId` | Staff | `validateStatementId` | `paymentController.getByBillingStatement` | Payments for a statement |
| **POST** | `/api/payments` | Staff | `validateProcessPayment` | `paymentController.processPayment` | **Process payment (full payment enforced + unique OR)** |

---

## 4. Error Handling & Status Mapping

Controllers translate business rule violations into standard HTTP status codes:

| Error Condition | Error Message Match | HTTP Status Code |
|-----------------|---------------------|------------------|
| Entity not found | `not found` | `404 Not Found` |
| Bed already occupied / not available | `not available`, `occupied` | `409 Conflict` |
| Partial payment attempted | `Partial payments not allowed` | `400 Bad Request` |
| Unauthorized access to another user's profile | `Cannot view/update other` | `403 Forbidden` |
| Invalid input data / validation failure | Zod `.safeParse()` failure | `400 Bad Request` |
| Unexpected system error | Database / unhandled exception | `500 Internal Server Error` |

---

## 5. Verification Commands

```bash
# Verify route initialization and syntax
node server/test_routes.js
# Output: Routes initialized successfully.

# Verify transaction safety and row-level locking
node server/test_transaction.js
# Output: All Transaction Safety Layer Tests Passed

# Verify JWT authentication and RBAC role gating
node server/test_auth.js
# Output: All Authentication & RBAC Tests Passed
```
