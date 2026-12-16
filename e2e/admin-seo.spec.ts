import { test, expect } from '@playwright/test';

test.describe('Admin SEO & Marketing Management (REM-05 E2E)', () => {
  test('renders SEO projects, keywords, and write controls for authenticated admin', async ({ page }) => {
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

    await page.route('**/api/admin/seo/overview', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          metrics: { totalProjects: 1, totalKeywords: 1, totalBacklinks: 10 },
          keywords: [
            {
              id: 'kw_1',
              project_id: 'proj_1',
              project_name: 'Zunme Core',
              domain: 'zunme.ai',
              keyword: 'ai workspace',
              search_volume: 4200,
              difficulty: 34,
              current_rank: 4,
              status: 'ACTIVE'
            }
          ]
        })
      })
    );

    await page.route('**/api/admin/seo/projects', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          projects: [
            {
              id: 'proj_1',
              name: 'Zunme Core',
              domain: 'zunme.ai',
              organic_traffic: 12000,
              keyword_count: 1
            }
          ]
        })
      })
    );

    await page.goto('/admin/seo-marketing');
    await expect(page.getByText('ai workspace')).toBeVisible();
    await expect(page.getByRole('button', { name: /Add Keyword/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /New Project/i })).toBeVisible();
  });
});
