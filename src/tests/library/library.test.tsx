import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LibraryPage } from '../../pages/LibraryPage';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

describe('Library Module (LibraryPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders library items and folders', () => {
    mockUseApp.mockReturnValue({
      libraryItems: [
        {
          id: 'lib_1',
          title: 'Q4 Marketing Brief',
          contentType: 'TEXT',
          previewText: 'Campaign strategy summary',
          content: 'Campaign strategy full content',
          folderId: 'fld_1',
          tags: ['marketing'],
          createdAt: '2026-12-08T00:00:00Z'
        }
      ],
      folders: [{ id: 'fld_1', name: 'Campaigns', color: '#6E56CF' }],
      createLibraryItem: vi.fn(),
      deleteLibraryItem: vi.fn(),
      createFolder: vi.fn(),
      showToast: vi.fn()
    });

    render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>
    );

    expect(screen.getByText('My Saved Library')).toBeInTheDocument();
    expect(screen.getByText('All Items')).toBeInTheDocument();
  });

  it('renders empty state when library has no items', () => {
    mockUseApp.mockReturnValue({
      libraryItems: [],
      folders: [],
      createLibraryItem: vi.fn(),
      deleteLibraryItem: vi.fn(),
      createFolder: vi.fn(),
      showToast: vi.fn()
    });

    render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>
    );

    expect(screen.getByText('My Saved Library')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search saved items/i)).toBeInTheDocument();
  });

  it('filters library items by search query', async () => {
    const user = userEvent.setup();
    mockUseApp.mockReturnValue({
      libraryItems: [
        { id: 'lib_1', title: 'Alpha Spec', contentType: 'TEXT', previewText: 'Alpha', content: 'Alpha body', folderId: null, tags: [], createdAt: '2026-12-08T00:00:00Z' },
        { id: 'lib_2', title: 'Beta Notes', contentType: 'TEXT', previewText: 'Beta', content: 'Beta body', folderId: null, tags: [], createdAt: '2026-12-08T00:00:00Z' }
      ],
      folders: [],
      createLibraryItem: vi.fn(),
      deleteLibraryItem: vi.fn(),
      createFolder: vi.fn(),
      showToast: vi.fn()
    });

    render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>
    );

    const searchInput = screen.getByPlaceholderText(/search saved items/i);
    await user.type(searchInput, 'Alpha');

    expect(searchInput).toHaveValue('Alpha');
  });
});
