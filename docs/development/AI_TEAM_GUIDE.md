# AI Development Team Guide

This guide explains how to use the RenTahanan AI-assisted development environment.

## Quick Start

### 1. Start a Session
```bash
cd /home/art/Documents/CODE\ PRACTICES/-RenTahanan-A-Bedspace-Occupancy-and-Rent-Management-System
opencode
```

### 2. Default Agent
The **`build`** agent (Lead Orchestrator) starts automatically. It coordinates all work.

### 3. Basic Workflow
```
You → build (orchestrator) → specialist agents → build verifies → done
```

---

## Agent Reference

### Primary Agent
| Agent | Role | When to Use |
|-------|------|-------------|
| `build` | Lead Orchestrator | **Always start here** — understands requirements, delegates, verifies |

### Specialist Agents (Delegated by build)
| Agent | Responsibility | Invoke For |
|-------|----------------|------------|
| `architect` | System design, ADRs, implementation plans | New features, architectural decisions, module boundaries |
| `backend-developer` | Express API, business logic, auth | API endpoints, controllers, routes, middleware |
| `frontend-developer` | React UI, components, state, design-taste-frontend | Pages, components, forms, dashboards, visual quality |
| `database-engineer` | PostgreSQL schema, migrations, queries | Schema changes, migrations, indexes, transactions |
| `debugger` | Bug reproduction, root cause, fixes | Any bug, test failure, unexpected behavior |
| `qa-engineer` | Test infrastructure, execution, coverage | New tests, CI setup, coverage gates, regression tests |
| `code-reviewer` | Independent security/quality review | Before merge, PR review, security audit |
| `documenter` | Documentation maintenance | After any change, README, ADRs, API docs |
| `planner` | Scope, sprint milestones, risk register | Sprint planning, phase planning, risk assessment |
| `ui-reconstruction-specialist` | PNG → React reconstruction, visual comparison | Dashboard mockups, screenshot-to-code workflow |

### Read-Only Agents (Never Modify Code)
- `architect` — Design/planning only
- `code-reviewer` — Review only
- `planner` — Planning only
- `documenter` — Docs only

---

## Common Tasks & Which Agent to Use

| Task | Agent(s) |
|------|----------|
| "Add a new API endpoint for X" | `build` → `architect` (design) → `database-engineer` (if schema) → `backend-developer` |
| "Fix bug in payment processing" | `build` → `debugger` (root cause) → `backend-developer` (fix) → `qa-engineer` (regression) |
| "Implement login page from mockup" | `build` → `ui-reconstruction-specialist` (reconstruct) → `frontend-developer` (integrate) |
| "Create dashboard from PNG screenshots" | `build` → `ui-reconstruction-specialist` (full reconstruction workflow) |
| "Add database migration for new column" | `build` → `database-engineer` |
| "Review PR for security issues" | `build` → `code-reviewer` |
| "Update API documentation" | `build` → `documenter` |
| "Plan next sprint" | `build` → `planner` |
| "Set up test infrastructure" | `build` → `qa-engineer` |

---

## Skills Available

### Project-Local Skills (`.opencode/skills/`)
| Skill | Purpose |
|-------|---------|
| `api-conventions` | REST endpoint conventions, validation, error handling |
| `api-design` | REST API design patterns, RBAC per route |
| `auth-and-authorization` | JWT, RBAC, permissions |
| `backend-patterns` | Express patterns, controllers, middleware |
| `boarding-house-domain` | Domain terminology, business entities |
| `codebase-onboarding` | Architecture map, conventions |
| `database-migrations` | Safe PostgreSQL migration patterns |
| `documentation-lookup` | Current library/framework docs via Context7 |
| `documentation-standards` | Doc structure, required updates |
| `error-handling` | Typed errors, error boundaries, retries |
| `postgres-patterns` | PostgreSQL schema, queries, indexing |
| `postgresql-conventions` | Naming, constraints, transactions |
| `rental-payment-rules` | Rent calculations, OR numbers, penalties |
| `systematic-debugging` | Structured debugging methodology |
| `tdd-workflow` | Test-driven development enforcement |

### Global Skills (Available via `~/.config/opencode/skills/` and `~/.agents/skills/`)
| Skill | Purpose |
|-------|---------|
| `design-taste-frontend` | Professional UI standards (figma.com/x.ai bar) — **Primary for frontend** |
| `design-system` | Generate/audit design systems, extract tokens |
| `browser-qa` | Playwright automation, visual regression, accessibility |
| `frontend-patterns` | React/Next.js patterns, state management |
| `react-patterns` | React 18/19 hooks, server/client components |
| `frontend-a11y` | Accessibility patterns (WCAG 2.1 AA) |
| `make-interfaces-feel-better` | Polish: spacing, typography, motion, hit areas |
| `e2e-testing` | Playwright E2E patterns, Page Object Model |
| `security-review` | OWASP Top 10, auth, input validation |
| `architecture-decision-records` | ADR creation and management |
| `git-workflow` | Branching, commits, PR process |
| `deployment-patterns` | CI/CD, Docker, health checks |
| `verification-loop` | Build, typecheck, lint, test, security, diff review |

