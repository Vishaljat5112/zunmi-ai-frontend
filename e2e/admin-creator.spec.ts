import { test, expect } from '@playwright/test';

test.describe('Admin Creator Verification & Payout Approvals (TASK-022 E2E)', () => {
  test('navigates across Submissions, Creator Badges, and Payout Approvals tabs', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('zunme_token', 'e2e-admin-token');
    });

    await page.route('**/api/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: { id: 'adm_1', name: 'Admin User', email: 'admin@zunme.ai', role: 'ADMIN' }
        })
      })
    );

    await page.route('**/api/admin/creator/submissions', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, submissions: [] }) })
    );

    await page.route('**/api/admin/creator/profiles', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          profiles: [
            {
              id: 'cp_1',
              user_id: 'usr_1',
              display_name: 'Ava Design Lab',
              tier_level: 'Tier 2',
              is_verified: false,
              total_earnings: 950,
              pending_balance: 200,
              followers_count: 500,
              total_submissions: 3,
              approved_submissions: 2
            }
          ]
        })
      })
    );

    await page.route('**/api/admin/creator/payouts', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          payouts: [
            {
              id: 'po_1',
              creator_id: 'usr_1',
              amount: 120,
              status: 'PENDING',
              payout_method: 'Direct Bank / ACH',
              requested_at: '2026-12-15T10:00:00.000Z',
              creator_name: 'Ava Design Lab'
            }
          ]
        })
      })
    );

    await page.goto('/admin/creators');
    await page.getByRole('tab', { name: /Creator Badges/i }).click();
    await expect(page.getByText('Ava Design Lab')).toBeVisible();
    await expect(page.getByRole('button', { name: /Verify Badge/i })).toBeVisible();

    await page.getByRole('tab', { name: /Payout Approvals/i }).click();
    await expect(page.getByText('po_1')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Approve$/i })).toBeVisible();
  });
});
