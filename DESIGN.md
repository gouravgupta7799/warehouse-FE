# Design

## Interpretation of the brief

**The floor**
- 25 fixed locations, A1–E5.
- A1 is a transient transfer point. It is never stock and is never "occupied".
- Capacity is the other 24 storage locations, one pallet each.

**Load**
- Load represents palletising at A1 and then the shuttle moving the pallet straight to the destination. It happens as one instant step.
- The pallet doesn't wait at A1.

**Unload**
- Unload moves a pallet from storage back to A1, where it leaves stock straight away (no separate tray-clear step).
- The pallet record is deleted, and a movement record keeps its details.

**Roles**

| Capability | Admin | Auditor | Technician |
| --- | :-: | :-: | :-: |
| Map, pallet details, shuttle status | ✓ | ✓ | ✓ |
| Load / unload | ✓ | | ✓ |
| Dashboard, movement log | ✓ | ✓ | |
| User administration | ✓ | | |

## Architecture

```
React SPA (Vite, MUI)  ──HTTPS + "Authorization: Token …"──▶  Django REST Framework API  ──▶  SQLite (local) / Postgres (hosted)
     polls /api/locations/ every 3 s
```

**UI structure (`src/`)**
- `api.ts`: typed fetch client. It turns API errors into `ApiError`, carrying the headline `detail` plus per-field messages.
- `auth.tsx`: token login, `/me` check on startup, logout. Any 401 sends the user back to login.
- `usePolling.ts`: polling hook. It pauses while the tab is hidden and refetches when the tab becomes visible.
- `pages/`: map, shuttle, dashboard, users, login.
- `components/`: the grid with legend, the load dialog, the pallet details.
- Route guards hide pages a role can't use. This is only a convenience; the API is the actual enforcement.

**API structure**
- `accounts` app: custom `User` with a `role`; DRF permission classes for each role.
- `warehouse` app: models, plus a service layer (`services.py`) that every stock change goes through.

**Data model**

```
User(role: admin|auditor|technician, is_demo)
Location(code A1..E5, column, row, kind: transfer|storage)
Pallet(pallet_number UNIQUE, barcode UNIQUE, product_name, quantity 1..100000,
       location ONE-TO-ONE → Location, loaded_at, loaded_by → User)
Movement(action load|unload, location → Location, snapshot of pallet fields,
         performed_by → User (SET NULL) + username snapshot, created_at)   — append-only
Shuttle(identifier, status, battery_percent 0..100, last_operation_at)
```

- **Pallet** means "currently in stock". The one-to-one link to Location means the database itself enforces one pallet per location.
- **Unique pallet numbers and barcodes** apply only to stock on hand. A pallet that has left can come back.
- **Movement** is the audit trail and the only source for history.

## Workflows and safeguards

**Load: `POST /api/operations/load/`**

1. Validation. Inputs are trimmed and normalised.
   - **Pallet number:** upper-cased; letters, digits, `-` and `_`; up to 32 characters.
   - **Barcode:** 4–64 letters, digits or `-`.
   - **Product name:** whitespace collapsed; up to 120 characters.
   - **Quantity:** a whole number from 1 to 100,000.
   - **Location:** A1–E5.
2. In one transaction:
   - Lock the shuttle row and refuse if the shuttle is in maintenance or offline.
   - Lock the location row.
   - Refuse A1 (400).
   - Refuse an occupied location (409).
   - Refuse a pallet number or barcode already in stock (400, error on that field).
   - Create the pallet and its movement record.
3. If a concurrent request wins the race anyway, the database's unique constraints raise an error that comes back as a 409 "refresh and try again". Stock is never corrupted.

**Unload: `POST /api/operations/unload/ {location, pallet_number?}`**
- Uses the same locking as load.
- Unloading an empty location returns 409.
- **Stale-map guard:** the UI sends the pallet number the user saw. If the location now holds a different pallet, the API refuses with 409 instead of unloading the wrong pallet.
- The UI asks for confirmation first, because the pallet leaves stock.

