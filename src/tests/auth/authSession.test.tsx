import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { LoginPage } from '../../pages/LoginPage';
import { AUTH_TOKEN_KEY, ApiError, apiClient } from '../../services/apiClient';
import type { UserRole } from '../../types';
import { createJsonResponse, renderWithAppProvider, spyOnFetch } from '../testUtils';

const ADMIN_ROLES: UserRole[] = ['ADMIN', 'SUPER_ADMIN'];
const SUPER_ADMIN_ROLES: UserRole[] = ['SUPER_ADMIN'];

const AuthStateHarness: React.FC = () => {
  const { user, isAuthLoading, logout } = useApp();
  return (
    <div>
      <div data-testid="auth-loading">{isAuthLoading ? 'loading' : 'ready'}</div>
      <div data-testid="auth-user">{user ? `${user.fullName}:${user.role}` : 'anonymous'}</div>
      <button type="button" onClick={logout}>
        Sign Out
      </button>
    </div>
  );
};

describe('Auth Session, AppProvider, ProtectedRoute & apiClient', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('isolates localStorage across tests and handles anonymous mount without calling /auth/me', async () => {
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
    localStorage.setItem('zunme_isolation_probe', 'should_not_leak');

    const fetchSpy = spyOnFetch(async () => createJsonResponse({ success: true }));

    renderWithAppProvider(<AuthStateHarness />);

    await waitFor(() => {
      expect(screen.getByTestId('auth-loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('auth-user')).toHaveTextContent('anonymous');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('verifies localStorage isolation cleared previous test probe key', () => {
    expect(localStorage.getItem('zunme_isolation_probe')).toBeNull();
  });

  it('restores authenticated session from stored token on mount', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'valid-jwt-123');

    const fetchSpy = spyOnFetch(async (url, init) => {
      if (url.endsWith('/auth/me')) {
        const authHeader = (init?.headers as Record<string, string>)?.Authorization;
        expect(authHeader).toBe('Bearer valid-jwt-123');
        return createJsonResponse({
          success: true,
          authenticated: true,
          isGuest: false,
          user: {
            id: 'usr_restored',
            name: 'Restored User',
            email: 'restored@zunme.test',
            role: 'USER'
          }
        });
      }
      if (url.endsWith('/conversations')) {
        return createJsonResponse({ success: true, conversations: [] });
      }
      if (url.includes('/library/folders')) {
        return createJsonResponse({ success: true, folders: [] });
      }
      if (url.includes('/library')) {
        return createJsonResponse({ success: true, items: [] });
      }
      return createJsonResponse({ success: true });
    });

    renderWithAppProvider(<AuthStateHarness />);

    await waitFor(() => {
      expect(screen.getByTestId('auth-loading')).toHaveTextContent('ready');
      expect(screen.getByTestId('auth-user')).toHaveTextContent('Restored User:USER');
    });
    expect(fetchSpy).toHaveBeenCalled();
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBe('valid-jwt-123');
  });

  it('purges invalid token and stays anonymous when /auth/me returns 401 on mount', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'expired-jwt-999');

    spyOnFetch(async (url) => {
      if (url.endsWith('/auth/me')) {
        return createJsonResponse({ success: false, error: 'Token expired' }, { status: 401 });
      }
      return createJsonResponse({ success: true });
    });

    renderWithAppProvider(<AuthStateHarness />);

    await waitFor(() => {
      expect(screen.getByTestId('auth-loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('auth-user')).toHaveTextContent('anonymous');
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
  });

  it('persists token on login, navigates, and clears token & user on logout', async () => {
    const user = userEvent.setup();

    spyOnFetch(async (url) => {
      if (url.endsWith('/auth/login')) {
        return createJsonResponse({
          success: true,
          token: 'fresh-jwt-abc',
          user: {
            id: 'usr_admin_1',
            name: 'Alice Admin',
            email: 'admin@zunme.ai',
            role: 'ADMIN'
          }
        });
      }
      if (url.endsWith('/conversations')) {
        return createJsonResponse({ success: true, conversations: [] });
      }
      if (url.includes('/library/folders')) {
        return createJsonResponse({ success: true, folders: [] });
      }
      if (url.includes('/library')) {
        return createJsonResponse({ success: true, items: [] });
      }
      return createJsonResponse({ success: true });
    });

    renderWithAppProvider(
      <>
        <AuthStateHarness />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/super-admin/dashboard" element={<div>Authenticated Dashboard</div>} />
        </Routes>
      </>,
      { initialEntries: ['/login'] }
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-loading')).toHaveTextContent('ready');
    });

    await user.type(screen.getByLabelText(/^password$/i), 'AdminPass123!');
    await user.click(screen.getByRole('button', { name: /sign in with selected role/i }));

    expect(await screen.findByText('Authenticated Dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('auth-user')).toHaveTextContent('Alice Admin:ADMIN');
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBe('fresh-jwt-abc');

    await user.click(screen.getByRole('button', { name: /sign out/i }));

    expect(screen.getByTestId('auth-user')).toHaveTextContent('anonymous');
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
    expect(screen.getByText('Signed out of workspace')).toBeInTheDocument();
  });

  it('handles 401 login error in AppProvider by showing error toast and not storing token', async () => {
    const user = userEvent.setup();

    spyOnFetch(async (url) => {
      if (url.endsWith('/auth/login')) {
        return createJsonResponse(
          { success: false, error: 'Invalid email or password' },
          { status: 401 }
        );
      }
      return createJsonResponse({ success: true });
    });

    renderWithAppProvider(
      <>
        <AuthStateHarness />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/super-admin/dashboard" element={<div>Should Not Reach</div>} />
        </Routes>
      </>,
      { initialEntries: ['/login'] }
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-loading')).toHaveTextContent('ready');
    });

    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass!');
    await user.click(screen.getByRole('button', { name: /sign in with selected role/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
    expect(screen.getByTestId('auth-user')).toHaveTextContent('anonymous');
    expect(screen.queryByText('Should Not Reach')).not.toBeInTheDocument();
  });

  it('apiClient automatically purges stored token on 401 unauthorized API response', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'stale-token-401');

    spyOnFetch(async () =>
      createJsonResponse({ success: false, error: 'Unauthorized session' }, { status: 401 })
    );

    await expect(apiClient.updateProfile('Test Name')).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      message: 'Unauthorized session'
    } satisfies Partial<ApiError>);

    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
  });

  describe('ProtectedRoute', () => {
    it('redirects unauthenticated users to /login', async () => {
      renderWithAppProvider(
        <Routes>
          <Route
            path="/user/office/word-processor"
            element={
              <ProtectedRoute>
                <div>Secret Editor</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Redirect Target</div>} />
        </Routes>,
        { initialEntries: ['/user/office/word-processor'] }
      );

      expect(await screen.findByText('Login Redirect Target')).toBeInTheDocument();
      expect(screen.queryByText('Secret Editor')).not.toBeInTheDocument();
    });

    it('redirects USER role away from ADMIN-protected routes to /user/home', async () => {
      localStorage.setItem(AUTH_TOKEN_KEY, 'user-jwt');

      spyOnFetch(async (url) => {
        if (url.endsWith('/auth/me')) {
          return createJsonResponse({
            success: true,
            authenticated: true,
            isGuest: false,
            user: { id: 'u1', name: 'Regular User', email: 'u@zunme.test', role: 'USER' }
          });
        }
        return createJsonResponse({ success: true, conversations: [], items: [], folders: [] });
      });

      renderWithAppProvider(
        <Routes>
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={ADMIN_ROLES}>
                <div>Admin Console</div>
              </ProtectedRoute>
            }
          />
          <Route path="/user/home" element={<div>User Home Fallback</div>} />
        </Routes>,
        { initialEntries: ['/admin'] }
      );

      expect(await screen.findByText('User Home Fallback')).toBeInTheDocument();
      expect(screen.queryByText('Admin Console')).not.toBeInTheDocument();
    });

    it('allows ADMIN user when backend /auth/admin-check authorizes', async () => {
      localStorage.setItem(AUTH_TOKEN_KEY, 'admin-jwt');

      spyOnFetch(async (url) => {
        if (url.endsWith('/auth/me')) {
          return createJsonResponse({
            success: true,
            authenticated: true,
            isGuest: false,
            user: { id: 'a1', name: 'Admin User', email: 'admin@zunme.test', role: 'ADMIN' }
          });
        }
        if (url.endsWith('/auth/admin-check')) {
          return createJsonResponse({ success: true, authorized: true, role: 'ADMIN' });
        }
        return createJsonResponse({ success: true, conversations: [], items: [], folders: [] });
      });

      renderWithAppProvider(
        <Routes>
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={ADMIN_ROLES}>
                <div>Admin Console</div>
              </ProtectedRoute>
            }
          />
          <Route path="/user/home" element={<div>User Home Fallback</div>} />
        </Routes>,
        { initialEntries: ['/admin'] }
      );

      expect(await screen.findByText('Admin Console')).toBeInTheDocument();
    });

    it('redirects SUPER_ADMIN route to /user/home if backend /auth/superadmin-check rejects', async () => {
      localStorage.setItem(AUTH_TOKEN_KEY, 'forged-superadmin-jwt');

      spyOnFetch(async (url) => {
        if (url.endsWith('/auth/me')) {
          return createJsonResponse({
            success: true,
            authenticated: true,
            isGuest: false,
            user: { id: 'sa1', name: 'Sup User', email: 'sa@zunme.test', role: 'SUPER_ADMIN' }
          });
        }
        if (url.endsWith('/auth/superadmin-check')) {
          return createJsonResponse({ success: false, authorized: false, error: 'Forbidden' }, { status: 403 });
        }
        return createJsonResponse({ success: true, conversations: [], items: [], folders: [] });
      });

      renderWithAppProvider(
        <Routes>
          <Route
            path="/super-admin"
            element={
              <ProtectedRoute allowedRoles={SUPER_ADMIN_ROLES}>
                <div>Super Admin Hub</div>
              </ProtectedRoute>
            }
          />
          <Route path="/user/home" element={<div>User Home Fallback</div>} />
        </Routes>,
        { initialEntries: ['/super-admin'] }
      );

      expect(await screen.findByText('User Home Fallback')).toBeInTheDocument();
      expect(screen.queryByText('Super Admin Hub')).not.toBeInTheDocument();
    });
  });
});
