# Frontend tasks (React + TypeScript)

## Setup
- [x] Vite + React + TS, component library (MUI), Node version documented
- [x] `npm start` honours `HOST`/`PORT`
- [x] API base URL from `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL`
- [x] `.env.example`

## Auth & layout
- [x] Login page, token storage, logout, `/me`
- [x] Role-aware navigation + route guards
- [x] Responsive app shell (desktop + mobile)

## Pages
- [x] Warehouse map: 5×5 grid, labels, legend, green free / red occupied + text, distinct A1
- [x] Polling refresh (≤5s) + refresh after own operations
- [x] Pallet details on selecting occupied location
- [x] Load dialog (technician/admin): form validation, server error display
- [x] Unload action with confirmation (technician/admin)
- [x] Shuttle status page
- [x] Auditor dashboard: counts, 7-day chart, pallet inspection table
- [x] User admin (admin): create, role, reset password, remove access

## Playwright
- [x] Config: Chromium, baseURL from `UI_BASE_URL`/`BASE_URL`, list + JSON reporter (`PLAYWRIGHT_JSON_OUTPUT_FILE`), no `webServer`
- [x] Credentials from `EVAL_*` env
- [x] Tests: login per role, load → map updates, unload, validation failure, auditor can't load (UI + API 403), admin user mgmt, cross-session update
- [x] Record command + results

## Docs (primary, at repo root)
- [x] `README.md` (links, runtimes, setup, env vars, tests, limitations, demo usernames only)
- [x] `DESIGN.md` (interpretation, architecture, permissions, validation, chart meaning, trade-offs)
- [x] `AI_USAGE.md`

## Deploy
- [ ] Host UI (free, HTTPS) pointed at hosted API
