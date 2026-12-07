/**
 * Reusable AI Service Foundation for Zunme AI Chat, AI Lytics Office & EgoLytics Charts.
 * Reuses existing backend AI provider routing (Ollama, Grok, OpenAI, Gemini)
 * and unified generation endpoints.
 */

import { apiClient, ApiError, ModelInfo } from './apiClient';
import { ChatMessage } from '../types';
import {
  WordAiProviderStatus,
  WordAiRequest,
  WordAiResponse,
  WordAiStatusErrorType
} from '../components/studio/aiAssistantTypes';

export interface GenerateCompletionOptions {
  systemPrompt?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  webSearch?: boolean;
  context?: string;
  signal?: AbortSignal;
}

export interface CompletionResponse {
  success: boolean;
  content: string;
  wordCount?: number;
  model?: string;
  timestamp?: string;
  error?: string;
}

export class AiService {
  /**
   * Retrieves active AI models available on the server
   */
  public async getAvailableModels(): Promise<ModelInfo[]> {
    try {
      const res = await apiClient.getModels();
      return res.models || [];
    } catch (err) {
      console.warn('Failed to fetch available AI models:', err);
      return [
        { id: 'gemma3:4b', name: 'Gemma 3 (4B) 🌟 [Default]', tag: 'Default' },
        { id: 'qwen2.5:3b', name: 'Qwen 2.5 (3B) 🚀 [Fast]', tag: 'Fast' }
      ];
    }
  }

  /**
   * Dispatches streaming chat to the backend SSE endpoint
   */
  public async streamChat(options: {
    conversationId: string;
    content: string;
    model?: string;
    attachmentIds?: string[];
    webSearch?: boolean;
    history?: Array<{ role: string; content: string }>;
    onChunk?: (delta: string) => void;
    onDone?: (msg: ChatMessage) => void;
    onError?: (err: string) => void;
    signal?: AbortSignal;
  }): Promise<ChatMessage> {
    return apiClient.sendMessageStream(options);
  }

  /**
   * Non-streaming direct AI generation (for one-off tool runs or office drafts)
   */
  public async generateCompletion(
    prompt: string,
    options: GenerateCompletionOptions = {}
  ): Promise<CompletionResponse> {
    return apiClient.request<CompletionResponse>('/ai/generate', {
      method: 'POST',
      signal: options.signal,
      body: JSON.stringify({
        prompt,
        systemPrompt: options.systemPrompt || 'You are Zunme AI, an expert agentic intelligence system.',
        model: options.model,
        temperature: options.temperature ?? 0.7,
        maxTokens: options.maxTokens ?? 2048,
        webSearch: options.webSearch ?? false,
        context: options.context
      })
    });
  }

  /**
   * Foundation helper for upcoming AI Lytics Office modules
   */
  public async prepareOfficeDraft(params: {
    documentType: 'document' | 'spreadsheet' | 'presentation';
    instructions: string;
    model?: string;
    context?: string;
  }): Promise<CompletionResponse> {
    const systemPrompts: Record<string, string> = {
      spreadsheet: 'You are AI Lytics Spreadsheet Engine. Generate structured tabular worksheets with headers, formula columns, and summary rows.',
      presentation: 'You are AI Lytics Presentation Engine. Output structured presentation slide decks with title, bullets, speaker notes, and layout guidance.',
      document: 'You are AI Lytics Office Document Studio. Output professional executive memos, project plans, and structured documents with markdown formatting.'
    };

    let userPrompt = params.instructions;
    if (params.context) {
      userPrompt += `\n\n[CONTEXT / REFERENCE DATA]:\n${params.context}`;
    }

    return this.generateCompletion(userPrompt, {
      systemPrompt: systemPrompts[params.documentType] || systemPrompts.document,
      model: params.model
    });
  }

  /**
   * Foundation helper for upcoming EgoLytics Charts modules
   */
  public async prepareChartSpec(params: {
    chartType: 'bar' | 'line' | 'pie' | 'area' | 'xy' | 'radar';
    tabularData: string | Record<string, unknown>[];
    instructions?: string;
    model?: string;
  }): Promise<CompletionResponse> {
    const systemPrompt = [
      'You are EgoLytics Charts Engine.',
      'Analyze the provided tabular data and output a JSON chart specification with fields: title, chartType, xAxisKey, series, and data points array.',
      'Ensure valid JSON only with no trailing commentary.'
    ].join(' ');

    const userPrompt = [
      `Chart Type: ${params.chartType}`,
      params.instructions ? `Instructions: ${params.instructions}` : '',
      `Data:\n${typeof params.tabularData === 'string' ? params.tabularData : JSON.stringify(params.tabularData)}`
    ].filter(Boolean).join('\n\n');

    return this.generateCompletion(userPrompt, {
      systemPrompt,
      model: params.model
    });
  }

