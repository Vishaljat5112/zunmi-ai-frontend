import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ZunmeAdsPage } from '../../pages/ads/ZunmeAdsPage';
import { apiClient } from '../../services/apiClient';

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    user: { id: 'usr_1', name: 'QA Ads', email: 'ads@zunme.test', role: 'USER' },
    showToast: vi.fn()
  })
}));

describe('Ads Module (ZunmeAdsPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders zero ROAS (0.0x) and zero CPA ($0.00) when campaigns are empty (no fabricated 4.2x / $2.14)', async () => {
    vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValueOnce({
      success: true,
      campaigns: []
    } as never);

    render(
      <MemoryRouter>
        <ZunmeAdsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(apiClient.getAdCampaigns).toHaveBeenCalledTimes(1);
    });

    expect(screen.queryByText(/4\.2x/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$2\.14/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/0\.0x/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\$0\.00/).length).toBeGreaterThan(0);
  });

  it('renders campaign listing from API response', async () => {
    vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValueOnce({
      success: true,
      campaigns: [
        {
          id: 'cmp_1',
          name: 'Q4 Search Blitz',
          objective: 'Lead Generation',
          status: 'ACTIVE',
          budget_amount: 1000,
          impressions: 5000,
          clicks: 250,
          spend: 500
        }
      ]
    } as never);

    render(
      <MemoryRouter>
        <ZunmeAdsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Q4 Search Blitz')).toBeInTheDocument();
    });
  });
});
