import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  AUTH_TOKEN_KEY,
  ApiClient,
  ApiError,
  DEFAULT_DEV_API_URL,
  resolveApiBaseUrl
} from '../../services/apiClient';
import { createJsonResponse, spyOnFetch } from '../testUtils';

describe('ApiClient API URL Resolution & Network Error Handling', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('resolveApiBaseUrl', () => {
    it('uses trimmed VITE_API_URL without trailing slashes when configured', () => {
      const resolved = resolveApiBaseUrl({
        VITE_API_URL: '  https://api.example.test/api///  ',
        PROD: true,
        DEV: false,
        MODE: 'production'
      });

      expect(resolved.baseUrl).toBe('https://api.example.test/api');
      expect(resolved.configurationError).toBeNull();
    });

    it('falls back to localhost:5000 in development when VITE_API_URL is omitted', () => {
      const resolved = resolveApiBaseUrl({
        DEV: true,
        PROD: false,
        MODE: 'development'
      });

      expect(resolved.baseUrl).toBe(DEFAULT_DEV_API_URL);
      expect(resolved.configurationError).toBeNull();
    });

    it('does not silently fall back to localhost in production when VITE_API_URL is missing', async () => {
      const resolved = resolveApiBaseUrl({
        DEV: false,
        PROD: true,
        MODE: 'production'
      });

      expect(resolved.baseUrl).toBe('');
      expect(resolved.configurationError).toMatch(/VITE_API_URL/i);

      const client = new ApiClient({
        DEV: false,
        PROD: true,
        MODE: 'production'
      });
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      await expect(client.login('admin@zunme.test', 'SecretPass!1')).rejects.toMatchObject({
        name: 'ApiError',
        status: 0,
        data: { code: 'API_URL_NOT_CONFIGURED' }
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  describe('Network, CORS & Timeout Handling', () => {
    it('translates localhost Failed to fetch into BACKEND_UNREACHABLE without leaking secrets', async () => {
      const secretToken = 'secret-jwt-token-must-not-leak';
      localStorage.setItem(AUTH_TOKEN_KEY, secretToken);

      const client = new ApiClient({
        VITE_API_URL: 'http://localhost:5000/api',
        DEV: true,
        PROD: false
      });

      spyOnFetch(async () => {
        throw new TypeError('Failed to fetch');
      });

      try {
        await client.login('admin@zunme.test', 'TopSecretPassword999!');
        expect.unreachable('Expected ApiError to be thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(ApiError);
        const apiErr = err as ApiError;
        expect(apiErr.status).toBe(0);
        expect(apiErr.data).toMatchObject({
          code: 'BACKEND_UNREACHABLE',
          targetOrigin: 'http://localhost:5000'
        });
        expect(apiErr.message).toMatch(/cannot reach local backend server/i);
        expect(apiErr.message).toContain('http://localhost:5000');
        expect(apiErr.message).not.toContain(secretToken);
        expect(apiErr.message).not.toContain('TopSecretPassword999!');
      }
    });

    it('translates remote Failed to fetch into NETWORK_OR_CORS_ERROR', async () => {
      const client = new ApiClient({
        VITE_API_URL: 'https://remote-backend.example.test/api',
        PROD: true,
        DEV: false
      });

      spyOnFetch(async () => {
        throw new TypeError('Failed to fetch');
      });

      await expect(client.login('admin@zunme.test', 'Pass123!')).rejects.toMatchObject({
        name: 'ApiError',
        status: 0,
        message: expect.stringMatching(/network or cors error/i),
        data: {
          code: 'NETWORK_OR_CORS_ERROR',
          targetOrigin: 'https://remote-backend.example.test'
        }
      });
    });

    it('translates internal request timeout into REQUEST_TIMEOUT ApiError', async () => {
      const client = new ApiClient({
        VITE_API_URL: 'http://localhost:5000/api',
        DEV: true
      });

      spyOnFetch(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              const abortErr = new Error('The operation was aborted.');
              abortErr.name = 'AbortError';
              reject(abortErr);
            });
          })
      );

      await expect(
        client.request('/auth/admin-check', { method: 'GET', timeoutMs: 25 })
      ).rejects.toMatchObject({
        name: 'ApiError',
        status: 0,
        message: expect.stringMatching(/timed out/i),
        data: {
          code: 'REQUEST_TIMEOUT',
          targetOrigin: 'http://localhost:5000'
        }
      });
    });

    it('preserves caller AbortError when external AbortSignal aborts', async () => {
      const client = new ApiClient({
        VITE_API_URL: 'http://localhost:5000/api',
        DEV: true
      });

      const externalCtrl = new AbortController();
      spyOnFetch(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              const abortErr = new Error('Aborted by caller');
              abortErr.name = 'AbortError';
              reject(abortErr);
            });
          })
      );

      const pending = client.request('/auth/me', {
        method: 'GET',
        signal: externalCtrl.signal,
        timeoutMs: 5000
      });
      externalCtrl.abort();

      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    });
  });

  describe('Existing HTTP Response Parsing & 401 Token Cleanup', () => {
    it('preserves 401 token removal and server error message', async () => {
      localStorage.setItem(AUTH_TOKEN_KEY, 'expired-admin-token');
      const client = new ApiClient({
        VITE_API_URL: 'http://localhost:5000/api',
        DEV: true
      });

      spyOnFetch(async () =>
        createJsonResponse(
          { success: false, error: 'Invalid or expired authentication token.' },
          { status: 401 }
        )
      );

      await expect(client.checkAdminRole()).rejects.toMatchObject({
        name: 'ApiError',
        status: 401,
        message: 'Invalid or expired authentication token.'
      });
      expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
    });

    it('preserves HTTP 403 and 500 ApiError status and parsed data', async () => {
      localStorage.setItem(AUTH_TOKEN_KEY, 'user-token');
      const client = new ApiClient({
        VITE_API_URL: 'http://localhost:5000/api',
        DEV: true
      });

      spyOnFetch(async (url) => {
        if (url.endsWith('/auth/admin-check')) {
          return createJsonResponse(
            { success: false, error: 'Access Denied' },
            { status: 403 }
          );
        }
        return createJsonResponse(
          { success: false, error: 'Database query failed' },
          { status: 500 }
        );
      });

      await expect(client.checkAdminRole()).rejects.toMatchObject({
        name: 'ApiError',
        status: 403,
        message: 'Access Denied'
      });
      // Non-401 keeps existing token
      expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBe('user-token');

      await expect(client.getMe()).rejects.toMatchObject({
        name: 'ApiError',
        status: 500,
        message: 'Database query failed'
      });
    });
  });
});