  /**
   * Normalizes backend, authentication, and network errors for Word Processor AI.
   */
  public normalizeWordProcessorAiError(err: unknown): {
    message: string;
    errorType: WordAiStatusErrorType;
    code?: string;
  } {
    if (err instanceof ApiError) {
      const errData = err.data && typeof err.data === 'object' ? (err.data as { code?: unknown; error?: unknown }) : null;
      const code = typeof errData?.code === 'string' ? errData.code : undefined;

      if (err.status === 401) {
        return {
          errorType: 'unauthenticated',
          message: 'Authentication required. Please sign in to use the AI Writing Assistant.',
          code
        };
      }

      if (
        err.status === 503 ||
        code === 'WP_AI_PROVIDER_INVALID' ||
        code === 'WP_AI_KEY_MISSING'
      ) {
        return {
          errorType: 'unconfigured',
          message: err.message || 'Word Processor AI provider is not configured on the backend.',
          code
        };
      }

      if (err.status === 504 || code === 'AI_UPSTREAM_TIMEOUT') {
        return {
          errorType: 'network',
          message: err.message || 'AI request timed out. Please retry.',
          code
        };
      }

      if (err.status === 502 || code === 'AI_UPSTREAM_NETWORK') {
        return {
          errorType: 'network',
          message: err.message || 'AI provider gateway error. Please retry.',
          code
        };
      }

      return {
        errorType: 'unknown',
        message: err.message || 'Word Processor AI request failed.',
        code
      };
    }

    if (
      err instanceof TypeError ||
      (err instanceof Error && /failed to fetch|networkerror|load failed|econnrefused/i.test(err.message))
    ) {
      return {
        errorType: 'network',
        message: 'Unable to reach AI backend server. Ensure the backend is running.'
      };
    }

    return {
      errorType: 'unknown',
      message: err instanceof Error ? err.message : 'Word Processor AI request failed.'
    };
  }

  /**
   * Fetches Word Processor AI gateway availability and active provider configuration.
   */
  public async getWordProcessorAiStatus(signal?: AbortSignal): Promise<WordAiProviderStatus> {
    try {
      const res = await apiClient.getWordProcessorAiStatus(signal);
      if (res.configured && res.enabled) {
        return {
          isLoading: false,
          isConfigured: true,
          providerName: res.provider,
          defaultModel: res.defaultModel ?? null,
          maxInputChars: res.limits?.maxInputChars,
          error: null,
          errorType: null
        };
      }
      return {
        isLoading: false,
        isConfigured: false,
        providerName: res.provider,
        defaultModel: res.defaultModel ?? null,
        maxInputChars: res.limits?.maxInputChars,
        error:
          res.error ||
          `Word Processor AI provider (${res.provider || 'unconfigured'}) is not configured on the backend.`,
        errorType: 'unconfigured'
      };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        throw err;
      }
      const normalized = this.normalizeWordProcessorAiError(err);
      return {
        isLoading: false,
        isConfigured: false,
        providerName: undefined,
        defaultModel: null,
        error: normalized.message,
        errorType: normalized.errorType
      };
    }
  }

  /**
   * Executes a Word Processor AI request via POST /api/office/ai/assist.
   */
  public async assistWordProcessorAi(
    request: WordAiRequest,
    signal?: AbortSignal
  ): Promise<WordAiResponse> {
    try {
      const res = await apiClient.assistWordProcessorAi(
        {
          action: request.action,
          contextScope: request.contextScope,
          selectedText: request.selectedText,
          documentContext: request.documentContext,
          customPrompt: request.customPrompt,
          targetLanguage: request.targetLanguage,
          writingTone: request.writingTone,
          pdfText: request.pdfText,
          attachmentRefs: request.attachmentRefs.map(({ extractedText: _omitText, ...meta }) => meta)
        },
        signal
      );

      return {
        content: res.content || '',
        provider: res.provider,
        model: res.model,
        tokensUsed: res.tokensUsed
      };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        throw err;
      }
      const normalized = this.normalizeWordProcessorAiError(err);
      return {
        content: '',
        error: normalized.message,
        code: normalized.code
      };
    }
  }
}

export const aiService = new AiService();
