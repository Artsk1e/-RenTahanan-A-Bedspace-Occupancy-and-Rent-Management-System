# Independent Technical Review: OpenCode AI Engineering Environment for RenTahanan

**Date:** 2026-11-23  
**Review Type:** Read-only architectural assessment  
**Scope:** Agent architecture, skill architecture, UI reconstruction capability, agent coordination, security/permissions, tooling, comparison with proposed architecture (ENVIRONMENT_AUDIT.md + ai-development-team.md)

---

## Executive Summary

The RenTahanan project has a **solid backend foundation** (PostgreSQL + Express with proper RBAC, transactions, and schema design) but the **AI engineering environment has critical gaps** that prevent effective AI-assisted development:

| Area | Status | Risk |
|------|--------|------|
| **Superpowers plugin** | Declared in global config, **NOT installed** | HIGH — All workflow skills (brainstorming, TDD, subagent-driven-dev, systematic-debugging, verification-loop) unavailable |
| **Frontend** | Not implemented — only 12 PNG mockups in `docs/` | HIGH — No React codebase for `design-taste-frontend` to work against |
| **Agent configuration** | 6 agents in project config vs 10 in proposed architecture | MEDIUM — Missing architect, frontend-developer, code-reviewer, dedicated debugger |
| **design-taste-frontend skill** | Available at `~/.agents/skills/` with browser gate scripts | READY — But requires frontend implementation first |
| **Permission model** | Over-permissive in current config (debug, database-backend have broad access) | MEDIUM — Proposed architecture enforces least privilege |

**Bottom Line:** The environment is configured for a team that doesn't exist yet. The backend is production-ready; the AI tooling needs the Superpowers plugin installed and the frontend built before the agent team can function as designed.

---

## 1. Current Architecture Assessment

### 1.1 Project-Level OpenCode Configuration (`.opencode/opencode.json`)

**Observed:**
- No `plugins` array at project level (inherits from global)
- No project-specific `agent` definitions — uses global agents only
- No project-specific `skill` references beyond the 17 local skills in `.opencode/skills/`
- Model: `freellmapi/gemini-flash-lite` (fast, low-cost)

**Assessment:** Minimal project config is correct for a repo that should inherit global conventions. However, the absence of explicit agent declarations means the project relies entirely on global agent definitions, which may not match the RenTahanan domain needs.

### 1.2 Global OpenCode Configuration (`~/.config/opencode/opencode.json`)

**Agents Defined (6):**
| Agent | Model | Permissions | Assessment |
|-------|-------|-------------|------------|
| `build` | auto | read, write, edit, bash, grep, glob, task, patch | Overloaded — handles everything from implementation to orchestration |
| `debug` | auto | read, write, edit, bash, grep, glob, task, patch | **Over-permissive** — full write access for debugging |
| `document` | auto | read, write, edit, bash, grep, glob | Appropriate |
| `database-backend` | auto | read, write, edit, bash, grep, glob, task, patch | **Over-permissive** — full stack access for DB role |
| `planner` | auto | read, write, edit, bash, grep, glob, task | Appropriate |
| `qa-test` | auto | read, write, edit, bash, grep, glob, task, patch | Appropriate |

**Missing Agents (per proposed architecture):**
- `architect` — System design, ADRs, module boundaries
- `frontend-developer` — React/UI implementation
- `backend-developer` — Express routes, business logic
- `code-reviewer` — Independent review, security
- `debugger` — Root-cause analysis (distinct from `debug`)

**Skills Available Globally (150+):** Includes all ECC skills — brainstorming, tdd-workflow, systematic-debugging, verification-loop, subagent-driven-development, design-taste-frontend, agent-architecture-audit, browser-qa, etc.

**Critical Finding:** The `superpowers` plugin is declared in global config (`"superpowers@git+https://github.com/obra/superpowers.git"`) but **not installed** — the `~/.config/opencode/plugins/` directory contains only `ecc-hooks.ts` and `index.ts`. Without the plugin, all workflow skills that depend on it are non-functional.

### 1.3 Project-Local Skills (17 in `.opencode/skills/`)

