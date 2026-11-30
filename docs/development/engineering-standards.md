# Engineering Standards

This document establishes reusable engineering standards for the RenTahanan Boarding House Management System, adapted to the actual project stack.

## Stack Summary (Actual)

| Layer | Technology | Version |
|-------|------------|---------|
| Runtime | Node.js | 20+ (ES Modules) |
| Backend | Express.js | 5.x |
| Database | PostgreSQL | 15+ |
| Frontend | React + TypeScript + Vite | 18 / 5.x / 5.x (planned) |
| Styling | Tailwind CSS | 3.x (planned) |
| Auth | JWT (jsonwebtoken) + bcryptjs | 9.x / 3.x |
| Validation | Zod | 3.x |
| Testing | Jest + Supertest (backend), Vitest + Playwright (frontend, planned) | - |

---

## 1. Code Readability

### Naming Conventions

| Construct | Convention | Example |
|-----------|------------|---------|
| Variables/Functions | camelCase | `getTenantById`, `monthlyRate` |
| Classes/Components | PascalCase | `TenantCard`, `PaymentController` |
| Constants | UPPER_SNAKE_CASE | `MAX_BEDS_PER_ROOM`, `JWT_EXPIRY` |
| Files (JS/TS) | kebab-case | `tenant-controller.js`, `useAuth.ts` |
| Database Tables | snake_case | `billing_statements`, `activity_logs` |
| Database Columns | snake_case | `tenant_id`, `created_at` |
| Enums (DB) | snake_case | `user_role`, `bed_status` |

### Function Design
- **Single responsibility** — One function, one purpose
- **Max 50 lines** — Split if longer
- **Max 4 nesting levels** — Extract to helper functions
- **Pure functions preferred** — No side effects, easy to test
- **Early returns** — Reduce nesting

### Comments
- **JSDoc** on all exported functions, classes, components
- **Inline comments** only for "why" not "what"
- **No TODO/FIXME** without issue reference (`TODO(#123): ...`)
- **No commented-out code** — Use git history

---

## 2. Maintainability

### File Organization

```
server/
├── config/           # DB pool, env validation
├── controllers/      # One per resource (thin, delegate to services)
├── middleware/       # Auth, validation, error handling
├── routes/           # One per resource, mounted in server.js
├── schemas/          # Zod validation schemas (shared with frontend)
├── services/         # Business logic (optional, for complex operations)
├── utils/            # Pure helper functions
├── tests/            # Test files mirroring src structure
└── server.js         # App entry point

client/ (planned)
├── src/
│   ├── components/   # Reusable UI components
│   ├── pages/        # Route-level page components
│   ├── hooks/        # Custom React hooks
│   ├── context/      # React Context providers
│   ├── services/     # API client, utilities
│   ├── types/        # TypeScript types (mirror backend schemas)
│   ├── styles/       # Global styles, Tailwind config
│   └── main.tsx      # App entry point
├── tests/            # Component + E2E tests
└── index.html
```

### Module Boundaries
- **Controllers** → Handle HTTP only, delegate to services
- **Services** → Contain business logic, no HTTP concerns
- **Routes** → Define endpoints, apply middleware, mount controllers
- **Middleware** → Cross-cutting concerns (auth, validation, errors)
- **Database queries** → Only in services or dedicated query files
- **No direct DB access in controllers**

---

## 3. Type Safety

### Backend (JavaScript with JSDoc)
```javascript
/**
 * @typedef {Object} Contract
 * @property {number} contract_id
 * @property {number} tenant_id
 * @property {number} bed_id
 * @property {string} start_date - ISO date
 * @property {string} end_date - ISO date
 * @property {string} monthly_rate - Decimal string
 * @property {string} advance_rent_paid - Decimal string
 * @property {string} deposit_paid - Decimal string
 * @property {'ACTIVE'|'COMPLETED'|'TERMINATED'} status
 */

/**
 * @param {Object} params
 * @param {number} params.tenant_id
 * @param {number} params.bed_id
 * @returns {Promise<Contract>}
 */
async function createContract({ tenant_id, bed_id }) { ... }
```

### Frontend (TypeScript)
- **Strict mode** enabled
- **No `any`** without justification comment
- **Shared types** from `server/schemas/` → `client/src/types/`
- **Zod schemas** as single source of truth for validation

---

## 4. Component Architecture (Frontend)

### Component Types

| Type | Purpose | Example |
|------|---------|---------|
| **Primitive** | Single HTML element wrapper | `Button`, `Input`, `Card` |
| **Composite** | Combines primitives | `TenantCard`, `BedGrid` |
| **Page** | Route-level, composes composites | `TenantDashboard`, `ContractForm` |
| **Layout** | Page structure | `MainLayout`, `AuthLayout` |

