import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AdminSEOMarketingPage } from '../../pages/admin/AdminSEOMarketingPage';
import { apiClient } from '../../services/apiClient';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

describe('AdminSEOMarketingPage (REM-05)', () => {
  const showToast = vi.fn();

  const initialOverview = {
    success: true,
    metrics: {
      totalProjects: 1,
      totalKeywords: 1,
      avgDifficulty: 45,
      publishedKeywords: 0
    },
    keywords: [
      {
        id: 'kw_1',
        projectId: 'seop_1',
        keyword: 'ai content suite',
        searchVolume: '8,200/mo',
        difficulty: 'Moderate',
        difficultyScore: 45,
        cpc: '$3.10',
        intent: 'Commercial',
        status: 'Targeted'
      }
    ]
  };

  const initialProjects = {
    success: true,
    projects: [
      {
        id: 'seop_1',
        name: 'Core Platform SEO',
        domain: 'zunme.ai',
        targetCountry: 'US',
        keywordCount: 1
      }
    ]
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    showToast.mockReset();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'adm_1', role: 'ADMIN', fullName: 'Admin Ops' }),
        showToast
      })
    );
    vi.spyOn(apiClient, 'getAdminSeoOverview').mockResolvedValue(initialOverview);
    vi.spyOn(apiClient, 'getAdminSeoProjects').mockResolvedValue(initialProjects);
  });

  it('loads and displays keywords, projects, and write controls', async () => {
    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <AdminSEOMarketingPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('ai content suite')).toBeInTheDocument();
    expect(screen.getByText('Core Platform SEO')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Keyword/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /New Project/i })).toBeInTheDocument();
  });

  it('creates, edits, and deletes an SEO keyword via admin API endpoints', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(apiClient, 'createAdminSeoKeyword').mockResolvedValue({
      success: true,
      keyword: { id: 'kw_2', keyword: 'autonomous crm' }
    });
    const updateSpy = vi.spyOn(apiClient, 'updateAdminSeoKeyword').mockResolvedValue({
      success: true,
      keyword: { id: 'kw_1', keyword: 'ai content suite', status: 'Published' }
    });
    const deleteSpy = vi.spyOn(apiClient, 'deleteAdminSeoKeyword').mockResolvedValue({
      success: true,
      id: 'kw_1'
    });

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <AdminSEOMarketingPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('ai content suite')).toBeInTheDocument();

    // Create Keyword
    await user.click(screen.getByRole('button', { name: /Add Keyword/i }));
    await user.type(screen.getByLabelText(/Target Keyword/i), 'autonomous crm');
    await user.click(screen.getByRole('button', { name: /Create Keyword/i }));

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          keyword: 'autonomous crm',
          projectId: 'seop_1'
        })
      )
    );

    // Edit Keyword
    await user.click(screen.getByRole('button', { name: /Edit keyword ai content suite/i }));
    await user.selectOptions(screen.getByLabelText(/Lifecycle Status/i), 'Published');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith(
        'kw_1',
        expect.objectContaining({ status: 'Published' })
      )
    );

    // Delete Keyword (2-step confirmation)
    await user.click(screen.getByRole('button', { name: /Delete keyword ai content suite/i }));
    await user.click(screen.getByRole('button', { name: /^Confirm$/i }));

    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('kw_1'));
  });

  it('creates, edits, and deletes an SEO project via admin API endpoints', async () => {
    const user = userEvent.setup();
    const createProjSpy = vi.spyOn(apiClient, 'createAdminSeoProject').mockResolvedValue({
      success: true,
      project: { id: 'seop_2', name: 'Blog Growth', domain: 'blog.zunme.ai', targetCountry: 'UK', keywordCount: 0 }
    });
    const updateProjSpy = vi.spyOn(apiClient, 'updateAdminSeoProject').mockResolvedValue({
      success: true,
      project: { id: 'seop_1', name: 'Core Platform SEO v2', domain: 'zunme.ai', targetCountry: 'US' }
    });
    const deleteProjSpy = vi.spyOn(apiClient, 'deleteAdminSeoProject').mockResolvedValue({
      success: true,
      id: 'seop_1'
    });

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <AdminSEOMarketingPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Core Platform SEO')).toBeInTheDocument();

    // Create Project
    await user.click(screen.getByRole('button', { name: /New Project/i }));
    const projDialog = screen.getByRole('dialog', { name: /Create SEO Project/i });
    await user.type(within(projDialog).getByLabelText(/Project Name/i), 'Blog Growth');
    await user.type(within(projDialog).getByLabelText(/Target Domain/i), 'blog.zunme.ai');
    await user.click(within(projDialog).getByRole('button', { name: /^Create Project$/i }));

    await waitFor(() =>
      expect(createProjSpy).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Blog Growth', domain: 'blog.zunme.ai' })
      )
    );

    // Edit Project
    await user.click(screen.getByRole('button', { name: /Edit project Core Platform SEO/i }));
    const nameInput = screen.getByLabelText(/Project Name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Core Platform SEO v2');
    await user.click(screen.getByRole('button', { name: /Save Project/i }));

    await waitFor(() =>
      expect(updateProjSpy).toHaveBeenCalledWith(
        'seop_1',
        expect.objectContaining({ name: 'Core Platform SEO v2' })
      )
    );

    // Delete Project
    await user.click(screen.getByRole('button', { name: /Delete project Core Platform SEO/i }));
    await user.click(screen.getByRole('button', { name: /^Confirm$/i }));

    await waitFor(() => expect(deleteProjSpy).toHaveBeenCalledWith('seop_1'));
  });
});
