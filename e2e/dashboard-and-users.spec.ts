import { expect, request, test } from '@playwright/test';
import { API_BASE_URL, apiAs, loginUI, uniqueId } from './helpers';

test.describe('Auditor dashboard', () => {
  test('shows current counts that match the map and a 7-day history', async ({ page }) => {
    const api = await apiAs('auditor');
    const { summary } = await (await api.get('/api/locations/')).json();
    const dashboard = await (await api.get('/api/dashboard/')).json();
    await api.dispose();

    expect(dashboard.history).toHaveLength(7);
    expect(dashboard.history.at(-1).is_today).toBe(true);
    expect(dashboard.history.at(-1).occupied).toBe(summary.occupied);
    for (const day of dashboard.history) expect(day.occupied + day.free).toBe(24);

    await loginUI(page, 'auditor');
    await page.getByRole('tab', { name: 'Dashboard' }).click();
    await expect(page.getByTestId('stat-occupied')).toHaveText(String(summary.occupied));
    await expect(page.getByTestId('stat-free')).toHaveText(String(summary.free));
    await expect(page.getByTestId('history-chart').locator('.recharts-bar-rectangle').first()).toBeVisible();
    await expect(page.getByRole('table', { name: 'Daily occupancy' }).locator('tbody tr')).toHaveCount(7);
    await expect(page.getByTestId('pallet-table').locator('tbody tr')).toHaveCount(Math.max(summary.occupied, 1));
  });
});

test.describe('User administration', () => {
  test('admin creates a technician, resets the password and removes access', async ({ page }) => {
    const username = uniqueId('e2e').toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const firstPassword = `First-${Date.now()}`;
    const secondPassword = `Second-${Date.now()}`;
    const login = async (password: string) => {
      const ctx = await request.newContext({ baseURL: API_BASE_URL });
      const res = await ctx.post('/api/auth/login/', { data: { username, password } });
      const status = res.status();
      await ctx.dispose();
      return status;
    };

    await loginUI(page, 'admin');
    await page.getByRole('tab', { name: 'Users' }).click();

    const form = page.getByRole('form', { name: 'Create user' });
    await form.getByLabel('Username').fill(username);
    await form.getByLabel('Password').fill(firstPassword);
    await form.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByTestId('users-notice')).toContainText(`Created technician ${username}`);
    const row = page.getByTestId(`user-row-${username}`);
    await expect(row).toContainText('Active');
    expect(await login(firstPassword)).toBe(200);

    await row.getByRole('button', { name: 'Reset password' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('New password').fill(secondPassword);
    await dialog.getByRole('button', { name: 'Set password' }).click();
    await expect(page.getByTestId('users-notice')).toContainText(`Password reset for ${username}`);
    expect(await login(firstPassword)).toBe(400);
    expect(await login(secondPassword)).toBe(200);

    await row.getByRole('button', { name: 'Remove access' }).click();
    await expect(row).toContainText('Removed');
    expect(await login(secondPassword)).toBe(400);

    // Clean up so repeated runs don't accumulate users.
    await row.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(row).toHaveCount(0);
  });

  test('demo and admin accounts are protected from changes', async ({ page }) => {
    await loginUI(page, 'admin');
    await page.getByRole('tab', { name: 'Users' }).click();
    const techRow = page.getByTestId(`user-row-${process.env.EVAL_TECHNICIAN_USERNAME || 'demo_technician'}`);
    await expect(techRow).toContainText('Demo account');
    await expect(techRow.getByRole('button', { name: 'Remove access' })).toHaveCount(0);

    const api = await apiAs('admin');
    const users = await (await api.get('/api/users/')).json();
    const demo = users.find((u: { is_demo: boolean; role: string }) => u.is_demo && u.role === 'technician');
    expect((await api.patch(`/api/users/${demo.id}/`, { data: { is_active: false } })).status()).toBe(403);
    await api.dispose();
  });
});
