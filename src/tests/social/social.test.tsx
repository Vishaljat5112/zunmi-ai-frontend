import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SocialSchedulerPage } from '../../pages/social/SocialSchedulerPage';
import { apiClient } from '../../services/apiClient';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

const TODAY_STR = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

const SAMPLE_POSTS = [
  {
    id: 'post_1',
    title: 'Q4 Product Launch',
    content: 'Launching Zunme AI 2.0 this week!',
    platform: 'linkedin',
    platforms_json: JSON.stringify(['linkedin', 'twitter']),
    scheduled_date: TODAY_STR,
    scheduled_time: '09:30',
    status: 'SCHEDULED',
    has_media: false
  },
  {
    id: 'post_2',
    title: 'Instagram Reel Draft',
    content: 'Behind the scenes studio tour',
    platform: 'instagram',
    platforms_json: JSON.stringify(['instagram']),
    scheduled_date: TODAY_STR,
    scheduled_time: '14:00',
    status: 'DRAFT',
    has_media: false
  }
];

const SAMPLE_ACCOUNTS = [
  {
    id: 'acc_1',
    platform: 'linkedin',
    account_name: 'Zunme LinkedIn',
    account_handle: '@zunme',
    status: 'DISCONNECTED',
    oauth_connected: false,
    profile_url: 'https://linkedin.com/company/zunme'
  },
  {
    id: 'acc_2',
    platform: 'instagram',
    account_name: 'Zunme IG',
    account_handle: '@zunme.ig',
    status: 'CONNECTED',
    oauth_connected: true,
    profile_url: 'https://instagram.com/zunme'
  }
];

function stubDefaultSocialApis(overrides?: {
  posts?: Array<Record<string, unknown>>;
  accounts?: Array<Record<string, unknown>>;
}) {
  vi.spyOn(apiClient, 'getSocialPosts').mockResolvedValue({
    success: true,
    posts: overrides?.posts ?? SAMPLE_POSTS
  });
  vi.spyOn(apiClient, 'getSocialAccounts').mockResolvedValue({
    success: true,
    accounts: overrides?.accounts ?? SAMPLE_ACCOUNTS
  });
  vi.spyOn(apiClient, 'getSocialOAuthStatus').mockResolvedValue({
    success: true,
    platforms: {
      linkedin: {
        configured: true,
        label: 'LinkedIn',
        requiredEnvVars: [],
        callbackUrl: 'http://localhost:5000/api/social/oauth/linkedin/callback',
        scopes: ['w_member_social'],
        supportsRefresh: true
      },
      instagram: {
        configured: true,
        label: 'Instagram',
        requiredEnvVars: [],
        callbackUrl: 'http://localhost:5000/api/social/oauth/instagram/callback',
        scopes: ['instagram_basic'],
        supportsRefresh: true
      }
    }
  });
  vi.spyOn(apiClient, 'getSocialNotifications').mockResolvedValue({
    success: true,
    notifications: [],
    unreadCount: 0
  });
  vi.spyOn(apiClient, 'getSocialTeam').mockResolvedValue({
    success: true,
    myRole: 'ADMIN',
    members: []
  });
  vi.spyOn(apiClient, 'getSocialAutomationSettings').mockResolvedValue({
    success: true,
    settings: {
      timezone: 'UTC',
      reminder24hEnabled: true,
      reminder1hEnabled: true,
      reminderDueEnabled: true,
      reminderOverdueEnabled: true
    }
  });
  vi.spyOn(apiClient, 'getSocialCampaigns').mockResolvedValue({
    success: true,
    campaigns: [],
    overview: {
      totalCampaigns: 0,
      activeCampaigns: 0,
      draftCampaigns: 0,
      pausedCampaigns: 0,
      completedCampaigns: 0,
      totalPostsAssigned: 0
    }
  });
}

