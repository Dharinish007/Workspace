import type {
  Page,
  Task,
  Habit,
  HabitLog,
  CalendarEvent,
  Note,
  JournalEntry,
  Priority,
} from '../types';

export type ProviderPresetId = 'nvidia' | 'openrouter' | 'openai' | 'custom';

export interface ProviderPreset {
  id: ProviderPresetId;
  label: string;
  defaultBaseUrl: string;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  description: string;
}

export interface ProviderProfileRecord {
  id: string;
  name: string;
  preset: ProviderPresetId;
  baseUrl: string;
  model: string;
  customModels?: string[];
  apiKey: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProviderProfile {
  id: string;
  name: string;
  preset: ProviderPresetId;
  baseUrl: string;
  model: string;
  customModels?: string[];
  apiKeyMasked: string;
  hasApiKey: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveProviderInput {
  id?: string;
  name: string;
  preset: ProviderPresetId;
  baseUrl: string;
  model: string;
  customModels?: string[];
  apiKey?: string;
  isDefault?: boolean;
}

export interface WorkspaceSnapshotData {
  pages: Page[];
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  events: CalendarEvent[];
  notes: Note[];
  journalEntries?: JournalEntry[];
  updatedAt: string;
}

export interface InteractiveWorkspaceItem {
  kind: 'task' | 'event' | 'habit' | 'note';
  id: string;
  title: string;
  subtitle?: string;
  completed?: boolean;
  priority?: Priority;
  dueDate?: string | null;
  pageId?: string;
  date?: string;
}

export interface PendingDeleteConfirmation {
  confirmationId: string;
  toolName: 'delete_task' | 'delete_event' | 'delete_note';
  entityType: 'task' | 'event' | 'note';
  entityId: string;
  summary: string;
  args: Record<string, unknown>;
}

export interface ToolExecutionTrace {
  id: string;
  name: string;
  status: 'running' | 'executed' | 'confirmation_required' | 'error';
  summary: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolTraces?: ToolExecutionTrace[];
  interactiveItems?: InteractiveWorkspaceItem[];
  pendingConfirmations?: PendingDeleteConfirmation[];
  undoAvailable?: boolean;
  error?: string;
  createdAt: string;
}

export interface ToolExecutionContext {
  todayDate: string;
  requireDeleteConfirmation: boolean;
}

export interface ToolExecutionResult {
  ok: boolean;
  status: 'executed' | 'confirmation_required' | 'error';
  summary: string;
  data?: unknown;
  error?: string;
  interactiveItems?: InteractiveWorkspaceItem[];
  confirmation?: PendingDeleteConfirmation;
  mutated?: boolean;
}

export interface WorkspaceMutationAdapter {
  getSnapshot(): WorkspaceSnapshotData;
  createTask(input: {
    pageId: string;
    title: string;
    priority?: Priority;
    important?: boolean;
    dueDate?: string | null;
  }): Promise<Task>;
  updateTask(id: string, updates: Partial<Task>): Promise<Task>;
  toggleTaskCompleted(id: string): Promise<Task>;
  deleteTask(id: string): Promise<void>;
  moveTaskToPage(taskId: string, targetPageId: string): Promise<void>;
  createEvent(input: {
    title: string;
    date: string;
    startTime?: string | null;
    endTime?: string | null;
    color?: string;
    category?: string;
  }): Promise<CalendarEvent>;
  updateEvent(id: string, updates: Partial<Omit<CalendarEvent, 'id' | 'createdAt'>>): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  toggleHabitLog(habitId: string, date: string, completed?: boolean): Promise<HabitLog>;
  createNote(input: {
    title: string;
    content: string;
    tags?: string[];
    pinned?: boolean;
  }): Promise<Note>;
  updateNote(id: string, updates: Partial<Note>): Promise<Note>;
  deleteNote(id: string): Promise<void>;
}
