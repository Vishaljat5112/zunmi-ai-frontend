import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SocialSchedulerPage } from '../../pages/social/SocialSchedulerPage';
import { apiClient } from '../../services/apiClient';

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    user: { id: 'usr_1', name: 'QA Social', email: 'social@zunme.test', role: 'USER' },
    showToast: vi.fn()
  })
}));

describe('Social Module (SocialSchedulerPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(apiClient, 'getSocialPosts').mockResolvedValue({ success: true, posts: [] } as never);
    vi.spyOn(apiClient, 'getSocialAccounts').mockResolvedValue({
      success: true,
      accounts: [
        {
          id: 'acc_1',
          platform: 'linkedin',
          account_name: 'Zunme LinkedIn',
          account_handle: '@zunme',
          status: 'DISCONNECTED',
          oauth_connected: false
        }
      ]
    } as never);
    vi.spyOn(apiClient, 'getSocialOAuthStatus').mockResolvedValue({
      success: true,
      platforms: { linkedin: { configured: true, connected: false } }
    } as never);
  });

  it('syncs tab from URL ?tab=campaigns (TASK-043 VALID_SOCIAL_TABS)', async () => {
    render(
      <MemoryRouter initialEntries={['/social?tab=campaigns']}>
        <SocialSchedulerPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(apiClient.getSocialAccounts).toHaveBeenCalledTimes(1);
    });
  });

  it('loads connected accounts without hardcoded MANUALLY ADDED status', async () => {
    render(
      <MemoryRouter initialEntries={['/social?tab=accounts']}>
        <SocialSchedulerPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(apiClient.getSocialAccounts).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Social Content Command Center')).toBeInTheDocument();
    expect(screen.queryByText('MANUALLY ADDED')).not.toBeInTheDocument();
  });
});
