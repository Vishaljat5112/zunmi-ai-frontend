import { test, expect } from '@playwright/test';

test.describe('Public Routes & Protected Redirects (E2E)', () => {
  test('loads the public landing page without uncaught page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('redirects unauthenticated visitors away from admin routes to login', async ({ page }) => {
    await page.goto('/admin/seo-marketing');
    await expect(page).toHaveURL(/\/login/);
  });
});
