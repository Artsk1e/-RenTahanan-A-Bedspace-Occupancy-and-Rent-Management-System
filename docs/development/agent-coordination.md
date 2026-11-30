# Agent Coordination Rules

This document defines how agents in the RenTahanan AI development team collaborate.

## Agent Roles Summary

| Agent | Type | Primary Responsibility | File Write Access |
|-------|------|------------------------|-------------------|
| `build` | Primary Orchestrator | End-to-end delivery, delegation, verification | All (integration) |
| `architect` | Subagent (Read-Only) | System design, ADRs, implementation plans | `docs/architecture/**`, `docs/adr/**`, `docs/api/**`, `docs/database/**` |
| `frontend-developer` | Subagent | React UI implementation, design-taste-frontend | `client/**`, `docs/development/**` |
| `backend-developer` | Subagent | Express API, business logic, auth | `server/**`, `docs/api/**`, `docs/development/**` |
| `database-engineer` | Subagent | PostgreSQL schema, migrations, queries | `server/schema/**`, `server/migrations/**`, `docs/database/**` |
| `debugger` | Subagent | Bug reproduction, root cause, fixes | All (when assigned by build) |
| `qa-engineer` | Subagent | Test infrastructure, test execution, coverage | `server/tests/**`, `client/tests/**`, test configs, `docs/testing/**` |
| `code-reviewer` | Subagent (Read-Only) | Independent code/security review | `docs/reviews/**` |
| `documenter` | Subagent | Documentation maintenance | `docs/**`, `README.md`, `CHANGELOG.md` |
| `planner` | Subagent (Read-Only) | Project scope, sprint milestones | None (planning only) |
| `ui-reconstruction-specialist` | Subagent | PNG → React reconstruction, visual comparison | `client/**`, `docs/ui-reconstruction/**` |

## Delegation Rules

### Build (Orchestrator) Delegation Matrix

| Task Type | Delegate To | Sequence |
|-----------|-------------|----------|
| System design, ADRs, module boundaries | `architect` | First |
| Database schema, migrations | `database-engineer` | Before backend |
| Express routes, business logic, API | `backend-developer` | After DB |
| React components, UI, client state | `frontend-developer` | After API |
| UI reconstruction from mockups | `ui-reconstruction-specialist` | Parallel with frontend |
| Bug reproduction, root cause | `debugger` | As needed |
| Test creation, execution | `qa-engineer` | After implementation |
| Independent code/security review | `code-reviewer` | Before merge |
| Documentation updates | `documenter` | Continuous |

### Delegation Principles

1. **Delegate when**: Task requires specialized knowledge, involves significant code in a domain, or needs independent verification
2. **Handle directly when**: Quick fixes, integration glue, configuration, simple refactoring, orchestration logic
3. **Never delegate**: Final verification, approval to merge, architectural decisions without `architect` input

## Coordination Workflow

### Standard Feature Flow

```
1. build receives feature request
   ↓
2. build → architect (design + implementation plan)
   ↓
3. architect creates ADR + plan with tasks for specialists
   ↓
4. build reviews plan, approves
   ↓
5. build delegates in parallel where independent:
   - database-engineer (schema/migrations)
   - backend-developer (API implementation)
   - ui-reconstruction-specialist (UI from mockups)
   ↓
6. Specialists complete work, report to build
   ↓
7. build → qa-engineer (verification: tests, lint, build)
   ↓
8. build → code-reviewer (independent review)
   ↓
9. build integrates, verifies, updates PROJECT_JOURNAL.md
   ↓
10. build → documenter (update docs)
```

### Bug Fix Flow

```
1. build receives bug report
   ↓
2. build → debugger (reproduce + root cause)
   ↓
3. debugger reports root cause + fix plan
   ↓
4. build delegates fix to appropriate specialist
   ↓
5. build → qa-engineer (regression test)
   ↓
6. build verifies, updates docs
```

### UI Reconstruction Flow

```
1. build receives mockup reconstruction request
   ↓
2. build → ui-reconstruction-specialist (with mockup paths, target routes)
   ↓
3. ui-reconstruction-specialist:
   - Analyzes mockups
   - Extracts design tokens
   - Maps components
   - Implements pages
   - Runs Playwright visual comparison
   - Iterates until PASS
   ↓
4. ui-reconstruction-specialist reports to build with:
   - Component map
   - Design tokens
   - Comparison report
   - Handoff notes for frontend-developer
   ↓
5. build → frontend-developer (integrate with API, state management)
   ↓
6. build → qa-engineer (E2E tests)
```

## Communication Protocol

### Task Delegation Context (Required)

When delegating, `build` must provide:

```markdown
## Task: [Feature/Bug Name]

### Context
- Business requirement / bug description
- Related ADR / mockup files
- Acceptance criteria

### Deliverables Expected
- Specific files to create/modify
- Tests to write
- Documentation to update

### Dependencies
- Other agents' work this depends on
- Blockers to resolve first

### Skills to Load
- @skill-id relevant to task

### Verification Criteria
- How build will verify completion
```