**Feedback in the UI**
- The load dialog validates the same rules on the client for quick feedback. Server messages appear next to the relevant field and as a banner.
- Success and failure are shown in a snackbar, and the map refreshes straight away.
- If the location you picked is taken by someone else while the dialog is open, the dialog warns you.
- If polling fails, the map keeps the last known state and shows a warning.

**Map display**
- **Colour:** green for free, red for occupied, indigo with a dashed border for A1.
- **Text on every cell:** "Free", "Occupied" or "Transfer", plus the pallet number on wider screens.
- **Screen readers:** each cell has an `aria-label`.
- **Legend:** explains the three states.
- **Layout:** the grid shrinks to fit a 390 px-wide phone without horizontal scroll, and dialogs go full-screen on small screens.

**Users (admin only)**
- **What an admin can do:**
  - Create auditors and technicians. The admin role can't be assigned through the API (the brief asks admins to assign auditor and technician roles).
  - Change a user's role.
  - Reset a user's password. This revokes the user's tokens.
  - Remove access by deactivating the account. This also revokes the user's tokens, so it takes effect immediately.
  - Delete a user. History keeps a snapshot of the username.
- **Protected accounts:** the API refuses changes to the caller's own account, to any admin account, and to `is_demo` accounts. This prevents self-lockout and stops a reviewer breaking the shared hosted demo.
- **Passwords:** at least 8 characters, no whitespace, and Django's common-password and all-numeric checks.

**Authentication**
- DRF tokens are sent in the `Authorization` header. Because no cookies are involved, CSRF isn't relevant for the API, and CORS only has to allow the UI origin.
- Login is rate-limited (60 attempts per minute, configurable).
- The error message for an unknown user, a wrong password and a deactivated account is identical, so it doesn't reveal which accounts exist.

## Historical chart: what a day's value means

- For each of the last 7 calendar days (time zone `WAREHOUSE_TIME_ZONE`, default UTC), **occupied** is the number of pallets in stock at the end of that day. That is all loads minus all unloads up to midnight.
- **Free** = 24 − occupied.
- **Today** is a running value ("now"), so it always equals the live map.
- The table under the chart also shows each day's number of loads and unloads.

**Why it's calculated from the log**
- History is computed by replaying the append-only `Movement` log, not from stored snapshots.
- Every pallet in stock was created by a load movement, so the replay reproduces current state exactly and can never drift from it.

**Sample history**
- `seed_demo` (on an empty warehouse only) replays a fixed sequence through the same service layer used by real operations. It uses a fixed random seed and fixed end-of-day targets for the previous 6 days.
- So the sample history is the real movement log of the sample stock, not separate made-up numbers.
- The dates are relative to the day the seed runs, so a freshly seeded database always shows a populated week.

## Assumptions

- A single shuttle, with its values stored in the database. Status changes come only from the Django admin (no simulation required).
- Operations are refused while the shuttle is in maintenance or offline. Battery level doesn't block operations.
- One location holds exactly one pallet. Pallet number and barcode each identify one pallet in stock.
- The data is synthetic. Product names are free text, with no product catalogue.

## Trade-offs

- **Polling vs push:** polling every 3 s is simple, works through any hosting proxy, and meets the 5 s requirement. WebSockets or SSE would cut latency and load but add infrastructure.
- **Token in `localStorage`:** simple, and survives a page reload. An httpOnly cookie would resist XSS better but needs CSRF handling and same-site cookies across two hosted domains. React's escaping and the lack of any raw-HTML rendering reduce the XSS risk.
- **Deleting pallets on unload** keeps "in stock" queries and constraints trivial. The `Movement` log keeps the full history.
- **History computed on read** is always consistent. At this scale (tens of movements a day), 7 small aggregate queries are cheap. A busy site would want daily snapshots.

## Deferred work

- Token expiry and refresh, and an audit log of user-admin actions.
- A UI for editing shuttle status, and simulated battery and status.
- Pagination and filters for the movement log in the UI (the API already supports `/api/movements/?page=&action=`).
- Visual regression and accessibility (axe) checks in the Playwright suite.
