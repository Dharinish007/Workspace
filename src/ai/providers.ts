import type { ProviderPreset, ProviderPresetId, ProviderProfileRecord, PublicProviderProfile } from './types';

export const PROVIDER_PRESETS: Record<ProviderPresetId, ProviderPreset> = {
  nvidia: {
    id: 'nvidia',
    label: 'NVIDIA NIM',
    defaultBaseUrl: 'https://integrate.api.nvidia.com/v1',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    defaultModel: 'meta/llama-3.3-70b-instruct',
    suggestedModels: [
      'meta/llama-3.3-70b-instruct',
      'qwen/qwen2.5-coder-32b-instruct',
      'nvidia/llama-3.1-nemotron-70b-instruct',
      'mistralai/mistral-large-2-instruct',
    ],
    description: 'Fast hosted inference via NVIDIA NIM OpenAI-compatible API.',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    suggestedModels: [
      'openai/gpt-4o-mini',
      'anthropic/claude-sonnet-4',
      'google/gemini-2.5-flash',
      'meta-llama/llama-3.3-70b-instruct:free',
    ],
    description: 'Unified gateway for Claude, GPT, Gemini, and open-weights models.',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    defaultBaseUrl: 'https://api.openai.com/v1',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    description: 'Direct OpenAI Chat Completions API.',
  },
  custom: {
    id: 'custom',
    label: 'Custom OpenAI-Compatible',
    defaultBaseUrl: 'http://localhost:11434/v1',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2',
    suggestedModels: ['llama3.2', 'qwen2.5:14b', 'mistral'],
    description: 'Ollama, LM Studio, Groq, Together, or any /v1/chat/completions endpoint.',
  },
};

/**
 * Masks an API key so secrets are never returned to UI components or logs.
 */
export function maskApiKey(rawKey: string | null | undefined): string {
  if (!rawKey || typeof rawKey !== 'string') return '';
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) {
    return '••••' + trimmed.slice(-2);
  }
  const prefix = trimmed.includes('-') ? trimmed.slice(0, Math.min(6, trimmed.indexOf('-') + 1)) : trimmed.slice(0, 3);
  const suffix = trimmed.slice(-4);
  return `${prefix}••••••••${suffix}`;
}

/**
 * Validates that a provider base URL uses a safe http/https scheme.
 */
export function validateProviderBaseUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

export function toPublicProviderProfile(record: ProviderProfileRecord): PublicProviderProfile {
  return {
    id: record.id,
    name: record.name,
    preset: record.preset,
    baseUrl: record.baseUrl,
    model: record.model,
    customModels: Array.isArray(record.customModels) ? record.customModels : [],
    apiKeyMasked: maskApiKey(record.apiKey),
    hasApiKey: Boolean(record.apiKey && record.apiKey.trim().length > 0),
    isDefault: record.isDefault,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
