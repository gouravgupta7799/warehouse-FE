# Warehouse Management System (UI)

A warehouse management app for a 5×5 floor (A1 is the transfer point; 24 storage locations).

- Technicians load and unload pallets.
- Auditors inspect stock and a 7-day occupancy dashboard.
- Admins can do everything, including managing users.

This repo is the React + TypeScript frontend and its Playwright suite. The API is a separate Django REST Framework repo.

- **Design and decisions:** [DESIGN.md](DESIGN.md)
- **AI usage:** [AI_USAGE.md](AI_USAGE.md)
- **API repository:** _TBD: GitHub URL_ ([setup README](_TBD_/blob/main/README.md))
- **Hosted UI:** _TBD_ · **Hosted API:** _TBD_ · **Login:** _TBD_/login

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician`. Hosted passwords are submitted separately and are not in this repo.

## Stack and runtimes

- **Node.js:** 20.19+ or 22.12+ (developed on 23.2; `.nvmrc` says 22)
- **npm:** 10
- **App:** React 19, TypeScript 5.9, Vite 8, MUI 9, React Router 7, Recharts 3
- **Tests:** Playwright 1.65 (Chromium)
- **API:** Python 3.12, Django 5.2, Django REST Framework. See the API README.

## Run locally

1. Start the API (full steps in the API README):

   ```bash
   # in the API repo
   pip install -r requirements.txt
   export SQLITE_PATH=./db.sqlite3 EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...
   python manage.py migrate --noinput
   python manage.py seed_demo          # idempotent: demo users, layout, sample stock and history
   python manage.py runserver 127.0.0.1:8000 --noreload
   ```

2. Start the UI:

   ```bash
   npm install
   API_BASE_URL=http://127.0.0.1:8000 HOST=127.0.0.1 PORT=5173 npm start
   ```

   Open http://127.0.0.1:5173 and sign in as a demo user.

`npm run build` type-checks and creates a static production build in `dist/`.

## Environment variables

| Variable | Used by | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL` | UI build and dev server | `http://127.0.0.1:8000` | API origin. The first non-empty value wins and is baked in at build or start time. |
| `HOST`, `PORT` | `npm start` | `127.0.0.1`, `5173` | Dev server address. |
| `UI_BASE_URL` (or `BASE_URL`) | Playwright | `http://127.0.0.1:5173` | UI under test. |
| `API_BASE_URL` | Playwright | `http://127.0.0.1:8000` | Test setup, cleanup and server-side assertions. |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_{USERNAME,PASSWORD}` | Playwright (and API seed) | usernames `demo_*` | Demo credentials. Never hard-coded. |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Playwright | `test-results/results.json` | Full JSON report path. |

`.env.example` lists them all with placeholder values.

## Tests

```bash
npx playwright install chromium   # once
npm test                          # = playwright test (Chromium, list + JSON reporter)
```

**Preconditions:**
- The UI and API are already running. There is no Playwright `webServer`, because the evaluator starts both.
- The API has been seeded with the same `EVAL_*` credentials the tests read.

**How the tests prepare and clean up data:**
- Tests run serially (one worker) because they share one warehouse.
- Each test makes its own data through the API, using unique `E2E-…` pallet numbers and `e2e_…` usernames.
- Each test frees locations it needs, and removes its own pallets and users afterwards.
- Because of this, the suite can be rerun against the same database without a reset.

**What is covered (17 tests in `e2e/`):**

- **Auth and roles:**
  - A wrong password is rejected.
  - Unauthenticated visitors are redirected to login.
  - Each role sees the right navigation and actions.
  - The auditor is read-only in the UI and gets a 403 from the API.
  - Shuttle values match the database.
  - Logout works.
- **Stock operations:**
  - A load through the dialog shows on the map and in pallet details, and is persisted on the server.
  - An unload removes the pallet from stock.
  - The form blocks incomplete input.
  - A duplicate pallet number shows the server's error.
  - The API refuses loads into A1 or an occupied location.
  - A stale unload is refused.
- **Live updates:** a change made in another session appears on the map within 5 seconds.
- **Dashboard:** counts match the map, history has 7 days with occupied + free = 24, and the chart and tables render.
- **User admin:**
  - An admin creates a technician, resets their password and removes their access, each checked by real login attempts.
  - Demo and admin accounts are protected from changes.

**Recorded results** (local run, Windows 11, Node 23.2, Chromium from Playwright 1.65.1, fresh seeded SQLite):
- `17 passed (1.6m)`
- A second run against the same database also gave `17 passed (1.6m)`, which shows the suite is repeatable.
- No tests are skipped or failing.

API unit tests: `python manage.py test` in the API repo (25 tests, passing).

## Known limitations

- The map uses polling (every 3 s while the tab is visible), not push. Another session's change shows within about 3 s.
- Tokens don't expire. They're revoked on logout, deactivation and password reset.
- The token is kept in `localStorage`, which is a simple choice that a successful XSS attack could read (see DESIGN.md).
- The hosted free tier may sleep, so the first request after idle can take a while (details to follow once deployed).
- One shuttle only. Its status can be edited only through the Django admin; the brief didn't require simulating it.
