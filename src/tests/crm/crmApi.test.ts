import { describe, it, expect, beforeEach } from 'vitest';
import { AUTH_TOKEN_KEY, apiClient } from '../../services/apiClient';
import { createJsonResponse, spyOnFetch } from '../testUtils';

describe('apiClient — CRM HTTP Transport', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(AUTH_TOKEN_KEY, 'crm-jwt-token');
  });

  it('sends authenticated GET requests with encoded query params for contacts, deals, activities, projects, and tasks', async () => {
    const fetchSpy = spyOnFetch(async (url, init) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer crm-jwt-token');
      expect(init?.method).toBe('GET');

      if (url.includes('/crm/metrics')) {
        return createJsonResponse({ success: true, metrics: { totalPipelineValue: 1000 } });
      }
      if (url.includes('/crm/contacts')) {
        return createJsonResponse({ success: true, contacts: [], total: 0 });
      }
      if (url.includes('/crm/deals')) {
        return createJsonResponse({ success: true, deals: [], count: 0 });
      }
      if (url.includes('/crm/activities')) {
        return createJsonResponse({ success: true, activities: [], count: 0 });
      }
      if (url.includes('/crm/projects')) {
        return createJsonResponse({ success: true, projects: [], count: 0 });
      }
      if (url.includes('/crm/tasks')) {
        return createJsonResponse({ success: true, tasks: [], count: 0 });
      }
      return createJsonResponse({ success: true, enabled: true, module: 'CRM_NERGY' });
    });

    await apiClient.getCrmMetrics();
    await apiClient.getCrmContacts({ type: 'LEAD', status: 'NEW', search: 'acme', limit: 25, offset: 0 });
    await apiClient.getCrmDeals({ stage: 'WON', contactId: 'cnt_1' });
    await apiClient.getCrmActivities({ activityType: 'CALL', limit: 10 });
    await apiClient.getCrmProjects({ status: 'IN_PROGRESS', dealId: 'deal_1' });
    await apiClient.getCrmTasks({ relatedType: 'PROJECT', relatedId: 'proj_1', status: 'PENDING' });
    await apiClient.getCrmStatus();

    const calledUrls = fetchSpy.mock.calls.map((c) => String(c[0]));
    expect(calledUrls[0]).toMatch(/\/crm\/metrics$/);
    expect(calledUrls[1]).toMatch(/\/crm\/contacts\?type=LEAD&status=NEW&search=acme&limit=25$/);
    expect(calledUrls[2]).toMatch(/\/crm\/deals\?stage=WON&contactId=cnt_1$/);
    expect(calledUrls[3]).toMatch(/\/crm\/activities\?activityType=CALL&limit=10$/);
    expect(calledUrls[4]).toMatch(/\/crm\/projects\?status=IN_PROGRESS&dealId=deal_1$/);
    expect(calledUrls[5]).toMatch(/\/crm\/tasks\?relatedType=PROJECT&relatedId=proj_1&status=PENDING$/);
    expect(calledUrls[6]).toMatch(/\/crm\/status$/);
  });

  it('sends POST, PUT, PATCH, and DELETE payloads for CRM mutations and Copilot', async () => {
    const fetchSpy = spyOnFetch(async (url, init) => {
      if (url.endsWith('/crm/contacts/bulk-import')) {
        return createJsonResponse({ success: true, importedCount: 2, errors: [] });
      }
      if (url.endsWith('/crm/ai/copilot')) {
        return createJsonResponse({ success: true, action: 'CHAT', response: 'OK' });
      }
      return createJsonResponse({ success: true, deletedId: 'id_1' });
    });

    await apiClient.createCrmContact({ firstName: 'Jane', email: 'jane@zunme.test' });
    await apiClient.updateCrmContact('cnt 1', { status: 'QUALIFIED' });
    await apiClient.deleteCrmContact('cnt 1');
    await apiClient.bulkImportCrmContacts([{ email: 'a@b.com' }]);
    await apiClient.createCrmDeal({ title: 'Deal A', value: 5000 });
    await apiClient.updateCrmDealStage('deal_1', 'WON');
    await apiClient.deleteCrmDeal('deal_1');
    await apiClient.convertCrmDealToProject('deal_1', { projectName: 'Delivery' });
    await apiClient.createCrmProject({ name: 'Proj A' });
    await apiClient.updateCrmProject('proj_1', { progress: 80 });
    await apiClient.deleteCrmProject('proj_1');
    await apiClient.createCrmTask({ title: 'Task A', relatedId: 'proj_1' });
    await apiClient.updateCrmTask('tsk_1', { status: 'COMPLETED' });
    await apiClient.deleteCrmTask('tsk_1');
    await apiClient.createCrmActivity({ title: 'Call', activityType: 'CALL' });
    await apiClient.deleteCrmActivity('act_1');
    await apiClient.askCrmCopilot({ action: 'PIPELINE_ANALYSIS', query: 'Check health' });

    const calls = fetchSpy.mock.calls.map(([u, init]) => ({
      url: String(u),
      method: init?.method,
      body: init?.body ? JSON.parse(String(init.body)) : undefined
    }));

    expect(calls[0]).toMatchObject({ method: 'POST', body: { firstName: 'Jane', email: 'jane@zunme.test' } });
    expect(calls[1].url).toMatch(/\/crm\/contacts\/cnt%201$/);
    expect(calls[1].method).toBe('PUT');
    expect(calls[2]).toMatchObject({ method: 'DELETE' });
    expect(calls[3]).toMatchObject({ method: 'POST', body: { contacts: [{ email: 'a@b.com' }] } });
    expect(calls[5].url).toMatch(/\/crm\/deals\/deal_1\/stage$/);
    expect(calls[5]).toMatchObject({ method: 'PATCH', body: { stage: 'WON' } });
    expect(calls[7].url).toMatch(/\/crm\/deals\/deal_1\/convert-to-project$/);
    expect(calls[9]).toMatchObject({ method: 'PUT', body: { progress: 80 } });
    expect(calls[12]).toMatchObject({ method: 'PUT', body: { status: 'COMPLETED' } });
    expect(calls[16].url).toMatch(/\/crm\/ai\/copilot$/);
    expect(calls[16]).toMatchObject({
      method: 'POST',
      body: { action: 'PIPELINE_ANALYSIS', query: 'Check health' }
    });
  });

  it('sends authenticated POST requests for CRM sync connection testing and execution', async () => {
    const fetchSpy = spyOnFetch(async (url) => {
      if (url.endsWith('/test')) {
        return createJsonResponse({ success: true, reachable: true, status: 200, testedAt: '2026-12-14T00:00:00Z' });
      }
      return createJsonResponse({
        success: true,
        syncedAt: '2026-12-14T00:00:00Z',
        stats: { contactsSynced: 3, dealsSynced: 2 }
      });
    });

    const testRes = await apiClient.testCrmSyncConnection('conn 1');
    const syncRes = await apiClient.runCrmSyncConnection('conn 1', 25);

    expect(testRes.reachable).toBe(true);
    expect(syncRes.stats).toEqual({ contactsSynced: 3, dealsSynced: 2 });

    const calls = fetchSpy.mock.calls.map(([u, init]) => ({
      url: String(u),
      method: init?.method,
      body: init?.body ? JSON.parse(String(init.body)) : undefined
    }));
    expect(calls[0].url).toMatch(/\/crm\/sync\/connections\/conn%201\/test$/);
    expect(calls[0].method).toBe('POST');
    expect(calls[1].url).toMatch(/\/crm\/sync\/connections\/conn%201\/sync$/);
    expect(calls[1]).toMatchObject({ method: 'POST', body: { batchSize: 25 } });
  });
});
