import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Repository } from '../../db/repository';
import { formatLocalDate, generateUUID } from '../../db/indexedDB';
import { PROVIDER_PRESETS } from '../../ai/providers';
import { executeConfirmedDelete, runAgentTurn } from '../../ai/agentLoop';
import { fetchCompanionHealth, fetchProviders } from '../../ai/companionClient';
import type {
  ChatMessage,
  InteractiveWorkspaceItem,
  PendingDeleteConfirmation,
  PublicProviderProfile,
  WorkspaceMutationAdapter,
  WorkspaceSnapshotData,
} from '../../ai/types';

const QUICK_PROMPTS = [
  'What are my tasks today?',
  'Plan my day across tasks, events, and habits',
  'Show my overdue tasks',
];

export const AIDrawer: React.FC = () => {
  const navigate = useNavigate();
  const {
    isAIDrawerOpen,
    setIsAIDrawerOpen,
    pages,
    tasks,
    habits,
    habitLogs,
    events,
    notes,
    isNotesLoaded,
    ensureNotesLoaded,
    refreshAll,
    toggleTaskCompleted,
    navigateToTask,
    undo,
    showToast,
  } = useWorkspace();

  const [providers, setProviders] = useState<PublicProviderProfile[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [customModelOverride, setCustomModelOverride] = useState<string>('');
  const [isCustomModelEditing, setIsCustomModelEditing] = useState<boolean>(false);
  const [companionOnline, setCompanionOnline] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const loadProviders = useCallback(async () => {
    const health = await fetchCompanionHealth();
    setCompanionOnline(health.ok);
    if (!health.ok) return;
    try {
      const list = await fetchProviders();
      setProviders(list);
      if (list.length > 0) {
        setSelectedProviderId((prev) => {
          if (prev && list.some((p) => p.id === prev)) return prev;
          return (list.find((p) => p.isDefault) || list[0]).id;
        });
      }
    } catch {
      // handled via companionOnline indicator
    }
  }, []);

  useEffect(() => {
    if (!isAIDrawerOpen) return;
    void loadProviders();
    if (!isNotesLoaded) {
      void ensureNotesLoaded();
    }
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [isAIDrawerOpen, isNotesLoaded, ensureNotesLoaded, loadProviders]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const snapshotRef = useRef<WorkspaceSnapshotData>({
    pages,
    tasks,
    habits,
    habitLogs,
    events,
    notes,
    updatedAt: new Date().toISOString(),
  });

  useEffect(() => {
    snapshotRef.current = {
      pages,
      tasks,
      habits,
      habitLogs,
      events,
      notes,
      updatedAt: new Date().toISOString(),
    };
  }, [pages, tasks, habits, habitLogs, events, notes]);

  const browserAdapter = useMemo<WorkspaceMutationAdapter>(() => {
    return {
      getSnapshot() {
        return snapshotRef.current;
      },
      async createTask(data) {
        const created = await Repository.createTask(data);
        snapshotRef.current = { ...snapshotRef.current, tasks: [...snapshotRef.current.tasks, created] };
        await refreshAll();
        return created;
      },
      async updateTask(id, updates) {
        const updated = await Repository.updateTask(id, updates);
        snapshotRef.current = {
          ...snapshotRef.current,
          tasks: snapshotRef.current.tasks.map((t) => (t.id === id ? updated : t)),
        };
        await refreshAll();
        return updated;
      },
      async toggleTaskCompleted(id) {
        const updated = await Repository.toggleTaskCompleted(id);
        snapshotRef.current = {
          ...snapshotRef.current,
          tasks: snapshotRef.current.tasks.map((t) => (t.id === id ? updated : t)),
        };
        await refreshAll();
        return updated;
      },
      async deleteTask(id) {
        await Repository.deleteTask(id);
        snapshotRef.current = {
          ...snapshotRef.current,
          tasks: snapshotRef.current.tasks.filter((t) => t.id !== id),
        };
        await refreshAll();
      },
      async moveTaskToPage(taskId, targetPageId) {
        await Repository.moveTaskToPage(taskId, targetPageId);
        await refreshAll();
      },
      async createEvent(data) {
        const created = await Repository.createEvent(data);
        snapshotRef.current = { ...snapshotRef.current, events: [...snapshotRef.current.events, created] };
        await refreshAll();
        return created;
      },
      async updateEvent(id, updates) {
        await Repository.updateEvent(id, updates);
        await refreshAll();
      },
      async deleteEvent(id) {
        await Repository.deleteEvent(id);
        snapshotRef.current = {
          ...snapshotRef.current,
          events: snapshotRef.current.events.filter((e) => e.id !== id),
        };
        await refreshAll();
      },
      async toggleHabitLog(habitId, date, completed) {
        const existing = snapshotRef.current.habitLogs.find((l) => l.habitId === habitId && l.date === date);
        if (completed !== undefined && existing?.completed === completed) {
          return existing;
        }
        if (completed !== undefined && !existing && completed === false) {
          return { id: `${habitId}_${date}`, habitId, date, completed: false, updatedAt: new Date().toISOString() };
        }
        const log = await Repository.toggleHabitLog(habitId, date);
        await refreshAll();
        return log;
      },
      async createNote(data) {
        const created = await Repository.createNote(data);
        snapshotRef.current = { ...snapshotRef.current, notes: [created, ...snapshotRef.current.notes] };
        await refreshAll();
        return created;
      },
      async updateNote(id, updates) {
        const updated = await Repository.updateNote(id, updates);
        snapshotRef.current = {
          ...snapshotRef.current,
          notes: snapshotRef.current.notes.map((n) => (n.id === id ? updated : n)),
        };
        await refreshAll();
        return updated;
      },
      async deleteNote(id) {
        await Repository.deleteNote(id);
        snapshotRef.current = {
          ...snapshotRef.current,
          notes: snapshotRef.current.notes.filter((n) => n.id !== id),
        };
        await refreshAll();
      },
    };
  }, [refreshAll]);

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) || null,
    [providers, selectedProviderId]
  );

  const availableModels = useMemo(() => {
    if (!activeProvider) return [];
    const presetModels = PROVIDER_PRESETS[activeProvider.preset]?.suggestedModels || [];
    return Array.from(
      new Set([activeProvider.model, ...(activeProvider.customModels || []), ...presetModels].filter(Boolean))
    );
  }, [activeProvider]);

  const activeModel = customModelOverride.trim() || activeProvider?.model || '';

  const sendMessage = async (rawText?: string) => {
    const prompt = (rawText ?? input).trim();
    if (!prompt || isGenerating) return;

    const userMsg: ChatMessage = {
      id: generateUUID(),
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    const assistantMsgId = generateUUID();
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      toolTraces: [],
      createdAt: new Date().toISOString(),
    };

    const historyForModel = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    if (!rawText) setInput('');
    setIsGenerating(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const todayDate = formatLocalDate(new Date());
      const result = await runAgentTurn({
        messages: historyForModel,
        adapter: browserAdapter,
        todayDate,
        providerId: selectedProviderId || undefined,
        model: activeModel || undefined,
        signal: controller.signal,
        onToken: (delta) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, content: m.content + delta } : m))
          );
        },
        onToolTrace: (traces) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, toolTraces: traces } : m))
          );
        },
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: result.content || m.content || (result.pendingConfirmations.length > 0 ? 'Please confirm the deletion below.' : 'Done.'),
                toolTraces: result.toolTraces,
                interactiveItems: result.interactiveItems,
                pendingConfirmations: result.pendingConfirmations,
                undoAvailable: result.mutated,
              }
            : m
        )
      );
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, content: m.content || '(Stopped)' } : m))
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Assistant request failed.';
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, error: msg } : m))
        );
      }
    } finally {
      abortRef.current = null;
      setIsGenerating(false);
    }
  };

  const handleConfirmDelete = async (msgId: string, confirmation: PendingDeleteConfirmation) => {
    const todayDate = formatLocalDate(new Date());
    const res = await executeConfirmedDelete(confirmation, browserAdapter, todayDate);
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const remaining = (m.pendingConfirmations || []).filter(
          (c) => c.confirmationId !== confirmation.confirmationId
        );
        return {
          ...m,
          pendingConfirmations: remaining,
          undoAvailable: res.ok ? true : m.undoAvailable,
          content: res.ok ? `${m.content}\n\n${res.summary}.` : `${m.content}\n\nFailed: ${res.error}`,
        };
      })
    );
    if (res.ok) {
      showToast(res.summary, 'Undo', undo, 'info');
    }
  };

  const handleCancelDelete = (msgId: string, confirmationId: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const remaining = (m.pendingConfirmations || []).filter((c) => c.confirmationId !== confirmationId);
        return {
          ...m,
          pendingConfirmations: remaining,
          content: `${m.content}\n\nCancelled deletion.`,
        };
      })
    );
  };

  const handleItemClick = (item: InteractiveWorkspaceItem) => {
    if (item.kind === 'task' && item.pageId) {
      navigateToTask(item.pageId, item.id);
      setIsAIDrawerOpen(false);
    } else if (item.kind === 'event') {
      navigate('/calendar');
      setIsAIDrawerOpen(false);
    }
  };

  const handleToggleItem = async (item: InteractiveWorkspaceItem) => {
    if (item.kind !== 'task') return;
    await toggleTaskCompleted(item.id);
    setMessages((prev) =>
      prev.map((m) => ({
        ...m,
        interactiveItems: m.interactiveItems?.map((i) =>
          i.kind === 'task' && i.id === item.id ? { ...i, completed: !i.completed } : i
        ),
      }))
    );
  };

  if (!isAIDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
        onClick={() => setIsAIDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label="Workspace AI Assistant"
        className="relative z-10 w-full max-w-[440px] h-full bg-bg-card border-l border-border shadow-modal flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-control bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-semibold text-txt-primary truncate">Assistant</h2>
                <span
                  title={companionOnline ? 'Companion online' : 'Companion offline (run npm run companion)'}
                  className={`w-2 h-2 rounded-full ${
                    companionOnline ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
              </div>
              <p className="text-[11px] text-txt-muted truncate font-mono">
                {activeModel || 'No provider configured'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {providers.length > 0 && (
              <select
                aria-label="Select AI provider"
                value={selectedProviderId}
                onChange={(e) => {
                  setSelectedProviderId(e.target.value);
                  setCustomModelOverride('');
                  setIsCustomModelEditing(false);
                }}
                className="max-w-[130px] px-2 py-1 rounded-lg border border-border bg-bg-subtle text-[11px] text-txt-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                setIsAIDrawerOpen(false);
                navigate('/settings?tab=ai');
              }}
              title="AI & MCP Settings"
              aria-label="AI & MCP Settings"
              className="p-1.5 rounded-lg hover:bg-bg-subtle text-txt-muted hover:text-txt-primary cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-1.5 rounded-lg hover:bg-bg-subtle text-txt-muted hover:text-txt-primary cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsAIDrawerOpen(false)}
              title="Close (Esc)"
              aria-label="Close assistant"
              className="p-1.5 rounded-lg hover:bg-bg-subtle text-txt-muted hover:text-txt-primary cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Model Selector / Custom Model Input Bar */}
        {activeProvider && (
          <div className="px-4 py-2 border-b border-border bg-bg-subtle/40 flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-medium text-txt-muted shrink-0">Model:</span>
            {isCustomModelEditing ? (
              <div className="flex-1 flex items-center gap-1.5 min-w-0">
                <input
                  type="text"
                  aria-label="Custom model ID"
                  value={customModelOverride}
                  onChange={(e) => setCustomModelOverride(e.target.value)}
                  placeholder="Enter any custom model ID..."
                  className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-primary/50 bg-bg-card text-[11px] font-mono text-txt-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!customModelOverride.trim()) {
                      setIsCustomModelEditing(false);
                    }
                  }}
                  className="px-2 py-1 rounded-lg border border-border bg-bg-card hover:bg-bg-hover text-[10px] font-medium text-txt-secondary cursor-pointer shrink-0"
                >
                  {customModelOverride.trim() ? 'Using' : 'Done'}
                </button>
                {customModelOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomModelOverride('');
                      setIsCustomModelEditing(false);
                    }}
                    title="Reset to provider default model"
                    className="px-1.5 py-1 rounded-lg border border-border bg-bg-card hover:bg-bg-hover text-[10px] text-txt-muted cursor-pointer shrink-0"
                  >
                    Reset
                  </button>
                )}
              </div>
            ) : (
              <div className="flex-1 flex items-center gap-1.5 min-w-0">
                <select
                  aria-label="Select model"
                  value={availableModels.includes(activeModel) ? activeModel : '__custom__'}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomModelEditing(true);
                    } else {
                      setCustomModelOverride(e.target.value === activeProvider.model ? '' : e.target.value);
                    }
                  }}
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-border bg-bg-card text-[11px] font-mono text-txt-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {availableModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom model ID...</option>
                </select>
                <button
                  type="button"
                  onClick={() => setIsCustomModelEditing(true)}
                  className="px-2 py-1 rounded-lg border border-border bg-bg-card hover:bg-bg-hover text-[10px] font-medium text-txt-secondary cursor-pointer shrink-0"
                >
                  Custom
                </button>
              </div>
            )}
          </div>
        )}

        {/* Setup Warning if Offline or Unconfigured */}
        {(companionOnline === false || (companionOnline === true && providers.length === 0)) && (
          <div className="mx-4 mt-3 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-txt-primary space-y-1.5 shrink-0">
            <div className="font-semibold text-amber-600 dark:text-amber-400">
              {companionOnline === false ? 'Companion Server Offline' : 'No AI Provider Configured'}
            </div>
            <p className="text-[11px] text-txt-secondary">
              {companionOnline === false
                ? 'Run "npm run companion" in your workspace folder so the assistant can proxy NVIDIA/OpenRouter safely.'
                : 'Add your NVIDIA NIM, OpenRouter, or custom provider API key in Settings.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setIsAIDrawerOpen(false);
                navigate('/settings?tab=ai');
              }}
              className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            >
              Open AI & MCP Settings →
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scrollbar-thin">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col justify-center items-center text-center px-4 space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-semibold text-txt-primary">Ask or act on your workspace</div>
                <p className="text-xs text-txt-muted max-w-xs">
                  Check today&apos;s agenda, add or reschedule tasks, log habits, or manage notes.
                </p>
              </div>
              <div className="w-full space-y-2 pt-1">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => void sendMessage(qp)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-bg-subtle/60 hover:bg-bg-hover text-left text-xs text-txt-primary transition-colors cursor-pointer"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] px-3.5 py-2.5 rounded-2xl rounded-tr-sm bg-primary text-white text-xs leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </div>
                ) : (
                  <div className="w-full space-y-2">
                    {/* Tool Traces */}
                    {msg.toolTraces && msg.toolTraces.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.toolTraces.map((trace) => (
                          <span
                            key={trace.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border bg-bg-subtle text-[10px] text-txt-secondary"
                          >
                            {trace.status === 'running' ? (
                              <Loader2 className="w-3 h-3 animate-spin text-primary" />
                            ) : trace.status === 'error' ? (
                              <AlertTriangle className="w-3 h-3 text-red-500" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            )}
                            <span className="truncate max-w-[260px]">{trace.summary}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Assistant Text */}
                    {msg.error ? (
                      <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-600 dark:text-red-400">
                        {msg.error}
                      </div>
                    ) : (
                      <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm border border-border bg-bg-subtle/60 text-xs text-txt-primary leading-relaxed whitespace-pre-wrap">
                        {msg.content || (isGenerating ? 'Thinking...' : '')}
                      </div>
                    )}

                    {/* Interactive Task / Event Chips */}
                    {msg.interactiveItems && msg.interactiveItems.length > 0 && (
                      <div className="space-y-1.5">
                        {msg.interactiveItems.map((item) => {
                          const liveTask = item.kind === 'task' ? tasks.find((t) => t.id === item.id) : undefined;
                          const isCompleted = liveTask ? liveTask.completed : Boolean(item.completed);
                          return (
                            <div
                              key={`${item.kind}:${item.id}`}
                              className="px-3 py-2 rounded-xl border border-border bg-bg-card hover:border-primary/40 flex items-center gap-2.5 text-xs transition-colors"
                            >
                              {item.kind === 'task' ? (
                                <button
                                  type="button"
                                  onClick={() => void handleToggleItem(item)}
                                  aria-label={`Toggle ${item.title}`}
                                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                                    isCompleted
                                      ? 'bg-primary border-primary text-white'
                                      : 'border-border hover:border-primary'
                                  }`}
                                >
                                  {isCompleted && <Check className="w-3 h-3" />}
                                </button>
                              ) : (
                                <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                              )}
                              <button
                                type="button"
                                onClick={() => handleItemClick(item)}
                                className="flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <div
                                  className={`font-medium truncate ${
                                    isCompleted ? 'line-through text-txt-muted' : 'text-txt-primary'
                                  }`}
                                >
                                  {item.title}
                                </div>
                                {item.subtitle && (
                                  <div className="text-[10px] text-txt-muted truncate">{item.subtitle}</div>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Pending Delete Confirmation Cards */}
                    {msg.pendingConfirmations &&
                      msg.pendingConfirmations.map((conf) => (
                        <div
                          key={conf.confirmationId}
                          className="p-3 rounded-xl border border-red-500/30 bg-red-500/5 space-y-2"
                        >
                          <div className="flex items-center gap-2 text-xs font-semibold text-red-600 dark:text-red-400">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{conf.summary}?</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleConfirmDelete(msg.id, conf)}
                              className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelDelete(msg.id, conf.confirmationId)}
                              className="px-3 py-1 rounded-lg border border-border bg-bg-card hover:bg-bg-hover text-[11px] font-medium text-txt-secondary cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ))}

                    {/* 1-Click Undo */}
                    {msg.undoAvailable && (
                      <button
                        type="button"
                        onClick={() => void undo()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-bg-card hover:bg-bg-hover text-[11px] text-txt-secondary cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Undo last change
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 border-t border-border bg-bg-card shrink-0 space-y-2"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Ask about today's tasks or tell me what to update..."
              className="flex-1 resize-none px-3 py-2 rounded-xl border border-border bg-bg-subtle text-xs text-txt-primary placeholder:text-txt-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {isGenerating ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                aria-label="Stop generating"
                className="p-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer shrink-0"
              >
                <Square className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-xl btn-primary cursor-pointer shrink-0 disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex items-center justify-between text-[10px] text-txt-muted px-1">
            <span>Enter to send · Shift+Enter for new line</span>
            <kbd className="font-mono">Ctrl J</kbd>
          </div>
        </form>
      </aside>
    </div>
  );
};
