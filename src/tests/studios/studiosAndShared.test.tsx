import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CustomAgentsPage } from '../../pages/agents/CustomAgentsPage';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

describe('Specialist Studios & Shared Context (CustomAgentsPage)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'usr_1', role: 'USER', fullName: 'Studio User' })
      })
    );
  });

  it('renders Custom Agents Studio and default agent templates', () => {
    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <CustomAgentsPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Zunme AI Agent & Custom GPT Builder/i)).toBeInTheDocument();
  });
});