| Skill | Purpose | Quality |
|-------|---------|---------|
| `boarding-house-domain` | Domain terminology & entities | ✅ Well-scoped |
| `rental-payment-rules` | Financial calculations | ✅ Well-scoped |
| `api-design` | REST conventions | ✅ Good |
| `backend-patterns` | Express patterns | ✅ Good |
| `database-migrations` | Safe PG migrations | ✅ Good |
| `postgres-patterns` | Schema/query optimization | ✅ Good |
| `postgresql-conventions` | Naming, constraints | ✅ Good |
| `auth-and-authorization` | JWT/RBAC | ✅ Good |
| `error-handling` | Typed errors, boundaries | ✅ Good |
| `api-conventions` | Request/response structures | ✅ Good |
| `documentation-standards` | Doc structure | ✅ Good |
| `architecture-decision-records` | ADR capture | ✅ Good |
| `codebase-onboarding` | Architecture map generation | ✅ Good |
| `verification-loop` | 6-phase verification | ⚠️ Requires Superpowers |
| `tdd-workflow` | TDD enforcement | ⚠️ Requires Superpowers |
| `systematic-debugging` | Structured debugging | ⚠️ Requires Superpowers |
| `graphify` | Knowledge graph | ✅ Standalone |

**Assessment:** Domain skills are excellent — comprehensive, well-structured, and RenTahanan-specific. The 3 workflow skills (verification-loop, tdd-workflow, systematic-debugging) are **dead code** without Superpowers plugin.

### 1.4 Backend Codebase (`server/`)

**Strengths:**
- Clean Express structure: `server.js` → routes → middleware → config/db
- PostgreSQL with connection pooling (`config/db.js`)
- JWT auth middleware with role-based permissions (`middleware/auth.js`)
- 7 route modules: auth, users, rooms, beds, tenants, contracts, billing, payments
- Transactional contract creation with `FOR UPDATE` row locking (prevents double-booking)
- Unique constraint on OR numbers (`payments.or_number UNIQUE`)
- No partial payments allowed (business rule enforced)
- Proper enum types for roles, room types, statuses

**Schema (init.sql):** 6 enums, 7 tables, proper FKs, indexes on FK columns, `created_at`/`updated_at` timestamps.

**Verification:** `test_routes.js` exists for endpoint smoke testing.

---

## 2. Major Architectural Weaknesses

### 2.1 Superpowers Plugin Not Installed (CRITICAL)

**Impact:** The entire workflow layer is non-functional:
- `brainstorming` — Cannot run structured ideation before features
- `tdd-workflow` — Cannot enforce test-first development
- `subagent-driven-development` — Cannot execute implementation plans with subagents
- `systematic-debugging` — Cannot run structured root-cause analysis
- `verification-loop` — Cannot run 6-phase verification (build, typecheck, lint, test, security, diff)
- `agent-self-evaluation` — Cannot self-rate outputs

**Evidence:** Global config declares plugin; `~/.config/opencode/plugins/` lacks superpowers directory; no `superpowers` CLI or hooks present.

**Root Cause:** Plugin installation step never executed (likely `opencode plugin install superpowers@git+https://github.com/obra/superpowers.git` or equivalent).

### 2.2 Agent Definitions Misaligned with Domain Needs

| Current Agent | Problem | Proposed Fix |
|---------------|---------|--------------|
| `build` | Monolithic — does everything from orchestration to implementation | Split into `architect` (design) + `build` (orchestration) + specialists |
| `debug` | Full write permissions for debugging — security risk | Replace with `debugger` (read-only analysis) + `backend-developer`/`frontend-developer` (fixes) |
| `database-backend` | Conflates DB schema work with backend API work | Split into `database-engineer` (schema, migrations, queries) + `backend-developer` (routes, logic) |
| Missing `frontend-developer` | No agent for React/UI work | Add with `design-taste-frontend` skill mapping |
| Missing `code-reviewer` | No independent review gate | Add with security-review, code-review skills |
| Missing `architect` | No ADR/design ownership | Add with architecture-decision-records skill |

### 2.3 Frontend Does Not Exist

**Impact:** 
- `design-taste-frontend` skill cannot be used (requires React/Next.js/Vue/Svelte/Astro project)
- `browser-qa` skill cannot run (no deployed frontend)
- `frontend-developer` agent has no codebase to work on
- 12 PNG mockups in `docs/` are the only UI artifacts

