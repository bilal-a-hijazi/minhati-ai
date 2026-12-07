# Minhati AI — Pre-cleanup audit
Date: 2026-12-07
Target: `main` snapshot at `ee7a2f0e0decbc6e6e887841ab2d04ae92b87c8a`
Working branch: `cleanup/audit-and-fixes-2026-12-07`
Backup branch preserved: `backup/pre-cleanup-2026-12-06`

## Scope and safety
- Audit is limited to the GitHub front-end files: `index.html`, `app.js`, and `styles.css`.
- No Cloudflare Worker, D1 database, secrets, or deployment settings were changed.
- No production/default-branch files were changed during this first pass.
- The backup branch was not modified.

## Snapshot
- `index.html`: 267,878 characters; loads `app.js?v=17` and `styles.css?v=6.8`.
- `app.js`: 473,229 characters, approximately 8,351 lines.
- `styles.css`: 188,599 characters, approximately 2,071 lines.
- The HTML references Google Identity Services and the Google Fonts stylesheet.
- The JavaScript contains 358 top-level function declarations; no duplicate top-level function names were detected by the static scan.
- 37 `addEventListener` call sites were detected.
- 15 distinct literal localStorage keys were detected. These keys must be treated as persistent user data contracts and must not be renamed or removed during cleanup without migration planning.

## Findings requiring careful review
1. The stylesheet contains repeated selectors and repeated media-query blocks. These may be intentional cascade overrides; they are not safe to delete based on selector repetition alone. A computed-style/browser comparison is required before consolidation.
2. The application is a large single JavaScript bundle with many inline event-handler patterns. Refactoring event wiring without full interaction tests could break existing navigation and tools.
3. The HTML includes two data-URI SVG icons that each use an internal SVG gradient id named `g`. These are separate embedded SVG documents, not duplicate HTML element IDs.
4. Static source inspection alone cannot prove a function or CSS rule is unused. No code was deleted in this pass.

## Next safe steps
1. Validate HTML structure and JavaScript syntax with a browser/runtime or CI check.
2. Exercise key workflows: login, profile save/load, documents, opportunity search, eligibility analysis, AI assistant, language/theme switching, and mobile navigation.
3. Trace each CSS override to its component and verify computed styles before consolidation.
4. Make small isolated fixes on this branch, with a test after each change.
5. Keep production deployment separate until the user explicitly approves it.
