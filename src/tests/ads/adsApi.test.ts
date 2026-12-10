import { describe, it, expect, beforeEach } from 'vitest';
import { AUTH_TOKEN_KEY, apiClient } from '../../services/apiClient';
import { createJsonResponse, spyOnFetch } from '../testUtils';

describe('apiClient — Ads Platform HTTP Transport', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(AUTH_TOKEN_KEY, 'ads-jwt-token');
  });

  it('sends authenticated GET/POST/PATCH/DELETE requests for /ads/campaigns', async () => {
    const fetchSpy = spyOnFetch(async (url, init) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer ads-jwt-token');

      if (url.endsWith('/ads/campaigns') && init?.method === 'GET') {
        return createJsonResponse({ success: true, campaigns: [{ id: 'cmp_1', name: 'Test' }] });
      }
      if (url.endsWith('/ads/campaigns') && init?.method === 'POST') {
        return createJsonResponse({ success: true, campaign: { id: 'cmp_2' } });
      }
      if (url.endsWith('/ads/campaigns/cmp%201') && init?.method === 'PATCH') {
        return createJsonResponse({ success: true, campaign: { id: 'cmp_1', status: 'PAUSED' } });
      }
      return createJsonResponse({ success: true, id: 'cmp_1' });
    });

    const list = await apiClient.getAdCampaigns();
    expect(list.campaigns).toHaveLength(1);

    await apiClient.createAdCampaign({
      name: 'Launch Campaign',
      objective: 'PPC_SEARCH',
      budgetAmount: 75,
      budgetType: 'DAILY'
    });
    await apiClient.updateAdCampaign('cmp 1', { status: 'PAUSED' });
    await apiClient.deleteAdCampaign('cmp 1');

    const calls = fetchSpy.mock.calls.map(([u, init]) => ({
      url: String(u),
      method: init?.method,
      body: init?.body ? JSON.parse(String(init.body)) : undefined
    }));

    expect(calls[0]).toMatchObject({ method: 'GET' });
    expect(calls[0].url).toMatch(/\/ads\/campaigns$/);
    expect(calls[1]).toMatchObject({
      method: 'POST',
      body: { name: 'Launch Campaign', objective: 'PPC_SEARCH', budgetAmount: 75, budgetType: 'DAILY' }
    });
    expect(calls[2].url).toMatch(/\/ads\/campaigns\/cmp%201$/);
    expect(calls[2]).toMatchObject({ method: 'PATCH', body: { status: 'PAUSED' } });
    expect(calls[3]).toMatchObject({ method: 'DELETE' });
  });
});
