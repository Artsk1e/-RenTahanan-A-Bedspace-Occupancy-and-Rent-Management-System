# Agent Collaboration Diagram — RenTahanan

## Overview
This document defines the communication protocols, delegation flows, and collaboration patterns between all agents in the RenTahanan AI development team.

---

## Agent Communication Graph

```mermaid
flowchart TB
    %% Main Orchestrator
    BUILD[build<br/>Lead Orchestrator<br/>gpt-4o]
    
    %% Design & Planning Layer
    ARCH[architect<br/>System Architect<br/>o1-preview]
    PLAN[planner<br/>Project Planner<br/>o1-mini]
    
    %% Implementation Layer
    DB[database-engineer<br/>Database Engineer<br/>gemini-3.8-flash]
    BE[backend-developer<br/>Backend Developer<br/>gemini-3.8-flash]
    FE[frontend-developer<br/>Frontend Developer<br/>gemini-2.5-flash<br/><i>PAUSED</i>]
    UI[ui-reconstruction-specialist<br/>UI Reconstruction<br/>gemini-2.5-flash<br/><i>PAUSED</i>]
    
    %% Quality & Verification Layer
    QA[qa-engineer<br/>QA Engineer<br/>gemini-2.5-flash]
    TDD[tdd-guide<br/>TDD Guide<br/>gemini-2.5-flash]
    DEBUG[debugger<br/>Debugger<br/>gemini-3.8-flash]
    CR[code-reviewer<br/>Code Reviewer<br/>glm-4.7-flash]
    SEC[security-reviewer<br/>Security Reviewer<br/>gpt-4o]
    
    %% Documentation Layer
    DOC[documenter<br/>Documenter<br/>gemini-2.5-flash]
    
    %% Primary Delegation (build → specialists)
    BUILD -->|Delegates| ARCH
    BUILD -->|Delegates| PLAN
    BUILD -->|Delegates| DB
    BUILD -->|Delegates| BE
    BUILD -->|Delegates| FE
    BUILD -->|Delegates| QA
    BUILD -->|Delegates| DEBUG
    BUILD -->|Delegates| CR
    BUILD -->|Delegates| SEC
    BUILD -->|Delegates| DOC
    BUILD -->|Delegates| TDD
    BUILD -->|Delegates| UI
    
    %% Sequential Dependencies (hard ordering)
    ARCH -->|API Contracts<br/>Schema Design| DB
    ARCH -->|API Contracts| BE
    DB -->|Migrations Ready| BE
    DB -.->|Schema Changes| QA
    BE -.->|Endpoints Ready| QA
    BE -.->|Endpoints Ready| FE
    BE -.->|Bug Report| DEBUG
    QA -.->|Flaky Test| DEBUG
    
    %% TDD Loop (BE ↔ TDD ↔ QA)
    TDD -.->|Write Failing Test| BE
    BE -.->|Implement| TDD
    QA -.->|Run Tests| BE
    QA -.->|Run Tests| TDD
    
    %% Review Gates (before merge)
    BE -.->|PR Ready| CR
    BE -.->|PR Ready| SEC
    CR -.->|Review Report| BUILD
    SEC -.->|Security Report| BUILD
    
    %% Documentation Sync
    ARCH -.->|ADRs, Decisions| DOC
    DB -.->|Schema Changes| DOC
    BE -.->|API Changes| DOC
    BUILD -.->|Milestone| DOC
    
    %% Parallel Execution Groups
    subgraph PARALLEL_1 [Parallel: Independent Tasks]
        DB
        PLAN
    end
    
    subgraph PARALLEL_2 [Parallel: Post-BE]
        QA
        CR
        SEC
    end
    
    %% Styling
    classDef orchestrator fill:#1e3a8a,color:#fff,stroke:#3b82f6,stroke-width:3px
    classDef architect fill:#7c3aed,color:#fff,stroke:#a855f7,stroke-width:2px
    classDef planner fill:#7c3aed,color:#fff,stroke:#a855f7,stroke-width:2px
    classDef implementation fill:#059669,color:#fff,stroke:#10b981,stroke-width:2px
    classDef quality fill:#dc2626,color:#fff,stroke:#ef4444,stroke-width:2px
    classDef docs fill:#ea580c,color:#fff,stroke:#f97316,stroke-width:2px
    classDef paused opacity:0.5,stroke-dasharray: 5 5
    
    class BUILD orchestrator
    class ARCH architect
    class PLAN planner
    class DB,BE,FE,UI implementation
    class QA,TDD,DEBUG,CR,SEC quality
    class DOC docs
    class FE,UI paused
```

---

## Delegation Message Format

### From `build` to Specialist
```json
{
  "task": "Clear title",
  "context": "Relevant background, links to docs/code",
  "acceptance_criteria": ["Specific", "Testable", "Outcomes"],
  "files_to_modify": ["Explicit paths"],
  "skills_to_load": ["@skill-id"],
  "report_format": "Expected deliverable structure",
  "dependencies": ["Other agents that must complete first"]
}
```