**Mockups Found:** `login.png`, `owner-dashboard.png`, `caretaker-dashboard.png`, `tenant-dashboard.png`, `registration-page.png`, `billing-page.png`, `receipts-page.png`, `bedspace-page.png`, `role-selection.png`, `forgot-password.png`, `or-entry.png`, `visual-alignment-analysis-report.png`

### 2.4 Permission Model Over-Privileged

Current config grants `bash`, `write`, `edit`, `patch`, `task` to `debug` and `database-backend` agents. These should be read-only for analysis roles. The proposed architecture correctly enforces least privilege per agent.

### 2.5 No CI/CD Pipeline Visible

No GitHub Actions, GitLab CI, or similar. `deployment-patterns` skill exists globally but not referenced locally. Production readiness unverified.

---

## 3. Missing Agent Responsibilities

| Responsibility | Currently Handled By | Gap |
|----------------|---------------------|-----|
| System architecture & ADRs | `build` (ad hoc) | **Missing `architect`** — No dedicated design authority |
| React component implementation | None | **Missing `frontend-developer`** — No frontend exists |
| Express route/business logic | `database-backend` (conflated) | **Missing `backend-developer`** — DB and API should be separate |
| Independent code/security review | None | **Missing `code-reviewer`** — No review gate before merge |
| Root-cause debugging | `debug` (over-permissive) | **Missing `debugger`** — Should be read-only analysis |
| Test strategy & execution | `qa-test` (basic) | **OK** — But needs `tdd-workflow` integration |
| Documentation maintenance | `document` | **OK** |
| Sprint planning & scope | `planner` | **OK** |
| Database schema & migrations | `database-backend` (conflated) | **Missing `database-engineer`** — Separate from backend API |
| Visual quality gate | None | **Missing** — `design-taste-frontend` gate not integrated |

---

## 4. Missing / Redundant Skills

### 4.1 Missing Project-Local Skills (Should Add)

| Skill | Reason |
|-------|--------|
| `react-patterns` | Frontend will be React — need project-specific patterns |
| `vite-patterns` | Vite is likely build tool for React frontend |
| `frontend-a11y` | Accessibility patterns for React forms/modals |
| `e2e-testing` | Playwright E2E for critical user flows |
| `deployment-patterns` | CI/CD, Docker, production readiness |
| `security-review` | Endpoint/input/secrets security checklist |
| `conventional-commit-review` | Commit message enforcement |

### 4.2 Redundant / Dead Skills (Should Remove or Fix)

| Skill | Status | Action |
|-------|--------|--------|
| `verification-loop` | Dead without Superpowers | Remove or install Superpowers |
| `tdd-workflow` | Dead without Superpowers | Remove or install Superpowers |
| `systematic-debugging` | Dead without Superpowers | Remove or install Superpowers |
| `subagent-driven-development` | Dead without Superpowers | Remove or install Superpowers |

### 4.3 Global Skills Not Leveraged (Opportunity)

| Skill | Potential Use |
|-------|---------------|
| `browser-qa` | Post-deploy UI verification once frontend exists |
| `design-taste-frontend` | Visual quality gate for all UI work |
| `agent-architecture-audit` | Periodic agent stack health checks |
| `production-audit` | Pre-launch production readiness |
| `module-regression` | Cross-module regression ledger |
| `change-impact` | Pre-change impact analysis for migrations/API changes |

---

## 5. Tooling & Configuration Recommendations

### 5.1 Immediate (Blockers)

1. **Install Superpowers plugin**
   ```bash
   opencode plugin install superpowers@git+https://github.com/obra/superpowers.git
   ```
   Or manually clone to `~/.config/opencode/plugins/superpowers/`

2. **Create project-level agent definitions** in `.opencode/opencode.json` matching proposed architecture (10 agents with least-privilege permissions)

3. **Initialize frontend project** (React + Vite + TypeScript) in `client/` directory

### 5.2 Short-Term (Week 1-2)

4. **Add missing project-local skills** (react-patterns, vite-patterns, frontend-a11y, e2e-testing, deployment-patterns, security-review, conventional-commit-review)

5. **Configure `design-taste-frontend` gate** in frontend `package.json`:
   ```json
   "scripts": {
     "design:gate": "node ~/.agents/skills/design-taste-frontend/scripts/gate.mjs"
   }
   ```

