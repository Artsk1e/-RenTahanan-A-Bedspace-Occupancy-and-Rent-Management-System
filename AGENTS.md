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

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
