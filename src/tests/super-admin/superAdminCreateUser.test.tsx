import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SuperAdminUsersPage } from '../../pages/super-admin/SuperAdminUsersPage';
import { apiClient } from '../../services/apiClient';

const mockShowToast = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    user: { id: 'sa_1', name: 'Super Admin', email: 'superadmin@zunme.ai', role: 'SUPER_ADMIN' },
    showToast: mockShowToast
  })
}));

describe('SuperAdminUsersPage — Direct Create User', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(apiClient, 'getAdminUsers').mockResolvedValue({
      success: true,
      users: [
        {
          id: 'usr_1',
          fullName: 'Existing User',
          email: 'existing@zunme.ai',
          role: 'USER',
          status: 'ACTIVE',
          planBadge: 'Pro Member',
          joinedDate: 'Dec 10, 2026',
          conversationsCount: 1,
          savedItemsCount: 0
        }
      ]
    });

    vi.spyOn(apiClient, 'getAdminPlans').mockResolvedValue({
      success: true,
      plans: [
        { id: 'plan_pro', name: 'Pro Creator', price: '$29' }
      ]
    });
  });

  it('opens Create User modal and creates a new user directly via POST /admin/users', async () => {
    const createSpy = vi.spyOn(apiClient, 'createAdminUser').mockResolvedValue({
      success: true,
      message: 'User newadmin@zunme.ai created with role ADMIN.',
      user: {
        id: 'user_new_1',
        fullName: 'Priya Sharma',
        email: 'newadmin@zunme.ai',
        role: 'ADMIN',
        status: 'ACTIVE',
        planBadge: 'Pro Creator',
        planId: 'plan_pro',
        planName: 'Pro Creator',
        joinedDate: 'Dec 16, 2026',
        conversationsCount: 0,
        savedItemsCount: 0
      }
    });

    const user = userEvent.setup();
    render(<SuperAdminUsersPage />);

    await waitFor(() => {
      expect(screen.getByText('Existing User')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Create User/i }));
    const dialog = screen.getByRole('dialog', { name: /Create Platform User/i });

    await user.type(within(dialog).getByLabelText(/Full Name/i), 'Priya Sharma');
    await user.type(within(dialog).getByLabelText(/Email Address/i), 'newadmin@zunme.ai');
    await user.type(within(dialog).getByLabelText(/Initial Password/i), 'StrongPass123!');
    await user.selectOptions(within(dialog).getByLabelText(/^Role/i), 'ADMIN');
    await user.selectOptions(within(dialog).getByLabelText(/Initial Subscription Plan/i), 'plan_pro');

    await user.click(within(dialog).getByRole('button', { name: /Create User Account/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        name: 'Priya Sharma',
        email: 'newadmin@zunme.ai',
        password: 'StrongPass123!',
        role: 'ADMIN',
        planId: 'plan_pro'
      });
    });

    expect(screen.getByText('Priya Sharma')).toBeInTheDocument();
    expect(screen.getByText('newadmin@zunme.ai')).toBeInTheDocument();
  });
});
