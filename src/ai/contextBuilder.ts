import type { WorkspaceSnapshotData } from './types';
import { isHabitScheduledOnDateStr } from '../utils/habitCalculations';

/**
 * Builds a compact, high-signal system prompt so models know today's date,
 * page names, and workspace counts without dumping the entire database.
 */
export function buildWorkspaceSystemPrompt(
  snapshot: WorkspaceSnapshotData,
  todayDate: string
): string {
  const activePages = snapshot.pages
    .filter((p) => !p.archived)
    .sort((a, b) => a.order - b.order)
    .map((p) => p.name);

  const dueTodayCount = snapshot.tasks.filter((t) => t.dueDate === todayDate && !t.completed).length;
  const overdueCount = snapshot.tasks.filter(
    (t) => !t.completed && t.dueDate !== null && t.dueDate < todayDate
  ).length;
  const eventsTodayCount = snapshot.events.filter((e) => e.date === todayDate).length;
  const scheduledHabitsCount = snapshot.habits.filter((h) => isHabitScheduledOnDateStr(h, todayDate)).length;

  return [
    'You are the built-in AI assistant for "My Workspace" (tasks, pages, calendar events, habits, and notes).',
    `Today is ${todayDate}.`,
    `Active task pages: ${activePages.length > 0 ? activePages.join(', ') : 'None'}.`,
    `Quick counts: ${dueTodayCount} incomplete tasks due today, ${overdueCount} overdue tasks, ${eventsTodayCount} calendar events today, ${scheduledHabitsCount} habits scheduled today, ${snapshot.notes.length} notes total.`,
    '',
    'Rules:',
    '1. Always call workspace tools to inspect or modify data. Never guess or fabricate tasks, events, habits, or IDs.',
    '2. For "what are my tasks today" or daily planning questions, call get_today_summary first.',
    '3. When updating or deleting an item by name, pass taskQuery / eventQuery / noteQuery / habitQuery directly; if candidates are returned, ask the user which one.',
    '4. When a delete tool returns status "confirmation_required", tell the user you queued the confirmation card and do not claim it is deleted yet.',
    '5. Keep answers concise, accurate, and grounded strictly in tool outputs.',
  ].join('\n');
}
