import { test, expect } from '@playwright/test';

test.describe('Merchant Zone Product CRUD & Profile Persistence (TASK-031 E2E)', () => {
  test('displays persisted merchant store profile and product catalog', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('zunme_token', 'e2e-user-token');
    });

    await page.route('**/api/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: { id: 'usr_1', name: 'Merchant User', email: 'merchant@zunme.ai', role: 'USER' }
        })
      })
    );

    await page.route('**/api/merchant/profile', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          profile: {
            id: 'mer_1',
            userId: 'usr_1',
            storeName: 'Creator Forge Store',
            payoutAccount: 'ACH Bank ****4242',
            status: 'ACTIVE',
            grossRevenue: 240,
            balance: 210
          }
        })
      })
    );

    await page.route('**/api/merchant/transactions', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, transactions: [] }) })
    );

    await page.route('**/api/merchant/products', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          products: [
            {
              id: 'mprod_1',
              sku: 'ZUN-E2E-001',
              title: 'E2E Prompt Kit',
              category: 'AI Content',
              price: 29,
              inventory: 40,
              status: 'ACTIVE_ORGANIC',
              views: 15,
              sales: 2,
              createdAt: '2026-12-16T10:00:00.000Z'
            }
          ]
        })
      })
    );

    await page.goto('/merchant-zone');
    await expect(page.getByLabel(/Store Name/i)).toHaveValue('Creator Forge Store');
    await page.getByRole('button', { name: /Product Listings/i }).click();
    await expect(page.getByText('E2E Prompt Kit')).toBeVisible();
  });
});
