import { describe, it, expect, beforeEach } from 'vitest';
import { AUTH_TOKEN_KEY, apiClient } from '../../services/apiClient';
import { createJsonResponse, spyOnFetch } from '../testUtils';

describe('apiClient — Social Scheduler HTTP Transport', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(AUTH_TOKEN_KEY, 'social-jwt-token');
  });

  it('sends authenticated GET/POST/PUT/DELETE requests for Social accounts, OAuth, and posts', async () => {
    const fetchSpy = spyOnFetch(async (url, init) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer social-jwt-token');

      if (url.endsWith('/social/oauth/status')) {
        return createJsonResponse({ success: true, platforms: {} });
      }
      if (url.endsWith('/social/oauth/linkedin/authorize')) {
        return createJsonResponse({
          success: true,
          platform: 'linkedin',
          configured: true,
          authUrl: 'https://linkedin.test/oauth'
        });
      }
      if (url.endsWith('/social/accounts/connect')) {
        return createJsonResponse({ success: true, account: { id: 'acc_1' } });
      }
      if (url.endsWith('/social/posts') && init?.method === 'POST') {
        return createJsonResponse({ success: true, post: { id: 'post_1' } });
      }
      return createJsonResponse({ success: true, posts: [], accounts: [], campaigns: [], overview: {} });
    });

    await apiClient.getSocialOAuthStatus();
    const authRes = await apiClient.authorizeSocialOAuth('linkedin');
    expect(authRes.authUrl).toBe('https://linkedin.test/oauth');

    await apiClient.getSocialAccounts();
    await apiClient.connectSocialAccount({
      platform: 'linkedin',
      accountName: 'Zunme',
      profileUrl: 'https://linkedin.com/company/zunme'
    });
    await apiClient.updateSocialAccount('acc 1', { accountName: 'Zunme Updated' });
    await apiClient.disconnectSocialAccount('acc 1');

    await apiClient.getSocialPosts();
    await apiClient.createSocialPost({
      platform: 'linkedin',
      platforms: ['linkedin'],
      title: 'Launch',
      content: 'Hello world',
      scheduledDate: '2026-12-20',
      scheduledTime: '09:00',
      status: 'SCHEDULED'
    });
    await apiClient.updateSocialPost('post_1', { status: 'DRAFT' });
    await apiClient.deleteSocialPost('post_1');
    await apiClient.getSocialCampaigns();
    await apiClient.createSocialCampaign({
      name: 'Q1 Campaign',
      objective: 'Engagement',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      platforms: ['linkedin']
    });
    await apiClient.getSocialAnalytics({ range: '30d', platform: 'linkedin', page: 2, limit: 10 });

    const calls = fetchSpy.mock.calls.map(([u, init]) => ({
      url: String(u),
      method: init?.method,
      body: init?.body ? JSON.parse(String(init.body)) : undefined
    }));

    expect(calls[0].url).toMatch(/\/social\/oauth\/status$/);
    expect(calls[1].url).toMatch(/\/social\/oauth\/linkedin\/authorize$/);
    expect(calls[3]).toMatchObject({
      method: 'POST',
      body: { platform: 'linkedin', accountName: 'Zunme', profileUrl: 'https://linkedin.com/company/zunme' }
    });
    expect(calls[4].url).toMatch(/\/social\/accounts\/acc%201$/);
    expect(calls[4].method).toBe('PATCH');
    expect(calls[5].method).toBe('DELETE');
    expect(calls[7]).toMatchObject({
      method: 'POST',
      body: expect.objectContaining({ title: 'Launch', status: 'SCHEDULED' })
    });
    expect(calls[8]).toMatchObject({ method: 'PATCH', body: { status: 'DRAFT' } });
    expect(calls[9].method).toBe('DELETE');
    expect(calls[11]).toMatchObject({
      method: 'POST',
      body: expect.objectContaining({ name: 'Q1 Campaign', platforms: ['linkedin'] })
    });
    expect(calls[12].url).toMatch(/\/social\/analytics\?range=30d&platform=linkedin&page=2&limit=10$/);
  });
});
