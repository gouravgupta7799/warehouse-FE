import { expect, test } from '@playwright/test';
import { apiAs, credentials, loginUI } from './helpers';

test.describe('Authentication and role-based access', () => {
  test('rejects a wrong password with a clear message', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(credentials('technician').username);
    await page.getByLabel('Password').fill('definitely-wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('Invalid username or password');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('unauthenticated visitors are sent to login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('technician can operate but cannot see dashboard or users', async ({ page }) => {
    await loginUI(page, 'technician');
    const nav = page.getByRole('tablist', { name: 'Main navigation' });
    await expect(nav.getByRole('tab', { name: 'Map' })).toBeVisible();
    await expect(nav.getByRole('tab', { name: 'Shuttle' })).toBeVisible();
    await expect(nav.getByRole('tab', { name: 'Dashboard' })).toHaveCount(0);
    await expect(nav.getByRole('tab', { name: 'Users' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Load pallet' })).toBeVisible();

    await page.goto('/dashboard');
    await expect(page.getByText('Your role does not have access to this page.')).toBeVisible();
  });

  test('auditor is read-only in the UI and blocked by the API', async ({ page }) => {
    await loginUI(page, 'auditor');
    await expect(page.getByTestId('warehouse-grid')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load pallet' })).toHaveCount(0);

    const occupied = page.locator('[data-state="occupied"]').first();
    if (await occupied.count()) {
      await occupied.click();
      await expect(page.getByTestId('pallet-details')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Unload to A1' })).toHaveCount(0);
    }

    // Backend enforcement, independent of the UI.
    const api = await apiAs('auditor');
    const load = await api.post('/api/operations/load/', {
      data: { pallet_number: 'E2E-AUDIT', barcode: '99999999', product_name: 'x', quantity: 1, location: 'E5' },
    });
    expect(load.status()).toBe(403);
    expect((await api.get('/api/users/')).status()).toBe(403);
    expect((await api.get('/api/dashboard/')).status()).toBe(200);
    await api.dispose();
  });

  test('admin sees every area', async ({ page }) => {
    await loginUI(page, 'admin');
    const nav = page.getByRole('tablist', { name: 'Main navigation' });
    for (const name of ['Map', 'Shuttle', 'Dashboard', 'Users']) {
      await expect(nav.getByRole('tab', { name })).toBeVisible();
    }
    await expect(page.getByRole('button', { name: 'Load pallet' })).toBeVisible();
  });

  test('every role can view the shuttle status from the database', async ({ page }) => {
    const api = await apiAs('auditor');
    const shuttle = await (await api.get('/api/shuttle/')).json();
    await api.dispose();

    await loginUI(page, 'auditor');
    await page.getByRole('tab', { name: 'Shuttle' }).click();
    await expect(page.getByTestId('shuttle-id')).toHaveText(shuttle.identifier);
    await expect(page.getByTestId('shuttle-battery')).toHaveText(`${shuttle.battery_percent}%`);
    await expect(page.getByTestId('shuttle-status')).toHaveText(shuttle.status_label);
  });

  test('logging out returns to the login page', async ({ page }) => {
    await loginUI(page, 'technician');
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
});
