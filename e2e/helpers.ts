import { expect, request, type APIRequestContext, type Page } from '@playwright/test';

export const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '');

export type RoleKey = 'admin' | 'auditor' | 'technician';

/** Demo credentials come only from the environment (never hard-coded). */
export function credentials(role: RoleKey) {
  const prefix = `EVAL_${role.toUpperCase()}`;
  const username = process.env[`${prefix}_USERNAME`] || `demo_${role}`;
  const password = process.env[`${prefix}_PASSWORD`];
  if (!password) throw new Error(`${prefix}_PASSWORD is not set. See README "Running the tests".`);
  return { username, password };
}

/** Unique per run so repeated runs never collide with earlier data. */
export const uniqueId = (prefix = 'E2E') =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1e4)}`;

export async function loginUI(page: Page, role: RoleKey) {
  const { username, password } = credentials(role);
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('current-user')).toContainText(username);
}

/** Authenticated API client for test setup, cleanup and server-side assertions. */
export async function apiAs(role: RoleKey): Promise<APIRequestContext> {
  const anon = await request.newContext({ baseURL: API_BASE_URL });
  const res = await anon.post('/api/auth/login/', { data: credentials(role) });
  expect(res.ok(), `API login as ${role} failed: ${res.status()}`).toBeTruthy();
  const { token } = await res.json();
  await anon.dispose();
  return request.newContext({ baseURL: API_BASE_URL, extraHTTPHeaders: { Authorization: `Token ${token}` } });
}

export interface ApiLocation {
  code: string;
  kind: string;
  is_occupied: boolean;
  pallet: { pallet_number: string } | null;
}

export async function getMap(api: APIRequestContext): Promise<ApiLocation[]> {
  const res = await api.get('/api/locations/');
  expect(res.ok()).toBeTruthy();
  return (await res.json()).locations;
}

export async function freeLocations(api: APIRequestContext): Promise<string[]> {
  return (await getMap(api)).filter((l) => l.kind === 'storage' && !l.is_occupied).map((l) => l.code);
}

/**
 * Make sure at least `count` storage locations are free, unloading earlier
 * E2E pallets first (never sample/demo stock unless unavoidable).
 */
export async function ensureFree(api: APIRequestContext, count = 2) {
  let map = await getMap(api);
  const free = () => map.filter((l) => l.kind === 'storage' && !l.is_occupied).length;
  const occupied = map
    .filter((l) => l.pallet)
    .sort((a, b) => Number(b.pallet!.pallet_number.startsWith('E2E')) - Number(a.pallet!.pallet_number.startsWith('E2E')));
  for (const loc of occupied) {
    if (free() >= count) break;
    await api.post('/api/operations/unload/', { data: { location: loc.code } });
    map = await getMap(api);
  }
}

export async function loadViaApi(api: APIRequestContext, location: string, palletNumber = uniqueId()) {
  const res = await api.post('/api/operations/load/', {
    data: {
      pallet_number: palletNumber,
      barcode: palletNumber.replace(/[^A-Z0-9-]/gi, ''),
      product_name: 'E2E Test Goods',
      quantity: 7,
      location,
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  return palletNumber;
}

/** Unload every pallet a test created (pallet numbers starting with E2E). */
export async function cleanupE2EPallets(api: APIRequestContext) {
  for (const loc of await getMap(api)) {
    if (loc.pallet?.pallet_number.startsWith('E2E')) {
      await api.post('/api/operations/unload/', { data: { location: loc.code } });
    }
  }
}