### Loading Skills
Agents automatically load relevant skills. To manually invoke:
```
@skill-name
```
Example: `@design-taste-frontend` for visual quality work.

---

## UI Reconstruction Workflow

### For Dashboard Mockups (PNG → React)

1. **Start with build**:
   > "Reconstruct the caretaker dashboard from `docs/caretaker screen.png`"

2. **build delegates to `ui-reconstruction-specialist`** which:
   - Analyzes PNG → extracts design tokens (colors, typography, spacing)
   - Identifies components → creates component map
   - Implements React components in `client/src/`
   - Runs Playwright at 1440, 1024, 768, 390 breakpoints
   - Compares screenshots with original mockup
   - Iterates until visual match (SSIM ≥ 0.90)

3. **Deliverables**:
   - `docs/ui-reconstruction/design-tokens.json`
   - `docs/ui-reconstruction/component-map.md`
   - `docs/ui-reconstruction/comparison-report.md`
   - Reconstructed components in `client/src/components/` and pages in `client/src/pages/`

4. **Handoff to `frontend-developer`** for API integration and state management

### Mockups Available
| Mockup | Target Route |
|--------|--------------|
| `log-in screen.png` | `/login` |
| `role selection.png` | `/role-selection` |
| `caretaker screen.png` | `/caretaker/*` |
| `owner screen.png` | `/owner/*` |
| `tenant screen.png` | `/tenant/*` |
| `tenant dashboard.png` | `/tenant/*` |
| `tenant registration.png` | `/register` |
| `caretaker OR entry.png` | `/caretaker/payments/entry` |
| `tenant billing history.png` | `/tenant/billing` |
| `digital receipt.png` | `/tenant/receipts/:id` |
| `bedspace dashboard.png` | `/caretaker/rooms` |
| `assign tenant to vacant bed.png` | Contract creation flow |
| `forgot password.png` | `/forgot-password` |

---

## Documentation Structure

```
docs/
├── adr/                    # Architecture Decision Records
├── api/                    # API endpoint documentation
├── architecture/           # System architecture, AI team docs
├── database/               # Schema, migrations, ERD
├── development/            # Guides: setup, backend, frontend, testing, conventions, agent-coordination, engineering-standards
├── requirements/           # Business rules, user stories, open questions
├── testing/                # Test strategy, infrastructure, critical cases
├── ui-reconstruction/      # Design tokens, component maps, comparison reports
├── automation/             # PROJECT_JOURNAL.md (milestone log)
└── diagrams/               # Architecture diagrams, ERD, DFD
```

---

## Verification Loop

Before declaring work complete, `build` runs:

```bash
# Backend
npm test --prefix server              # Tests
npm run lint --prefix server          # Lint (if configured)

# Frontend (when implemented)
npm test --prefix client              # Unit/integration
npm run lint --prefix client          # Lint
npm run build --prefix client         # Production build
npm run test:e2e --prefix client      # Playwright E2E

# Visual quality (frontend)
# design-taste-frontend gate at 1440, 1024, 768, 390
```

---

## Extending for Future Projects

### To Reuse This Setup:
1. Copy `.opencode/` folder to new project
2. Copy `docs/development/` (agent-coordination.md, engineering-standards.md, AI_TEAM_GUIDE.md)
3. Copy `docs/adr/README.md`, `docs/testing/README.md`, `docs/requirements/README.md`, `docs/ui-reconstruction/README.md`
4. Update project-specific docs:
   - `docs/architecture/overview.md`
   - `docs/database/schema.md`
   - `docs/api/index.md`
   - `AGENTS.md`
5. Adjust agent models in `.opencode/opencode.json` for available providers

### Adding New Agents:
1. Create `.opencode/agents/new-agent.md` with frontmatter
2. Add to `.opencode/opencode.json` agents section
3. Define permissions, model, description
4. Document in `docs/development/agent-coordination.md`

### Adding New Skills:
1. Create `.opencode/skills/new-skill/SKILL.md`
2. Follow skill format (name, description, workflow, examples)
3. Reference in relevant agent instructions

---

## Key Principles

1. **Inspect before modifying** — Always audit existing work first
2. **Preserve useful configurations** — Don't delete working agents/skills
3. **Delegate appropriately** — Use specialists for domain work
4. **Verify before done** — Run verification loop
5. **Document decisions** — ADRs for architecture, journals for milestones
6. **Respect boundaries** — Read-only agents don't write code
7. **Small, complete changes** — One PR per feature, all tests passing

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Agent not found | Check `.opencode/opencode.json` agents section |
| Skill not loading | Check `.opencode/opencode.json` skills paths |
| Model not available | Use `freellmapi/auto` or check FreeLLMAPI models |
| Permission denied | Check agent permissions in opencode.json |
| Frontend not found | `client/` folder doesn't exist yet — create via `npm create vite@latest client` |
| Tests failing | Run `npm test` to see output, delegate to `qa-engineer` or `debugger` |

---

*This guide is maintained by `documenter` agent. Update via `build` delegation.*