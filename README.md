<div align="center">

# 🏠 RenTahanan
### A Bedspace Occupancy and Rent Management System
*Enterprise-Grade Property & Tenant Management Platform for Evelyn Lady's Dormitory*

</div>

---

## 📋 Table of Contents
1. [Overview](#-overview)
2. [Core Domain & Business Rules](#-core-domain--business-rules)
3. [Technology Stack](#️-technology-stack)
4. [System Architecture & Design](#-system-architecture--design)
5. [System Diagrams & Data Flow](#-system-diagrams--data-flow)
6. [Security & Access Control (RBAC)](#-security--access-control-rbac)
7. [Audit Trail & Compliance](#-audit-trail--compliance)

---

## 📌 Overview

**RenTahanan** is a specialized, secure Bedspace Occupancy and Rent Management System engineered specifically to streamline the operational workflows of **Evelyn Lady's Dormitory**. 

Traditional boarding house management often suffers from double-booking, manual ledger errors, untracked partial payments, and opaque audit histories. RenTahanan solves these challenges by combining a robust PERN stack backend with enterprise-grade PostgreSQL security features—including Row-Level Security (RLS), column-level PII encryption, transactional row locking, and immutable automated audit triggers. 

The system provides tailored experiences across three primary user roles: the **Owner** (financial oversight, reporting, and administrative control), the **Caretaker** (day-to-day operations, tenant check-ins, and rent collections), and the **Tenant** (secure portal access to view personal billing, payment history, and lease details).

---

## 💼 Core Domain & Business Rules

RenTahanan enforces strict domain logic to maintain absolute financial and occupancy integrity:

* **Flat-Rate Rent & Bundled Utilities:** Lease contracts operate on standardized monthly rates with bundled utility calculations, eliminating fragmented billing disputes.
* **Full-Payment Enforcement:** To prevent ledger discrepancies, partial payments are strictly prohibited (`amount_paid >= amount_due`). The system rejects underpayments at the transaction boundary.
* **Advance Rent & Security Deposit Tracking:** Every active contract explicitly logs advance rent and security deposits, ensuring transparent move-in and move-out accounting.
* **Unique Official Receipt (OR) Numbering:** Every payment record is bound to a strictly unique, time-sequenced Official Receipt number (e.g., `OR-20261202-0001`) enforced via database constraints and advisory locks.
* **Automated Penalty & Overdue Management:** Overdue billing statements automatically accrue penalties and track warning thresholds, determining tenant eviction eligibility dates.

---

## 🛠️ Technology Stack

RenTahanan is built upon a modern, resilient, and secure architectural foundation:

* **Database & Persistence:** PostgreSQL hosted on **Supabase**, featuring custom enums, relational constraints, GUC configuration variables, and extensions (`pgcrypto`).
* **Backend Runtime & API:** Node.js & Express.js REST API structured with a clean separation of concerns (Repositories, Services, Controllers, and Validators).
* **Data Validation & Security:** Zod schema validation, JSON Web Tokens (JWT) for stateless authentication, bcrypt (cost 12) for password hashing, and AES encryption via `pgcrypto` for tenant PII.
* **Reporting & Exports:** Native server-side generation of RFC-4180 compliant CSV files and formatted PDF reports via `pdfkit`.

---

## 🏛️ System Architecture & Design

The application follows a rigorous layered architecture designed for maintainability, security, and transaction safety:

```
[ Client Interface (Frontend) ]
              │  (HTTP / REST / JWT Bearer)
              ▼
[ Express Router & Zod Validation Layer ]
              │
              ▼
[ Controller & RBAC Middleware Layer ]
              │
              ▼
[ Business Service Layer ] (Calculations, Rules, Transactions)
              │
              ▼
[ Data Access Repository Layer ] (Parameterized Queries)
              │
              ▼
[ Supabase PostgreSQL Database ] (RLS Policies, Triggers, PII Encryption)
```

---

## 📊 System Diagrams & Data Flow

The architecture of RenTahanan is rigorously modeled through formal visual specifications located in `/docs/diagrams/`. Below is an overview of the core system diagrams:

### 1. System Architecture Diagram
Illustrates the high-level infrastructure components, server boundaries, and database connectivity.
> *Source asset:* `docs/diagrams/RenTahanan Diagrams-System Architecture Diagram.drawio.png`

### 2. Context Diagram (Level 0)
Maps the system boundaries and interaction points between the three external actors and the core management platform.
* **Owner (Evelyn):** Inputs credentials, room/bed status adjustments, user management, and move-out approvals. Receives operational dashboards, occupancy maps, financial reports, and audit trails.
* **Caretaker (On-site Staff):** Inputs staff credentials, tenant registrations, bed assignments, payment entries, and billing triggers. Receives contract confirmations, payment receipts, billing statements, and overdue alerts.
* **Tenant (Student Boarder):** Inputs portal credentials and billing/payment history requests. Receives itemized statements, payment records, and room check-in details.

> *Source asset:* `docs/diagrams/RenTahanan Diagrams-Context Diagram (Level 0).drawio.png`

### 3. Data Flow Diagram (Level 1)
Details how data moves through the system's internal processes—tracing actions from initial authentication and bed reservation through contract creation, billing generation, payment processing, and report export.
> *Source asset:* `docs/diagrams/RenTahanan Diagrams-Data Flow Diagram (Level 1).drawio.png`

### 4. Entity-Relationship Diagram (ERD)
Defines the relational data model, connecting `users`, `rooms`, `beds`, `tenants`, `contracts`, `billing_statements`, `payments`, `activity_logs`, and `notifications` with strict foreign key constraints and cascade rules.
> *Source asset:* `docs/diagrams/RenTahanan Diagrams-Entity-Relationship Diagram.drawio.png`

### 5. Class Diagram
Outlines the object-oriented structure of the backend domain models, including key entity attributes, methods, and behavioral interfaces (`IPayable`, `IAssignable`).
> *Source asset:* `docs/diagrams/RenTahanan Diagrams-Class Diagram.drawio.png`

---

## 🔒 Security & Access Control (RBAC)

RenTahanan implements multi-layered security to protect sensitive tenant PII and financial records:

| Role | Access Level & Permissions |
|---|---|
| **OWNER** | Full administrative privileges, user management, financial reports, monthly summaries, and tamper-proof audit log viewer with CSV/PDF exports. |
| **CARETAKER** | Operational management of rooms, beds, tenant onboarding, contract generation, billing triggers, payment processing, and tenant statement generation. |
| **TENANT** | Restricted self-service portal access. Enforced via controller validation and database Row-Level Security (RLS) to view only personal contracts, billing statements, and payment histories. |

### Database-Level Row-Level Security (RLS)
Unlike application-only security, RenTahanan enforces **PostgreSQL Row-Level Security**. Every transaction dynamically binds the session context (`myapp.user_role`, `myapp.user_id`, `myapp.encryption_key`) via `set_config()`. This ensures that even if an API route were misconfigured, the database itself intercepts unauthorized queries and denies access. Furthermore, sensitive tenant PII (contact numbers, emergency contacts) is stored encrypted using `pgcrypto` and decrypted on-the-fly only for authorized queries.

---

## 🔍 Audit Trail & Compliance

To guarantee operational accountability at Evelyn Lady's Dormitory, RenTahanan features an automated, tamper-proof auditing subsystem:
* **Database Triggers:** Core data modifications (`INSERT`, `UPDATE`, `DELETE`) on critical tables automatically invoke `audit_trigger_fn()`.
* **Immutable Logs:** Audit records are written to the `activity_logs` table complete with user IDs, timestamps, action types, entity identifiers, and JSON diffs of old versus new values (with sensitive columns like passwords and encryption keys automatically stripped).
* **Restricted Access:** Update and delete privileges on `activity_logs` are revoked from all application roles. Only users with the `OWNER` role can query or export audit reports.

---
<div align="center">
  <p><em>RenTahanan — Securing bedspace occupancy and financial transparency for Evelyn Lady's Dormitory.</em></p>
</div>
