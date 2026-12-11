import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { UserHomePage } from '../../pages/user/UserHomePage';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

describe('User AI Workspace (UserDashboardPage)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'usr_1', role: 'USER', fullName: 'Workspace User' })
      })
    );
  });

  it('renders User AI Workspace dashboard for authenticated user', () => {
    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <UserHomePage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Workspace User/i)).toBeInTheDocument();
  });
});