### Component Rules
- **Props interface** exported for each component
- **Default props** for optional values
- **Forward refs** for primitive components
- **Memoization** for expensive renders (`React.memo`, `useMemo`, `useCallback`)
- **Accessibility** built-in (ARIA, keyboard nav, focus management)

### State Management
- **Local state** → `useState`, `useReducer` (default)
- **Shared state** → React Context + `useReducer` (auth, tenant data)
- **Server state** → TanStack Query or fetch wrapper with caching
- **No global state library** unless justified

---

## 5. Separation of Concerns

### Backend Layering
```
HTTP Request
    ↓
Routes (endpoint definition, middleware)
    ↓
Controllers (HTTP handling, response formatting)
    ↓
Services (business logic, transactions)
    ↓
Database (queries, migrations)
```

### Cross-Cutting Concerns
| Concern | Location |
|---------|----------|
| Authentication | `middleware/auth.js` |
| Validation | `middleware/validate.js` + Zod schemas |
| Error Handling | `middleware/errorHandler.js` |
| Logging | `utils/logger.js` (structured) |
| Audit Trail | `services/activityLogService.js` |

---

## 6. Database Integrity

### Constraints (Enforced at DB Level)
- **Primary Keys** on all tables
- **Foreign Keys** with appropriate `ON DELETE` actions
- **Unique Constraints** on business keys (username, bed_code, or_number)
- **Check Constraints** for value ranges (positive amounts, valid dates)
- **NOT NULL** on required columns
- **ENUMs** for fixed value sets (roles, statuses)

### Transaction Patterns
```javascript
// Standard transaction wrapper
async function withTransaction(client, callback) {
  await client.query('BEGIN');
  try {
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  }
}

// Bed assignment (prevents double-booking)
async function assignBed(client, bedId, contractData) {
  const bed = await client.query(
    'SELECT * FROM beds WHERE bed_id = $1 FOR UPDATE', [bedId]
  );
  if (bed.rows[0].status !== 'VACANT') {
    throw new Error('Bed not vacant');
  }
  // ... create contract, update bed status
}
```

### Migrations
- **Versioned files**: `NNN_description.sql`
- **Reversible**: Document rollback in `NNN_description.down.sql` or comments
- **Idempotent**: Use `IF NOT EXISTS`, `IF EXISTS`
- **Tested**: Run on dev DB before production

---

## 7. API Design

### REST Conventions
- **Resources**: Plural nouns (`/api/rooms`, `/api/beds`)
- **Actions**: HTTP verbs (GET, POST, PUT, DELETE)
- **Non-REST actions**: `:id/action` (e.g., `/contracts/:id/terminate`)
- **Status codes**: 200 (OK), 201 (Created), 204 (No Content), 400 (Validation), 401 (Auth), 403 (Forbidden), 404 (Not Found), 409 (Conflict), 500 (Server Error)

### Request/Response Format
```json
// Success (single)
{ "message": "Contract created", "data": { ... } }

// Success (collection)
[ { ... }, { ... } ]

// Error
{ "error": "Human-readable message", "details": {} }
```

### Data Formats
- **Money**: Strings (`"5000.00"`) — never JSON numbers
- **Dates**: ISO 8601 (`"2026-01-15"`, `"2026-01-15T10:30:00Z"`)
- **IDs**: Integers (JavaScript safe integers)

### Validation
- **Zod schemas** in `server/schemas/<resource>.js`
- **Shared with frontend** via `client/src/types/`
- **Validate all**: body, query, params

---

## 8. Error Handling

### Backend
```javascript
// Custom error classes
class AppError extends Error {
  constructor(message, statusCode, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

class ValidationError extends AppError { ... }
class NotFoundError extends AppError { ... }
class ForbiddenError extends AppError { ... }

// Centralized error middleware
app.use((err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      details: err.details
    });
  }
  // Log unexpected errors
  logger.error(err);
  res.status(500).json({ error: 'Internal Server Error' });
});
```

### Frontend
- **Error boundaries** for component trees
- **Toast notifications** for user-facing errors
- **Retry logic** for network errors
- **Graceful degradation** for non-critical features

---

## 9. Security

### Authentication
- **JWT** in `Authorization: Bearer <token>` header
- **HttpOnly cookies** for token storage (preferred) or localStorage with XSS mitigation
- **Token expiry**: 24 hours, no refresh (re-login)
- **bcrypt** for password hashing (cost factor 12)

