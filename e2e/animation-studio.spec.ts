import { test, expect } from '@playwright/test';

test.describe('Animation Character Studio (TASK-037 E2E)', () => {
  test('renders honest Experimental badge and real concept-art workflow without fake playback', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('zunme_token', 'e2e-user-token');
    });

    await page.route('**/api/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: { id: 'usr_1', name: 'Studio User', email: 'studio@zunme.ai', role: 'USER' }
        })
      })
    );

    await page.route('**/api/images/health', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, available: true, model: 'flux-schnell' })
      })
    );

    await page.goto('/user/animation');
    await expect(page.getByText(/Experimental/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Export MP4/i })).toHaveCount(0);
  });
});
