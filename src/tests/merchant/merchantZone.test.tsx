import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MerchantZonePage } from '../../pages/merchant/MerchantZonePage';
import { apiClient } from '../../services/apiClient';

const mockShowToast = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    showToast: mockShowToast
  })
}));

describe('MerchantZonePage (TASK-031)', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(apiClient, 'getMerchantProfile').mockResolvedValue({
      success: true,
      profile: {
        id: 'mer_1',
        userId: 'usr_1',
        storeName: 'Zunme Merchant Store',
        payoutAccount: 'Direct ACH / Stripe Connect',
        status: 'ACTIVE',
        grossRevenue: 450,
        balance: 390
      }
    });

    vi.spyOn(apiClient, 'getMerchantTransactions').mockResolvedValue({
      success: true,
      transactions: [{ id: 'tx_1', amount: 450, net_payout: 390 }]
    });

    vi.spyOn(apiClient, 'getMerchantProducts').mockResolvedValue({
      success: true,
      products: [
        {
          id: 'mprod_1',
          sku: 'ZUN-PACK-001',
          title: 'Starter Prompt Bundle',
          category: 'AI Content',
          price: 29,
          inventory: 50,
          status: 'ACTIVE_ORGANIC',
          views: 120,
          sales: 4,
          imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80',
          description: 'Curated prompt set',
          createdAt: '2026-12-15T10:00:00.000Z'
        }
      ]
    });
  });

  it('loads profile and products from API and persists store profile updates', async () => {
    const updateProfileSpy = vi.spyOn(apiClient, 'updateMerchantProfile').mockResolvedValue({
      success: true,
      message: 'Merchant profile updated.',
      profile: {
        id: 'mer_1',
        storeName: 'Creator Forge Store',
        payoutAccount: 'ACH Bank ****4242',
        status: 'ACTIVE'
      }
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MerchantZonePage />
      </MemoryRouter>
    );

    const storeInput = await screen.findByLabelText(/Store Name/i);
    const payoutInput = screen.getByLabelText(/Payout Account Label/i);

    expect(storeInput).toHaveValue('Zunme Merchant Store');
    expect(payoutInput).toHaveValue('Direct ACH / Stripe Connect');
    expect(screen.getByText('Product Listings (1)')).toBeInTheDocument();

    await user.clear(storeInput);
    await user.type(storeInput, 'Creator Forge Store');
    await user.clear(payoutInput);
    await user.type(payoutInput, 'ACH Bank ****4242');

    await user.click(screen.getByRole('button', { name: /Save Store Profile/i }));

    await waitFor(() => {
      expect(updateProfileSpy).toHaveBeenCalledWith({
        storeName: 'Creator Forge Store',
        payoutAccount: 'ACH Bank ****4242'
      });
    });
  });

  it('creates, edits, toggles boost, and deletes products via backend APIs', async () => {
    const createSpy = vi.spyOn(apiClient, 'createMerchantProduct').mockResolvedValue({
      success: true,
      product: {
        id: 'mprod_2',
        sku: 'ZUN-NEW-002',
        title: 'AI Motion Kit',
        category: 'Animation',
        price: 49,
        inventory: 80,
        status: 'ACTIVE_ORGANIC',
        views: 0,
        sales: 0,
        imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80',
        description: 'Motion assets',
        createdAt: '2026-12-16T10:00:00.000Z'
      }
    });

    const updateSpy = vi.spyOn(apiClient, 'updateMerchantProduct').mockImplementation(
      async (id, payload) => ({
        success: true,
        product: {
          id,
          sku: payload.sku || 'ZUN-PACK-001',
          title: payload.title || 'Starter Prompt Bundle',
          category: payload.category || 'AI Content',
          price: payload.price ?? 29,
          inventory: payload.inventory ?? 50,
          status: payload.status || 'ACTIVE_ORGANIC',
          views: 120,
          sales: 4,
          imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80',
          description: payload.description || 'Curated prompt set',
          createdAt: '2026-12-15T10:00:00.000Z'
        }
      })
    );

    const deleteSpy = vi.spyOn(apiClient, 'deleteMerchantProduct').mockResolvedValue({
      success: true,
      id: 'mprod_1'
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MerchantZonePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Product Listings (1)')).toBeInTheDocument();
    });

    // Switch to Listings tab
    await user.click(screen.getByRole('button', { name: /Product Listings/i }));
    expect(screen.getByText('Starter Prompt Bundle')).toBeInTheDocument();

    // Create new product via modal
    await user.click(screen.getByRole('button', { name: /New Item/i }));
    await user.type(screen.getByPlaceholderText(/3D Character Model Rig Pack/i), 'AI Motion Kit');
    await user.click(screen.getByRole('button', { name: /Create Listing/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalled();
      expect(screen.getByText('AI Motion Kit')).toBeInTheDocument();
    });

    // Toggle Boost on Starter Prompt Bundle
    const row1 = screen.getByText('Starter Prompt Bundle').closest('tr')!;
    await user.click(within(row1).getByRole('button', { name: /^Boost$/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('mprod_1', { status: 'ACTIVE_BOOSTED' });
    });

    // Delete Starter Prompt Bundle (2-step confirm)
    await user.click(within(row1).getByRole('button', { name: /Delete Starter Prompt Bundle/i }));
    await user.click(within(row1).getByRole('button', { name: /Confirm Delete/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('mprod_1');
      expect(screen.queryByText('Starter Prompt Bundle')).not.toBeInTheDocument();
    });
  });
});
