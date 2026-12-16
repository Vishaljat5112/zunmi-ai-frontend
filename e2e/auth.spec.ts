import { test, expect } from '@playwright/test';

test.describe('Authentication Screens (E2E)', () => {
  test('renders login page with email/password inputs and submit button', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in|log in/i }).first()).toBeVisible();
  });

  test('renders registration page with account creation fields', async ({ page }) => {
    await page.goto('/register');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /create|sign up|register/i }).first()).toBeVisible();
  });
});
