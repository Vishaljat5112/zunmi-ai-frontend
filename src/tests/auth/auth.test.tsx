import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPage } from '../../pages/LoginPage';
import { RegisterPage } from '../../pages/RegisterPage';
import { ForgotPasswordPage } from '../../pages/ForgotPasswordPage';
import { apiClient } from '../../services/apiClient';
import { createMockAppContext, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

describe('Auth Module — LoginPage, RegisterPage & ForgotPasswordPage', () => {
  let mockLogin: ReturnType<typeof vi.fn>;
  let mockRegister: ReturnType<typeof vi.fn>;
  let mockLoginWithRole: ReturnType<typeof vi.fn>;
  let mockShowToast: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockLogin = vi.fn();
    mockRegister = vi.fn();
    mockLoginWithRole = vi.fn();
    mockShowToast = vi.fn();

    mockUseApp.mockReturnValue(
      createMockAppContext({
        login: mockLogin,
        register: mockRegister,
        loginWithRole: mockLoginWithRole,
        showToast: mockShowToast
      })
    );
  });

  describe('LoginPage', () => {
    it('renders login form with email, password inputs, persona options and submit button', () => {
      render(
        <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
          <LoginPage />
        </MemoryRouter>
      );

      expect(screen.getByLabelText(/business email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('type', 'password');
      expect(screen.getByRole('button', { name: /show password/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign in with selected role/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /business & crm hub/i })).toBeInTheDocument();
    });

    it('toggles password visibility when eye button is clicked', async () => {
      const user = userEvent.setup();
      render(
        <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
          <LoginPage />
        </MemoryRouter>
      );

      const passwordInput = screen.getByLabelText(/^password$/i);
      expect(passwordInput).toHaveAttribute('type', 'password');

      await user.click(screen.getByRole('button', { name: /show password/i }));
      expect(passwordInput).toHaveAttribute('type', 'text');
      expect(screen.getByRole('button', { name: /hide password/i })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /hide password/i }));
      expect(passwordInput).toHaveAttribute('type', 'password');
    });

    it('validates required fields and does not call login when password is empty', async () => {
      const loginSpy = vi.spyOn(apiClient, 'login');
      const user = userEvent.setup();

      render(
        <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
          <LoginPage />
        </MemoryRouter>
      );

      await user.click(screen.getByRole('button', { name: /sign in/i }));
      expect(mockLogin).not.toHaveBeenCalled();
      expect(loginSpy).not.toHaveBeenCalled();
    });

    it('handles invalid login rejection and displays error alert', async () => {
      mockLogin.mockRejectedValueOnce(new Error('Invalid credentials'));
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={['/login']} future={ROUTER_FUTURE_FLAGS}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/super-admin/dashboard" element={<div>Super Admin Destination</div>} />
          </Routes>
        </MemoryRouter>
      );

      const emailInput = screen.getByLabelText(/business email/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      await user.clear(emailInput);
      await user.type(emailInput, 'qa@zunme.test');
      await user.type(passwordInput, 'WrongPass123!');
      await user.click(screen.getByRole('button', { name: /sign in with selected role/i }));

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith('qa@zunme.test', 'WrongPass123!');
      });

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Invalid credentials');
      expect(screen.queryByText('Super Admin Destination')).not.toBeInTheDocument();
    });

    it('handles successful login and navigates to selected persona dashboard', async () => {
      mockLogin.mockResolvedValueOnce(true);
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={['/login']} future={ROUTER_FUTURE_FLAGS}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/super-admin/dashboard" element={<div>Super Admin Destination</div>} />
          </Routes>
        </MemoryRouter>
      );

      const emailInput = screen.getByLabelText(/business email/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      await user.clear(emailInput);
      await user.type(emailInput, 'qa@zunme.test');
      await user.type(passwordInput, 'ValidPass123!');
      await user.click(screen.getByRole('button', { name: /sign in with selected role/i }));

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith('qa@zunme.test', 'ValidPass123!');
      });
      expect(await screen.findByText('Super Admin Destination')).toBeInTheDocument();
    });

    it('supports 1-click persona login and navigates on success', async () => {
      mockLoginWithRole.mockResolvedValueOnce(true);
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={['/login']} future={ROUTER_FUTURE_FLAGS}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/business/overview" element={<div>Business Overview Destination</div>} />
          </Routes>
        </MemoryRouter>
      );

      await user.click(screen.getByRole('button', { name: /business & crm hub/i }));

      await waitFor(() => {
        expect(mockLoginWithRole).toHaveBeenCalledWith('USER', 'Business & CRM Hub');
      });
      expect(await screen.findByText('Business Overview Destination')).toBeInTheDocument();
    });

    it('displays error alert when 1-click persona login rejects', async () => {
      mockLoginWithRole.mockRejectedValueOnce(new Error('Persona login disabled'));
      const user = userEvent.setup();

      render(
        <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
          <LoginPage />
        </MemoryRouter>
      );

      await user.click(screen.getByRole('button', { name: /admin operations hub/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Persona login disabled');
    });
  });

  describe('RegisterPage', () => {
    it('validates empty name, invalid email, short password, mismatched confirm password, and unchecked terms', async () => {
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={['/register']} future={ROUTER_FUTURE_FLAGS}>
          <RegisterPage />
        </MemoryRouter>
      );

      const nameInput = screen.getByLabelText(/full name/i);
      const emailInput = screen.getByLabelText(/work \/ personal email/i);
      const passwordInput = screen.getByLabelText(/^password/i);
      const confirmInput = screen.getByLabelText(/confirm password/i);
      const termsCheckbox = screen.getByRole('checkbox');
      const form = nameInput.closest('form') as HTMLFormElement;

      // 1. Empty full name
      fireEvent.submit(form);
      expect(screen.getByText('Please enter your full name.')).toBeInTheDocument();
      expect(mockRegister).not.toHaveBeenCalled();

      // 2. Invalid email
      await user.type(nameInput, 'Jordan Miller');
      await user.type(emailInput, 'invalid-email');
      fireEvent.submit(form);
      expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
      expect(mockRegister).not.toHaveBeenCalled();

      // 3. Short password (< 8 chars) & weak strength indicator
      await user.clear(emailInput);
      await user.type(emailInput, 'jordan@zunme.test');
      await user.type(passwordInput, 'abc123');
      expect(screen.getByText(/strength: weak/i)).toBeInTheDocument();
      fireEvent.submit(form);
      expect(screen.getByText('Password must be at least 8 characters long.')).toBeInTheDocument();
      expect(mockRegister).not.toHaveBeenCalled();

      // 4. Mismatched confirm password
      await user.clear(passwordInput);
      await user.type(passwordInput, 'StrongPass1!');
      expect(screen.getByText(/strength: enterprise grade/i)).toBeInTheDocument();
      await user.type(confirmInput, 'DifferentPass1!');
      expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
      fireEvent.submit(form);
      expect(screen.getByText('Passwords do not match. Please recheck.')).toBeInTheDocument();
      expect(mockRegister).not.toHaveBeenCalled();

      // 5. Unchecked Terms of Service
      await user.clear(confirmInput);
      await user.type(confirmInput, 'StrongPass1!');
      expect(screen.getByText('Passwords match')).toBeInTheDocument();
      await user.click(termsCheckbox);
      fireEvent.submit(form);
      expect(screen.getByText('You must accept the Terms of Service to create an account.')).toBeInTheDocument();
      expect(mockRegister).not.toHaveBeenCalled();
    });

    it('submits valid registration and navigates to /user/dashboard', async () => {
      mockRegister.mockResolvedValueOnce(true);
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={['/register']} future={ROUTER_FUTURE_FLAGS}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/user/dashboard" element={<div>User Dashboard Destination</div>} />
          </Routes>
        </MemoryRouter>
      );

      await user.type(screen.getByLabelText(/full name/i), 'Jordan Miller');
      await user.type(screen.getByLabelText(/work \/ personal email/i), 'jordan@zunme.test');
      await user.type(screen.getByLabelText(/^password/i), 'StrongPass1!');
      await user.type(screen.getByLabelText(/confirm password/i), 'StrongPass1!');
      await user.click(screen.getByRole('button', { name: /create free account/i }));

      await waitFor(() => {
        expect(mockRegister).toHaveBeenCalledWith('Jordan Miller', 'jordan@zunme.test', 'StrongPass1!');
      });
      expect(await screen.findByText('User Dashboard Destination')).toBeInTheDocument();
    });

    it('displays error message when registration rejects', async () => {
      mockRegister.mockRejectedValueOnce(new Error('Email already registered'));
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={['/register']} future={ROUTER_FUTURE_FLAGS}>
          <RegisterPage />
        </MemoryRouter>
      );

      await user.type(screen.getByLabelText(/full name/i), 'Jordan Miller');
      await user.type(screen.getByLabelText(/work \/ personal email/i), 'jordan@zunme.test');
      await user.type(screen.getByLabelText(/^password/i), 'StrongPass1!');
      await user.type(screen.getByLabelText(/confirm password/i), 'StrongPass1!');
      await user.click(screen.getByRole('button', { name: /create free account/i }));

      expect(await screen.findByText('Email already registered')).toBeInTheDocument();
    });
  });

  describe('ForgotPasswordPage', () => {
    it('displays recovery unavailable notice after submitting email', async () => {
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={['/forgot-password']} future={ROUTER_FUTURE_FLAGS}>
          <ForgotPasswordPage />
        </MemoryRouter>
      );

      await user.type(screen.getByLabelText(/email address/i), 'jordan@zunme.test');
      await user.click(screen.getByRole('button', { name: /request password reset/i }));

      expect(screen.getByText('Password Reset Unavailable')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute('href', '/login');
    });
  });
});