function renderSocialPage(initialEntry = '/social') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]} future={ROUTER_FUTURE_FLAGS}>
      <Routes>
        <Route path="/social" element={<SocialSchedulerPage />} />
        <Route path="/social/:section" element={<SocialSchedulerPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Social Module (SocialSchedulerPage)', () => {
  let mockShowToast: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockShowToast = vi.fn();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'usr_1', fullName: 'QA Social', email: 'social@zunme.test', role: 'USER' }),
        showToast: mockShowToast
      })
    );
  });

  describe('Initial Rendering, Hydration & URL Tab Sync', () => {
    it('shows loading state while posts fetch is pending and hydrates posts on resolve', async () => {
      let resolvePosts!: (val: { success: boolean; posts: Array<Record<string, unknown>> }) => void;
      stubDefaultSocialApis();
      vi.spyOn(apiClient, 'getSocialPosts').mockReturnValueOnce(
        new Promise((resolve) => {
          resolvePosts = resolve;
        })
      );

      renderSocialPage('/social');

      expect(screen.getByText('Loading scheduled posts from MySQL...')).toBeInTheDocument();

      resolvePosts({ success: true, posts: SAMPLE_POSTS });

      expect(await screen.findByText('2 posts (1 scheduled)')).toBeInTheDocument();
      expect(screen.queryByText('Loading scheduled posts from MySQL...')).not.toBeInTheDocument();
    });

    it('syncs tab from URL ?tab=campaigns (TASK-043 VALID_SOCIAL_TABS) and loads campaigns', async () => {
      stubDefaultSocialApis();
      renderSocialPage('/social?tab=campaigns');

      await waitFor(() => {
        expect(apiClient.getSocialAccounts).toHaveBeenCalledTimes(1);
        expect(apiClient.getSocialCampaigns).toHaveBeenCalled();
      });
      expect(screen.getByText('Social Content Command Center')).toBeInTheDocument();
    });

    it('renders empty queue state when no scheduled posts exist', async () => {
      stubDefaultSocialApis({ posts: [] });
      renderSocialPage('/social/queue');

      expect(await screen.findByText('No posts currently in queue')).toBeInTheDocument();
    });
  });

  describe('Connected Channels & OAuth Behavior', () => {
    it('loads connected accounts without hardcoded MANUALLY ADDED status', async () => {
      stubDefaultSocialApis();
      renderSocialPage('/social?tab=accounts');

      await waitFor(() => {
        expect(apiClient.getSocialAccounts).toHaveBeenCalledTimes(1);
      });
      expect(screen.getByText('Social Content Command Center')).toBeInTheDocument();
      expect(screen.getByText('Zunme LinkedIn')).toBeInTheDocument();
      expect(screen.getByText('DISCONNECTED')).toBeInTheDocument();
      expect(screen.getByText('Zunme IG')).toBeInTheDocument();
      expect(screen.getByText('CONNECTED')).toBeInTheDocument();
      expect(screen.queryByText('MANUALLY ADDED')).not.toBeInTheDocument();
    });

    it('triggers OAuth redirect via window.location.assign when authUrl is returned and warns when unconfigured', async () => {
      const user = userEvent.setup();
      stubDefaultSocialApis();

      const assignMock = vi.fn();
      const originalLocation = window.location;
      Object.defineProperty(window, 'location', {
        value: { ...originalLocation, assign: assignMock },
        configurable: true
      });

      try {
        const oauthSpy = vi
          .spyOn(apiClient, 'authorizeSocialOAuth')
          .mockResolvedValueOnce({
            success: true,
            platform: 'linkedin',
            state: 'state_1',
            callbackUrl: 'http://localhost:5000/api/social/oauth/linkedin/callback',
            authUrl: 'https://www.linkedin.com/oauth/v2/authorization?state=abc'
          })
          .mockResolvedValueOnce({
            success: false,
            platform: 'linkedin',
            state: '',
            callbackUrl: '',
            authUrl: ''
          })
          .mockRejectedValueOnce(new Error('OAuth service unreachable'));

        renderSocialPage('/social?tab=accounts');
        await screen.findByText('Zunme LinkedIn');

        const connectBtn = screen.getByRole('button', { name: /connect oauth/i });
        await user.click(connectBtn);

        await waitFor(() => {
          expect(oauthSpy).toHaveBeenCalledWith('linkedin');
          expect(assignMock).toHaveBeenCalledWith(
            'https://www.linkedin.com/oauth/v2/authorization?state=abc'
          );
        });

        await user.click(connectBtn);
        await waitFor(() => {
          expect(mockShowToast).toHaveBeenCalledWith(
            'OAuth for LinkedIn is not configured.',
            'warning'
          );
        });

        await user.click(connectBtn);
        await waitFor(() => {
          expect(mockShowToast).toHaveBeenCalledWith('OAuth service unreachable', 'error');
        });
      } finally {
        Object.defineProperty(window, 'location', {
          value: originalLocation,
          configurable: true
        });
      }
    });

    it('validates and links a manual social channel via Add Channel modal', async () => {
      const user = userEvent.setup();
      stubDefaultSocialApis({ accounts: [] });
      const connectSpy = vi.spyOn(apiClient, 'connectSocialAccount').mockResolvedValueOnce({
        success: true,
        account: { id: 'acc_new' }
      });

      renderSocialPage('/social?tab=accounts');
      await screen.findByText(/no social channels saved yet/i);

      await user.click(screen.getByRole('button', { name: /add channel/i }));
      const modal = screen.getByText('Link Social Channel Manually').closest('.dashboard-modal-container') as HTMLElement;
      const form = modal.querySelector('form') as HTMLFormElement;
      const nameInput = modal.querySelector('input[type="text"]') as HTMLInputElement;
      const urlInput = modal.querySelector('input[type="url"]') as HTMLInputElement;

      // Invalid empty name & invalid URL (submit form directly to bypass native required attr)
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      expect(mockShowToast).toHaveBeenCalledWith('Account Name is required', 'warning');

      await user.type(nameInput, 'Zunme X');
      await user.type(urlInput, 'invalid-url');
      // Submit directly to test React URL protocol validation
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      expect(mockShowToast).toHaveBeenCalledWith(
        'Please enter a valid Profile URL starting with https:// or http://',
        'warning'
      );

      // Valid submission
      await user.clear(urlInput);
      await user.type(urlInput, 'https://x.com/zunme');
      await user.click(within(modal).getByRole('button', { name: /save channel/i }));

      await waitFor(() => {
        expect(connectSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            platform: 'instagram',
            accountName: 'Zunme X',
            profileUrl: 'https://x.com/zunme'
          })
        );
      });
    });
  });

  describe('Content Composer, Scheduling, Editing, Publishing & Deletion', () => {
    it('validates empty caption, schedules a new post, and handles createSocialPost errors', async () => {
      const user = userEvent.setup();
      stubDefaultSocialApis();
      const createSpy = vi
        .spyOn(apiClient, 'createSocialPost')
        .mockRejectedValueOnce(new Error('Database write failed'))
        .mockResolvedValueOnce({
          success: true,
          post: { id: 'post_new' }
        });

      renderSocialPage('/social');
      await screen.findByText('2 posts (1 scheduled)');

      await user.click(screen.getByRole('button', { name: /^schedule post$/i }));
      const modal = screen.getByText('Multi-Channel Post Composer').closest('.dashboard-modal-container') as HTMLElement;
      const form = modal.querySelector('form') as HTMLFormElement;

      // Empty caption validation
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      expect(mockShowToast).toHaveBeenCalledWith('Post content is required', 'error');
      expect(createSpy).not.toHaveBeenCalled();

      // Fill title, caption, hashtags, date, time
      const titleInput = within(modal).getByPlaceholderText(/zunme ai product launch sequence/i);
      const captionInput = within(modal).getByPlaceholderText(/write your cross-platform announcement/i);
      const hashtagsInput = within(modal).getByPlaceholderText(/#zunmeai/i);
      const dateInput = modal.querySelector('input[type="date"]') as HTMLInputElement;
      const timeInput = modal.querySelector('input[type="time"]') as HTMLInputElement;

      fireEvent.change(titleInput, { target: { value: 'Spring Release' } });
      fireEvent.change(captionInput, { target: { value: 'Announcing automated workflows.' } });
      fireEvent.change(hashtagsInput, { target: { value: '#ZunmeAI' } });
      fireEvent.change(dateInput, { target: { value: '2026-12-20' } });
      fireEvent.change(timeInput, { target: { value: '10:15' } });

      // 1st attempt: API error keeps modal open and shows error toast
      await user.click(within(modal).getByRole('button', { name: /confirm & schedule broadcast/i }));
      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith('Database write failed', 'error');
      });
      expect(screen.getByText('Multi-Channel Post Composer')).toBeInTheDocument();

      // 2nd attempt: success persists scheduled post and closes composer
      await user.click(within(modal).getByRole('button', { name: /confirm & schedule broadcast/i }));
      await waitFor(() => {
        expect(createSpy).toHaveBeenLastCalledWith(
          expect.objectContaining({
            title: 'Spring Release',
            content: 'Announcing automated workflows.\n\n#ZunmeAI',
            scheduledDate: '2026-12-20',
            scheduledTime: '10:15',
            status: 'SCHEDULED'
          })
        );
      });
      expect(screen.queryByText('Multi-Channel Post Composer')).not.toBeInTheDocument();
    });

    it('edits a draft post, handles Publish Now local warning, and deletes a post via confirmation modal', async () => {
      const user = userEvent.setup();
      stubDefaultSocialApis();
      const updateSpy = vi.spyOn(apiClient, 'updateSocialPost').mockResolvedValue({
        success: true,
        id: 'post_2',
        post: { id: 'post_2' }
      });
      const deleteSpy = vi.spyOn(apiClient, 'deleteSocialPost').mockResolvedValueOnce({
        success: true,
        id: 'post_1'
      });

      renderSocialPage('/social/queue');
      expect(await screen.findByText('Q4 Product Launch')).toBeInTheDocument();
      expect(screen.getByText('Instagram Reel Draft')).toBeInTheDocument();

      // Publish Now shows warning and preserves SCHEDULED
      await user.click(screen.getByRole('button', { name: /publish now/i }));
      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith('post_1', { status: 'SCHEDULED' });
        expect(mockShowToast).toHaveBeenCalledWith(
          'External social OAuth publishing is not configured locally. Post remains saved as Scheduled in MySQL.',
          'warning'
        );
      });

      // Edit draft post -> Save as Draft
      const draftRow = screen.getByText('Instagram Reel Draft').closest('div[style*="justify-content: space-between"]') as HTMLElement;
      await user.click(within(draftRow).getByRole('button', { name: /edit/i }));
      const modal = screen.getByText('Edit Scheduled Broadcast').closest('.dashboard-modal-container') as HTMLElement;
      const captionInput = within(modal).getByPlaceholderText(/write your cross-platform announcement/i);
      await user.clear(captionInput);
      await user.type(captionInput, 'Updated studio tour caption');
      await user.click(within(modal).getByRole('button', { name: /save as draft/i }));

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith(
          'post_2',
          expect.objectContaining({
            content: 'Updated studio tour caption',
            status: 'DRAFT'
          })
        );
      });

      // Delete scheduled post via confirmation modal
      const scheduledCard = screen.getByText('Q4 Product Launch').closest('div[style*="justify-content: space-between"]') as HTMLElement;
      await user.click(within(scheduledCard).getByTitle('Delete scheduled post'));
      expect(screen.getByText('Confirm Post Deletion')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /^delete post$/i }));

      await waitFor(() => {
        expect(deleteSpy).toHaveBeenCalledWith('post_1');
        expect(mockShowToast).toHaveBeenCalledWith('Scheduled post deleted from MySQL', 'info');
      });
    });
  });

  describe('Search, Platform & Status Filters + Calendar Views', () => {
    it('filters posts by platform, status, and search query and switches calendar view modes', async () => {
      const user = userEvent.setup();
      stubDefaultSocialApis();

      renderSocialPage('/social');
      expect(await screen.findByText('2 posts (1 scheduled)')).toBeInTheDocument();

      // Filter by platform: Instagram -> only post_2 (0 scheduled)
      await user.click(screen.getByRole('button', { name: /^instagram$/i }));
      expect(screen.getByText('1 posts (0 scheduled)')).toBeInTheDocument();

      // Reset platform to All, filter by status: SCHEDULED -> 1 post (1 scheduled)
      await user.click(screen.getByRole('button', { name: /^all$/i }));
      await user.selectOptions(screen.getByLabelText(/filter by post status/i), 'SCHEDULED');
      expect(screen.getByText('1 posts (1 scheduled)')).toBeInTheDocument();

      // Reset status and search by keyword
      await user.selectOptions(screen.getByLabelText(/filter by post status/i), 'ALL');
      await user.type(screen.getByLabelText(/search calendar posts/i), 'Studio tour');
      expect(screen.getByText('1 posts (0 scheduled)')).toBeInTheDocument();

      // Switch Calendar view modes
      await user.click(screen.getByRole('button', { name: /^week$/i }));
      await user.click(screen.getByRole('button', { name: /^day$/i }));
      expect(screen.getByRole('button', { name: /^day$/i })).toHaveClass('active');
    });
  });
});
