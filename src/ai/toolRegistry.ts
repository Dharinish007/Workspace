import { z } from 'zod';
import type {
  CalendarEvent,
  Habit,
  HabitLog,
  Note,
  Page,
  Priority,
  Task,
} from '../types';
import type {
  InteractiveWorkspaceItem,
  ToolExecutionContext,
  ToolExecutionResult,
  WorkspaceMutationAdapter,
  WorkspaceSnapshotData,
} from './types';
import { isHabitScheduledOnDateStr } from '../utils/habitCalculations';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

function nowIso(): string {
  return new Date().toISOString();
}

function makeUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

/**
 * Resolves an entity by exact ID, exact case-insensitive title/name, or substring match.
 * Returns disambiguation candidates when multiple records match a fuzzy query.
 */
function resolveEntity<T>(
  items: T[],
  id: string | undefined,
  query: string | undefined,
  getId: (item: T) => string,
  getLabel: (item: T) => string,
  entityLabel: string
): { item: T } | { error: string; candidates?: Array<{ id: string; label: string }> } {
  if (id) {
    const exact = items.find((item) => getId(item) === id);
    if (!exact) {
      return { error: `No ${entityLabel} found with id "${id}".` };
    }
    return { item: exact };
  }

  const trimmed = query?.trim();
  if (!trimmed) {
    return { error: `Provide either an ID or a search query for the ${entityLabel}.` };
  }

  const lower = trimmed.toLowerCase();
  const exactMatches = items.filter((item) => getLabel(item).trim().toLowerCase() === lower);
  if (exactMatches.length === 1) {
    return { item: exactMatches[0] };
  }
  if (exactMatches.length > 1) {
    return {
      error: `Multiple ${entityLabel}s match "${trimmed}". Clarify which one:`,
      candidates: exactMatches.slice(0, 6).map((item) => ({ id: getId(item), label: getLabel(item) })),
    };
  }

  const partialMatches = items.filter((item) => getLabel(item).toLowerCase().includes(lower));
  if (partialMatches.length === 1) {
    return { item: partialMatches[0] };
  }
  if (partialMatches.length > 1) {
    return {
      error: `Multiple ${entityLabel}s match "${trimmed}". Clarify which one:`,
      candidates: partialMatches.slice(0, 6).map((item) => ({ id: getId(item), label: getLabel(item) })),
    };
  }

  return { error: `No ${entityLabel} matching "${trimmed}" was found.` };
}

function taskToInteractive(task: Task, pagesById: Map<string, Page>): InteractiveWorkspaceItem {
  const pageName = pagesById.get(task.pageId)?.name;
  return {
    kind: 'task',
    id: task.id,
    title: task.title,
    subtitle: [pageName, task.dueDate ? `Due ${task.dueDate}` : null, task.priority].filter(Boolean).join(' · '),
    completed: task.completed,
    priority: task.priority,
    dueDate: task.dueDate,
    pageId: task.pageId,
  };
}

function eventToInteractive(event: CalendarEvent): InteractiveWorkspaceItem {
  const timeRange = event.startTime ? (event.endTime ? `${event.startTime}-${event.endTime}` : event.startTime) : 'All day';
  return {
    kind: 'event',
    id: event.id,
    title: event.title,
    subtitle: `${event.date} · ${timeRange}`,
    date: event.date,
  };
}

function resolvePageIdForCreate(
  snapshot: WorkspaceSnapshotData,
  pageId?: string,
  pageName?: string
): { pageId: string } | { error: string } {
  const activePages = snapshot.pages.filter((p) => !p.archived);
  if (pageId) {
    const found = snapshot.pages.find((p) => p.id === pageId);
    return found ? { pageId: found.id } : { error: `Page "${pageId}" not found.` };
  }
  if (pageName) {
    const resolved = resolveEntity(
      activePages,
      undefined,
      pageName,
      (p) => p.id,
      (p) => p.name,
      'page'
    );
    if ('error' in resolved) return { error: resolved.error };
    return { pageId: resolved.item.id };
  }
  if (activePages.length === 0) {
    return { error: 'No active pages exist to place a task in.' };
  }
  const sorted = [...activePages].sort((a, b) => a.order - b.order);
  return { pageId: sorted[0].id };
}

export interface WorkspaceToolSpec<TSchema extends z.ZodObject<z.ZodRawShape>> {
  name: string;
  title: string;
  description: string;
  readOnly: boolean;
  schema: TSchema;
  execute: (
    args: z.infer<TSchema>,
    adapter: WorkspaceMutationAdapter,
    ctx: ToolExecutionContext
  ) => Promise<ToolExecutionResult>;
}

