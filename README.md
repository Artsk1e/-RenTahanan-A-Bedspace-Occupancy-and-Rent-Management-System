# RenTahanan: Bedspace Occupancy and Rent Management System

RenTahanan is a secure, enterprise-grade property management platform engineered for Evelyn Lady's Dormitory. The system streamlines dormitory operations by automating tenancy management, bedspace allocation, lease contracting, financial billing, and rent collection, all while maintaining rigorous data security and audit compliance.

---

## 1. Key Features
- **Automated Tenancy Management:** Streamlined tenant registration, bed assignment, and lease lifecycle tracking.
- **Financial Integrity:** Automated monthly billing generation, tracking of advance rent and security deposits, and enforcement of full-payment policies.
- **Secure PII Protection:** Tenant contact and emergency information is encrypted at the database level via `pgcrypto` and AES.
- **Immutable Audit Trail:** Automated database triggers log every modification to critical data, ensuring a tamper-proof operational history.
- **Reporting & Exporting:** Server-side generation of audit logs, monthly financial summaries, and individual tenant statements in CSV and PDF formats.

---

## 2. Technology Stack
- **Database:** PostgreSQL on Supabase (`pgcrypto`, custom enums, GUC session variables).
- **Backend:** Node.js, Express.js REST API.
- **Data Layer:** Repository Pattern (Repositories, Services, Controllers, Zod Validators).
- **Security:** Stateless JWT authentication, bcrypt (cost 12), Row-Level Security (RLS).
- **Reporting:** `pdfkit` for PDF generation, native CSV streaming.

---

## 3. Project Structure
```text
/
├── docs/                 # System diagrams and documentation
├── server/               # Backend source code
│   ├── config/           # Database pool configuration
│   ├── controllers/      # HTTP request handlers
│   ├── middleware/       # Auth, RBAC, RLS context setters
│   ├── repositories/     # Data access layer (SQL)
│   ├── routes/           # API endpoint definitions
│   ├── services/         # Business logic layer
│   ├── utils/            # Shared utilities (JWT, Crypto, CSV/PDF)
│   ├── validators/       # Zod schemas
│   └── server.js         # Application entry point
└── .gitignore
```

---

## 4. Entity-Relationship Diagram (ERD)
The database schema utilizes relational constraints to ensure data integrity across tenants, contracts, billing statements, and payments.

![Entity-Relationship Diagram](docs/diagrams/RenTahanan%20Diagrams-Entity-Relationship%20Diagram.drawio.png)

---

## 5. System Architecture & Diagrams

### System Architecture
High-level overview of the backend components, routing, service layers, and Supabase database persistence.

![System Architecture Diagram](docs/diagrams/RenTahanan%20Diagrams-System%20Architecture%20Diagram.drawio.png)

### Context Diagram (Level 0)
Actors (Owner, Caretaker, Tenant) and their respective interaction boundaries.

![Context Diagram Level 0](docs/diagrams/RenTahanan%20Diagrams-Context%20Diagram%20(Level%200).drawio.png)

### Data Flow Diagram (Level 1)
Internal system data processes for authentication, allocation, billing, and reporting.

![Data Flow Diagram Level 1](docs/diagrams/RenTahanan%20Diagrams-Data%20Flow%20Diagram%20(Level%201).drawio.png)

### Class Diagram
Backend domain model structure and behavioral interfaces.

![Class Diagram](docs/diagrams/RenTahanan%20Diagrams-Class%20Diagram.drawio.png)

---

## 6. Environment Variables (Template)
Required variables for local backend development (configure in `server/.env`):

```text
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<db>
JWT_SECRET=<secure_random_string>
MASTER_KEY=<base64_encryption_key>
PORT=5000
```

---

## 7. Backend Development Commands
| Command | Description |
|---|---|
| `npm run dev --prefix server` | Start backend development server |
| `node server/test_routes.js` | Verify API route initialization |
| `node server/test_transaction.js` | Run transaction safety and lock tests |
| `npm test --prefix server` | Run full backend test suite |

---

## 8. API Documentation
Detailed endpoint specifications, request/response schemas, and error handling codes can be found in `/docs/api/`.

---

## 9. Testing & Deployment
- **Testing:** Backend logic is validated via Jest/Supertest covering CRUD operations, RBAC, and transaction integrity.
- **Deployment:** The backend is designed for stateless deployment (e.g., Render, Railway) pointing to the Supabase PostgreSQL database.

---

## 10. License
MIT License.
