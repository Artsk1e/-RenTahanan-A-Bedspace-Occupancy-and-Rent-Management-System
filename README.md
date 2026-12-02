# RenTahanan: A Bedspace Occupancy and Rent Management System
*Enterprise-Grade Property & Tenant Management Platform for Evelyn Lady's Dormitory*

---

## 1. Project Overview

**RenTahanan** is a secure Bedspace Occupancy and Rent Management System designed for Evelyn Lady's Dormitory. The platform eliminates manual ledger tracking, double-booking risks, untracked partial payments, and opaque audit trails through a robust PERN stack architecture backed by PostgreSQL Row-Level Security (RLS) and cryptographic PII protection.

The system provides tailored role-based access for three distinct user types:
- **Owner (Evelyn):** Full administrative control, financial reports, occupancy mapping, and tamper-proof audit log review.
- **Caretaker (On-site Staff):** Day-to-day operations including tenant registration, bed assignments, contract creation, billing generation, and payment collection.
- **Tenant (Student Boarder):** Self-service portal access for viewing personal lease contracts, billing statements, and payment histories.

---

## 2. Core Domain & Business Rules

- **Flat-Rate Contracts:** Standardized monthly rates with bundled utility calculations.
- **Full-Payment Enforcement:** Partial payments are strictly prohibited (`amount_paid >= amount_due`) to ensure financial consistency.
- **Advance Rent & Deposit Tracking:** Transparent accounting of advance rent and security deposits per active lease.
- **Unique Official Receipt (OR) Numbering:** Time-sequenced, unique OR generation enforced via database advisory locks.
- **Overdue Management:** Automated penalty accrual and warning threshold tracking for overdue accounts.

---

## 3. Technology Stack

- **Database:** PostgreSQL on Supabase (`pgcrypto`, custom enums, GUC configuration variables).
- **Backend:** Node.js, Express.js REST API structured into Repositories, Services, Controllers, and Zod Validators.
- **Security:** Stateless JWT authentication, bcrypt password hashing (cost 12), and AES column-level PII encryption.
- **Reporting:** Server-side RFC-4180 CSV generation and binary PDF report generation via `pdfkit`.

---

## 4. System Architecture & Visual Diagrams

The application's architecture is modeled through formal visual specifications located in `/docs/diagrams/`.

### System Architecture
The high-level infrastructure layout showing the client-server boundary, Express routing, service layer, and Supabase PostgreSQL persistence.

![System Architecture Diagram](docs/diagrams/RenTahanan%20Diagrams-System%20Architecture%20Diagram.drawio.png)

### Context Diagram (Level 0)
Defines the system boundaries and interaction points between external actors (Owner, Caretaker, Tenant) and the core platform.

![Context Diagram Level 0](docs/diagrams/RenTahanan%20Diagrams-Context%20Diagram%20(Level%200).drawio.png)

### Data Flow Diagram (Level 1)
Traces data movement across authentication, room allocation, contract binding, billing generation, payment processing, and reporting.

![Data Flow Diagram Level 1](docs/diagrams/RenTahanan%20Diagrams-Data%20Flow%20Diagram%20(Level%201).drawio.png)

### Entity-Relationship Diagram (ERD)
Defines the relational schema connecting `users`, `rooms`, `beds`, `tenants`, `contracts`, `billing_statements`, `payments`, `activity_logs`, and `notifications`.

![Entity-Relationship Diagram](docs/diagrams/RenTahanan%20Diagrams-Entity-Relationship%20Diagram.drawio.png)

### Class Diagram
Outlines the object-oriented structure of backend domain models, attributes, methods, and behavioral interfaces (`IPayable`, `IAssignable`).

![Class Diagram](docs/diagrams/RenTahanan%20Diagrams-Class%20Diagram.drawio.png)

---

## 5. Role-Based Access Control (RBAC) & Security

| Role | Permissions & Access Level |
|---|---|
| **OWNER** | Administrative control, user management, financial reports, monthly summaries, and tamper-proof audit log viewing/export. |
| **CARETAKER** | Room/bed management, tenant onboarding, contract generation, billing triggers, payment entry, and statement generation. |
| **TENANT** | Restricted portal access. Enforced via controller validation and database Row-Level Security (RLS) to view only personal records. |

### Database Row-Level Security (RLS)
PostgreSQL RLS ensures data isolation at the database layer. Every transaction dynamically binds session variables (`myapp.user_role`, `myapp.user_id`, `myapp.encryption_key`) via `set_config()`. Sensitive tenant PII (contact numbers, emergency contacts) is stored encrypted using `pgcrypto` and decrypted on-the-fly only for authorized queries.

---

## 6. Audit Trail & Compliance

- **Automated Triggers:** Core data modifications (`INSERT`, `UPDATE`, `DELETE`) on critical tables invoke `audit_trigger_fn()`.
- **Immutable Logs:** Audit records are written to `activity_logs` with user IDs, timestamps, action types, entity identifiers, and JSON diffs (with passwords and encryption keys stripped).
- **Restricted Access:** Update and delete privileges on `activity_logs` are revoked from all application roles; only the `OWNER` role may query or export audit reports.