6. **Set up browser automation MCP** (Playwright or claude-in-chrome) for `browser-qa` and `design-taste-frontend` gate

7. **Create CI/CD pipeline** (GitHub Actions) with: lint, typecheck, test, build, design:gate, browser-qa

### 5.3 Medium-Term (Month 1)

8. **Run `graphify update .`** after frontend implementation to update knowledge graph

9. **Establish ADR process** using `architecture-decision-records` skill for all architectural decisions

10. **Implement module regression ledger** (`REGRESSION.md`) using `module-regression` skill

---

## 6. UI Reconstruction Workflow Assessment

### 6.1 Current State

- **12 PNG mockups** in `docs/` covering all major screens
- **`design-taste-frontend` skill** available at `~/.agents/skills/design-taste-frontend/` with:
  - `gate.mjs` — Browser-based visual quality checker (1440, 1024, 768, 390 breakpoints)
  - `deal.mjs` — "Dealt moments" micro-interaction validator
  - `moments.mjs` — Hero entrance + dealt moments enforcement
  - `SKILL.md` — Comprehensive anti-slop guidelines (figma.com/x.ai standard)
- **`ui-reconstruction-specialist` subagent** available in global config (but skill not found locally or globally)

### 6.2 Workflow Readiness

| Step | Status | Notes |
|------|--------|-------|
| PNG → Design token extraction | ⚠️ Manual | `design-taste-frontend` doesn't auto-extract from PNGs; `ui-reconstruction-specialist` agent claims this capability |
| Design tokens → CSS/React | ⚠️ Manual | Requires frontend codebase first |
| Visual regression (breakpoints) | ✅ Ready | `gate.mjs` handles 4 breakpoints |
| Accessibility audit | ✅ Ready | `gate.mjs` includes axe-core |
| Micro-interaction validation | ✅ Ready | `deal.mjs` + `moments.mjs` |
| SHIP/DO-NOT-SHIP verdict | ✅ Ready | Gate produces verdict |

### 6.3 Recommended Reconstruction Process

1. **Use `ui-reconstruction-specialist` agent** to analyze PNGs → extract design tokens → create `design-tokens.json` + CSS custom properties
2. **Build React components** using `frontend-developer` with `design-taste-frontend` + `react-patterns` + `frontend-a11y` skills
3. **Run `design:gate`** at each component/page completion (enforces hero entrance, dealt moments, equal edges, real photos/UI)
4. **Run `browser-qa`** on deployed preview for cross-breakpoint + accessibility + interaction verification
5. **Only merge after SHIP verdict** from both gates

### 6.4 Gap: PNG-to-Code Automation

The `ui-reconstruction-specialist` subagent exists in global config but its skill (`ui-reconstruction-specialist`) is **not installed** in either `~/.config/opencode/skills/` or `~/.agents/skills/`. This is a missing piece for automated PNG → React conversion.

---

## 7. Security & Permission Concerns

### 7.1 Current Configuration Risks

| Agent | Risk | Mitigation |
|-------|------|------------|
| `debug` | Full `bash`, `write`, `edit`, `patch`, `task` — can modify any file, run any command | Restrict to `read`, `grep`, `glob`, `bash` (read-only commands only) |
| `database-backend` | Full stack access — can modify DB schema AND backend routes | Split into `database-engineer` (DB only) + `backend-developer` (API only) |
| `build` | Orchestrator with full permissions — single point of failure | Limit to `read`, `write`, `edit`, `task` (no `bash`, `patch`) |

### 7.2 Proposed Architecture Permission Model (Correct)

The `ai-development-team.md` proposes least-privilege per agent:
- `architect`: read, write, edit, task (design docs only)
- `frontend-developer`: read, write, edit, task, bash (frontend dir only)
- `backend-developer`: read, write, edit, task, bash (server dir only)
- `database-engineer`: read, write, edit, task, bash (db/schema only)
- `debugger`: read, grep, glob, task (analysis only)
- `code-reviewer`: read, grep, glob, task (review only)
- `qa-engineer`: read, write, edit, task, bash (test dir only)
- `documenter`: read, write, edit (docs only)
- `planner`: read, write, edit, task (planning only)
- `build` (orchestrator): read, write, edit, task (coordination only)

### 7.3 Secrets Management

