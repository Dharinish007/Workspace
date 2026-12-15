import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PROVIDER_PRESETS } from '../../ai/providers';
import {
  deleteProvider,
  fetchCompanionHealth,
  fetchProviders,
  saveProvider,
  testProvider,
} from '../../ai/companionClient';
import type { ProviderPresetId, PublicProviderProfile } from '../../ai/types';

const PRESET_ORDER: ProviderPresetId[] = ['nvidia', 'openrouter', 'openai', 'custom'];

export const AIProvidersSettings: React.FC = () => {
  const [providers, setProviders] = useState<PublicProviderProfile[]>([]);
  const [companionOnline, setCompanionOnline] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [preset, setPreset] = useState<ProviderPresetId>('nvidia');
  const [name, setName] = useState<string>(PROVIDER_PRESETS.nvidia.label);
  const [baseUrl, setBaseUrl] = useState<string>(PROVIDER_PRESETS.nvidia.defaultBaseUrl);
  const [model, setModel] = useState<string>(PROVIDER_PRESETS.nvidia.defaultModel);
  const [customModelsText, setCustomModelsText] = useState<string>('');
  const [apiKey, setApiKey] = useState<string>('');
  const [isDefault, setIsDefault] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState(false);

  const modelInputRef = useRef<HTMLInputElement>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; ok: boolean; message: string; models?: string[] } | null>(null);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    const health = await fetchCompanionHealth();
    setCompanionOnline(health.ok);
    if (!health.ok) {
      setLoading(false);
      return;
    }
    try {
      const list = await fetchProviders();
      setProviders(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load providers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const applyPreset = (nextPreset: ProviderPresetId) => {
    const info = PROVIDER_PRESETS[nextPreset];
    setPreset(nextPreset);
    setName(info.label);
    setBaseUrl(info.defaultBaseUrl);
    setModel(info.defaultModel);
  };

  const resetForm = () => {
    setEditingId(undefined);
    applyPreset('nvidia');
    setCustomModelsText('');
    setApiKey('');
    setIsDefault(providers.length === 0);
  };

  const handleEdit = (p: PublicProviderProfile) => {
    setEditingId(p.id);
    setPreset(p.preset);
    setName(p.name);
    setBaseUrl(p.baseUrl);
    setModel(p.model);
    setCustomModelsText((p.customModels || []).join(', '));
    setApiKey('');
    setIsDefault(p.isDefault);
    setError(null);
    setStatusMessage(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setStatusMessage(null);
    const parsedCustomModels = customModelsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await saveProvider({
        id: editingId,
        name,
        preset,
        baseUrl,
        model,
        customModels: parsedCustomModels,
        apiKey: apiKey.trim() || undefined,
        isDefault,
      });
      setStatusMessage(editingId ? `Updated "${name}".` : `Saved "${name}".`);
      resetForm();
      await loadState();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save provider.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await deleteProvider(id);
      if (editingId === id) resetForm();
      await loadState();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete provider.');
    }
  };

  const handleSetDefault = async (p: PublicProviderProfile) => {
    try {
      await saveProvider({
        id: p.id,
        name: p.name,
        preset: p.preset,
        baseUrl: p.baseUrl,
        model: p.model,
        isDefault: true,
      });
      await loadState();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set default provider.');
    }
  };

  const handleTest = async (id: string) => {
    setTestingId(id);
    setTestResult(null);
    try {
      const res = await testProvider(id);
      setTestResult({ id, ok: res.ok, message: res.message, models: res.models });
    } catch (err) {
      setTestResult({
        id,
        ok: false,
        message: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTestingId(null);
    }
  };

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        'my-workspace': {
          command: 'npm',
          args: ['run', 'mcp', '--silent'],
        },
      },
    },
    null,
    2
  );

  const copyMcpSnippet = async () => {
    try {
      await navigator.clipboard.writeText(mcpSnippet);
      setCopiedMcp(true);
      setTimeout(() => setCopiedMcp(false), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const currentPresetInfo = PROVIDER_PRESETS[preset];

  return (
    <div className="space-y-6">
      {/* Companion Status Banner */}
      <div className="p-4 rounded-2xl border border-border bg-bg-subtle/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Server className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-txt-primary">Local Companion Server</span>
              {companionOnline === true && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              )}
              {companionOnline === false && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  Offline
                </span>
              )}
            </div>
            <p className="text-[11px] text-txt-muted mt-0.5">
              {companionOnline === false
                ? 'Start the local server with "npm run companion" to proxy NVIDIA/OpenRouter keys safely and sync MCP edits.'
                : 'Proxies provider requests without CORS, stores keys outside browser storage, and syncs live MCP edits.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadState}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-bg-card hover:bg-bg-hover text-xs font-medium text-txt-primary cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Saved Providers */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-txt-muted">
            Configured Providers ({providers.length})
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-primary hover:underline cursor-pointer"
            >
              + Add new instead
            </button>
          )}
        </div>

        {providers.length === 0 ? (
          <div className="p-5 rounded-2xl border border-dashed border-border text-center text-xs text-txt-muted">
            No providers configured yet. Add NVIDIA NIM, OpenRouter, or a custom endpoint below.
          </div>
        ) : (
          <div className="space-y-2">
            {providers.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl border border-border bg-bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-txt-primary">{p.name}</span>
                    <span className="px-2 py-0.5 rounded-md bg-bg-subtle border border-border text-[10px] font-mono text-txt-secondary">
                      {p.model}
                    </span>
                    {p.isDefault && (
                      <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold">
                        Default
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-txt-muted font-mono truncate">
                    {p.baseUrl} · {p.hasApiKey ? p.apiKeyMasked : 'No API key saved'}
                  </div>
                  {testResult && testResult.id === p.id && (
                    <div className="space-y-1.5">
                      <div
                        className={`text-[11px] ${
                          testResult.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'
                        }`}
                      >
                        {testResult.message}
                      </div>
                      {testResult.models && testResult.models.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {testResult.models.slice(0, 8).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => {
                                handleEdit(p);
                                setModel(m);
                              }}
                              className="px-1.5 py-0.5 rounded border border-border bg-bg-subtle hover:border-primary text-[10px] font-mono text-txt-secondary hover:text-primary cursor-pointer"
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!p.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(p)}
                      className="px-2.5 py-1 rounded-lg border border-border hover:bg-bg-hover text-[11px] font-medium text-txt-secondary cursor-pointer"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleTest(p.id)}
                    disabled={testingId === p.id}
                    className="px-2.5 py-1 rounded-lg border border-border hover:bg-bg-hover text-[11px] font-medium text-txt-primary cursor-pointer disabled:opacity-50"
                  >
                    {testingId === p.id ? 'Testing...' : 'Test'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(p)}
                    className="px-2.5 py-1 rounded-lg border border-border hover:bg-bg-hover text-[11px] font-medium text-txt-primary cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="p-1.5 rounded-lg border border-border hover:bg-red-500/10 hover:text-red-500 text-txt-muted cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Provider Form */}
      <form onSubmit={handleSave} className="p-5 rounded-2xl border border-border bg-bg-subtle/40 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-txt-primary">
          <Sparkles className="w-4 h-4 text-primary" />
          <span>{editingId ? 'Edit AI Provider' : 'Add AI Provider'}</span>
        </div>

        {/* Preset selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PRESET_ORDER.map((id) => {
            const p = PROVIDER_PRESETS[id];
            const active = preset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => applyPreset(id)}
                className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-bg-card text-txt-secondary hover:bg-bg-hover'
                }`}
              >
                <div className="text-xs font-semibold">{p.label}</div>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-txt-muted">{currentPresetInfo.description}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-[11px] font-medium text-txt-secondary">Display Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. NVIDIA Llama 3.3"
              className="w-full px-3 py-2 rounded-xl border border-border bg-bg-card text-xs text-txt-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[11px] font-medium text-txt-secondary">API Base URL</span>
            <input
              type="url"
              required
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://integrate.api.nvidia.com/v1"
              className="w-full px-3 py-2 rounded-xl border border-border bg-bg-card text-xs font-mono text-txt-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="ai-model-id-input" className="text-[11px] font-medium text-txt-secondary">
              Model ID (type any custom model ID or choose a preset)
            </label>
            <button
              type="button"
              onClick={() => {
                setModel('');
                modelInputRef.current?.focus();
              }}
              className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
            >
              Use custom model
            </button>
          </div>
          <input
            id="ai-model-id-input"
            ref={modelInputRef}
            type="text"
            required
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="Type custom model ID, e.g. deepseek-ai/deepseek-r1"
            className="w-full px-3 py-2 rounded-xl border border-border bg-bg-card text-xs font-mono text-txt-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <div className="flex flex-wrap gap-1.5">
            {currentPresetInfo.suggestedModels.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModel(m)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono border cursor-pointer transition-colors ${
                  model === m
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-bg-card text-txt-muted hover:text-txt-primary'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <label className="space-y-1 block">
          <span className="text-[11px] font-medium text-txt-secondary">
            Extra Saved Models (optional, comma-separated for quick switching in chat)
          </span>
          <input
            type="text"
            value={customModelsText}
            onChange={(e) => setCustomModelsText(e.target.value)}
            placeholder="e.g. deepseek-ai/deepseek-r1, qwen/qwen2.5-coder-32b-instruct"
            className="w-full px-3 py-2 rounded-xl border border-border bg-bg-card text-xs font-mono text-txt-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] font-medium text-txt-secondary flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5" />
            API Key {editingId ? '(leave blank to keep existing key)' : ''}
          </span>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={preset === 'custom' ? 'Optional for local Ollama/LM Studio' : 'Paste secret API key'}
            autoComplete="off"
            className="w-full px-3 py-2 rounded-xl border border-border bg-bg-card text-xs font-mono text-txt-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </label>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-txt-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary"
            />
            <span>Use as default assistant provider</span>
          </label>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {isSaving ? 'Saving...' : editingId ? 'Update Provider' : 'Save Provider'}
          </button>
        </div>
      </form>

      {/* External MCP Setup */}
      <div className="p-5 rounded-2xl border border-border bg-bg-subtle/40 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold text-txt-primary">External AI Access (MCP Server for Claude)</span>
          </div>
          <button
            type="button"
            onClick={copyMcpSnippet}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-bg-card hover:bg-bg-hover text-[11px] font-medium text-txt-primary cursor-pointer"
          >
            {copiedMcp ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedMcp ? 'Copied' : 'Copy Config'}
          </button>
        </div>
        <p className="text-[11px] text-txt-muted leading-relaxed">
          Add this entry to Claude Desktop (<code className="font-mono">claude_desktop_config.json</code>), Claude Code (<code className="font-mono">.mcp.json</code>), or Cursor to grant read &amp; write access to your synced workspace (set <code className="font-mono">cwd</code> to your workspace folder):
        </p>
        <pre className="p-3 rounded-xl border border-border bg-bg-card text-[11px] font-mono text-txt-secondary overflow-x-auto">
          {mcpSnippet}
        </pre>
      </div>
    </div>
  );
};
