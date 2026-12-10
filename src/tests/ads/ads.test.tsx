import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ZunmeAdsPage } from '../../pages/ads/ZunmeAdsPage';
import { AdOnboardingWizard } from '../../pages/ads/AdOnboardingWizard';
import { AdFormatBuildersPage } from '../../pages/ads/AdFormatBuildersPage';
import { apiClient } from '../../services/apiClient';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

const SAMPLE_API_CAMPAIGNS = [
  {
    id: 'cmp_1',
    name: 'Q4 Search Blitz',
    objective: 'Lead Generation',
    status: 'ACTIVE',
    budget_amount: 120
  },
  {
    id: 'cmp_2',
    name: 'Brand Awareness Banner',
    objective: 'DISPLAY_BANNER',
    status: 'PAUSED',
    budget_amount: 80
  }
];

function renderAdsPage(initialEntry = '/ads/overview') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]} future={ROUTER_FUTURE_FLAGS}>
      <Routes>
        <Route path="/ads" element={<ZunmeAdsPage />} />
        <Route path="/ads/:section" element={<ZunmeAdsPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Ads Module (ZunmeAdsPage, AdOnboardingWizard & AdFormatBuildersPage)', () => {
  let mockShowToast: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockShowToast = vi.fn();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'usr_1', fullName: 'QA Ads', email: 'ads@zunme.test', role: 'USER' }),
        showToast: mockShowToast
      })
    );
  });

  describe('Dashboard Overview & API Hydration', () => {
    it('renders zero ROAS (0.0x) and zero CPA ($0.00) when campaigns are empty (no fabricated 4.2x / $2.14)', async () => {
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValue({
        success: true,
        campaigns: []
      });

      renderAdsPage('/ads/overview');

      await waitFor(() => {
        expect(apiClient.getAdCampaigns).toHaveBeenCalledTimes(1);
      });

      expect(screen.queryByText(/4\.2x/)).not.toBeInTheDocument();
      expect(screen.queryByText(/\$2\.14/)).not.toBeInTheDocument();
      expect(screen.getAllByText(/0\.0x/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/\$0\.00/).length).toBeGreaterThan(0);
    });

    it('renders campaign listing from API response', async () => {
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValue({
        success: true,
        campaigns: SAMPLE_API_CAMPAIGNS
      });

      renderAdsPage('/ads/overview');

      expect(await screen.findByText('Q4 Search Blitz')).toBeInTheDocument();
      expect(screen.getByText('Brand Awareness Banner')).toBeInTheDocument();
    });

    it('handles getAdCampaigns API failure gracefully without unhandled rejection', async () => {
      vi.spyOn(apiClient, 'getAdCampaigns').mockRejectedValue(new Error('Ads service offline'));

      renderAdsPage('/ads/campaigns');

      await waitFor(() => {
        expect(apiClient.getAdCampaigns).toHaveBeenCalledTimes(1);
      });
      expect(screen.getByText(/Multi-Format Campaigns Management/i)).toBeInTheDocument();
    });
  });

  describe('Backend-Persisted Campaign CRUD', () => {
    it('validates Create Campaign form and persists new campaign via createAdCampaign', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValue({
        success: true,
        campaigns: []
      });
      const createSpy = vi.spyOn(apiClient, 'createAdCampaign').mockResolvedValueOnce({
        success: true,
        campaign: { id: 'cmp_created_1', name: 'Spring Launch Ads' }
      });

      renderAdsPage('/ads/overview');
      await waitFor(() => {
        expect(apiClient.getAdCampaigns).toHaveBeenCalledTimes(1);
      });

      await user.click(screen.getByRole('button', { name: /new ad campaign/i }));
      expect(screen.getByText('Launch Multi-Format Ad Campaign')).toBeInTheDocument();

      const submitBtn = screen.getByRole('button', { name: /launch campaign to auction pipeline/i });
      const form = submitBtn.closest('form') as HTMLFormElement;

      // Empty validation
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      expect(mockShowToast).toHaveBeenCalledWith('Campaign name and headline are required', 'error');
      expect(createSpy).not.toHaveBeenCalled();

      // Switch pricing model to PPV and select format
      await user.click(screen.getByRole('button', { name: /ppv \/ cpm/i }));
      await user.type(
        screen.getByPlaceholderText('e.g. Q4 Executive Marketing Suite Promotion'),
        'Spring Launch Ads'
      );
      await user.type(
        screen.getByPlaceholderText('e.g. Scale Executive Writing with Verified Prompts'),
        'Scale Content Velocity'
      );

      await user.click(submitBtn);

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith({
          name: 'Spring Launch Ads',
          objective: 'PPC_SEARCH',
          budgetAmount: 30,
          budgetType: 'DAILY'
        });
      });

      expect(await screen.findByText('Spring Launch Ads')).toBeInTheDocument();
      expect(screen.getByText(/PPV \(Pay Per 1,000 Views\)/)).toBeInTheDocument();
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.stringContaining('Campaign "Spring Launch Ads" launched'),
        'success'
      );
    });

    it('surfaces API error toast and does not add campaign when createAdCampaign rejects', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValue({
        success: true,
        campaigns: []
      });
      vi.spyOn(apiClient, 'createAdCampaign').mockRejectedValueOnce(
        new Error('Budget exceeds plan limit')
      );

      renderAdsPage('/ads/create-campaign');
      await screen.findByText('Launch Multi-Format Ad Campaign');

      // Switch to PPV so default bid satisfies HTML5 step="0.05" validation (PPC default 0.48 fails stepMismatch)
      await user.click(screen.getByRole('button', { name: /ppv \/ cpm/i }));
      await user.type(
        screen.getByPlaceholderText('e.g. Q4 Executive Marketing Suite Promotion'),
        'Blocked Campaign'
      );
      await user.type(
        screen.getByPlaceholderText('e.g. Scale Executive Writing with Verified Prompts'),
        'Blocked Headline'
      );
      await user.click(screen.getByRole('button', { name: /launch campaign to auction pipeline/i }));

      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith('Budget exceeds plan limit', 'error');
      });
      expect(screen.getByText('Launch Multi-Format Ad Campaign')).toBeInTheDocument();
      expect(screen.queryByText('Blocked Campaign')).not.toBeInTheDocument();
    });

    it('toggles campaign status (ACTIVE <-> PAUSED) and deletes campaign via API', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValue({
        success: true,
        campaigns: [SAMPLE_API_CAMPAIGNS[0]]
      });
      const updateSpy = vi.spyOn(apiClient, 'updateAdCampaign').mockResolvedValue({
        success: true,
        id: 'cmp_1'
      });
      const deleteSpy = vi.spyOn(apiClient, 'deleteAdCampaign').mockResolvedValueOnce({
        success: true,
        id: 'cmp_1'
      });

      renderAdsPage('/ads/campaigns');
      expect(await screen.findByText('Q4 Search Blitz')).toBeInTheDocument();

      // Pause
      await user.click(screen.getByRole('button', { name: /^pause$/i }));
      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith('cmp_1', { status: 'PAUSED' });
      });
      expect(screen.getByText('PAUSED')).toBeInTheDocument();
      expect(mockShowToast).toHaveBeenCalledWith('Campaign "Q4 Search Blitz" is now PAUSED', 'info');

      // Resume
      await user.click(screen.getByRole('button', { name: /^activate$/i }));
      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith('cmp_1', { status: 'ACTIVE' });
      });
      expect(screen.getByText('ACTIVE')).toBeInTheDocument();

      // Delete
      await user.click(screen.getByTitle('Delete campaign'));
      await waitFor(() => {
        expect(deleteSpy).toHaveBeenCalledWith('cmp_1');
      });
      expect(screen.queryByText('Q4 Search Blitz')).not.toBeInTheDocument();
      expect(mockShowToast).toHaveBeenCalledWith('Campaign deleted', 'info');
    });
  });

  describe('Local-Only UI State (Keyword Bidding, Wallet, Onboarding Wizard & Format Builders)', () => {
    it('updates keyword bid & Ad Rank in local state without extra backend API calls', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValue({ success: true, campaigns: [] });
      const updateSpy = vi.spyOn(apiClient, 'updateAdCampaign');

      renderAdsPage('/ads/bidding');
      expect(await screen.findByText(/Real-Time Keyword Auction & Ad Rank Bidding Matrix/i)).toBeInTheDocument();

      const raiseButtons = screen.getAllByRole('button', { name: /\+ \$0\.10 raise/i });
      await user.click(raiseButtons[0]);

      expect(updateSpy).not.toHaveBeenCalled();
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.stringContaining('Ad Rank recalculated to winning position!'),
        'success'
      );
    });

    it('adds ad credits to local wallet balance and toggles auto-recharge in Billing & Budget tab', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValue({ success: true, campaigns: [] });

      renderAdsPage('/ads/billing');
      expect(await screen.findByText('$680.00')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /\+ \$100/i }));
      expect(screen.getByText('$780.00')).toBeInTheDocument();
      expect(mockShowToast).toHaveBeenCalledWith(
        '$100.00 added to your Ad Credit balance successfully',
        'success'
      );

      await user.click(screen.getByRole('checkbox'));
      expect(mockShowToast).toHaveBeenCalledWith('Auto-recharge Disabled', 'info');
    });

    it('validates step 2 and completes local demo flow in AdOnboardingWizard', async () => {
      const user = userEvent.setup();
      render(
        <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
          <AdOnboardingWizard />
        </MemoryRouter>
      );

      // Step 1 -> Step 2
      await user.click(screen.getByRole('button', { name: /proceed to next step/i }));
      const businessInput = screen.getByDisplayValue('Aura Modern Tech Inc.');
      await user.clear(businessInput);
      await user.click(screen.getByRole('button', { name: /proceed to next step/i }));
      expect(mockShowToast).toHaveBeenCalledWith('Please enter your business name.', 'error');

      await user.type(businessInput, 'Zunme Labs');
      for (let step = 2; step < 7; step += 1) {
        await user.click(screen.getByRole('button', { name: /proceed to next step/i }));
      }

      await user.click(screen.getByRole('button', { name: /finalize & launch \(demo\)/i }));
      expect(mockShowToast).toHaveBeenCalledWith(
        'Advertising Account & Onboarding successfully completed (Demo Setup)!',
        'success'
      );
    });

    it('switches channels and enforces carousel min card count in AdFormatBuildersPage', async () => {
      const user = userEvent.setup();
      const { container } = render(
        <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
          <AdFormatBuildersPage />
        </MemoryRouter>
      );

      // Remove one of 3 initial cards -> leaves 2, then trying to remove another triggers min-2 error
      const getTrashBtns = () =>
        Array.from(container.querySelectorAll('button.btn-ghost')) as HTMLButtonElement[];
      expect(getTrashBtns()).toHaveLength(3);
      await user.click(getTrashBtns()[0]);
      await user.click(getTrashBtns()[0]);
      expect(mockShowToast).toHaveBeenCalledWith(
        'Carousel ads require a minimum of 2 cards.',
        'error'
      );

      await user.click(screen.getByRole('button', { name: /google ads \(9 formats\)/i }));
      await user.click(
        screen.getByRole('button', { name: /save & generate formatted campaign payload/i })
      );
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.stringContaining('Saved to session (Demo).'),
        'success'
      );
    });
  });
});
