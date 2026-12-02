# AGENTS.md - RenTahanan

## Project Overview
RenTahanan: A Bedspace Occupancy and Rent Management System for Evelyn Lady's Dormitory.
- **Team Roles:** Papolonias (Backend/DB), Jacuba (Frontend/UI - PENDING), Malinao (DB/QA).
- **Stack:** PERN (PostgreSQL on **Supabase**, Express, Node.js). *Note: Frontend buildout is currently paused; focus is 100% on Backend, Database, QA, Security, Architecture, and Documentation.*

## Developer Commands
- **Start Backend Dev Server:** `npm run dev --prefix server` (or `node server/server.js`)
- **Run Verification Check:** `node server/test_routes.js`
- **Run Transactions Test:** `node server/test_transaction.js`
- **Git Commits & Pushes:** ALWAYS ask explicit user permission before executing any `git commit` or `git push` command, showing staged changes and proposed commit message.

## Architecture & Conventions
- **Database (Supabase PostgreSQL):** Connected via secure URI with least-privilege role (`rentahanan_app`). Schema initialized via `server/schema/init.sql` and migrations in `server/migrations/`. Uses enums for roles (`OWNER`, `CARETAKER`, `TENANT`), room types, and statuses.
- **Transactions & Concurrency:** Critical financial and bed assignment actions use PostgreSQL transactions (`BEGIN`/`COMMIT`/`ROLLBACK`) and `FOR UPDATE` row locking to prevent double-booking.
- **Auth & RBAC:** Centralized JWT middleware in `server/middleware/auth.js` enforcing role-based permissions (`OWNER`, `CARETAKER`, `TENANT`).
- **Financial Rules:** Partial payments are prohibited (`amount_paid >= amount_due`); advance payments and security deposits are explicitly tracked; Official Receipt (OR) numbers must be strictly unique.

## Agent Team Mapping & Workflows
- **Lead Orchestrator (`build`):** Model: `freellmapi/gemini-3.8-flash`. Coordinates end-to-end delivery, delegates to specialists, runs verification loops.
- **System Architect (`architect`):** Model: `freellmapi/glm-4.7-flash`. Technical design, ADRs, module boundaries.
- **Database Engineer (`database-engineer`):** Model: `freellmapi/gemini-3.8-flash`. Supabase PostgreSQL schema, migrations, query optimization, row locking.
- **Backend Developer (`backend-developer`):** Model: `freellmapi/gemini-3.8-flash`. Express REST API, business logic, auth, Zod validation.
- **QA Engineer (`qa-engineer`):** Model: `freellmapi/gemini-2.5-flash`. Jest/Supertest test suites, coverage gates (≥80%), regression testing.
- **Debugger (`debugger`):** Model: `freellmapi/gemini-3.8-flash`. Systematic root-cause analysis, cross-layer tracing.
- **Code Reviewer (`code-reviewer`):** Model: `freellmapi/glm-4.7-flash`. Independent OWASP security reviews, architectural compliance.
- **Documenter (`documenter`):** Model: `freellmapi/gemini-2.5-flash`. API docs, project journal, ADRs.
- **Project Planner (`planner`):** Model: `freellmapi/gemma-4-31b-it`. Implementation plans, sprint milestones.

## Context Discipline & Graphify
- **Graphify Rule:** When answering codebase questions, run `graphify query "<question>"` before grepping raw files. Use `graphify path`, `graphify explain`, and `graphify section`.
- Read targeted sections (`grep`, `read` with offset/limit) instead of whole files.
- Subagent prompts carry a short brief plus file paths.

## Ponytail Mode: FULL
- Minimum code that fully solves the task. Zero bloat, zero unrequested abstractions.
- Validation at trust boundaries and financial integrity (Supabase transactions, OR uniqueness, full payment rule) are **never** cut.
