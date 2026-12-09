import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BusinessWorkspacePage } from '../../pages/business/BusinessWorkspacePage';
import { apiClient } from '../../services/apiClient';

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    user: { id: 'usr_1', name: 'QA Business', email: 'biz@zunme.test', role: 'USER' },
    showToast: vi.fn(),
    businessProjects: [],
    addBusinessProject: vi.fn(),
    libraryItems: [],
    brandProfile: { brandName: 'Zunme', tagline: '', voiceTone: '', targetAudience: '' }
  })
}));

describe('CRM Module (BusinessWorkspacePage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders CRM leads and projects without N+1 getCrmProjectById calls', async () => {
    vi.spyOn(apiClient, 'getCrmMetrics').mockResolvedValueOnce({ success: true, metrics: { activeDealsCount: 1 } } as never);
    vi.spyOn(apiClient, 'getCrmContacts').mockResolvedValueOnce({
      success: true,
      contacts: [
        { id: 'c1', firstName: 'Alice', lastName: 'Ng', company: 'Acme', email: 'a@acme.test', jobTitle: 'CEO', type: 'LEAD', status: 'NEW', score: 85 }
      ]
    } as never);
    vi.spyOn(apiClient, 'getCrmDeals').mockResolvedValueOnce({ success: true, deals: [] } as never);
    vi.spyOn(apiClient, 'getCrmTasks').mockResolvedValueOnce({ success: true, tasks: [] } as never);
    vi.spyOn(apiClient, 'getCrmActivities').mockResolvedValueOnce({ success: true, activities: [] } as never);
    vi.spyOn(apiClient, 'getCrmProjects').mockResolvedValueOnce({
      success: true,
      projects: [{ id: 'p1', name: 'Q4 Expansion', status: 'ACTIVE', progress: 50 }]
    } as never);
    const getByIdSpy = vi.spyOn(apiClient, 'getCrmProjectById');
    vi.spyOn(apiClient, 'getCrmStatus').mockResolvedValueOnce({ success: true, enabled: true } as never);

    render(
      <MemoryRouter>
        <BusinessWorkspacePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(apiClient.getCrmProjects).toHaveBeenCalled();
    });
    expect(getByIdSpy).not.toHaveBeenCalled();
  });

  it('handles CRM API error gracefully', async () => {
    vi.spyOn(apiClient, 'getCrmMetrics').mockRejectedValueOnce(new Error('CRM unavailable'));
    vi.spyOn(apiClient, 'getCrmContacts').mockRejectedValueOnce(new Error('CRM unavailable'));
    vi.spyOn(apiClient, 'getCrmDeals').mockRejectedValueOnce(new Error('CRM unavailable'));
    vi.spyOn(apiClient, 'getCrmTasks').mockRejectedValueOnce(new Error('CRM unavailable'));
    vi.spyOn(apiClient, 'getCrmActivities').mockRejectedValueOnce(new Error('CRM unavailable'));
    vi.spyOn(apiClient, 'getCrmProjects').mockRejectedValueOnce(new Error('CRM unavailable'));
    vi.spyOn(apiClient, 'getCrmStatus').mockResolvedValueOnce({ success: true, enabled: false } as never);

    render(
      <MemoryRouter>
        <BusinessWorkspacePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Small Business & Team Workspace/i)).toBeInTheDocument();
    });
  });
});