### Specialist Completion Report (Required)

When completing work, specialists must report:

```markdown
## Completion Report: [Task Name]

### Files Created/Modified
- `path/to/file.js` — Description

### Tests Added
- `path/to/test.js` — Description

### Verification Results
- Tests: X passed, Y failed
- Lint: PASS/FAIL
- Build: PASS/FAIL
- Visual Gates: PASS/FAIL (for UI work)

### Dependencies for Next Agent
- What the next agent needs to know

### Blockers/Issues
- Any unresolved issues
```

## File Ownership & Conflict Prevention

### Write Access Matrix

| Path | Primary Owner | Can Also Write | Read-Only |
|------|---------------|----------------|-----------|
| `server/**` | `backend-developer` | `build`, `debugger` (assigned) | `architect`, `code-reviewer`, `database-engineer`, `qa-engineer` |
| `server/schema/**` | `database-engineer` | `build` | All others |
| `server/migrations/**` | `database-engineer` | `build` | All others |
| `client/**` | `frontend-developer` | `ui-reconstruction-specialist`, `build`, `debugger` (assigned) | `architect`, `code-reviewer`, `qa-engineer` |
| `docs/architecture/**` | `architect` | `build`, `documenter` | All others |
| `docs/adr/**` | `architect` | `build`, `documenter` | All others |
| `docs/api/**` | `backend-developer` | `architect`, `build`, `documenter` | All others |
| `docs/database/**` | `database-engineer` | `build`, `documenter` | All others |
| `docs/development/**` | `documenter` | `build`, `frontend-developer`, `backend-developer` | All others |
| `docs/testing/**` | `qa-engineer` | `build`, `documenter` | All others |
| `docs/ui-reconstruction/**` | `ui-reconstruction-specialist` | `build`, `documenter` | All others |
| `docs/reviews/**` | `code-reviewer` | `build`, `documenter` | All others |
| `docs/automation/**` | `build` | `documenter` | All others |
| `README.md`, `CHANGELOG.md` | `documenter` | `build` | All others |

### Conflict Resolution

1. **Sequential by default** — `database-engineer` → `backend-developer` → `frontend-developer`
2. **Parallel when independent** — UI reconstruction can run parallel to backend
3. **Build integrates** — Only `build` merges conflicting changes
4. **Lock files** — Specialists report when they start/finish editing shared areas

## Agent Capabilities & Limitations

### Read-Only Agents (Never Modify Code)
- `architect` — Design/planning only
- `code-reviewer` — Review only, writes to `docs/reviews/`
- `planner` — Planning only
- `documenter` — Docs only

### Implementation Agents (Can Modify Code)
- `build` — Integration, orchestration glue
- `backend-developer` — `server/**`
- `frontend-developer` — `client/**`
- `database-engineer` — `server/schema/**`, `server/migrations/**`
- `debugger` — Any (when assigned fix by build)
- `qa-engineer` — Test files only
- `ui-reconstruction-specialist` — `client/**`, `docs/ui-reconstruction/**`

### Skill Loading Requirements

| Agent | Required Skills |
|-------|-----------------|
| `architect` | `@api-design`, `@postgresql-conventions`, `@auth-and-authorization`, `@architecture-decision-records` |
| `frontend-developer` | `@design-taste-frontend`, `@frontend-patterns`, `@react-patterns`, `@frontend-a11y`, `@make-interfaces-feel-better`, `@api-design` |
| `backend-developer` | `@backend-patterns`, `@api-design`, `@error-handling`, `@auth-and-authorization`, `@tdd-workflow` |
| `database-engineer` | `@postgresql-conventions`, `@database-migrations`, `@postgres-patterns` |
| `debugger` | `@systematic-debugging`, `@error-handling`, `@backend-patterns`, `@postgres-patterns` |
| `qa-engineer` | `@tdd-workflow`, `@test-driven-development`, `@e2e-testing`, `@ai-regression-testing` |
| `code-reviewer` | `@security-review`, `@code-reviewer`, `@api-design`, `@postgresql-conventions`, `@auth-and-authorization` |
| `documenter` | `@documentation-standards`, `@documentation-lookup`, `@architecture-decision-records`, `@codebase-onboarding` |
| `ui-reconstruction-specialist` | `@design-system`, `@design-taste-frontend`, `@browser-qa`, `@react-patterns`, `@frontend-a11y` |

## Escalation Path

1. **Specialist blocked** → Reports to `build` with blocker details
2. **Build cannot resolve** → Escalates to human (product owner)
3. **Architectural disagreement** → `architect` + `build` + human
4. **Security issue** → `code-reviewer` → `build` → human immediately
5. **Data loss risk** → `debugger` + `database-engineer` → `build` → human immediately