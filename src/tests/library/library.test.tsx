import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LibraryPage } from '../../pages/LibraryPage';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';
import type { SavedLibraryItem } from '../../types';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

const SAMPLE_FOLDERS = [
  { id: 'fld_1', name: 'Campaigns', color: '#6E56CF' },
  { id: 'fld_2', name: 'Product Docs', color: '#10B981' }
];

const SAMPLE_ITEMS: SavedLibraryItem[] = [
  {
    id: 'lib_1',
    title: 'Alpha Spec',
    contentType: 'TEXT',
    previewText: 'Alpha architecture summary',
    content: 'Alpha architecture full specification body',
    folderId: 'fld_1',
    tags: ['spec'],
    createdAt: '2026-12-08T10:00:00Z'
  },
  {
    id: 'lib_2',
    title: 'Beta Research',
    contentType: 'RESEARCH',
    previewText: 'Market findings for Q4',
    content: 'Detailed market research findings and citations',
    folderId: null,
    tags: ['research'],
    sourceMetadata: [
      {
        id: 'src_1',
        title: 'Industry Benchmark 2026',
        url: 'https://example.com/benchmark',
        snippet: 'Key growth benchmark',
        domain: 'example.com'
      }
    ],
    createdAt: '2026-12-06T10:00:00Z'
  },
  {
    id: 'lib_3',
    title: 'Zeta Word Draft',
    contentType: 'OFFICE',
    previewText: 'Executive document draft',
    content: '{"version":1,"tiptapDoc":{"type":"doc","content":[]}}',
    folderId: 'fld_2',
    tags: ['Office', 'WordProcessor'],
    sourceMetadata: { officeSubtype: 'WORD_PROCESSOR', schemaVersion: 1 },
    createdAt: '2026-12-09T10:00:00Z'
  }
];

