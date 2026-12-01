import { expect, test, type APIRequestContext } from '@playwright/test';
import { apiAs, cleanupE2EPallets, ensureFree, freeLocations, getMap, loadViaApi, loginUI, uniqueId } from './helpers';

let admin: APIRequestContext;

test.beforeAll(async () => {
  admin = await apiAs('admin');
});
test.beforeEach(async () => {
  await ensureFree(admin, 2);
});
test.afterEach(async () => {
  await cleanupE2EPallets(admin);
});
test.afterAll(async () => {
  await admin.dispose();
});

test.describe('Load and unload', () => {
  test('technician loads a pallet and the map shows it as occupied', async ({ page }) => {
    const [target] = await freeLocations(admin);
    const palletNumber = uniqueId();

    await loginUI(page, 'technician');
    const cell = page.getByTestId(`location-${target}`);
    await expect(cell).toHaveAttribute('data-state', 'free');
    await expect(cell).toContainText('Free');

    await page.getByRole('button', { name: 'Load pallet' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Pallet number').fill(palletNumber);
    await dialog.getByLabel('Barcode').fill('4006381333931');
    await dialog.getByLabel('Product name').fill('Playwright Widgets');
    await dialog.getByLabel('Quantity').fill('42');
    await dialog.getByTestId('load-location').click();
    await page.getByRole('option', { name: target, exact: true }).click();
    await dialog.getByRole('button', { name: 'Load pallet' }).click();

    await expect(page.getByTestId('notice')).toContainText(`Pallet ${palletNumber} loaded to ${target}`);
    await expect(dialog).toBeHidden();
    await expect(cell).toHaveAttribute('data-state', 'occupied');
    await expect(cell).toContainText('Occupied');
    const details = page.getByTestId('pallet-details');
    await expect(details).toContainText(palletNumber);
    await expect(details).toContainText('Playwright Widgets');
    await expect(details).toContainText('42');

    // Persisted on the server, not just in the browser.
    const loc = (await getMap(admin)).find((l) => l.code === target)!;
    expect(loc.pallet?.pallet_number).toBe(palletNumber);
  });

  test('technician unloads a pallet back to A1 and it leaves stock', async ({ page }) => {
    const [target] = await freeLocations(admin);
    const palletNumber = await loadViaApi(admin, target);

    await loginUI(page, 'technician');
    const cell = page.getByTestId(`location-${target}`);
    await expect(cell).toHaveAttribute('data-state', 'occupied');
    await cell.click();
    await expect(page.getByTestId('pallet-details')).toContainText(palletNumber);

    await page.getByRole('button', { name: 'Unload to A1' }).click();
    await page.getByRole('button', { name: 'Confirm unload' }).click();

    await expect(page.getByTestId('notice')).toContainText(`Pallet ${palletNumber} unloaded from ${target}`);
    await expect(cell).toHaveAttribute('data-state', 'free');
    const pallets = await (await admin.get(`/api/pallets/?q=${palletNumber}`)).json();
    expect(pallets).toHaveLength(0);
  });

  test('client-side validation blocks an incomplete load', async ({ page }) => {
    await loginUI(page, 'technician');
    await page.getByRole('button', { name: 'Load pallet' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Pallet number').fill(uniqueId());
    await dialog.getByLabel('Quantity').fill('0');
    await dialog.getByRole('button', { name: 'Load pallet' }).click();
    await expect(dialog.getByText('Barcode is required.')).toBeVisible();
    await expect(dialog.getByText('Product name is required.')).toBeVisible();
    await expect(dialog.getByText('Enter a whole number from 1 to 100000.')).toBeVisible();
    await expect(dialog.getByText('Choose a free storage location.')).toBeVisible();
  });

  test('server rejects a duplicate pallet number and the dialog explains why', async ({ page }) => {
    const [first, second] = await freeLocations(admin);
    const existing = await loadViaApi(admin, first);

    await loginUI(page, 'technician');
    await page.getByRole('button', { name: 'Load pallet' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Pallet number').fill(existing);
    await dialog.getByLabel('Barcode').fill('9780201379624');
    await dialog.getByLabel('Product name').fill('Duplicate test');
    await dialog.getByLabel('Quantity').fill('5');
    await dialog.getByTestId('load-location').click();
    await page.getByRole('option', { name: second, exact: true }).click();
    await dialog.getByRole('button', { name: 'Load pallet' }).click();

    await expect(dialog.getByTestId('load-error')).toContainText('already in stock');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId(`location-${second}`)).toHaveAttribute('data-state', 'free');
  });

  test('API refuses to load into A1 or an occupied location', async () => {
    const [target] = await freeLocations(admin);
    await loadViaApi(admin, target);
    const tech = await apiAs('technician');
    const body = { pallet_number: uniqueId(), barcode: '12345678', product_name: 'x', quantity: 1 };
    const toA1 = await tech.post('/api/operations/load/', { data: { ...body, location: 'A1' } });
    expect(toA1.status()).toBe(400);
    const toOccupied = await tech.post('/api/operations/load/', { data: { ...body, location: target } });
    expect(toOccupied.status()).toBe(409);
    expect((await toOccupied.json()).detail).toContain('already occupied');
    await tech.dispose();
  });

  test('a stale unload (pallet changed in another session) is refused', async () => {
    const [target] = await freeLocations(admin);
    await loadViaApi(admin, target);
    const tech = await apiAs('technician');
    const res = await tech.post('/api/operations/unload/', { data: { location: target, pallet_number: 'E2E-NOT-THIS-ONE' } });
    expect(res.status()).toBe(409);
    expect((await getMap(admin)).find((l) => l.code === target)!.is_occupied).toBe(true);
    await tech.dispose();
  });
});

test.describe('Live updates', () => {
  test('a change made in another session appears on the map within five seconds', async ({ page }) => {
    const [target] = await freeLocations(admin);
    await loginUI(page, 'auditor');
    const cell = page.getByTestId(`location-${target}`);
    await expect(cell).toHaveAttribute('data-state', 'free');

    await loadViaApi(admin, target); // a different session
    await expect(cell).toHaveAttribute('data-state', 'occupied', { timeout: 5_000 });

    await admin.post('/api/operations/unload/', { data: { location: target } });
    await expect(cell).toHaveAttribute('data-state', 'free', { timeout: 5_000 });
  });
});
