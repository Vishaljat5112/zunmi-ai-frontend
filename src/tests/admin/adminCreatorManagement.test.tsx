import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminCreatorManagementPage } from '../../pages/admin/AdminCreatorManagementPage';
import { apiClient } from '../../services/apiClient';

const mockShowToast = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    showToast: mockShowToast
  })
}));

describe('AdminCreatorManagementPage (TASK-022)', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(apiClient, 'getAdminCreatorSubmissions').mockResolvedValue({
      success: true,
      submissions: [
        {
          id: 'sub_1',
          title: 'Growth Prompt Pack',
          type: 'Template',
          category: 'Marketing',
          status: 'IN_REVIEW',
          submitted_at: '2026-12-10T10:00:00.000Z',
          downloads: 12,
          creator_name: 'Ava Creator',
          creator_email: 'ava@zunme.ai'
        }
      ]
    });

    vi.spyOn(apiClient, 'getAdminCreatorProfiles').mockResolvedValue({
      success: true,
      profiles: [
        {
          id: 'cp_1',
          user_id: 'usr_1',
          display_name: 'Ava Design Lab',
          bio: 'Prompt kits',
          tier_level: 'Tier 2',
          is_verified: false,
          total_earnings: 1250.5,
          pending_balance: 320,
          followers_count: 840,
          created_at: '2026-12-01T10:00:00.000Z',
          user_name: 'Ava Creator',
          user_email: 'ava@zunme.ai',
          total_submissions: 2,
          approved_submissions: 1
        },
        {
          id: 'cp_2',
          user_id: 'usr_2',
          display_name: 'Liam AI Packs',
          bio: 'Video templates',
          tier_level: 'Tier 1',
          is_verified: true,
          total_earnings: 400,
          pending_balance: 100,
          followers_count: 150,
          created_at: '2026-12-02T10:00:00.000Z',
          user_name: 'Liam Studio',
          user_email: 'liam@zunme.ai',
          total_submissions: 1,
          approved_submissions: 1
        }
      ]
    });

    vi.spyOn(apiClient, 'getAdminCreatorPayouts').mockResolvedValue({
      success: true,
      payouts: [
        {
          id: 'po_1',
          creator_id: 'usr_1',
          amount: 150,
          status: 'PENDING',
          payout_method: 'Direct Bank / ACH',
          requested_at: '2026-12-12T10:00:00.000Z',
          processed_at: null,
          creator_name: 'Ava Creator',
          creator_email: 'ava@zunme.ai',
          is_verified: false
        },
        {
          id: 'po_2',
          creator_id: 'usr_2',
          amount: 75.5,
          status: 'PENDING',
          payout_method: 'PayPal',
          requested_at: '2026-12-13T10:00:00.000Z',
          processed_at: null,
          creator_name: 'Liam Studio',
          creator_email: 'liam@zunme.ai',
          is_verified: true
        },
        {
          id: 'po_3',
          creator_id: 'usr_2',
          amount: 50,
          status: 'APPROVED',
          payout_method: 'Direct Bank / ACH',
          requested_at: '2026-12-05T10:00:00.000Z',
          processed_at: '2026-12-06T10:00:00.000Z',
          creator_name: 'Liam Studio',
          creator_email: 'liam@zunme.ai',
          is_verified: true
        }
      ]
    });
  });

  it('loads submissions, badge counts, and payout counts, and preserves submission approval', async () => {
    const reviewSpy = vi.spyOn(apiClient, 'reviewAdminCreatorSubmission').mockResolvedValue({
      success: true,
      id: 'sub_1',
      status: 'APPROVED',
      feedback: 'Approved by Admin team for quality standards.'
    });

    const user = userEvent.setup();
    render(<AdminCreatorManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Growth Prompt Pack')).toBeInTheDocument();
    });

    expect(screen.getByText('1 Pending Reviews')).toBeInTheDocument();
    expect(screen.getByText('1 Verified Creators')).toBeInTheDocument();
    expect(screen.getByText('2 Pending Payouts')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Approve/i }));

    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith(
        'sub_1',
        'APPROVED',
        'Approved by Admin team for quality standards.'
      );
    });
  });

  it('toggles creator badge verification in the Creator Badges tab', async () => {
    const verifySpy = vi.spyOn(apiClient, 'verifyAdminCreatorProfile').mockImplementation(
      async (id: string, isVerified: boolean) => ({
        success: true,
        profile: {
          id,
          user_id: id === 'cp_1' ? 'usr_1' : 'usr_2',
          display_name: id === 'cp_1' ? 'Ava Design Lab' : 'Liam AI Packs',
          is_verified: isVerified
        }
      })
    );

    const user = userEvent.setup();
    render(<AdminCreatorManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('1 Verified Creators')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: /Creator Badges/i }));

    expect(screen.getByText('Ava Design Lab')).toBeInTheDocument();
    expect(screen.getByText('Liam AI Packs')).toBeInTheDocument();

    const avaRow = screen.getByText('Ava Design Lab').closest('tr')!;
    await user.click(within(avaRow).getByRole('button', { name: /Verify Badge/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('cp_1', true);
    });

    expect(screen.getByText('2 Verified Creators')).toBeInTheDocument();
    expect(within(avaRow).getByRole('button', { name: /Revoke Badge/i })).toBeInTheDocument();

    // Revoke Liam's badge
    const liamRow = screen.getByText('Liam AI Packs').closest('tr')!;
    await user.click(within(liamRow).getByRole('button', { name: /Revoke Badge/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('cp_2', false);
    });

    expect(screen.getByText('1 Verified Creators')).toBeInTheDocument();
  });

  it('approves and rejects PENDING payouts in the Payout Approvals tab and leaves finalized payouts read-only', async () => {
    const payoutSpy = vi.spyOn(apiClient, 'updateAdminCreatorPayoutStatus').mockImplementation(
      async (id: string, status: 'APPROVED' | 'REJECTED') => ({
        success: true,
        payout: {
          id,
          creator_id: id === 'po_1' ? 'usr_1' : 'usr_2',
          amount: id === 'po_1' ? 150 : 75.5,
          status,
          payout_method: id === 'po_1' ? 'Direct Bank / ACH' : 'PayPal',
          processed_at: '2026-12-16T12:00:00.000Z'
        }
      })
    );

    const user = userEvent.setup();
    render(<AdminCreatorManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('2 Pending Payouts')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: /Payout Approvals/i }));

    expect(screen.getByText(/Live Stripe payout transfers are not executed from this panel/i)).toBeInTheDocument();

    // Already approved payout shows finalized text
    const doneRow = screen.getByText('po_3').closest('tr')!;
    expect(within(doneRow).getByText('Finalized (APPROVED)')).toBeInTheDocument();

    // Approve po_1
    const po1Row = screen.getByText('po_1').closest('tr')!;
    await user.click(within(po1Row).getByRole('button', { name: /^Approve$/i }));

    await waitFor(() => {
      expect(payoutSpy).toHaveBeenCalledWith('po_1', 'APPROVED');
    });
    expect(within(po1Row).getByText('Finalized (APPROVED)')).toBeInTheDocument();
    expect(screen.getByText('1 Pending Payouts')).toBeInTheDocument();

    // Reject po_2 with 2-step confirmation
    const po2Row = screen.getByText('po_2').closest('tr')!;
    await user.click(within(po2Row).getByRole('button', { name: /^Reject$/i }));
    await user.click(within(po2Row).getByRole('button', { name: /Confirm Reject/i }));

    await waitFor(() => {
      expect(payoutSpy).toHaveBeenCalledWith('po_2', 'REJECTED');
    });
    expect(within(po2Row).getByText('Finalized (REJECTED)')).toBeInTheDocument();
    expect(screen.getByText('0 Pending Payouts')).toBeInTheDocument();
  });
});
