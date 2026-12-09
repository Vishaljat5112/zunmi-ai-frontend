import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WordProcessorAiPanel } from '../../components/studio/WordProcessorAiPanel';

describe('WordProcessor Module (WordProcessorAiPanel)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders WordProcessorAiPanel with AI writing actions', () => {
    render(
      <WordProcessorAiPanel
        isOpen={true}
        onClose={vi.fn()}
        selectedText="Hello world"
        documentText="Hello world"
        onReplaceSelection={vi.fn()}
        onInsertBelow={vi.fn()}
        onInsertIntoDocument={vi.fn()}
      />
    );

    expect(screen.getByText(/AI Writing Assistant/i)).toBeInTheDocument();
  });
});