### From Specialist to `build`
```json
{
  "status": "COMPLETE | BLOCKED | PARTIAL",
  "files_changed": ["List with paths"],
  "tests": "Pass/fail, coverage",
  "verification": "Commands run, results",
  "blockers": "If any, with what's needed",
  "next_steps": "If partial"
}
```

---

## Collaboration Patterns

### 1. Sequential Pipeline (Hard Dependencies)
```
architect → database-engineer → backend-developer → qa-engineer
     │            │                  │                │
     │            │                  │                └─ Runs tests
     │            │                  └─ Implements API
     │            └─ Creates migration
     └─ Designs schema & API contracts
```

### 2. TDD Loop (Tight Collaboration)
```mermaid
sequenceDiagram
    participant BUILD
    participant TDD
    participant BE
    participant QA
    
    BUILD->>TDD: Task + Acceptance Criteria
    TDD->>BE: Failing Test (RED)
    BE->>TDD: Minimal Implementation (GREEN)
    TDD->>BE: Refactor (REFACTOR)
    BE->>QA: Implementation Ready
    QA->>BE: Full Suite + Coverage
    QA->>BUILD: Gate Result
```

### 3. Parallel Fan-Out (Independent Tasks)
```mermaid
sequenceDiagram
    participant BUILD
    participant DB
    participant ARCH
    participant PLAN
    
    par Independent
        BUILD->>DB: Schema task
        BUILD->>ARCH: ADR task
        BUILD->>PLAN: Sprint plan
    end
    DB-->>BUILD: Done
    ARCH-->>BUILD: Done
    PLAN-->>BUILD: Done
```

### 4. Review Gate (Blocking)
```mermaid
sequenceDiagram
    participant BE
    participant CR
    participant SEC
    participant BUILD
    
    BE->>CR: PR for review
    BE->>SEC: PR for security review
    par Parallel Review
        CR->>BUILD: Code Review Report
        SEC->>BUILD: Security Report
    end
    BUILD->>BE: Merge / Changes Required
```

### 5. Debug Escalation
```mermaid
sequenceDiagram
    participant QA
    participant DEBUG
    participant BE
    participant DB
    participant BUILD
    
    QA->>DEBUG: Flaky test / bug report
    DEBUG->>BE: Trace API layer
    DEBUG->>DB: Trace DB layer
    DEBUG->>BUILD: Root cause + fix proposal
    BUILD->>BE: Assign fix
    BE->>QA: Fix + regression test
```

---

## Communication Channels

| Channel | Participants | Purpose |
|---------|-------------|---------|
| **Direct Delegation** | `build` → Any | Task assignment with context |
| **Dependency Handoff** | Agent A → Agent B | Output of A becomes input of B |
| **Review Request** | Any → `code-reviewer`/`security-reviewer` | Pre-merge gates |
| **Bug Escalation** | `qa-engineer`/`backend-developer` → `debugger` | Root cause analysis |
| **Documentation Sync** | Any → `documenter` | Keep docs current |
| **Progress Report** | Any → `build` | Status updates, blockers |

---

## Agent Availability Matrix

| Agent | Can Delegate To | Can Receive From | Blocking Power |
|-------|----------------|------------------|----------------|
| `build` | All | All | Final merge approval |
| `architect` | None | `build` | Architecture decisions |
| `planner` | None | `build` | Scope/milestone changes |
| `database-engineer` | `qa-engineer` | `build`, `architect` | Schema migrations |
| `backend-developer` | `qa-engineer`, `debugger` | `build`, `database-engineer` | API implementation |
| `frontend-developer` | `qa-engineer` | `build`, `backend-developer` | UI implementation |
| `qa-engineer` | `debugger` | `build`, `backend-developer` | Coverage gates |
| `tdd-guide` | `qa-engineer` | `build`, `backend-developer` | TDD enforcement |
| `debugger` | None | `build`, `qa-engineer`, `backend-developer` | Bug fixes |
| `code-reviewer` | None | `build`, `backend-developer` | Merge block (CRITICAL/HIGH) |
| `security-reviewer` | None | `build`, `backend-developer` | Merge block (CRITICAL/HIGH) |
| `documenter` | None | All | Docs accuracy |
| `ui-reconstruction-specialist` | None | `build`, `frontend-developer` | Visual fidelity |

---

## Escalation Paths

```
Level 1: Specialist ↔ Specialist (direct handoff)
    │
    ├─ DB ↔ BE (schema ↔ API)
    ├─ BE ↔ QA (implementation ↔ tests)
    ├─ QA ↔ DEBUG (test failure ↔ root cause)
    └─ BE ↔ FE (API ↔ UI)

Level 2: Specialist → build (blocker, decision needed)
    │
    ├─ "Migration failed, need architect input"
    ├─ "API contract ambiguity"
    └─ "Coverage gate failing"

Level 3: build → architect/planner (architectural decision)
    │
    ├─ "Change DB schema approach?"
    └─ "Add new service boundary?"

Level 4: Human Review (build escalates)
    │
    ├─ "Scope change request"
    ├─ "Technical debt approval"
    └─ "Release readiness"
```

