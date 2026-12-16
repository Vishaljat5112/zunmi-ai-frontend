import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// On Node 25+/26+, globalThis.localStorage and sessionStorage are defined as getters
// returning undefined unless --localstorage-file is passed, which causes Vitest's
// populateGlobal to skip copying jsdom's Storage instances onto globalThis.
const jsdomWindow = (globalThis as { jsdom?: { window?: Window } }).jsdom?.window;
if (jsdomWindow) {
  if (jsdomWindow.localStorage) {
    Object.defineProperty(globalThis, 'localStorage', {
      value: jsdomWindow.localStorage,
      configurable: true,
      writable: true
    });
  }
  if (jsdomWindow.sessionStorage) {
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: jsdomWindow.sessionStorage,
      configurable: true,
      writable: true
    });
  }
}

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))
  });
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof URL.createObjectURL !== 'function') {
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(() => 'blob:http://localhost/mock-object-url')
  });
}

if (typeof URL.revokeObjectURL !== 'function') {
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn()
  });
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});
