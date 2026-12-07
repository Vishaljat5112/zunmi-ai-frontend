import { useEffect } from 'react';

/**
 * Shared mobile/tablet drawer behavior:
 * - Prevents background scrolling while open
 * - Closes automatically when navigating routes or pressing Escape
 */
export function useMobileDrawer(
  isOpen: boolean,
  onClose: () => void,
  pathname: string,
  search?: string
): void {
  useEffect(() => {
    onClose();
  }, [pathname, search, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);
}
