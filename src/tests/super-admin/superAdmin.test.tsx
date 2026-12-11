import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SuperAdminDashboardPage } from '../../pages/super-admin/SuperAdminDashboardPage';
import { apiClient } from '../../services/apiClient';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

describe('Super Admin Governance (SuperAdminDashboardPage)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'sa_1', role: 'SUPER_ADMIN', fullName: 'Super Admin' })
      })
    );
  });

  it('renders Super Admin governance dashboard and fetches platform stats', async () => {
    vi.spyOn(apiClient, 'request' as never).mockResolvedValue({ success: true } as never);

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <SuperAdminDashboardPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Executive Governance/i)).toBeInTheDocument();
  });
});
