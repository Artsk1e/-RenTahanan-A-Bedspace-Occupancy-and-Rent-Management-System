# Architecture Decision Records (ADRs)

This directory contains Architecture Decision Records for the RenTahanan Boarding House Management System.

## Format

Each ADR follows the format:
```
NNN-title.md
```

Where `NNN` is a zero-padded sequential number (001, 002, etc.)

## ADR Template

```markdown
# ADR-NNN: Title

## Status
Proposed | Accepted | Superseded

## Context
What problem are we solving? What are the constraints?

## Decision
What did we decide? Be specific.

## Alternatives Considered
1. Alternative 1 — Why not chosen
2. Alternative 2 — Why not chosen
3. ...

## Consequences
### Positive
- Benefit 1
- Benefit 2

### Negative
- Drawback 1
- Drawback 2

### Risks
- Risk 1
- Risk 2

### Migration Needs
- What needs to change if we adopt this

## References
- Links to code, docs, issues, discussions
```

## Current ADRs

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| 001 | Use PostgreSQL ENUMs for Status Fields | Accepted | 2026-11-18 |
| 002 | JWT Bearer Token Authentication | Accepted | 2026-11-18 |
| 003 | Transactional Bed Assignment with FOR UPDATE | Accepted | 2026-11-18 |
| 004 | Flat-Rate Rent with Bundled Utilities | Accepted | 2026-11-18 |
| 005 | Cash-First Payments with Mandatory OR Numbers | Accepted | 2026-11-18 |
| 006 | Single Boarding House (No Multi-Tenancy) | Accepted | 2026-11-18 |
| 007 | Role-Based Access Control (OWNER > CARETAKER > TENANT) | Accepted | 2026-11-18 |
| 008 | Rules Acknowledgment via Activity Logs (No Schema Change) | Accepted | 2026-12-10 |

## Creating New ADRs

1. Copy the template above
2. Number sequentially (check existing ADRs)
3. Place in this directory
4. Update this README table
5. Reference in relevant documentation