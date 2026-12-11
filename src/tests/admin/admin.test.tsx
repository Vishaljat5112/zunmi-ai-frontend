import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AdminAIToolsPage } from '../../pages/admin/AdminAIToolsPage';
import { apiClient } from '../../services/apiClient';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

describe('Admin Operations Hub (AdminAIToolsPage)', () => {
  let mockShowToast: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.restoreAllMocks();
    mockShowToast = vi.fn();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'adm_1', role: 'ADMIN', fullName: 'Admin User' }),
        showToast: mockShowToast
      })
    );
  });

  it('loads and renders AI tools from backend API', async () => {
    vi.spyOn(apiClient, 'getAdminAiTools').mockResolvedValueOnce({
      success: true,
      tools: [
        {
          id: 'tool_1',
          name: 'Blog Outline Generator',
          category: 'Writing',
          format: 'BLOG_OUTLINE',
          runsCount: 12,
          enabled: true,
          status: 'ACTIVE',
          description: 'Generates blog outlines'
        }
      ]
    });
    vi.spyOn(apiClient, 'getChartsStats').mockResolvedValueOnce({ success: true, stats: null } as never);
    vi.spyOn(apiClient, 'getChartsSettings').mockResolvedValueOnce({ success: true, settings: { chartsEnabled: true } } as never);

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <AdminAIToolsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Blog Outline Generator')).toBeInTheDocument();
  });

  it('displays error state when getAdminAiTools fails', async () => {
    vi.spyOn(apiClient, 'getAdminAiTools').mockRejectedValueOnce(new Error('Admin API offline'));
    vi.spyOn(apiClient, 'getChartsStats').mockResolvedValueOnce({ success: true, stats: null } as never);
    vi.spyOn(apiClient, 'getChartsSettings').mockResolvedValueOnce({ success: true, settings: { chartsEnabled: true } } as never);

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <AdminAIToolsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/0 Production Tools Active/i)).toBeInTheDocument();
    });
  });
});
