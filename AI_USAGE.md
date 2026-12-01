# AI usage

## Tools

- **Claude Code**, Anthropic's coding agent, running in VS Code. I used it throughout.

## What it supported

**Planning**
- Read the brief and drafted a task list for each repo (`tasks.md` in each).
- Proposed the architecture: DRF token auth, a service layer, an append-only movement log as the source of history, and a pallet-to-location one-to-one link.

**Implementation**
- Generated most of the code in both repos: Django models, services, views, permissions and management commands; the React pages and components; the Playwright suite.

**Debugging**
- Found that MUI 9 removed system props (`fontWeight`, `display` and others) and `TabIndicatorProps`, and moved them to `sx` and `slotProps`.
- Found that password hashing made the API tests slow, and switched to a fast hasher for tests only.

**Documentation**
- Drafted the README, DESIGN and AI_USAGE files. I reviewed them against the code.

## How outputs were checked

- **API unit tests:** `python manage.py test`, 25 tests, all passing. They cover role permissions, every load/unload rule, user-admin protections, history replay and running the seed twice.
- **Manual API smoke test:** started `runserver` on a fresh SQLite database and used curl to check:
  - health
  - login
  - map summary
  - a load, then an unload
  - an auditor load returning 403
  - a load into A1 returning a 400 with a clear message
  - the CORS preflight from another localhost port
  - today's history row
- **Seed run twice:** confirmed that a second run creates no duplicate users, pallets or movements.
- **Playwright:** all 17 tests passed against the running UI and API, twice in a row on the same database (repeatability check).
- **Type-checking and build:** `tsc -b` and `vite build` both pass.
- **Responsive layout:** took Playwright screenshots at 390 px and 1280 px wide, checked them by eye, and asserted there was no horizontal overflow.

## Concrete corrections made during development

- The initial code used MUI system props that MUI 9 no longer types. The build failed until they were moved into `sx`.
- The first smoke-test script tried to stop the dev server with a broad `taskkill`. That was replaced by stopping only the specific background process.
- Unloaded pallets are deleted rather than flagged, so that "unique pallet number or barcode" applies only to stock on hand. Otherwise a pallet could never be loaded again.
- The dashboard's chart library was split into its own lazy-loaded bundle to shrink the initial download.

## Remaining uncertainty

- Concurrency safety under Postgres relies on `select_for_update` plus unique constraints. The sequential rules are tested, but the race-condition fallback (catching the unique-constraint error and returning 409) is not exercised by any test, and no parallel load test was run.
- The hosted deployment hasn't been verified yet. This file will be updated once it is.