---

## Current Phase Collaboration (Phase 5: QA & Testing)

```mermaid
flowchart LR
    BUILD[build] -->|Orchestrates| QA[qa-engineer]
    BUILD -->|Orchestrates| BE[backend-developer]
    BUILD -->|Orchestrates| TDD[tdd-guide]
    
    TDD -->|Enforces| BE
    BE -->|Implements| QA
    QA -->|Verifies| BE
    QA -.->|Flaky| DEBUG[debugger]
    
    BE -.->|PR| CR[code-reviewer]
    BE -.->|PR| SEC[security-reviewer]
    
    CR -->|Report| BUILD
    SEC -->|Report| BUILD
    QA -->|Coverage Report| BUILD
    BUILD -->|Journal| DOC[documenter]
```

---

## Agent-to-Agent Direct Communication Examples

### Database Engineer → Backend Developer
```markdown
**Handoff: Migration 005 Applied**

**Files**: `server/migrations/005_add_late_fee_columns.sql`

**Schema Changes**:
- Added `late_fee_amount` NUMERIC(10,2) to `billing_statements`
- Added `late_fee_applied_at` TIMESTAMP to `billing_statements`
- Index: `idx_billing_late_fee` ON `billing_statements(late_fee_amount)`

**API Impact**:
- `/api/billing` GET now returns `late_fee_amount`
- `/api/billing/generate` POST calculates late fees
- Zod schema in `server/schemas/billing.js` needs update

**Verification**: 
```bash
psql $DATABASE_URL -f server/migrations/005_add_late_fee_columns.sql
node server/test_routes.js billing
```

**Blocking**: None — ready for backend implementation
```

### Backend Developer → QA Engineer
```markdown
**Handoff: Late Fee Calculation Endpoint**

**Endpoint**: `POST /api/billing/generate-late-fees`

**Auth**: CARETAKER, OWNER

**Request**:
```json
{
  "billing_statement_ids": [1, 2, 3],
  "grace_period_days": 5,
  "fee_percentage": 2.5
}
```

**Response**: 200 with updated billing statements

**Tests Needed**:
1. Happy path — fees calculated correctly
2. Already applied — idempotent
3. Grace period — no fee before day 5
4. RBAC — TENANT gets 403
5. Invalid IDs — 404 handling

**Test File**: `server/tests/billing-late-fees.test.js`

**Coverage Target**: ≥80% on new code
```

### QA Engineer → Debugger
```markdown
**Bug Escalation: Flaky Concurrent Contract Test**

**Test**: `server/tests/contracts.test.js` → "Concurrent bed assignment"

**Failure Rate**: 3/10 runs

**Error**: `deadlock detected` on `beds` table

**Suspected**: Lock ordering in `contractController.createContract`

**Reproduction**:
```bash
cd server && npm test -- --testNamePattern="Concurrent bed assignment" --runInBand
```

**Need**: Root cause analysis + fix proposal
```

### Code Reviewer → Build
```markdown
**Review: PR #47 — Late Fee Implementation**

**Verdict**: CONDITIONAL

**Findings**:
- HIGH: Missing index on `billing_statements(late_fee_applied_at)` for cleanup queries
- MEDIUM: Late fee calculation uses `float` in JS → precision risk (use `decimal.js`)
- LOW: Inconsistent error codes (422 vs 400)

**Required Changes**:
1. Add migration for index
2. Replace `fee * amount` with `Decimal(fee).mul(amount).toFixed(2)`
3. Standardize to 422 for validation errors

**Block Merge**: YES (HIGH finding)
```

---

## Graphify Integration for Agent Context

All agents should use Graphify for codebase queries:

```bash
# Before any code exploration
graphify query "How does contract creation handle bed locking?"

# For relationships
graphify path "server/routes/contracts.js" "server/middleware/auth.js"

# For concept explanation
graphify explain "FOR UPDATE row locking in Supabase"

# For section reading
graphify section "Current API Endpoints" --file docs/architecture/ai-development-team.md
```

---

## Summary

| Pattern | Use When |
|---------|----------|
| **Sequential Pipeline** | Hard dependencies (schema → API → tests) |
| **TDD Loop** | New feature development |
| **Parallel Fan-Out** | Independent tasks (docs, ADRs, planning) |
| **Review Gate** | Pre-merge quality gates |
| **Debug Escalation** | Flaky tests, production bugs |
| **Direct Handoff** | Adjacent specialists (DB↔BE, BE↔QA) |

**All communication flows through `build`** for orchestration, visibility, and progress tracking. Specialists collaborate directly only for well-defined handoffs and escalation.