### Authorization
- **RBAC middleware** on every protected route
- **Role hierarchy**: OWNER > CARETAKER > TENANT
- **Resource-level checks** where needed (tenant can only see own data)

### Input Validation
- **Zod schemas** on all endpoints
- **Parameterized queries only** — no string interpolation
- **Sanitize output** — prevent XSS

### Headers (Helmet or manual)
- `Content-Security-Policy`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`

### Rate Limiting
- Auth endpoints: 10 req/min (login), 5 req/min (register)
- General API: 100 req/min per user

### Secrets
- **Never commit** `.env` files
- **Environment variables** for all secrets
- **Rotate** JWT secret periodically

---

## 10. Testing

### Test Structure
```
tests/
├── unit/           # Pure functions, utilities
├── integration/    # API endpoints, database
├── e2e/            # Critical user journeys (Playwright)
└── setup/          # Test database, helpers
```

### Test Naming
```javascript
// Unit: describe function, test behavior
describe('calculateBalance', () => {
  test('returns zero for new tenant', () => { ... });
  test('sums unpaid billing statements', () => { ... });
});

// Integration: describe endpoint, test scenarios
describe('POST /api/contracts', () => {
  test('creates contract and assigns bed', async () => { ... });
  test('rejects when bed is occupied', async () => { ... });
  test('rejects when tenant has active contract', async () => { ... });
});
```

### TDD Workflow
1. **Write failing test** for new feature/bug
2. **Run test** — confirm it fails
3. **Implement minimum** to pass
4. **Run test** — confirm it passes
5. **Refactor** — improve code, keep tests green
6. **Repeat**

### Coverage Gates
- Backend: ≥80% statements, branches, functions, lines
- Frontend: ≥70% statements, branches, functions, lines

---

## 11. Documentation

### Required Updates
| Change | Docs to Update |
|--------|----------------|
| New API endpoint | `docs/api/endpoints/<resource>.md`, `docs/api/types.md` |
| Schema change | `docs/database/schema.md`, `docs/database/migrations.md` |
| New ADR | `docs/adr/NNN-title.md`, `docs/architecture/overview.md` |
| New feature | `README.md`, `CHANGELOG.md`, relevant guide |
| Bug fix (business logic) | `docs/requirements/business-rules.md`, `CHANGELOG.md` |
| Convention change | `docs/development/conventions.md` |

### Documentation Standards
- **Markdown** with consistent formatting
- **Code examples** for all APIs
- **Cross-references** between related docs
- **Versioned** with code (in same repo)

---

## 12. Git Practices

### Branching
- `main` — Production-ready, protected
- `feature/<short-name>` — Feature branches
- `fix/<issue-number>` — Bug fixes
- `refactor/<area>` — Refactoring

### Commits
- **Conventional Commits**: `type(scope): description`
- **Types**: feat, fix, docs, style, refactor, test, chore
- **Scope**: component/module name
- **Max 72 chars** subject line

### PR Process
1. Small, focused PRs (< 400 lines changed)
2. Self-review before requesting review
3. CI passes (tests, lint, build)
4. At least one approval (code-reviewer or peer)
5. Squash and merge
6. Delete branch

---

## 13. Performance

### Backend
- **Connection pool**: `max: 20` for production
- **Prepared statements**: Parameterized queries (pg does this)
- **Indexes**: On all FK columns, filtered columns, sort columns
- **Pagination**: Required on all list endpoints (default 20, max 100)
- **N+1 prevention**: JOINs or batch loading

### Frontend
- **Code splitting**: Route-level lazy loading
- **Memoization**: `React.memo`, `useMemo`, `useCallback`
- **Bundle analysis**: Regular checks
- **Image optimization**: WebP, responsive images

---

## 14. Accessibility (WCAG 2.1 AA)

### Required
- Semantic HTML
- ARIA labels on interactive elements
- Focus management (visible focus styles, logical tab order)
- Color contrast ≥ 4.5:1 (text), ≥ 3:1 (UI)
- Touch targets ≥ 44x44px
- Keyboard navigation for all interactive elements
- Screen reader support (alt text, landmarks, live regions)

### Testing
- `axe-core` in component tests
- Manual keyboard testing
- Screen reader testing (NVDA/VoiceOver)

---

## 15. Monitoring & Observability

### Logging
- **Structured JSON logs** (request ID, user ID, timestamp, level)
- **Levels**: error, warn, info, debug
- **No sensitive data** in logs (passwords, tokens, OR numbers)

### Health Checks
- `/health` endpoint: DB connectivity, uptime, version

### Error Tracking
- Centralized error logging with context
- Alert on 5xx spikes

---

*These standards are living documents. Update via PR with `build` + `documenter` approval.*