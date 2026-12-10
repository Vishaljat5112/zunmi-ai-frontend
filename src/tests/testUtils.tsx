import React from 'react';
import { render, RenderOptions, RenderResult } from '@testing-library/react';
import { MemoryRouter, MemoryRouterProps } from 'react-router-dom';
import { vi } from 'vitest';
import { AppProvider, useApp } from '../context/AppContext';
import type { User } from '../types';

export type MockAppContextValue = ReturnType<typeof useApp>;

export const ROUTER_FUTURE_FLAGS: MemoryRouterProps['future'] = {
  v7_startTransition: true,
  v7_relativeSplatPath: true
};

export function createMockUser(overrides: Partial<User> = {}): User {
  return {
    id: 'usr_test_1',
    email: 'qa@zunme.test',
    fullName: 'QA User',
    role: 'USER',
    avatar_initials: 'QU',
    plan_badge: 'Pro',
    createdAt: '2026-12-01T00:00:00Z',
    ...overrides
  };
}

export function createMockAppContext(
  overrides: Partial<MockAppContextValue> = {}
): MockAppContextValue {
  return {
    // Auth
    user: null,
    isAuthLoading: false,
    login: vi.fn(async () => true),
    register: vi.fn(async () => true),
    logout: vi.fn(),
    updateProfile: vi.fn(async () => true),
    toggleRole: vi.fn(),
    setRole: vi.fn(),
    loginWithRole: vi.fn(async () => true),

    // Conversations & Chat
    conversations: [],
    activeConversationId: 'conv_test_1',
    activeMessages: [],
    isAiResponding: false,
    createNewChat: vi.fn(),
    selectConversation: vi.fn(),
    renameConversation: vi.fn(async () => true),
    sendMessage: vi.fn(),
    deleteConversation: vi.fn(),

    // Web Search
    searchResult: null,
    isSearching: false,
    searchError: null,
    executeSearch: vi.fn(async () => {}),
    clearSearch: vi.fn(),

    // Content Studio
    generatedContent: null,
    isGeneratingContent: false,
    contentError: null,
    generateContent: vi.fn(async () => {}),

    // My Library
    libraryItems: [],
    libraryFolders: [],
    isLibraryLoading: false,
    libraryError: null,
    refreshLibrary: vi.fn(async () => {}),
    saveToLibrary: vi.fn(async () => true),
    updateLibraryItem: vi.fn(async () => true),
    deleteFromLibrary: vi.fn(async () => true),
    createLibraryFolder: vi.fn(async () => null),

    // Toasts
    toasts: [],
    showToast: vi.fn(),

    // Admin & Super Admin
    adminUsers: [],
    toggleUserStatus: vi.fn(),
    auditLogs: [],
    addAuditLog: vi.fn(),
    pricingPlans: [],
    updatePricingPlan: vi.fn(),

    // AI Warehouse
    warehouseAssets: [],
    toggleAssetSaved: vi.fn(),

    // Creator Studio
    creatorSubmissions: [],
    addCreatorSubmission: vi.fn(),
    updateCreatorSubmissionStatus: vi.fn(),

    // SEO Workspace
    seoKeywords: [],
    addSeoKeyword: vi.fn(),
    deleteSeoKeyword: vi.fn(),

    // Business Workspace
    businessProjects: [],
    addBusinessProject: vi.fn(),
    brandProfile: {
      brandName: 'Zunme AI',
      tagline: '',
      voiceTone: '',
      targetAudience: '',
      coreValues: '',
      missionStatement: ''
    },
    updateBrandProfile: vi.fn(),
    calendarEvents: [],
    addCalendarEvent: vi.fn(),

    // Integrations
    integrations: [],
    toggleIntegrationStatus: vi.fn(),

    ...overrides
  };
}

export interface RouterRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  initialEntries?: MemoryRouterProps['initialEntries'];
}

export function renderWithRouter(
  ui: React.ReactElement,
  { initialEntries = ['/'], ...renderOptions }: RouterRenderOptions = {}
): RenderResult {
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <MemoryRouter initialEntries={initialEntries} future={ROUTER_FUTURE_FLAGS}>
      {children}
    </MemoryRouter>
  );

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}

export function renderWithAppProvider(
  ui: React.ReactElement,
  { initialEntries = ['/'], ...renderOptions }: RouterRenderOptions = {}
): RenderResult {
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <AppProvider>
      <MemoryRouter initialEntries={initialEntries} future={ROUTER_FUTURE_FLAGS}>
        {children}
      </MemoryRouter>
    </AppProvider>
  );

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}

export function createJsonResponse(
  body: unknown,
  init: { status?: number; statusText?: string; headers?: Record<string, string> } = {}
): Response {
  const status = init.status ?? 200;
  return new Response(JSON.stringify(body), {
    status,
    statusText: init.statusText ?? (status >= 400 ? 'Error' : 'OK'),
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });
}

export type FetchRouteHandler = (
  url: string,
  init?: RequestInit
) => Response | Promise<Response>;

export function spyOnFetch(handler: FetchRouteHandler) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      return handler(url, init);
    });
}
