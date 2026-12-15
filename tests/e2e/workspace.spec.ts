import { test, expect } from '@playwright/test';

test('private workspace: sign in, import, review, track, search, command palette, export, delete, and sign out', async ({ page, context }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Saved for later. Ready for what’s next.' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('landing-desktop.png'), fullPage: true });

  const anonymous = await context.request.get('/api/jobs');
  expect(anonymous.status()).toBe(401);

  await context.addCookies([{ name: 'bookmark_session', value: 'x'.repeat(43), domain: 'localhost', path: '/' }]);
  await page.goto('/dashboard');
  await expect(page).toHaveURL('/');

  const auth = await context.request.get('/api/auth', { maxRedirects: 0 });
  expect(auth.status()).toBe(303);
  const state = new URL(auth.headers().location).searchParams.get('state');
  expect(state).toBeTruthy();

  await page.goto(`/auth/callback?code=fixture&state=${state}`);
  await expect(page).toHaveURL('/dashboard');
  await expect(page.getByRole('button', { name: 'Sync from X' })).toBeVisible();

  await page.getByRole('button', { name: 'Sync from X' }).click();
  await expect(page.getByText('5 posts fetched · 10 processing steps · Run finished')).toBeVisible({ timeout: 90000 });
  await expect(page.getByRole('link', { name: 'Product engineering internship' }).first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('dashboard-desktop.png'), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath('dashboard-mobile.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.getByRole('link', { name: 'Roles', exact: true }).click();
  const statusSaved = page.waitForResponse(response => response.url().includes('/api/bookmarks/') && response.request().method() === 'PATCH');
  await page.getByRole('combobox', { name: /Status for Product engineering internship/ }).selectOption('applied');
  expect((await statusSaved).status()).toBe(200);
  await expect(page.getByRole('combobox', { name: /Status for Product engineering internship/ })).toHaveValue('applied', { timeout: 15000 });
  await page.reload();
  await expect(page.getByRole('combobox', { name: /Status for Product engineering internship/ })).toHaveValue('applied');

  await page.getByRole('link', { name: 'Board', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^applied\s+1$/ })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('roles-board.png'), fullPage: true });

  await page.getByRole('link', { name: 'Product engineering internship', exact: true }).click();
  await page.getByLabel('Role title').fill('Reviewed engineering internship');
  await page.getByRole('button', { name: 'Save reviewed details' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Role title')).toHaveValue('Reviewed engineering internship');
  await page.screenshot({ path: testInfo.outputPath('bookmark-editor.png'), fullPage: true });

  await page.getByRole('button', { name: 'Archive bookmark' }).click();
  await expect(page.getByRole('button', { name: 'Keep active' })).toBeVisible();
  await page.getByRole('link', { name: 'Archive', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Reviewed engineering internship', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Reviewed engineering internship', exact: true }).click();
  await page.getByRole('button', { name: 'Keep active' }).click();
  await expect(page.getByRole('button', { name: 'Archive bookmark' })).toBeVisible();

  // Command palette (Cmd/Ctrl+K) jump to Search, and URL-persisted search across reload
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog', { name: 'Quick command palette' })).toBeVisible();
  await page.getByRole('option', { name: 'Navigate to Search' }).click();
  await expect(page).toHaveURL('/dashboard/search');

  await page.getByRole('textbox', { name: 'Search your bookmarks' }).fill('remote engineering');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Reviewed engineering internship', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Reviewed engineering internship', exact: true })).toBeVisible();

  for (const name of ['Hackathons', 'Tools', 'Resources', 'Needs review']) {
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
  }

  // Quoted-post preservation in Needs review and permanent delete flow
  await page.getByRole('link', { name: 'UNSORTED: An idea worth coming back to.', exact: true }).click();
  await expect(page.getByText('Quoted thread insight worth saving')).toBeVisible();
  await page.getByRole('button', { name: 'Delete bookmark' }).click();
  await page.getByRole('button', { name: 'Confirm permanent delete' }).click();
  await expect(page).toHaveURL('/dashboard/review');

  await page.getByRole('link', { name: 'Connection & settings' }).first().click();
  await page.getByLabel('Graduation year').fill('2028');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Preferences saved.' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Graduation year')).toHaveValue('2028');

  const jsonExport = await context.request.get('/api/export?format=json');
  expect(jsonExport.status()).toBe(200);
  expect((await jsonExport.json()).count).toBe(4);

  const rejected = await context.request.patch('/api/settings', {
    headers: { origin: 'https://untrusted.example' },
    data: { graduation_year: 2020, timezone: 'UTC' },
  });
  expect(rejected.status()).toBe(403);

  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/dashboard');
  await expect(page).toHaveURL('/');
  expect(errors).toEqual([]);
});