function defineTool<TSchema extends z.ZodObject<z.ZodRawShape>>(
  spec: WorkspaceToolSpec<TSchema>
): WorkspaceToolSpec<TSchema> {
  return spec;
}

const getTodaySummaryTool = defineTool({
  name: 'get_today_summary',
  title: 'Get Today Summary',
  description:
    'Get a full snapshot for today (or a specified YYYY-MM-DD date): tasks due today, overdue incomplete tasks, calendar events, and scheduled habits with completion status.',
  readOnly: true,
  schema: z.object({
    date: z.string().regex(DATE_RE).optional().describe('Target date in YYYY-MM-DD format. Defaults to today.'),
  }),
  async execute(args, adapter, ctx) {
    const targetDate = args.date || ctx.todayDate;
    const snap = adapter.getSnapshot();
    const pagesById = new Map(snap.pages.map((p) => [p.id, p]));

    const dueToday = snap.tasks
      .filter((t) => t.dueDate === targetDate)
      .map((t) => ({ ...t, pageName: pagesById.get(t.pageId)?.name || 'Unknown' }));

    const overdue = snap.tasks
      .filter((t) => !t.completed && t.dueDate !== null && t.dueDate < targetDate)
      .map((t) => ({ ...t, pageName: pagesById.get(t.pageId)?.name || 'Unknown' }));

    const eventsToday = snap.events
      .filter((e) => e.date === targetDate)
      .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

    const logsByHabit = new Map(
      snap.habitLogs.filter((l) => l.date === targetDate).map((l) => [l.habitId, l.completed])
    );
    const habitsToday = snap.habits
      .filter((h) => isHabitScheduledOnDateStr(h, targetDate))
      .map((h) => ({
        id: h.id,
        name: h.name,
        completed: logsByHabit.get(h.id) === true,
      }));

    const interactiveItems: InteractiveWorkspaceItem[] = [
      ...dueToday.slice(0, 8).map((t) => taskToInteractive(t, pagesById)),
      ...overdue.slice(0, 4).map((t) => taskToInteractive(t, pagesById)),
      ...eventsToday.slice(0, 4).map(eventToInteractive),
    ];

    return {
      ok: true,
      status: 'executed',
      summary: `${targetDate}: ${dueToday.length} due today, ${overdue.length} overdue, ${eventsToday.length} events, ${habitsToday.filter((h) => !h.completed).length} habits remaining`,
      data: {
        date: targetDate,
        dueToday,
        overdue,
        eventsToday,
        habitsToday,
      },
      interactiveItems,
    };
  },
});