describe('Library Module (LibraryPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders sign-in prompt when unauthenticated and hides create actions', () => {
    const refreshLibrary = vi.fn(async () => {});
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: null,
        refreshLibrary
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Sign in to access your Saved Library')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('button', { name: /new note/i })).not.toBeInTheDocument();
    expect(refreshLibrary).not.toHaveBeenCalled();
  });

  it('calls refreshLibrary on mount and renders loading state when items are loading', () => {
    const refreshLibrary = vi.fn(async () => {});
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        isLibraryLoading: true,
        libraryItems: [],
        refreshLibrary
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    expect(refreshLibrary).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Loading your library from database...')).toBeInTheDocument();
  });

  it('renders error state and retries refreshLibrary when Retry is clicked', async () => {
    const user = userEvent.setup();
    const refreshLibrary = vi.fn(async () => {});
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryError: 'Database connection timed out',
        refreshLibrary
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Failed to load library')).toBeInTheDocument();
    expect(screen.getByText('Database connection timed out')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(refreshLibrary).toHaveBeenCalledTimes(2);
  });

  it('renders empty library state with workspace quick links when authenticated with no items', () => {
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: [],
        libraryFolders: []
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    expect(screen.getByText('My Saved Library')).toBeInTheDocument();
    expect(screen.getByText('Your Library is Empty')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start ai chat/i })).toHaveAttribute('href', '/user/chat');
    expect(screen.getByRole('link', { name: /explore content blueprints/i })).toHaveAttribute(
      'href',
      '/user/builders'
    );
  });

  it('renders authenticated library items, folder pills, and category counts', () => {
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Alpha Spec')).toBeInTheDocument();
    expect(screen.getByText('Beta Research')).toBeInTheDocument();
    expect(screen.getByText('Zeta Word Draft')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /campaigns/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /product docs/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /all items 3/i })).toBeInTheDocument();
  });

  it('filters library items by search query and resets search when cleared', async () => {
    const user = userEvent.setup();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    const searchInput = screen.getByPlaceholderText(/search saved items/i);
    await user.type(searchInput, 'Alpha');

    expect(screen.getByText('Alpha Spec')).toBeInTheDocument();
    expect(screen.queryByText('Beta Research')).not.toBeInTheDocument();
    expect(screen.queryByText('Zeta Word Draft')).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'NonExistentKeyword');

    expect(screen.getByText('No Results for "NonExistentKeyword"')).toBeInTheDocument();
    await user.click(screen.getByText('Clear Search Query'));

    expect(searchInput).toHaveValue('');
    expect(screen.getByText('Alpha Spec')).toBeInTheDocument();
    expect(screen.getByText('Beta Research')).toBeInTheDocument();
  });

  it('filters by category, folder, and sorts items by title/oldest/newest', async () => {
    const user = userEvent.setup();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS
      })
    );

    const { container } = render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    // Default sort is newest first: Zeta (Dec 9), Alpha (Dec 8), Beta (Dec 6)
    const getRenderedTitles = () =>
      Array.from(container.querySelectorAll('.card-item-title')).map((el) => el.textContent);

    expect(getRenderedTitles()).toEqual(['Zeta Word Draft', 'Alpha Spec', 'Beta Research']);

    // Sort by Title (A-Z)
    const sortSelect = screen.getByLabelText(/sort library items/i);
    await user.selectOptions(sortSelect, 'title');
    expect(getRenderedTitles()).toEqual(['Alpha Spec', 'Beta Research', 'Zeta Word Draft']);

    // Sort by Oldest First
    await user.selectOptions(sortSelect, 'oldest');
    expect(getRenderedTitles()).toEqual(['Beta Research', 'Alpha Spec', 'Zeta Word Draft']);

    // Filter by folder: Campaigns -> Alpha Spec only
    await user.click(screen.getByRole('button', { name: /campaigns/i }));
    expect(getRenderedTitles()).toEqual(['Alpha Spec']);

    // Filter by Unfiled -> Beta Research only
    await user.click(screen.getByRole('button', { name: /^unfiled$/i }));
    expect(getRenderedTitles()).toEqual(['Beta Research']);

    // Reset folder to All Folders, then filter by empty category (MARKETING)
    await user.click(screen.getByRole('button', { name: /all folders/i }));
    await user.click(screen.getByRole('button', { name: /marketing 0/i }));
    expect(screen.getByText(/no items in marketing copy/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /view all saved items/i }));
    expect(screen.getByText('Alpha Spec')).toBeInTheDocument();
  });

  it('opens view modal with verified sources and copies content to clipboard', async () => {
    const user = userEvent.setup();
    const showToast = vi.fn();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true
    });

    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS,
        showToast
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    const betaCard = screen.getByText('Beta Research').closest('.library-item-card') as HTMLElement;
    await user.click(within(betaCard).getByRole('button', { name: /view/i }));

    expect(screen.getByText('Detailed market research findings and citations')).toBeInTheDocument();
    expect(screen.getByText(/referenced verified sources \(1\)/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /industry benchmark 2026/i })).toHaveAttribute(
      'href',
      'https://example.com/benchmark'
    );

    await user.click(screen.getByRole('button', { name: /copy full content/i }));
    expect(writeTextMock).toHaveBeenCalledWith('Detailed market research findings and citations');
    expect(showToast).toHaveBeenCalledWith('Copied to clipboard', 'info');

    await user.click(screen.getByRole('button', { name: /^close$/i }));
    expect(screen.queryByText(/referenced verified sources/i)).not.toBeInTheDocument();
  });

  it('creates a new folder via modal', async () => {
    const user = userEvent.setup();
    const createLibraryFolder = vi.fn(async (name: string) => ({
      id: 'fld_new',
      name,
      color: '#6E56CF'
    }));

    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS,
        createLibraryFolder
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /new folder/i }));
    expect(screen.getByText('Create Library Folder')).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(/e\.g\. q4 research/i), 'Q4 Ops');
    await user.click(screen.getByRole('button', { name: /create folder/i }));

    await waitFor(() => {
      expect(createLibraryFolder).toHaveBeenCalledWith('Q4 Ops');
    });
    expect(screen.queryByText('Create Library Folder')).not.toBeInTheDocument();
  });

  it('creates a new note via modal', async () => {
    const user = userEvent.setup();
    const saveToLibrary = vi.fn(async () => true);

    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS,
        saveToLibrary
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /new note/i }));
    const createHeading = screen.getByText('Save New Library Item');
    const createModal = createHeading.closest('.modal-container') as HTMLElement;
    const textInputs = createModal.querySelectorAll('input[type="text"]');
    const selects = createModal.querySelectorAll('select');
    const textarea = createModal.querySelector('textarea') as HTMLTextAreaElement;

    await user.type(textInputs[0], 'Q4 Brief');
    await user.selectOptions(selects[0], 'RESEARCH');
    await user.selectOptions(selects[1], 'fld_1');
    await user.type(textarea, 'Verify migrations.');
    await user.click(within(createModal).getByRole('button', { name: /save item/i }));

    await waitFor(() => {
      expect(saveToLibrary).toHaveBeenCalledWith({
        title: 'Q4 Brief',
        contentType: 'RESEARCH',
        content: 'Verify migrations.',
        previewText: 'Verify migrations.',
        folderId: 'fld_1',
        tags: ['RESEARCH']
      });
    });
    expect(screen.queryByText('Save New Library Item')).not.toBeInTheDocument();
  });

  it('edits a TEXT item title, content, and folder via edit modal', async () => {
    const user = userEvent.setup();
    const updateLibraryItem = vi.fn(async () => true);

    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS,
        updateLibraryItem
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    const alphaCard = screen.getByText('Alpha Spec').closest('.library-item-card') as HTMLElement;
    await user.click(within(alphaCard).getByTitle('Rename or move to folder'));

    const editModal = screen.getByText('Edit Library Item').closest('.modal-container') as HTMLElement;
    const titleInput = editModal.querySelector('input[type="text"]') as HTMLInputElement;
    const folderSelect = editModal.querySelector('select') as HTMLSelectElement;
    const contentArea = editModal.querySelector('textarea') as HTMLTextAreaElement;
    expect(contentArea).toBeInTheDocument();

    await user.clear(titleInput);
    await user.type(titleInput, 'Alpha v2');
    await user.selectOptions(folderSelect, 'fld_2');
    await user.clear(contentArea);
    await user.type(contentArea, 'New body');
    await user.click(within(editModal).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateLibraryItem).toHaveBeenCalledWith('lib_1', {
        title: 'Alpha v2',
        content: 'New body',
        previewText: 'New body',
        folderId: 'fld_2'
      });
    });
  });

  it('protects OFFICE content when renaming/moving in edit modal', async () => {
    const user = userEvent.setup();
    const updateLibraryItem = vi.fn(async () => true);

    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS,
        updateLibraryItem
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE_FLAGS}>
        <LibraryPage />
      </MemoryRouter>
    );

    const zetaCard = screen.getByText('Zeta Word Draft').closest('.library-item-card') as HTMLElement;
    await user.click(within(zetaCard).getByTitle('Rename or move to folder'));

    const editModal = screen.getByText('Edit Library Item').closest('.modal-container') as HTMLElement;
    expect(editModal.querySelector('textarea')).toBeNull();
    const officeTitleInput = editModal.querySelector('input[type="text"]') as HTMLInputElement;
    await user.clear(officeTitleInput);
    await user.type(officeTitleInput, 'Zeta Final');
    await user.click(within(editModal).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateLibraryItem).toHaveBeenCalledWith('lib_3', {
        title: 'Zeta Final',
        folderId: 'fld_2'
      });
    });
  });

  it('confirms deletion and navigates to Word Processor for OFFICE documents', async () => {
    const user = userEvent.setup();
    const deleteFromLibrary = vi.fn(async () => true);

    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser(),
        libraryItems: SAMPLE_ITEMS,
        libraryFolders: SAMPLE_FOLDERS,
        deleteFromLibrary
      })
    );

    render(
      <MemoryRouter initialEntries={['/user/library']} future={ROUTER_FUTURE_FLAGS}>
        <Routes>
          <Route path="/user/library" element={<LibraryPage />} />
          <Route path="/user/office/word-processor/:documentId" element={<div>Word Processor Route</div>} />
        </Routes>
      </MemoryRouter>
    );

    // Delete confirmation modal shows warning for OFFICE item and cancels cleanly
    const zetaCard = screen.getByText('Zeta Word Draft').closest('.library-item-card') as HTMLElement;
    await user.click(within(zetaCard).getByTitle('Delete item'));

    expect(screen.getByText('Confirm Deletion')).toBeInTheDocument();
    expect(screen.getByText(/permanently remove it from your office documents workspace/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(deleteFromLibrary).not.toHaveBeenCalled();

    // Confirm deletion on Alpha Spec
    const alphaCard = screen.getByText('Alpha Spec').closest('.library-item-card') as HTMLElement;
    await user.click(within(alphaCard).getByTitle('Delete item'));
    const confirmModal = screen.getByText('Confirm Deletion').closest('.modal-container') as HTMLElement;
    await user.click(within(confirmModal).getByRole('button', { name: /delete item/i }));

    await waitFor(() => {
      expect(deleteFromLibrary).toHaveBeenCalledWith('lib_1');
    });

    // Open in Word Processor navigation
    await user.click(within(zetaCard).getByRole('button', { name: /open in word processor/i }));
    expect(await screen.findByText('Word Processor Route')).toBeInTheDocument();
  });
});
