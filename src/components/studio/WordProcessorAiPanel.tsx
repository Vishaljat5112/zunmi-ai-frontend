import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  X,
  FileUp,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  Loader2,
  Replace,
  ArrowDownToLine,
  PlusCircle,
  Ban
} from 'lucide-react';
import {
  WORD_AI_ACTIONS,
  WordAiActionType,
  WordAiAttachmentRef,
  WordAiContextScope,
  WordAiProviderAdapter,
  WordAiRequest,
  WordAiSelectionSnapshot
} from './aiAssistantTypes';
import { extractPdfTextFromFile } from './documentConverter';

interface WordProcessorAiPanelProps {
  isOpen: boolean;
  onClose: () => void;
  selectedText: string;
  selectionRange?: { from: number; to: number } | null;
  documentText: string;
  providerAdapter?: WordAiProviderAdapter;
  onReplaceSelection: (text: string, snapshot?: WordAiSelectionSnapshot | null) => void;
  onInsertBelow: (text: string, snapshot?: WordAiSelectionSnapshot | null) => void;
  onInsertIntoDocument: (text: string, snapshot?: WordAiSelectionSnapshot | null) => void;
}

const SELECTION_REQUIRED_ACTIONS = new Set<WordAiActionType>([
  'rewrite_text',
  'improve_writing',
  'fix_grammar',
  'make_professional',
  'expand_content',
  'shorten_content',
  'translate_content'
]);

export interface BuildWordAiRequestResult {
  request?: WordAiRequest;
  error?: string;
  focusPrompt?: boolean;
}

export function buildValidatedWordAiRequest(params: {
  action: WordAiActionType;
  contextScope: WordAiContextScope;
  selectedText: string;
  documentText: string;
  customPrompt: string;
  targetLanguage: string;
  writingTone: string;
  attachments: WordAiAttachmentRef[];
  maxInputChars?: number;
}): BuildWordAiRequestResult {
  const {
    action,
    contextScope,
    selectedText,
    documentText,
    customPrompt,
    targetLanguage,
    writingTone,
    attachments,
    maxInputChars = 40000
  } = params;

  const trimmedPrompt = (customPrompt || '').trim();
  const selText = selectedText || '';
  const docText = documentText || '';
  const pdfText = attachments
    .map((att) => (att.extractedText ? `[PDF: ${att.name}]\n${att.extractedText}` : ''))
    .filter(Boolean)
    .join('\n\n');

  if (action === 'custom_prompt' && !trimmedPrompt) {
    return { error: 'Enter an instruction in Custom Prompt before running Custom AI Prompt.', focusPrompt: true };
  }

  if (action === 'ask_questions') {
    if (!trimmedPrompt) {
      return { error: 'Enter a question in Custom Prompt before running Ask Questions.', focusPrompt: true };
    }
    if (!selText.trim() && !docText.trim() && !pdfText.trim()) {
      return { error: 'Provide document text, selected text, or an attached PDF to ask questions about.' };
    }
  }

  if (action === 'analyze_pdf' && !pdfText.trim() && !docText.trim() && !selText.trim()) {
    return { error: 'Attach a readable PDF file (or provide document text) before running Analyze PDF.' };
  }

  if (action === 'generate_content' && !trimmedPrompt && !selText.trim() && !docText.trim() && !pdfText.trim()) {
    return { error: 'Enter a prompt or provide document context before generating content.', focusPrompt: true };
  }

  if (SELECTION_REQUIRED_ACTIONS.has(action)) {
    if (contextScope === 'selection' && !selText.trim()) {
      return {
        error: 'No text is selected in the editor. Select text first, or switch Context Scope to Entire Document.'
      };
    }
    if (contextScope === 'document' && !docText.trim() && !trimmedPrompt) {
      return { error: 'Document is empty. Add document content or switch to a selection.' };
    }
  }

  if (action === 'summarize_document' || action === 'explain_in_detail' || action === 'generate_ideas') {
    if (!selText.trim() && !docText.trim() && !trimmedPrompt && !pdfText.trim()) {
      return { error: 'Provide document content, selected text, PDF text, or a prompt first.' };
    }
  }

  const effectiveScope: WordAiContextScope =
    contextScope === 'selection' && !selText.trim() && (docText.trim() || action === 'summarize_document')
      ? 'document'
      : contextScope;

  const effectiveSelectedText = effectiveScope === 'selection' ? selText : '';
  const primaryChars = effectiveSelectedText.length + trimmedPrompt.length + pdfText.length;

  if (primaryChars > maxInputChars) {
    return {
      error: `Input exceeds the backend limit of ${maxInputChars.toLocaleString()} characters (${primaryChars.toLocaleString()} chars). Shorten your selection, PDF, or prompt.`
    };
  }

  let effectiveDocumentContext = '';
  if (effectiveScope === 'document') {
    if (docText.length + primaryChars > maxInputChars) {
      return {
        error: `Document and prompt combined (${(docText.length + primaryChars).toLocaleString()} chars) exceed the ${maxInputChars.toLocaleString()}-character limit. Switch to Selected Text scope on a smaller section.`
      };
    }
    effectiveDocumentContext = docText;
  } else if (docText.trim()) {
    const remainingBudget = maxInputChars - primaryChars;
    if (remainingBudget > 250) {
      effectiveDocumentContext = docText.length <= remainingBudget ? docText : docText.slice(0, remainingBudget);
    }
  }

  return {
    request: {
      action,
      contextScope: effectiveScope,
      selectedText: effectiveSelectedText,
      documentContext: effectiveDocumentContext,
      customPrompt: trimmedPrompt,
      targetLanguage: targetLanguage || 'English',
      writingTone: writingTone || 'Professional',
      pdfText: pdfText || undefined,
      attachmentRefs: attachments
    }
  };
}