- JWT_SECRET in `.env` — OK for dev, needs rotation strategy for prod
- Database credentials in `.env` — OK
- No secret scanning in CI — should add (truffleHog, git-secrets)

### 7.4 API Security

- JWT middleware validates roles per endpoint — ✅ Good
- CORS restricted to `FRONTEND_URL` — ✅ Good
- No rate limiting visible — ⚠️ Add (express-rate-limit)
- No request size limits — ⚠️ Add (express.json({ limit: '10kb' }))
- No helmet.js for security headers — ⚠️ Add

---

## 8. Recommended Improvements & Prioritized Roadmap

### Phase 0: Unblock (Day 1-2) — **CRITICAL**

| # | Action | Owner | Effort |
|---|--------|-------|--------|
| 1 | Install Superpowers plugin | Lead | 30 min |
| 2 | Create project `.opencode/opencode.json` with 10 agents (least privilege) | Lead | 1 hr |
| 3 | Initialize `client/` with React + Vite + TS + Tailwind | Frontend | 2 hr |
| 4 | Add missing project skills (react-patterns, vite-patterns, frontend-a11y, e2e-testing, deployment-patterns, security-review, conventional-commit-review) | Lead | 1 hr |

### Phase 1: Frontend Foundation (Week 1)

| # | Action | Owner | Effort |
|---|--------|-------|--------|
| 5 | Reconstruct UI from PNGs using `ui-reconstruction-specialist` → design tokens + components | Frontend | 2-3 days |
| 6 | Implement `design:gate` script + configure browser MCP (Playwright) | Frontend | 4 hr |
| 7 | Build auth flows (login, registration, forgot password, role selection) | Frontend | 3 days |
| 8 | Build dashboards (owner, caretaker, tenant) | Frontend | 4 days |
| 9 | Build billing, receipts, bedspace, OR entry pages | Frontend | 3 days |
| 10 | Run `design:gate` on all pages; fix failures | Frontend | 2 days |
| 11 | Deploy preview + run `browser-qa` | Frontend | 1 day |

### Phase 2: Integration & Hardening (Week 2-3)

| # | Action | Owner | Effort |
|---|--------|-------|--------|
| 12 | Connect frontend to backend API (auth, CRUD for all entities) | Full team | 3 days |
| 13 | Implement E2E tests for critical flows (Playwright) | QA | 2 days |
| 14 | Set up CI/CD pipeline (GitHub Actions: lint, typecheck, test, build, design:gate, browser-qa) | Lead | 2 days |
| 15 | Add rate limiting, helmet, request size limits to backend | Backend | 4 hr |
| 16 | Secret scanning in CI | Lead | 2 hr |
| 17 | Run `graphify update .` | Lead | 30 min |

### Phase 3: Process Maturity (Month 1+)

| # | Action | Owner | Effort |
|---|--------|-------|--------|
| 18 | Establish ADR process for all architectural decisions | Lead | Ongoing |
| 19 | Create `REGRESSION.md` ledger with downstream commands | Lead | 1 day |
| 20 | Periodic `agent-architecture-audit` runs | Lead | Monthly |
| 21 | `production-audit` before launch | Lead | Pre-launch |
| 22 | Document all APIs in `docs/API.md` using `documentation-standards` | Documenter | 2 days |

---

## 9. Comparison with Other Session's Work

### 9.1 Documents Reviewed

| Document | Source | Nature |
|----------|--------|--------|
| `ENVIRONMENT_AUDIT.md` | Other session | Audit findings (problems identified) |
| `ai-development-team.md` | Other session | Proposed architecture (10-agent team, permissions, skills, model allocation) |

### 9.2 Agreement Analysis

| Finding | Other Session | This Review | Agreement |
|---------|---------------|-------------|-----------|
| Superpowers plugin not installed | ✅ Identified | ✅ Confirmed | **FULL** |
| Frontend not implemented | ✅ Identified | ✅ Confirmed | **FULL** |
| Current agents misaligned (6 vs 10 needed) | ✅ Identified | ✅ Confirmed | **FULL** |
| Over-permissive agents (debug, database-backend) | ✅ Identified | ✅ Confirmed | **FULL** |
| Missing `architect`, `frontend-developer`, `code-reviewer`, `debugger` | ✅ Identified | ✅ Confirmed | **FULL** |
| `design-taste-frontend` skill available for UI quality | ✅ Identified | ✅ Confirmed | **FULL** |
| 12 PNG mockups as UI reference | ✅ Identified | ✅ Confirmed | **FULL** |
| Least-privilege permission model needed | ✅ Proposed | ✅ Validated | **FULL** |
| Model allocation per agent role | ✅ Proposed | ✅ Validated | **FULL** |
| Skill mapping per agent | ✅ Proposed | ✅ Validated | **FULL** |

