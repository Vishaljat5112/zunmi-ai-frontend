import { describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LibraryPage } from '../../pages/LibraryPage';
import { AUTH_TOKEN_KEY } from '../../services/apiClient';
import { createJsonResponse, renderWithAppProvider, spyOnFetch } from '../testUtils';

describe('Library Integration — AppProvider + LibraryPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('loads items & folders from backend, creates a new note, and deletes an item', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'lib-session-jwt');
    const user = userEvent.setup();

    const dbItems = [
      {
        id: 'lib_db_1',
        title: 'Existing Strategy Note',
        contentType: 'TEXT',
        previewText: 'Initial summary',
        content: 'Initial full content',
        folderId: null,
        tags: ['TEXT'],
        createdAt: '2026-12-09T10:00:00Z'
      }
    ];

    spyOnFetch(async (url, init) => {
      if (url.endsWith('/auth/me')) {
        return createJsonResponse({
          success: true,
          authenticated: true,
          isGuest: false,
          user: { id: 'u1', name: 'Library Tester', email: 'lib@zunme.test', role: 'USER' }
        });
      }
      if (url.endsWith('/conversations')) {
        return createJsonResponse({ success: true, conversations: [] });
      }
      if (url.includes('/library/folders')) {
        return createJsonResponse({
          success: true,
          folders: [{ id: 'fld_1', name: 'Research', color: '#6E56CF' }]
        });
      }
      if (url.includes('/library/') && init?.method === 'DELETE') {
        return createJsonResponse({ success: true });
      }
      if (url.endsWith('/library') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        return createJsonResponse({
          success: true,
          item: {
            id: 'lib_db_2',
            ...body,
            createdAt: '2026-12-10T10:00:00Z'
          }
        });
      }
      if (url.endsWith('/library')) {
        return createJsonResponse({ success: true, items: dbItems });
      }
      return createJsonResponse({ success: true });
    });

    renderWithAppProvider(<LibraryPage />);

    expect(await screen.findByText('Existing Strategy Note')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^research$/i })).toBeInTheDocument();

    // Create a new note via real AppContext.saveToLibrary -> POST /api/library
    await user.click(screen.getByRole('button', { name: /new note/i }));
    const createModal = screen.getByText('Save New Library Item').closest('.modal-container') as HTMLElement;
    await user.type(createModal.querySelector('input[type="text"]') as HTMLInputElement, 'Created Note');
    await user.type(createModal.querySelector('textarea') as HTMLTextAreaElement, 'Persisted note body');
    await user.click(within(createModal).getByRole('button', { name: /save item/i }));

    expect(await screen.findByText('Created Note')).toBeInTheDocument();

    // Delete the existing note via real AppContext.deleteFromLibrary -> DELETE /api/library/:id
    const existingCard = screen.getByText('Existing Strategy Note').closest('.library-item-card') as HTMLElement;
    await user.click(within(existingCard).getByTitle('Delete item'));
    const confirmModal = screen.getByText('Confirm Deletion').closest('.modal-container') as HTMLElement;
    await user.click(within(confirmModal).getByRole('button', { name: /delete item/i }));

    await waitFor(() => {
      expect(screen.queryByText('Existing Strategy Note')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Created Note')).toBeInTheDocument();
  });

  it('surfaces backend error state on /library failure and recovers on Retry', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'lib-session-jwt');
    const user = userEvent.setup();
    let shouldFail = true;

    spyOnFetch(async (url) => {
      if (url.endsWith('/auth/me')) {
        return createJsonResponse({
          success: true,
          authenticated: true,
          isGuest: false,
          user: { id: 'u1', name: 'Library Tester', email: 'lib@zunme.test', role: 'USER' }
        });
      }
      if (url.endsWith('/conversations')) {
        return createJsonResponse({ success: true, conversations: [] });
      }
      if (url.includes('/library/folders')) {
        return createJsonResponse({ success: true, folders: [] });
      }
      if (url.endsWith('/library')) {
        if (shouldFail) {
          return createJsonResponse({ success: false, error: 'Library service unavailable' }, { status: 503 });
        }
        return createJsonResponse({
          success: true,
          items: [
            {
              id: 'lib_recovered',
              title: 'Recovered Item',
              contentType: 'TEXT',
              previewText: 'Recovered',
              content: 'Recovered body',
              folderId: null,
              createdAt: '2026-12-10T00:00:00Z'
            }
          ]
        });
      }
      return createJsonResponse({ success: true });
    });

    renderWithAppProvider(<LibraryPage />);

    expect(await screen.findByText('Failed to load library')).toBeInTheDocument();
    expect(screen.getByText('Library service unavailable')).toBeInTheDocument();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Recovered Item')).toBeInTheDocument();
  });
});
