# UI Reconstruction Documentation

This directory contains artifacts from the UI reconstruction workflow — analyzing PNG mockups and reconstructing them in the project's frontend stack.

## Workflow Overview

```
PNG Mockups → Design Tokens → Component Map → React Components → Browser Screenshots → Visual Comparison → Iterate
```

## Artifacts

| File | Description |
|------|-------------|
| `design-tokens.json` | Extracted colors, typography, spacing, shadows, border-radius |
| `component-map.md` | Component hierarchy with props and status (new/existing) |
| `comparison-report.md` | Visual comparison results with screenshots and diffs |
| `reconstruction-log.md` | Iteration log with fixes applied |

## Source Mockups

| Mockup | Target Route | Status |
|--------|--------------|--------|
| `log-in screen.png` | `/login` | ⏳ Pending |
| `role selection.png` | `/role-selection` | ⏳ Pending |
| `owner dashboard` | `/owner/*` | ⏳ Pending |
| `caretaker dashboard` | `/caretaker/*` | ⏳ Pending |
| `tenant dashboard.png` | `/tenant/*` | ⏳ Pending |
| `tenant registration.png` | `/register` | ⏳ Pending |
| `caretaker OR entry.png` | `/caretaker/payments/entry` | ⏳ Pending |
| `tenant billing history.png` | `/tenant/billing` | ⏳ Pending |
| `digital receipt.png` | `/tenant/receipts/:id` | ⏳ Pending |
| `bedspace dashboard.png` | `/caretaker/rooms` | ⏳ Pending |
| `assign tenant to vacant bed.png` | Contract creation flow | ⏳ Pending |
| `forgot password.png` | `/forgot-password` | ⏳ Pending |

## Visual Comparison Thresholds

| Metric | Threshold |
|--------|-----------|
| Structural Similarity (SSIM) | ≥ 0.90 |
| Pixel Difference | ≤ 2% |
| Color Delta E (primary) | ≤ 3.0 |
| Spacing Tolerance | ±4px |
| Typography | Exact match (family, weight, size) |

## Breakpoints for Verification

| Breakpoint | Width | Device |
|------------|-------|--------|
| Desktop | 1440px | Large desktop |
| Tablet Landscape | 1024px | iPad landscape |
| Tablet Portrait | 768px | iPad portrait |
| Mobile | 390px | iPhone 12/13/14 |

## Tools Required

- **Playwright** — Browser automation, screenshot capture
- **pixelmatch** or **resemblejs** — Pixel-level comparison
- **Node.js 22+** — For design-taste-frontend skill scripts
- **Chrome/Chromium** — For browser automation

## Design-Taste-Frontend Integration

All reconstructed pages follow the `design-taste-frontend` skill:
- RenTahanan is **"software" kind** (SaaS/management system)
- Hero entrance on load (`data-enter`)
- One or two dealt moments per page
- Equal left/right edges
- Hover micro-animations (2px lift, 1.02-1.03 zoom)
- Real icons, real photographs where applicable
- Shader effects allowed (tech/fintech category)
- Gate checks at 1440, 1024, 768, 390 required

## Process for Each Page

1. **Analyze** mockup → extract tokens, identify components
2. **Map** components → existing vs new, define props
3. **Implement** page using mapped components
4. **Run** Playwright → capture screenshots at 4 breakpoints
5. **Compare** with mockup → generate diff report
6. **Fix** discrepancies → iterate until PASS
7. **Document** in comparison-report.md

## Status Definitions

- **PASS** — All breakpoints meet thresholds
- **REVIEW** — Minor discrepancies, acceptable for now
- **FAIL** — Significant discrepancies, must fix
- **BLOCKED** — Missing dependency (Playwright, fonts, etc.)