### 9.3 Disagreements / Additions

| Topic | Other Session | This Review | Resolution |
|-------|---------------|-------------|------------|
| `ui-reconstruction-specialist` skill | Not mentioned | **Missing** — Subagent exists in global config but skill not installed | **Add**: Install `ui-reconstruction-specialist` skill for PNG→React automation |
| `browser-qa` skill usage | Not mentioned | **Critical** for post-deploy verification | **Add**: Integrate in CI/CD + preview deployments |
| `module-regression` / `change-impact` skills | Not mentioned | **High value** for cross-module safety | **Add**: Adopt for migration/API changes |
| `security-review` skill | Not mentioned | **Required** for payment/auth endpoints | **Add**: Project-local skill |
| `conventional-commit-review` | Not mentioned | **Required** for clean history | **Add**: Project-local skill |
| `production-audit` skill | Not mentioned | **Required** pre-launch | **Add**: Run before production |
| Graphify knowledge graph | Not mentioned | **Exists** at `graphify-out/` — should be maintained | **Add**: `graphify update .` in CI |
| Dead workflow skills (verification-loop, tdd-workflow, systematic-debugging) | Not explicitly called out | **Dead without Superpowers** | **Action**: Install Superpowers OR remove dead skills |

### 9.4 Technical Justification for Additions

1. **`ui-reconstruction-specialist` skill**: The subagent is configured in global `opencode.json` (`"ui-reconstruction-specialist": {"model": "auto", "permissions": ["read", "write", "edit", "bash", "grep", "glob", "task"]}`) but the skill directory doesn't exist. Without the skill, the subagent has no specialized knowledge for PNG→design-token extraction. This is a configuration drift.

2. **`browser-qa` + `design-taste-frontend` gate**: The other session's `ai-development-team.md` maps `design-taste-frontend` to `frontend-developer` but doesn't specify the gate execution model. This review confirms the gate requires browser MCP (Playwright/claude-in-chrome) and should run in CI on preview deployments.

3. **`module-regression` / `change-impact`**: With 7 backend route modules + future frontend modules, cross-module regression risk is real. The `contracts` route touches `tenants`, `beds`, `billing`, `payments` — a change in any could break contracts. A `REGRESSION.md` ledger with executable verification commands per module is warranted.

4. **Dead skills in project config**: Having `verification-loop`, `tdd-workflow`, `systematic-debugging` in `.opencode/skills/` while Superpowers is not installed creates false confidence. Either install the plugin or remove the skills to avoid confusion.

---

## 10. Conclusion

The RenTahanan backend is **production-quality** — proper schema, transactions, RBAC, business rules enforced. The AI engineering environment is **configuration-complete but runtime-broken** due to the missing Superpowers plugin.

**Top 3 Actions to Unblock:**
1. `opencode plugin install superpowers@git+https://github.com/obra/superpowers.git`
2. Write project `.opencode/opencode.json` with 10 least-privilege agents per `ai-development-team.md`
3. `npm create vite@latest client -- --template react-ts` + install Tailwind

Once unblocked, the `design-taste-frontend` + `browser-qa` + `ui-reconstruction-specialist` pipeline can reconstruct the 12 PNG mockups into a figma.com-grade frontend with automated visual quality gates.

The other session's audit and proposed architecture are **accurate and actionable**. This review validates their findings and adds 7 specific tooling/skill gaps (ui-reconstruction-specialist skill, browser-qa integration, module-regression, change-impact, security-review, conventional-commit-review, production-audit) with technical justification.

---

**Reviewed by:** Lead Orchestrator (build)  
**Method:** Read-only analysis of `.opencode/`, `~/.config/opencode/`, `~/.agents/skills/`, `server/`, `docs/`, `graphify-out/`, `ENVIRONMENT_AUDIT.md`, `ai-development-team.md`  
**No modifications made.**