const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Arabic', 'Hindi', 'Japanese', 'Portuguese'];
const TONES = ['Professional', 'Executive', 'Clear & Concise', 'Academic', 'Persuasive', 'Friendly'];

export const WordProcessorAiPanel: React.FC<WordProcessorAiPanelProps> = ({
  isOpen,
  onClose,
  selectedText,
  selectionRange,
  documentText,
  providerAdapter,
  onReplaceSelection,
  onInsertBelow,
  onInsertIntoDocument
}) => {
  const [selectedAction, setSelectedAction] = useState<WordAiActionType>('rewrite_text');
  const [contextScope, setContextScope] = useState<WordAiContextScope>('selection');
  const [customPrompt, setCustomPrompt] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('English');
  const [writingTone, setWritingTone] = useState('Professional');
  const [attachments, setAttachments] = useState<WordAiAttachmentRef[]>([]);
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [resultSelection, setResultSelection] = useState<WordAiSelectionSnapshot | null>(null);
  const [lastResultMeta, setLastResultMeta] = useState<{ provider?: string; model?: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const customPromptRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      inFlightRef.current = false;
      abortRef.current?.abort();
      setIsLoading(false);
    }
    return () => {
      inFlightRef.current = false;
      abortRef.current?.abort();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isStatusLoading = Boolean(providerAdapter?.isLoadingStatus);
  const isProviderConfigured = Boolean(providerAdapter?.isConfigured) && !isStatusLoading;
  const connectedLabel = providerAdapter?.providerName
    ? providerAdapter.defaultModel
      ? `${providerAdapter.providerName} (${providerAdapter.defaultModel})`
      : providerAdapter.providerName
    : 'AI Gateway';
  const activeHasSelection = Boolean(
    resultSelection
      ? resultSelection.from < resultSelection.to
      : selectionRange && selectionRange.from < selectionRange.to
  );

  const handleRunAction = async (actionOverride?: WordAiActionType) => {
    if (inFlightRef.current) return;

    const action = actionOverride || selectedAction;
    setSelectedAction(action);

    if (isStatusLoading) {
      setErrorMsg('Checking AI Gateway provider status. Please wait a moment.');
      return;
    }

    if (!providerAdapter || !providerAdapter.isConfigured) {
      setErrorMsg(
        providerAdapter?.statusError ||
          'AI provider is not configured on the backend. Enable a supported provider to run AI actions.'
      );
      return;
    }

    const selectionSnapshot: WordAiSelectionSnapshot | null = selectionRange
      ? { from: selectionRange.from, to: selectionRange.to, text: selectedText }
      : null;

    const validation = buildValidatedWordAiRequest({
      action,
      contextScope,
      selectedText,
      documentText,
      customPrompt,
      targetLanguage,
      writingTone,
      attachments,
      maxInputChars: providerAdapter.maxInputChars || 40000
    });

    if (!validation.request || validation.error) {
      setErrorMsg(validation.error || 'Please check your input before running AI.');
      if (validation.focusPrompt) {
        customPromptRef.current?.focus();
      }
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    inFlightRef.current = true;
    setIsLoading(true);
    setErrorMsg(null);
    setLastResultMeta(null);

    try {
      const res = await providerAdapter.execute(validation.request, ctrl.signal);
      if (ctrl.signal.aborted) return;

      if (res.error) {
        setErrorMsg(res.error);
        if (
          res.code === 'WP_AI_PROVIDER_INVALID' ||
          res.code === 'WP_AI_KEY_MISSING'
        ) {
          void providerAdapter.refreshStatus?.();
        }
      } else {
        setResultSelection(selectionSnapshot);
        setResponseText(res.content || '');
        setLastResultMeta({ provider: res.provider, model: res.model });
      }
    } catch (err: unknown) {
      if ((err as Error)?.name !== 'AbortError' && !ctrl.signal.aborted) {
        setErrorMsg(err instanceof Error ? err.message : 'AI request failed.');
      }
    } finally {
      if (abortRef.current === ctrl) {
        inFlightRef.current = false;
        setIsLoading(false);
      }
    }
  };

  const handleCancel = () => {
    inFlightRef.current = false;
    abortRef.current?.abort();
    setIsLoading(false);
  };

  const handlePdfAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Only PDF files are supported for AI PDF analysis.');
      return;
    }

    setIsExtractingPdf(true);
    setErrorMsg(null);
    try {
      const maxPdfChars = Math.max(2000, (providerAdapter?.maxInputChars || 40000) - 4000);
      const extracted = await extractPdfTextFromFile(file, maxPdfChars);
      setAttachments((prev) => [
        ...prev,
        {
          id: `pdf_${Date.now()}`,
          name: file.name,
          mimeType: 'application/pdf',
          sizeBytes: file.size,
          extractedText: extracted.text,
          pageCount: extracted.pageCount,
          truncated: extracted.truncated
        }
      ]);
      if (extracted.truncated) {
        setErrorMsg(
          `Attached "${file.name}" (${extracted.pageCount} pages). Text was trimmed to ${maxPdfChars.toLocaleString()} characters to fit AI input limits.`
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to extract text from the selected PDF.');
    } finally {
      setIsExtractingPdf(false);
    }
  };

  const handleCopyResponse = () => {
    if (!responseText) return;
    navigator.clipboard.writeText(responseText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <aside className="wp-ai-panel wp-no-print" aria-label="Word Processor AI Assistant">
      <div className="wp-ai-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={16} color="#6E56CF" />
          <strong>AI Writing Assistant</strong>
        </div>
        <button type="button" className="canvas-tool-btn" onClick={onClose} aria-label="Close AI Assistant">
          <X size={15} />
        </button>
      </div>

      <div
        className="wp-ai-status-banner"
        style={
          isProviderConfigured
            ? { background: '#ECFDF5', borderBottomColor: '#A7F3D0', color: '#065F46' }
            : isStatusLoading
              ? { background: '#F5F3FF', borderBottomColor: '#DDD6FE', color: '#4C1D95' }
              : undefined
        }
      >
        {isStatusLoading ? (
          <Loader2 size={14} className="animate-spin" color="#6E56CF" />
        ) : isProviderConfigured ? (
          <Check size={14} color="#059669" />
        ) : (
          <AlertCircle size={14} color="#B45309" />
        )}
        <span style={{ flex: 1 }}>
          {isStatusLoading
            ? 'Checking AI Gateway provider status...'
            : isProviderConfigured
              ? `Connected: ${connectedLabel}`
              : providerAdapter?.statusError ||
                'AI provider is not configured (live AI disabled — no simulated responses).'}
        </span>
        {!isStatusLoading && providerAdapter?.refreshStatus && (
          <button
            type="button"
            className="canvas-tool-btn"
            onClick={() => void providerAdapter.refreshStatus?.()}
            aria-label="Refresh AI status"
            title="Refresh AI Gateway status"
            style={{ width: '22px', height: '22px', flexShrink: 0 }}
          >
            <RefreshCw size={12} />
          </button>
        )}
      </div>

      <div className="wp-ai-panel-body">
        {/* Context Scope & Selected Text Preview */}
        <div className="wp-ai-section">
          <label className="wp-ai-label">Context Scope</label>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              className={`btn btn-outline btn-sm ${contextScope === 'selection' ? 'active' : ''}`}
              onClick={() => setContextScope('selection')}
              style={{ flex: 1 }}
            >
              Selected Text
            </button>
            <button
              type="button"
              className={`btn btn-outline btn-sm ${contextScope === 'document' ? 'active' : ''}`}
              onClick={() => setContextScope('document')}
              style={{ flex: 1 }}
            >
              Entire Document
            </button>
          </div>
          <div className="wp-ai-preview-box">
            {contextScope === 'selection'
              ? selectedText
                ? `"${selectedText.slice(0, 180)}${selectedText.length > 180 ? '...' : ''}"`
                : 'No text selected in editor.'
              : `Document context (${documentText.length} chars)`}
          </div>
        </div>

        {/* 14 AI Actions */}
        <div className="wp-ai-section">
          <label className="wp-ai-label">AI Actions</label>
          <div className="wp-ai-actions-grid">
            {WORD_AI_ACTIONS.map((act) => (
              <button
                key={act.id}
                type="button"
                className={`wp-ai-action-chip ${selectedAction === act.id ? 'active' : ''}`}
                disabled={!isProviderConfigured || isLoading}
                title={isProviderConfigured ? act.description : `${act.label} — awaiting AI provider configuration`}
                onClick={() => void handleRunAction(act.id)}
              >
                {act.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tone & Language */}
        <div className="wp-ai-section" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 130px), 1fr))', gap: '8px' }}>
          <div>
            <label className="wp-ai-label">Tone</label>
            <select className="canvas-select" style={{ width: '100%' }} value={writingTone} onChange={(e) => setWritingTone(e.target.value)}>
              {TONES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="wp-ai-label">Language</label>
            <select className="canvas-select" style={{ width: '100%' }} value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
        </div>

        {/* PDF Attachment Preview */}
        <div className="wp-ai-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
            <label className="wp-ai-label">PDF Reference</label>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={isExtractingPdf || isLoading}
              onClick={() => pdfInputRef.current?.click()}
            >
              {isExtractingPdf ? <Loader2 size={12} className="animate-spin" /> : <FileUp size={12} />}
              <span>{isExtractingPdf ? 'Extracting...' : 'Attach PDF'}</span>
            </button>
            <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" style={{ display: 'none' }} onChange={(e) => void handlePdfAttach(e)} />
          </div>
          {attachments.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
              {attachments.map((att) => (
                <div key={att.id} className="wp-ai-attachment-pill">
                  <span>
                    {att.name} ({Math.max(1, Math.round(att.sizeBytes / 1024))} KB
                    {att.pageCount ? ` • ${att.pageCount}p` : ''}
                    {att.truncated ? ' • trimmed' : ''})
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
                    aria-label="Remove PDF"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Custom AI Prompt */}
        <div className="wp-ai-section">
          <label className="wp-ai-label">Custom Prompt</label>
          <textarea
            ref={customPromptRef}
            className="input-field"
            rows={3}
            placeholder="Describe what you want AI to write, edit, or analyze..."
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            style={{ fontSize: '12.5px', resize: 'vertical' }}
          />
          <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ flex: 1 }}
              disabled={!isProviderConfigured || isLoading}
              title={isProviderConfigured ? 'Run AI Assistant' : 'Disabled until AI provider is configured'}
              onClick={() => void handleRunAction()}
            >
              {isLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              <span>{isLoading ? 'Generating...' : 'Run AI Action'}</span>
            </button>
            {isLoading && (
              <button type="button" className="btn btn-outline btn-sm" onClick={handleCancel}>
                <Ban size={13} /> <span>Cancel</span>
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="wp-alert-banner warning" style={{ borderRadius: '8px', fontSize: '12px' }}>
            {errorMsg}
          </div>
        )}

        {/* AI Response Preview & Insert/Accept/Reject Controls */}
        <div className="wp-ai-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
            <label className="wp-ai-label">AI Response Preview</label>
            {lastResultMeta?.provider && (
              <span style={{ fontSize: '10.5px', color: '#64748B' }}>
                {lastResultMeta.provider}
                {lastResultMeta.model ? ` / ${lastResultMeta.model}` : ''}
              </span>
            )}
          </div>
          <textarea
            className="input-field"
            rows={4}
            readOnly
            value={responseText}
            placeholder="AI output will appear here once an action runs."
            style={{ fontSize: '12.5px', background: '#FAFBFD' }}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!responseText || isLoading || !activeHasSelection}
              title={activeHasSelection ? 'Replace captured text selection' : 'Requires highlighted text selection before running AI'}
              onClick={() => onReplaceSelection(responseText, resultSelection)}
            >
              <Replace size={12} /> <span>Replace Selected</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!responseText || isLoading}
              onClick={() => onInsertBelow(responseText, resultSelection)}
            >
              <ArrowDownToLine size={12} /> <span>Insert Below</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!responseText || isLoading}
              onClick={() => onInsertIntoDocument(responseText, resultSelection)}
            >
              <PlusCircle size={12} /> <span>Insert into Doc</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!responseText || isLoading} onClick={handleCopyResponse}>
              {copied ? <Check size={12} color="#059669" /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!responseText || isLoading}
              onClick={() => {
                onInsertBelow(responseText, resultSelection);
                setResponseText('');
                setResultSelection(null);
              }}
            >
              <span>Accept</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!responseText || isLoading}
              onClick={() => {
                setResponseText('');
                setResultSelection(null);
                setLastResultMeta(null);
              }}
            >
              <span>Reject</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!isProviderConfigured || isLoading} onClick={() => void handleRunAction()}>
              <RefreshCw size={12} /> <span>Regenerate</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
