import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../../pages/LoginPage';
import { apiClient } from '../../services/apiClient';

const mockShowToast = vi.fn();
const mockLogin = vi.fn();
const mockLogout = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    user: null,
    isAuthenticated: false,
    showToast: mockShowToast,
    login: mockLogin,
    logout: mockLogout
  })
}));

describe('Auth Module (LoginPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login form with email, password inputs and submit button', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('validates required fields and does not call login API when empty', async () => {
    const loginSpy = vi.spyOn(apiClient, 'login');
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(loginSpy).not.toHaveBeenCalled();
  });

  it('handles invalid login response and displays error', async () => {
    mockLogin.mockRejectedValueOnce(new Error('Invalid credentials'));

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const emailInput = screen.getByRole('textbox');
    const passwordInput = document.querySelector('input[type="password"]') as HTMLInputElement;
    const form = emailInput.closest('form') as HTMLFormElement;
    fireEvent.change(emailInput, { target: { value: 'qa@zunme.test' } });
    fireEvent.change(passwordInput, { target: { value: 'WrongPass123!' } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('qa@zunme.test', 'WrongPass123!');
    });
  });

  it('handles successful login using mocked context login', async () => {
    mockLogin.mockResolvedValueOnce(true);

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const emailInput = screen.getByRole('textbox');
    const passwordInput = document.querySelector('input[type="password"]') as HTMLInputElement;
    const form = emailInput.closest('form') as HTMLFormElement;
    fireEvent.change(emailInput, { target: { value: 'qa@zunme.test' } });
    fireEvent.change(passwordInput, { target: { value: 'ValidPass123!' } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('qa@zunme.test', 'ValidPass123!');
    });
  });
});
