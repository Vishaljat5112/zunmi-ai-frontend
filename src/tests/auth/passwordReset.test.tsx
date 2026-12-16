import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ForgotPasswordPage } from '../../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../../pages/ResetPasswordPage';
import { apiClient } from '../../services/apiClient';

describe('Password Reset Email Flow (ForgotPasswordPage & ResetPasswordPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('submits email on ForgotPasswordPage and renders confirmation message', async () => {
    const reqSpy = vi.spyOn(apiClient, 'requestPasswordReset').mockResolvedValue({
      success: true,
      message: 'If an active account exists for that email, a password reset link has been sent.'
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <ForgotPasswordPage />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Email Address/i), 'user@zunme.ai');
    await user.click(screen.getByRole('button', { name: /Send Password Reset Link/i }));

    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith('user@zunme.ai');
      expect(screen.getByText(/Check Your Inbox/i)).toBeInTheDocument();
    });
  });

  it('verifies token and updates password on ResetPasswordPage', async () => {
    const verifySpy = vi.spyOn(apiClient, 'verifyPasswordResetToken').mockResolvedValue({
      success: true,
      valid: true
    });
    const confirmSpy = vi.spyOn(apiClient, 'confirmPasswordReset').mockResolvedValue({
      success: true,
      message: 'Password updated successfully. You can now sign in with your new password.'
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/reset-password?token=valid_token_1234567890abcdef']}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('valid_token_1234567890abcdef');
      expect(screen.getByLabelText(/^New Password$/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/^New Password$/i), 'NewSecurePass1!');
    await user.type(screen.getByLabelText(/Confirm New Password/i), 'NewSecurePass1!');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith('valid_token_1234567890abcdef', 'NewSecurePass1!');
      expect(screen.getByRole('heading', { name: /Password Updated/i })).toBeInTheDocument();
    });
  });

  it('shows invalid/expired state when reset token verification fails', async () => {
    vi.spyOn(apiClient, 'verifyPasswordResetToken').mockResolvedValue({
      success: true,
      valid: false
    });

    render(
      <MemoryRouter initialEntries={['/reset-password?token=expired_token_0000000000']}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Invalid or Expired Link/i)).toBeInTheDocument();
    });
  });
});