const listPagesTool = defineTool({
  name: 'list_pages',
  title: 'List Task Pages',
  description: 'List task pages/lists in the workspace along with pending and completed task counts.',
  readOnly: true,
  schema: z.object({
    includeArchived: z.boolean().optional().describe('Whether to include archived pages. Defaults to false.'),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const pages = snap.pages
      .filter((p) => (args.includeArchived ? true : !p.archived))
      .sort((a, b) => a.order - b.order)
      .map((p) => {
        const pageTasks = snap.tasks.filter((t) => t.pageId === p.id);
        return {
          ...p,
          pendingCount: pageTasks.filter((t) => !t.completed).length,
          completedCount: pageTasks.filter((t) => t.completed).length,
        };
      });
    return {
      ok: true,
      status: 'executed',
      summary: `Listed ${pages.length} pages`,
      data: { pages },
    };
  },
});

const listTasksTool = defineTool({
  name: 'list_tasks',
  title: 'List Tasks',
  description: 'List or filter tasks by page, completion state, priority, importance, due date, or title search.',
  readOnly: true,
  schema: z.object({
    pageId: z.string().optional(),
    pageName: z.string().optional(),
    completed: z.boolean().optional(),
    priority: z.enum(['high', 'medium', 'low']).optional(),
    important: z.boolean().optional(),
    dueDate: z.string().regex(DATE_RE).optional(),
    dueBefore: z.string().regex(DATE_RE).optional(),
    search: z.string().optional(),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const pagesById = new Map(snap.pages.map((p) => [p.id, p]));
    let targetPageId = args.pageId;
    if (!targetPageId && args.pageName) {
      const resolved = resolveEntity(snap.pages, undefined, args.pageName, (p) => p.id, (p) => p.name, 'page');
      if ('error' in resolved) {
        return { ok: false, status: 'error', summary: resolved.error, error: resolved.error };
      }
      targetPageId = resolved.item.id;
    }

    const searchLower = args.search?.trim().toLowerCase();
    const tasks = snap.tasks
      .filter((t) => {
        if (targetPageId && t.pageId !== targetPageId) return false;
        if (args.completed !== undefined && t.completed !== args.completed) return false;
        if (args.priority && t.priority !== args.priority) return false;
        if (args.important !== undefined && t.important !== args.important) return false;
        if (args.dueDate && t.dueDate !== args.dueDate) return false;
        if (args.dueBefore && (!t.dueDate || t.dueDate >= args.dueBefore)) return false;
        if (searchLower && !t.title.toLowerCase().includes(searchLower)) return false;
        return true;
      })
      .map((t) => ({ ...t, pageName: pagesById.get(t.pageId)?.name || 'Unknown' }));

    return {
      ok: true,
      status: 'executed',
      summary: `Found ${tasks.length} tasks`,
      data: { tasks },
      interactiveItems: tasks.slice(0, 10).map((t) => taskToInteractive(t, pagesById)),
    };
  },
});

const createTaskTool = defineTool({
  name: 'create_task',
  title: 'Create Task',
  description: 'Create a new task in a workspace page (defaults to the first active page if omitted).',
  readOnly: false,
  schema: z.object({
    title: z.string().min(1).max(200),
    pageId: z.string().optional(),
    pageName: z.string().optional(),
    priority: z.enum(['high', 'medium', 'low']).optional(),
    important: z.boolean().optional(),
    dueDate: z.string().regex(DATE_RE).nullable().optional(),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const pageRes = resolvePageIdForCreate(snap, args.pageId, args.pageName);
    if ('error' in pageRes) {
      return { ok: false, status: 'error', summary: pageRes.error, error: pageRes.error };
    }
    const created = await adapter.createTask({
      pageId: pageRes.pageId,
      title: args.title,
      priority: args.priority,
      important: args.important,
      dueDate: args.dueDate ?? null,
    });
    const pagesById = new Map(adapter.getSnapshot().pages.map((p) => [p.id, p]));
    return {
      ok: true,
      status: 'executed',
      summary: `Created task "${created.title}"`,
      data: { task: created },
      interactiveItems: [taskToInteractive(created, pagesById)],
      mutated: true,
    };
  },
});

const updateTaskTool = defineTool({
  name: 'update_task',
  title: 'Update Task',
  description: 'Update an existing task (matched by taskId or fuzzy taskQuery) with a new title, priority, importance, due date, or completion status.',
  readOnly: false,
  schema: z.object({
    taskId: z.string().optional(),
    taskQuery: z.string().optional().describe('Task title or partial match when taskId is unknown.'),
    title: z.string().min(1).max(200).optional(),
    priority: z.enum(['high', 'medium', 'low']).optional(),
    important: z.boolean().optional(),
    dueDate: z.string().regex(DATE_RE).nullable().optional(),
    completed: z.boolean().optional(),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const resolved = resolveEntity(snap.tasks, args.taskId, args.taskQuery, (t) => t.id, (t) => t.title, 'task');
    if ('error' in resolved) {
      return {
        ok: false,
        status: 'error',
        summary: resolved.error,
        error: resolved.error,
        data: resolved.candidates ? { candidates: resolved.candidates } : undefined,
      };
    }

    const updates: Partial<Task> = {};
    if (args.title !== undefined) updates.title = args.title;
    if (args.priority !== undefined) updates.priority = args.priority;
    if (args.important !== undefined) updates.important = args.important;
    if (args.dueDate !== undefined) updates.dueDate = args.dueDate;
    if (args.completed !== undefined) updates.completed = args.completed;

    const updated = await adapter.updateTask(resolved.item.id, updates);
    const pagesById = new Map(adapter.getSnapshot().pages.map((p) => [p.id, p]));
    return {
      ok: true,
      status: 'executed',
      summary: `Updated task "${updated.title}"`,
      data: { task: updated },
      interactiveItems: [taskToInteractive(updated, pagesById)],
      mutated: true,
    };
  },
});

const toggleTaskCompletedTool = defineTool({
  name: 'toggle_task_completed',
  title: 'Toggle Task Completion',
  description: 'Mark a task completed or incomplete (matched by taskId or taskQuery).',
  readOnly: false,
  schema: z.object({
    taskId: z.string().optional(),
    taskQuery: z.string().optional(),
    completed: z.boolean().optional().describe('Explicit state; if omitted, toggles current state.'),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const resolved = resolveEntity(snap.tasks, args.taskId, args.taskQuery, (t) => t.id, (t) => t.title, 'task');
    if ('error' in resolved) {
      return {
        ok: false,
        status: 'error',
        summary: resolved.error,
        error: resolved.error,
        data: resolved.candidates ? { candidates: resolved.candidates } : undefined,
      };
    }
    const updated =
      args.completed !== undefined
        ? await adapter.updateTask(resolved.item.id, { completed: args.completed })
        : await adapter.toggleTaskCompleted(resolved.item.id);
    const pagesById = new Map(adapter.getSnapshot().pages.map((p) => [p.id, p]));
    return {
      ok: true,
      status: 'executed',
      summary: `${updated.completed ? 'Completed' : 'Reopened'} task "${updated.title}"`,
      data: { task: updated },
      interactiveItems: [taskToInteractive(updated, pagesById)],
      mutated: true,
    };
  },
});

const moveTaskToPageTool = defineTool({
  name: 'move_task_to_page',
  title: 'Move Task To Page',
  description: 'Move a task to another active page.',
  readOnly: false,
  schema: z.object({
    taskId: z.string().optional(),
    taskQuery: z.string().optional(),
    targetPageId: z.string().optional(),
    targetPageName: z.string().optional(),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const taskRes = resolveEntity(snap.tasks, args.taskId, args.taskQuery, (t) => t.id, (t) => t.title, 'task');
    if ('error' in taskRes) {
      return { ok: false, status: 'error', summary: taskRes.error, error: taskRes.error };
    }
    const pageRes = resolveEntity(
      snap.pages.filter((p) => !p.archived),
      args.targetPageId,
      args.targetPageName,
      (p) => p.id,
      (p) => p.name,
      'page'
    );
    if ('error' in pageRes) {
      return { ok: false, status: 'error', summary: pageRes.error, error: pageRes.error };
    }
    await adapter.moveTaskToPage(taskRes.item.id, pageRes.item.id);
    return {
      ok: true,
      status: 'executed',
      summary: `Moved "${taskRes.item.title}" to "${pageRes.item.name}"`,
      data: { taskId: taskRes.item.id, targetPageId: pageRes.item.id },
      mutated: true,
    };
  },
});

const deleteTaskTool = defineTool({
  name: 'delete_task',
  title: 'Delete Task',
  description: 'Delete a task permanently (with confirmation in interactive chat).',
  readOnly: false,
  schema: z.object({
    taskId: z.string().optional(),
    taskQuery: z.string().optional(),
    confirmed: z.boolean().optional(),
  }),
  async execute(args, adapter, ctx) {
    const snap = adapter.getSnapshot();
    const resolved = resolveEntity(snap.tasks, args.taskId, args.taskQuery, (t) => t.id, (t) => t.title, 'task');
    if ('error' in resolved) {
      return {
        ok: false,
        status: 'error',
        summary: resolved.error,
        error: resolved.error,
        data: resolved.candidates ? { candidates: resolved.candidates } : undefined,
      };
    }

    if (ctx.requireDeleteConfirmation && args.confirmed !== true) {
      return {
        ok: true,
        status: 'confirmation_required',
        summary: `Confirmation required to delete task "${resolved.item.title}"`,
        confirmation: {
          confirmationId: makeUuid(),
          toolName: 'delete_task',
          entityType: 'task',
          entityId: resolved.item.id,
          summary: `Delete task "${resolved.item.title}"`,
          args: { taskId: resolved.item.id, confirmed: true },
        },
      };
    }

    await adapter.deleteTask(resolved.item.id);
    return {
      ok: true,
      status: 'executed',
      summary: `Deleted task "${resolved.item.title}"`,
      data: { deletedTaskId: resolved.item.id },
      mutated: true,
    };
  },
});

const listEventsTool = defineTool({
  name: 'list_events',
  title: 'List Calendar Events',
  description: 'List calendar events for a specific date or date range.',
  readOnly: true,
  schema: z.object({
    date: z.string().regex(DATE_RE).optional(),
    startDate: z.string().regex(DATE_RE).optional(),
    endDate: z.string().regex(DATE_RE).optional(),
    search: z.string().optional(),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const q = args.search?.trim().toLowerCase();
    const events = snap.events
      .filter((e) => {
        if (args.date && e.date !== args.date) return false;
        if (args.startDate && e.date < args.startDate) return false;
        if (args.endDate && e.date > args.endDate) return false;
        if (q && !e.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || ''));

    return {
      ok: true,
      status: 'executed',
      summary: `Found ${events.length} events`,
      data: { events },
      interactiveItems: events.slice(0, 8).map(eventToInteractive),
    };
  },
});

const createEventTool = defineTool({
  name: 'create_event',
  title: 'Create Calendar Event',
  description: 'Create a calendar event on a YYYY-MM-DD date with optional HH:mm times.',
  readOnly: false,
  schema: z.object({
    title: z.string().min(1).max(200),
    date: z.string().regex(DATE_RE),
    startTime: z.string().regex(TIME_RE).nullable().optional(),
    endTime: z.string().regex(TIME_RE).nullable().optional(),
    category: z.string().optional(),
    color: z.string().optional(),
  }),
  async execute(args, adapter) {
    const created = await adapter.createEvent({
      title: args.title,
      date: args.date,
      startTime: args.startTime ?? null,
      endTime: args.endTime ?? null,
      category: args.category,
      color: args.color,
    });
    return {
      ok: true,
      status: 'executed',
      summary: `Created event "${created.title}" on ${created.date}`,
      data: { event: created },
      interactiveItems: [eventToInteractive(created)],
      mutated: true,
    };
  },
});

const updateEventTool = defineTool({
  name: 'update_event',
  title: 'Update Calendar Event',
  description: 'Update an existing calendar event by eventId or eventQuery.',
  readOnly: false,
  schema: z.object({
    eventId: z.string().optional(),
    eventQuery: z.string().optional(),
    title: z.string().min(1).max(200).optional(),
    date: z.string().regex(DATE_RE).optional(),
    startTime: z.string().regex(TIME_RE).nullable().optional(),
    endTime: z.string().regex(TIME_RE).nullable().optional(),
    category: z.string().optional(),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const resolved = resolveEntity(snap.events, args.eventId, args.eventQuery, (e) => e.id, (e) => e.title, 'event');
    if ('error' in resolved) {
      return { ok: false, status: 'error', summary: resolved.error, error: resolved.error };
    }
    const updates: Partial<Omit<CalendarEvent, 'id' | 'createdAt'>> = {};
    if (args.title !== undefined) updates.title = args.title;
    if (args.date !== undefined) updates.date = args.date;
    if (args.startTime !== undefined) updates.startTime = args.startTime;
    if (args.endTime !== undefined) updates.endTime = args.endTime;
    if (args.category !== undefined) updates.category = args.category;

    await adapter.updateEvent(resolved.item.id, updates);
    const updated = adapter.getSnapshot().events.find((e) => e.id === resolved.item.id) || { ...resolved.item, ...updates };
    return {
      ok: true,
      status: 'executed',
      summary: `Updated event "${updated.title}"`,
      data: { event: updated },
      interactiveItems: [eventToInteractive(updated)],
      mutated: true,
    };
  },
});

const deleteEventTool = defineTool({
  name: 'delete_event',
  title: 'Delete Calendar Event',
  description: 'Delete a calendar event permanently.',
  readOnly: false,
  schema: z.object({
    eventId: z.string().optional(),
    eventQuery: z.string().optional(),
    confirmed: z.boolean().optional(),
  }),
  async execute(args, adapter, ctx) {
    const snap = adapter.getSnapshot();
    const resolved = resolveEntity(snap.events, args.eventId, args.eventQuery, (e) => e.id, (e) => e.title, 'event');
    if ('error' in resolved) {
      return { ok: false, status: 'error', summary: resolved.error, error: resolved.error };
    }
    if (ctx.requireDeleteConfirmation && args.confirmed !== true) {
      return {
        ok: true,
        status: 'confirmation_required',
        summary: `Confirmation required to delete event "${resolved.item.title}"`,
        confirmation: {
          confirmationId: makeUuid(),
          toolName: 'delete_event',
          entityType: 'event',
          entityId: resolved.item.id,
          summary: `Delete event "${resolved.item.title}" (${resolved.item.date})`,
          args: { eventId: resolved.item.id, confirmed: true },
        },
      };
    }
    await adapter.deleteEvent(resolved.item.id);
    return {
      ok: true,
      status: 'executed',
      summary: `Deleted event "${resolved.item.title}"`,
      data: { deletedEventId: resolved.item.id },
      mutated: true,
    };
  },
});

const listHabitsStatusTool = defineTool({
  name: 'list_habits_status',
  title: 'List Habits Status',
  description: 'List habits and whether each scheduled habit is completed on the target date.',
  readOnly: true,
  schema: z.object({
    date: z.string().regex(DATE_RE).optional(),
  }),
  async execute(args, adapter, ctx) {
    const targetDate = args.date || ctx.todayDate;
    const snap = adapter.getSnapshot();
    const logsByHabit = new Map(
      snap.habitLogs.filter((l) => l.date === targetDate).map((l) => [l.habitId, l.completed])
    );
    const habits = snap.habits.map((h) => ({
      id: h.id,
      name: h.name,
      scheduled: isHabitScheduledOnDateStr(h, targetDate),
      completed: logsByHabit.get(h.id) === true,
    }));
    return {
      ok: true,
      status: 'executed',
      summary: `Checked ${habits.length} habits for ${targetDate}`,
      data: { date: targetDate, habits },
    };
  },
});

const toggleHabitLogTool = defineTool({
  name: 'toggle_habit_log',
  title: 'Toggle Habit Completion',
  description: 'Check or uncheck a habit for a date (defaults to today).',
  readOnly: false,
  schema: z.object({
    habitId: z.string().optional(),
    habitQuery: z.string().optional(),
    date: z.string().regex(DATE_RE).optional(),
    completed: z.boolean().optional(),
  }),
  async execute(args, adapter, ctx) {
    const targetDate = args.date || ctx.todayDate;
    const snap = adapter.getSnapshot();
    const resolved = resolveEntity(snap.habits, args.habitId, args.habitQuery, (h) => h.id, (h) => h.name, 'habit');
    if ('error' in resolved) {
      return { ok: false, status: 'error', summary: resolved.error, error: resolved.error };
    }
    const log = await adapter.toggleHabitLog(resolved.item.id, targetDate, args.completed);
    return {
      ok: true,
      status: 'executed',
      summary: `${log.completed ? 'Completed' : 'Unchecked'} habit "${resolved.item.name}" for ${targetDate}`,
      data: { habit: resolved.item, log },
      mutated: true,
    };
  },
});

const listNotesTool = defineTool({
  name: 'list_notes',
  title: 'List Notes',
  description: 'List or search workspace notes by title, content, tag, or pinned status.',
  readOnly: true,
  schema: z.object({
    search: z.string().optional(),
    tag: z.string().optional(),
    pinnedOnly: z.boolean().optional(),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const q = args.search?.trim().toLowerCase();
    const tagLower = args.tag?.trim().toLowerCase();
    const notes = snap.notes.filter((n) => {
      if (args.pinnedOnly && !n.pinned) return false;
      if (tagLower && !n.tags.some((t) => t.toLowerCase() === tagLower)) return false;
      if (q && !n.title.toLowerCase().includes(q) && !n.content.toLowerCase().includes(q)) return false;
      return true;
    });
    return {
      ok: true,
      status: 'executed',
      summary: `Found ${notes.length} notes`,
      data: { notes },
    };
  },
});

const createNoteTool = defineTool({
  name: 'create_note',
  title: 'Create Note',
  description: 'Create a new markdown note in the workspace.',
  readOnly: false,
  schema: z.object({
    title: z.string().min(1).max(200),
    content: z.string().default(''),
    tags: z.array(z.string()).optional(),
    pinned: z.boolean().optional(),
  }),
  async execute(args, adapter) {
    const note = await adapter.createNote({
      title: args.title,
      content: args.content,
      tags: args.tags,
      pinned: args.pinned,
    });
    return {
      ok: true,
      status: 'executed',
      summary: `Created note "${note.title}"`,
      data: { note },
      mutated: true,
    };
  },
});

const updateNoteTool = defineTool({
  name: 'update_note',
  title: 'Update Note',
  description: 'Update an existing note matched by noteId or noteQuery.',
  readOnly: false,
  schema: z.object({
    noteId: z.string().optional(),
    noteQuery: z.string().optional(),
    title: z.string().min(1).max(200).optional(),
    content: z.string().optional(),
    tags: z.array(z.string()).optional(),
    pinned: z.boolean().optional(),
  }),
  async execute(args, adapter) {
    const snap = adapter.getSnapshot();
    const resolved = resolveEntity(snap.notes, args.noteId, args.noteQuery, (n) => n.id, (n) => n.title, 'note');
    if ('error' in resolved) {
      return { ok: false, status: 'error', summary: resolved.error, error: resolved.error };
    }
    const updates: Partial<Note> = {};
    if (args.title !== undefined) updates.title = args.title;
    if (args.content !== undefined) updates.content = args.content;
    if (args.tags !== undefined) updates.tags = args.tags;
    if (args.pinned !== undefined) updates.pinned = args.pinned;
    const updated = await adapter.updateNote(resolved.item.id, updates);
    return {
      ok: true,
      status: 'executed',
      summary: `Updated note "${updated.title}"`,
      data: { note: updated },
      mutated: true,
    };
  },
});

const deleteNoteTool = defineTool({
  name: 'delete_note',
  title: 'Delete Note',
  description: 'Delete a note permanently.',
  readOnly: false,
  schema: z.object({
    noteId: z.string().optional(),
    noteQuery: z.string().optional(),
    confirmed: z.boolean().optional(),
  }),
  async execute(args, adapter, ctx) {
    const snap = adapter.getSnapshot();
    const resolved = resolveEntity(snap.notes, args.noteId, args.noteQuery, (n) => n.id, (n) => n.title, 'note');
    if ('error' in resolved) {
      return { ok: false, status: 'error', summary: resolved.error, error: resolved.error };
    }
    if (ctx.requireDeleteConfirmation && args.confirmed !== true) {
      return {
        ok: true,
        status: 'confirmation_required',
        summary: `Confirmation required to delete note "${resolved.item.title}"`,
        confirmation: {
          confirmationId: makeUuid(),
          toolName: 'delete_note',
          entityType: 'note',
          entityId: resolved.item.id,
          summary: `Delete note "${resolved.item.title}"`,
          args: { noteId: resolved.item.id, confirmed: true },
        },
      };
    }
    await adapter.deleteNote(resolved.item.id);
    return {
      ok: true,
      status: 'executed',
      summary: `Deleted note "${resolved.item.title}"`,
      data: { deletedNoteId: resolved.item.id },
      mutated: true,
    };
  },
});

const searchWorkspaceTool = defineTool({
  name: 'search_workspace',
  title: 'Search Workspace',
  description: 'Search across tasks, pages, calendar events, habits, and notes for a keyword.',
  readOnly: true,
  schema: z.object({
    query: z.string().min(1),
  }),
  async execute(args, adapter) {
    const q = args.query.trim().toLowerCase();
    const snap = adapter.getSnapshot();
    const pagesById = new Map(snap.pages.map((p) => [p.id, p]));
    const tasks = snap.tasks.filter((t) => t.title.toLowerCase().includes(q));
    const events = snap.events.filter((e) => e.title.toLowerCase().includes(q));
    const habits = snap.habits.filter((h) => h.name.toLowerCase().includes(q));
    const notes = snap.notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
    return {
      ok: true,
      status: 'executed',
      summary: `Search "${args.query}": ${tasks.length} tasks, ${events.length} events, ${habits.length} habits, ${notes.length} notes`,
      data: { tasks, events, habits, notes },
      interactiveItems: [
        ...tasks.slice(0, 6).map((t) => taskToInteractive(t, pagesById)),
        ...events.slice(0, 4).map(eventToInteractive),
      ],
    };
  },
});

export const WORKSPACE_TOOLS = [
  getTodaySummaryTool,
  listPagesTool,
  listTasksTool,
  createTaskTool,
  updateTaskTool,
  toggleTaskCompletedTool,
  moveTaskToPageTool,
  deleteTaskTool,
  listEventsTool,
  createEventTool,
  updateEventTool,
  deleteEventTool,
  listHabitsStatusTool,
  toggleHabitLogTool,
  listNotesTool,
  createNoteTool,
  updateNoteTool,
  deleteNoteTool,
  searchWorkspaceTool,
] as const;

const TOOL_MAP = new Map<string, WorkspaceToolSpec<z.ZodObject<z.ZodRawShape>>>(
  WORKSPACE_TOOLS.map((tool) => [tool.name, tool as unknown as WorkspaceToolSpec<z.ZodObject<z.ZodRawShape>>])
);

export function getOpenAIToolDefinitions() {
  return WORKSPACE_TOOLS.map((tool) => {
    const jsonSchema = z.toJSONSchema(tool.schema) as Record<string, unknown>;
    delete jsonSchema.$schema;
    return {
      type: 'function' as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: jsonSchema,
      },
    };
  });
}

export async function executeWorkspaceTool(
  toolName: string,
  rawArgs: unknown,
  adapter: WorkspaceMutationAdapter,
  ctx: ToolExecutionContext
): Promise<ToolExecutionResult> {
  const tool = TOOL_MAP.get(toolName);
  if (!tool) {
    return {
      ok: false,
      status: 'error',
      summary: `Unknown tool "${toolName}"`,
      error: `Unknown tool "${toolName}".`,
    };
  }

  const parsed = tool.schema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');
    return {
      ok: false,
      status: 'error',
      summary: `Invalid arguments for ${toolName}`,
      error: msg,
    };
  }

  try {
    return await tool.execute(parsed.data, adapter, ctx);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      status: 'error',
      summary: `Tool ${toolName} failed: ${message}`,
      error: message,
    };
  }
}

/**
 * In-memory / callback-persisted WorkspaceMutationAdapter.
 * Shared by unit tests and the local companion JSON snapshot store.
 */
export function createMemoryWorkspaceAdapter(
  initialSnapshot: WorkspaceSnapshotData,
  onCommit?: (next: WorkspaceSnapshotData) => void | Promise<void>
): WorkspaceMutationAdapter {
  let state: WorkspaceSnapshotData = structuredClone(initialSnapshot);

  const commit = async () => {
    state = { ...state, updatedAt: nowIso() };
    if (onCommit) {
      await onCommit(structuredClone(state));
    }
  };

  return {
    getSnapshot() {
      return state;
    },
    async createTask(input) {
      const pageTasks = state.tasks.filter((t) => t.pageId === input.pageId);
      const maxOrder = pageTasks.reduce((max, t) => Math.max(max, t.order), -1);
      const now = nowIso();
      const task: Task = {
        id: makeUuid(),
        pageId: input.pageId,
        title: input.title.trim().slice(0, 200),
        priority: input.priority || 'medium',
        important: Boolean(input.important),
        completed: false,
        completedAt: null,
        dueDate: input.dueDate ?? null,
        order: maxOrder + 1,
        createdAt: now,
        updatedAt: now,
      };
      state = { ...state, tasks: [...state.tasks, task] };
      await commit();
      return task;
    },
    async updateTask(id, updates) {
      const existing = state.tasks.find((t) => t.id === id);
      if (!existing) throw new Error('Task not found');
      const now = nowIso();
      const completedAt =
        updates.completed !== undefined ? (updates.completed ? now : null) : existing.completedAt;
      const next: Task = { ...existing, ...updates, completedAt, updatedAt: now };
      state = { ...state, tasks: state.tasks.map((t) => (t.id === id ? next : t)) };
      await commit();
      return next;
    },
    async toggleTaskCompleted(id) {
      const existing = state.tasks.find((t) => t.id === id);
      if (!existing) throw new Error('Task not found');
      return this.updateTask(id, { completed: !existing.completed });
    },
    async deleteTask(id) {
      state = { ...state, tasks: state.tasks.filter((t) => t.id !== id) };
      await commit();
    },
    async moveTaskToPage(taskId, targetPageId) {
      const targetTasks = state.tasks.filter((t) => t.pageId === targetPageId);
      const maxOrder = targetTasks.reduce((max, t) => Math.max(max, t.order), -1);
      await this.updateTask(taskId, { pageId: targetPageId, order: maxOrder + 1 });
    },
    async createEvent(input) {
      const now = nowIso();
      const event: CalendarEvent = {
        id: makeUuid(),
        title: input.title.trim(),
        date: input.date,
        startTime: input.startTime ?? null,
        endTime: input.endTime ?? null,
        color: input.color || '#F97316',
        category: input.category || 'Personal',
        createdAt: now,
        updatedAt: now,
      };
      state = { ...state, events: [...state.events, event] };
      await commit();
      return event;
    },
    async updateEvent(id, updates) {
      const existing = state.events.find((e) => e.id === id);
      if (!existing) throw new Error('Event not found');
      const next: CalendarEvent = { ...existing, ...updates, updatedAt: nowIso() };
      state = { ...state, events: state.events.map((e) => (e.id === id ? next : e)) };
      await commit();
    },
    async deleteEvent(id) {
      state = { ...state, events: state.events.filter((e) => e.id !== id) };
      await commit();
    },
    async toggleHabitLog(habitId, date, completed) {
      const id = `${habitId}_${date}`;
      const existing = state.habitLogs.find((l) => l.id === id);
      const nextCompleted = completed !== undefined ? completed : !(existing?.completed ?? false);
      const nextLog: HabitLog = { id, habitId, date, completed: nextCompleted, updatedAt: nowIso() };
      const filtered = state.habitLogs.filter((l) => l.id !== id);
      state = { ...state, habitLogs: [...filtered, nextLog] };
      await commit();
      return nextLog;
    },
    async createNote(input) {
      const now = nowIso();
      const note: Note = {
        id: makeUuid(),
        title: input.title.trim(),
        content: input.content ?? '',
        tags: input.tags ?? [],
        pinned: Boolean(input.pinned),
        pinnedOrder: 0,
        createdAt: now,
        updatedAt: now,
      };
      state = { ...state, notes: [note, ...state.notes] };
      await commit();
      return note;
    },
    async updateNote(id, updates) {
      const existing = state.notes.find((n) => n.id === id);
      if (!existing) throw new Error('Note not found');
      const next: Note = { ...existing, ...updates, updatedAt: nowIso() };
      state = { ...state, notes: state.notes.map((n) => (n.id === id ? next : n)) };
      await commit();
      return next;
    },
    async deleteNote(id) {
      state = { ...state, notes: state.notes.filter((n) => n.id !== id) };
      await commit();
    },
  };
}
