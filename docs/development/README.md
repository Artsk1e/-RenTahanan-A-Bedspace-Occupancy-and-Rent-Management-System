# Development Guides

This directory contains development guides for the RenTahanan Boarding House Management System.

## Guides

| Guide | Description | Status |
|-------|-------------|--------|
| [setup.md](setup.md) | Prerequisites, installation, environment configuration | 📝 Planned |
| [backend-guide.md](backend-guide.md) | Server structure, conventions, adding endpoints | 📝 Planned |
| [frontend-guide.md](frontend-guide.md) | Client structure, components, state, API client | 📝 Planned |
| [testing-guide.md](testing-guide.md) | Test structure, running tests, writing tests | 📝 Planned |
| [deployment.md](deployment.md) | Build, deploy, environment variables | 📝 Planned |
| [conventions.md](conventions.md) | Code style, git workflow, PR process | 📝 Planned |

## Quick Start

### Backend
```bash
cd server
npm install
cp .env.example .env  # Configure database URL, JWT secret
npm run dev           # Start with nodemon on port 3001
```

### Frontend (When Implemented)
```bash
cd client
npm install
npm run dev           # Start Vite dev server on port 3000
```

### Database
```bash
# Run migrations
psql -U postgres -d rentahanan_db -f server/schema/init.sql
```

## Environment Variables

### Backend (`server/.env`)
```env
PORT=3001
NODE_ENV=development
DATABASE_URL=postgresql://user:pass@localhost:5432/rentahanan_db
JWT_SECRET=your-secret-key
JWT_EXPIRY=24h
FRONTEND_URL=http://localhost:3000
```

### Frontend (`client/.env`) — When Implemented
```env
VITE_API_URL=http://localhost:3001/api
```

## Code Conventions

### Backend (JavaScript/Node.js)
- ES Modules (`"type": "module"` in package.json)
- Async/await for all async operations
- Zod for request validation
- Parameterized queries only (no string interpolation)
- Centralized error handling middleware
- JWT auth middleware in `server/middleware/auth.js`

### Frontend (React/TypeScript) — When Implemented
- Vite + React 18 + TypeScript
- Tailwind CSS or CSS Modules
- React Router v6
- React Hook Form + Zod
- TanStack Query or fetch wrapper
- ESLint + Prettier

## Git Workflow

1. Create feature branch from `main`: `feature/<short-description>`
2. Make small, focused commits
3. Run verification before push: `npm test`, `npm run lint`
4. Open PR with clear description
5. Require code review approval
6. Squash and merge to `main`

## Branch Protection

- `main` branch protected
- Require PR review
- Require CI checks to pass
- No force push