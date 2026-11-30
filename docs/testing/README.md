# Testing Documentation

This directory contains testing documentation for the RenTahanan Boarding House Management System.

## Test Strategy

### Test Pyramid

```
         E2E Tests (Playwright)
        /                        \
   Integration Tests (Supertest)
  /                                \
Unit Tests (Jest/Vitest) ← Foundation
```

### Coverage Targets

| Layer | Statements | Branches | Functions | Lines |
|-------|------------|----------|-----------|-------|
| Backend | ≥80% | ≥80% | ≥80% | ≥80% |
| Frontend | ≥70% | ≥70% | ≥70% | ≥70% |

## Test Infrastructure (To Be Created)

### Backend (`server/`)
```json
{
  "devDependencies": {
    "jest": "^29.x",
    "supertest": "^6.x",
    "@types/jest": "^29.x",
    "@types/supertest": "^6.x",
    "pg-mem": "^2.x"
  },
  "scripts": {
    "test": "jest --detectOpenHandles --forceExit",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage"
  }
}
```

```javascript
// jest.config.js
module.exports = {
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/tests/setup/db.js'],
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: [
    'controllers/**/*.js',
    'routes/**/*.js',
    'middleware/**/*.js',
    'services/**/*.js'
  ],
  coverageThreshold: {
    global: { statements: 80, branches: 80, functions: 80, lines: 80 }
  },
  forceExit: true,
  detectOpenHandles: true
};
```

### Frontend (`client/`) — When Implemented
```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    coverage: { threshold: { global: 70 } }
  }
});
```

```typescript
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  retries: 2,
  workers: 2,
  reporter: [['html', { outputFolder: 'test-results' }]],
  use: { baseURL: 'http://localhost:3000', trace: 'on-first-retry' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 5'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 12'] } }
  ],
  webServer: { command: 'npm run dev', port: 3000, reuseExistingServer: !process.env.CI }
});
```

## Critical Test Cases

| Rule | Test Type | Scenario |
|------|-----------|----------|
| One bed per tenant | Integration | Second active contract for tenant → 400 |
| No double-booking | Integration | Contract on OCCUPIED bed → 400; concurrent requests → 1 succeeds |
| Unique OR numbers | Integration | Duplicate OR → 400 |
| No partial payments | Integration | `amount_paid < amount_due` → UNPAID; `>=` → PAID |
| Transaction rollback | Integration | Error mid-transaction → bed VACANT, no orphan rows |
| RBAC enforcement | Integration | Each protected route: 401 (no token), 403 (wrong role), 200 (correct role) |
| Auth flow | E2E | Login → JWT stored → API calls work → logout → 401 |
| Contract lifecycle | E2E | Create room → create beds → create tenant → create contract → generate billing → log payment → verify all states |

## Commands

```bash
# Backend
npm test --prefix server              # Full suite
npm run test:watch --prefix server    # Watch mode
npm run test:coverage --prefix server # Coverage report

# Frontend (when implemented)
npm test --prefix client              # Unit/integration
npm run test:e2e --prefix client      # Playwright E2E

# Combined
npm test                              # Run both (via root package.json)
```

## Reporting Format

```markdown
## Test Run Summary — YYYY-MM-DD HH:MM

### Backend
- Suites: X
- Tests: Y passed, Z failed
- Coverage: Statements XX%, Branches XX%, Functions XX%, Lines XX%
- Duration: N.Ns

### Frontend
- Suites: X
- Tests: Y passed, Z failed
- Coverage: XX%

### E2E
- Tests: X passed, Y failed, Z skipped
- Duration: N.Ns
- Artifacts: screenshots/, videos/, traces/

### Flaky Tests
- test-name: Failed N/M runs

### Action Items
- [ ] Fix failing test: ...
- [ ] Investigate flaky: ...
```

## Regression Testing

- Every bug fix must include a regression test
- Regression tests tagged with `@regression` and linked to issue number
- Run full regression suite before each release