import React, { Suspense, useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatLocalDate } from '../../db/indexedDB';
import { calculateCurrentStreak } from '../../utils/habitCalculations';
import { Habit } from '../../types';
import { IconRenderer } from '../common/IconRegistry';

const HabitModal = React.lazy(() =>
  import('../habits/HabitModal').then(m => ({ default: m.HabitModal }))
);
import { 
  Square, 
  Plus, 
  ArrowRight, 
  Check,
  CheckCircle2,
  Flame,
  Moon,
  Clock,
  ChevronDown,
  ChevronRight
} from 'lucide-react';

export const DashboardModule: React.FC = () => {
  const { 
    pages, 
    tasks, 
    habits, 
    habitLogs, 
    events,
    journalEntries,
    toggleTaskCompleted, 
    toggleHabitLog, 
    navigateToTask, 
    createTask,
    createOrGetJournalEntry,
    saveJournalEntry
  } = useWorkspace();
  const navigate = useNavigate();

  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');
  const [inlineTaskPageId, setInlineTaskPageId] = useState('');
  const [showInlineAdd, setShowInlineAdd] = useState(false);

  const todayStr = useMemo(() => formatLocalDate(new Date()), []);
  const now = useMemo(() => new Date(), [todayStr]);
  const hour = now.getHours();

  const [isReviewExpanded, setIsReviewExpanded] = useState(() => hour >= 18);
  const [isUpcomingOpen, setIsUpcomingOpen] = useState(false);
  const [isPagesOpen, setIsPagesOpen] = useState(false);

  const todaysJournalEntry = useMemo(
    () => journalEntries.find(e => e.date === todayStr) ?? null,
    [journalEntries, todayStr]
  );
  const [reviewDraft, setReviewDraft] = useState(() => todaysJournalEntry?.body ?? '');
  const [reviewSaving, setReviewSaving] = useState(false);
  const reviewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setReviewDraft(todaysJournalEntry?.body ?? '');
  }, [todaysJournalEntry?.body]);

  const persistEveningReview = async (bodyText: string) => {
    setReviewSaving(true);
    try {
      const base = todaysJournalEntry ?? (await createOrGetJournalEntry(todayStr));
      if (base.body !== bodyText) {
        await saveJournalEntry({
          ...base,
          body: bodyText,
          updatedAt: new Date().toISOString(),
        });
      }
    } finally {
      setReviewSaving(false);
    }
  };

  const handleReviewChange = (value: string) => {
    setReviewDraft(value);
    if (reviewTimerRef.current) {
      window.clearTimeout(reviewTimerRef.current);
    }
    reviewTimerRef.current = window.setTimeout(() => {
      void persistEveningReview(value);
    }, 500);
  };

  const handleReviewBlur = () => {
    if (reviewTimerRef.current) {
      window.clearTimeout(reviewTimerRef.current);
      reviewTimerRef.current = null;
    }
    void persistEveningReview(reviewDraft);
  };

  const activePages = useMemo(() => pages.filter(p => !p.archived), [pages]);
  const pagesMap = useMemo(() => new Map(pages.map(p => [p.id, p])), [pages]);

  // Fast set of completed habit keys: `${habitId}_${date}`
  const completedHabitLogKeys = useMemo(() => {
    const set = new Set<string>();
    for (const l of habitLogs) {
      if (l.completed) {
        set.add(`${l.habitId}_${l.date}`);
      }
    }
    return set;
  }, [habitLogs]);

  const formattedHeaderDate = useMemo(
    () =>
      now.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }),
    [now]
  );

  // Day of week (1 = Mon, ..., 7 = Sun)
  const currentDayOfWeek = (now.getDay() + 6) % 7 + 1;

  // 1. Tasks Card: Tasks due today & Overdue
  const { tasksDueToday, tasksDueTodayCompleted, overdueTasks, tasksDueTodayPercent } = useMemo(() => {
    const due = tasks.filter(t => t.dueDate === todayStr);
    const comp = due.filter(t => t.completed).length;
    const od = tasks.filter(t => !t.completed && t.dueDate && t.dueDate < todayStr);
    const pct = due.length > 0 ? Math.round((comp / due.length) * 100) : 0;
    return {
      tasksDueToday: due,
      tasksDueTodayCompleted: comp,
      overdueTasks: od,
      tasksDueTodayPercent: pct,
    };
  }, [tasks, todayStr]);

  // 2. Habits Card: Habits scheduled today
  const isHabitScheduledForDate = (habit: Habit, _dateStr: string, dayOfWeek: number) => {
    if (habit.schedule.type === 'daily') return true;
    if (habit.schedule.type === 'weekdays') {
      return habit.schedule.days.includes(dayOfWeek);
    }
    return false;
  };

  const { habitsScheduledToday, habitsCompletedToday, habitsTodayPercent } = useMemo(() => {
    const scheduled = habits.filter(h => isHabitScheduledForDate(h, todayStr, currentDayOfWeek));
    const completed = scheduled.filter(h => completedHabitLogKeys.has(`${h.id}_${todayStr}`)).length;
    const pct = scheduled.length > 0 ? Math.round((completed / scheduled.length) * 100) : 0;
    return {
      habitsScheduledToday: scheduled,
      habitsCompletedToday: completed,
      habitsTodayPercent: pct,
    };
  }, [habits, todayStr, currentDayOfWeek, completedHabitLogKeys]);

  // 3. Events Card: Count of events today
  const eventsToday = useMemo(() => events.filter(e => e.date === todayStr), [events, todayStr]);

  // 4. Pages Card: Non-archived pages
  const activePagesCount = activePages.length;

  // 5. Priorities: up to 3 pending tasks due today or overdue, ordered by priority then dueDate
  const todaysTasksCandidates = useMemo(() => {
    const priorityWeight: Record<string, number> = { high: 3, medium: 2, low: 1 };

    return tasks
      .filter(t => {
        if (t.completed) return false;
        return !!t.dueDate && t.dueDate <= todayStr;
      })
      .sort((a, b) => {
        const pDiff = (priorityWeight[b.priority] ?? 0) - (priorityWeight[a.priority] ?? 0);
        if (pDiff !== 0) return pDiff;

        const aDate = a.dueDate ?? '';
        const bDate = b.dueDate ?? '';
        if (aDate !== bDate) return aDate.localeCompare(bDate);

        return a.order - b.order;
      });
  }, [tasks, todayStr]);

  const top3TodaysTasks = todaysTasksCandidates.slice(0, 3);

  // 6. Upcoming (Next 7 days)
  const next7DaysItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      date: string;
      time?: string | null;
      type: 'task' | 'event';
      color?: string;
      pageId?: string;
    }> = [];

    const start = new Date(now);
    const end = new Date(now);
    end.setDate(end.getDate() + 7);
    const endStr = formatLocalDate(end);

    tasks.forEach(t => {
      if (!t.completed && t.dueDate && t.dueDate >= todayStr && t.dueDate <= endStr) {
        const page = pagesMap.get(t.pageId);
        items.push({
          id: t.id,
          title: t.title,
          date: t.dueDate,
          type: 'task',
          color: page?.color || '#4285F4',
          pageId: t.pageId,
        });
      }
    });

    events.forEach(e => {
      if (e.date >= todayStr && e.date <= endStr) {
        items.push({
          id: e.id,
          title: e.title,
          date: e.date,
          time: e.startTime ? `${e.startTime}${e.endTime ? ` - ${e.endTime}` : ''}` : null,
          type: 'event',
          color: e.color,
        });
      }
    });

    return items.sort((a, b) => a.date.localeCompare(b.date));
  }, [events, now, pagesMap, tasks, todayStr]);

  // 7. Weekly Progress
  const weekProgressData = useMemo(() => {
    const monday = new Date(now);
    const day = (now.getDay() + 6) % 7;
    monday.setDate(now.getDate() - day);

    const weekDates: Array<{ dateStr: string; dayOfWeek: number }> = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      weekDates.push({
        dateStr: formatLocalDate(d),
        dayOfWeek: i + 1,
      });
    }

    const weekDateSet = new Set(weekDates.map(w => w.dateStr));

    const weekTasks = tasks.filter(t => t.dueDate && weekDateSet.has(t.dueDate));
    const tasksDueThisWeek = weekTasks.length;
    const tasksCompletedThisWeek = weekTasks.filter(t => t.completed).length;

    let habitOccurrencesThisWeek = 0;
    let habitCompletionsThisWeek = 0;

    habits.forEach(h => {
      weekDates.forEach(({ dateStr, dayOfWeek }) => {
        if (isHabitScheduledForDate(h, dateStr, dayOfWeek)) {
          habitOccurrencesThisWeek++;
          if (completedHabitLogKeys.has(`${h.id}_${dateStr}`)) {
            habitCompletionsThisWeek++;
          }
        }
      });
    });

    const eventsThisWeek = events.filter(e => weekDateSet.has(e.date)).length;

    const numerator = tasksCompletedThisWeek + habitCompletionsThisWeek;
    const denominator = tasksDueThisWeek + habitOccurrencesThisWeek;
    const overallPercent = denominator > 0 ? Math.round((numerator / denominator) * 100) : 0;

    return {
      overallPercent,
      tasksDueThisWeek,
      tasksCompletedThisWeek,
      habitOccurrencesThisWeek,
      habitCompletionsThisWeek,
      eventsThisWeek,
    };
  }, [completedHabitLogKeys, events, habits, now, tasks]);

  // Handle inline quick add task
  const handleInlineAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineTaskTitle.trim()) return;
    const targetPageId = inlineTaskPageId || activePages[0]?.id;
    if (!targetPageId) return;

    await createTask({
      pageId: targetPageId,
      title: inlineTaskTitle.trim(),
      dueDate: todayStr,
      priority: 'high',
    });

    setInlineTaskTitle('');
    setShowInlineAdd(false);
  };

  return (
    <div className="relative p-6 md:p-8 lg:p-10 max-w-5xl mx-auto flex flex-col gap-8">
      {/* 1. Editorial Masthead: Eyebrow, Date, Inline KPI Metrics + Quick add */}
      <header className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-border">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-sm uppercase tracking-widest text-primary">
              Daily Overview
            </span>
            <h1 className="text-[30px] leading-[36px] sm:text-display-lg text-txt-primary tracking-tight tabular-nums text-balance">
              {formattedHeaderDate}
            </h1>
          </div>

          <div className="flex flex-wrap items-baseline gap-8">
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-primary">
                {todaysTasksCandidates.length}
              </span>
              <span className="metric-secondary text-txt-secondary">
                {todaysTasksCandidates.length === 1 ? 'priority' : 'priorities'}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-emerald dark:text-emerald-400">
                {habitsCompletedToday}/{habitsScheduledToday.length}
              </span>
              <span className="metric-secondary text-txt-secondary">habits</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-violet dark:text-violet-400">
                {eventsToday.length}
              </span>
              <span className="metric-secondary text-txt-secondary">
                {eventsToday.length === 1 ? 'event' : 'events'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowInlineAdd(!showInlineAdd)}
          className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full text-label-lg transition-colors cursor-pointer ${
            showInlineAdd
              ? 'bg-bg-subtle text-txt-primary border border-border-interactive'
              : 'bg-primary hover:bg-primary-hover text-white shadow-sm'
          }`}
          aria-label={showInlineAdd ? 'Close quick add' : 'Quick add task'}
        >
          <Plus className={`w-4 h-4 transition-transform ${showInlineAdd ? 'rotate-45' : ''}`} />
          <span>{showInlineAdd ? 'Close' : 'Quick add'}</span>
        </button>
      </header>

      {/* Inline Quick Add Form */}
      {showInlineAdd && (
        <form onSubmit={handleInlineAddTask} className="stitch-card p-5 space-y-3 border-border-interactive">
          <input
            type="text"
            autoFocus
            placeholder="Task title..."
            value={inlineTaskTitle}
            onChange={e => setInlineTaskTitle(e.target.value)}
            className="w-full h-10 px-3.5 text-body-md bg-bg-subtle border border-border-interactive rounded-xl text-txt-primary placeholder:text-txt-muted outline-hidden focus:border-border-focus transition-all"
          />
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <select
              value={inlineTaskPageId || activePages[0]?.id || ''}
              onChange={e => setInlineTaskPageId(e.target.value)}
              className="h-10 px-3 text-body-sm font-medium bg-bg-subtle border border-border-interactive rounded-xl text-txt-primary outline-hidden cursor-pointer focus:border-border-focus"
            >
              {activePages.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowInlineAdd(false)}
                className="h-10 px-4 text-label-lg text-txt-secondary hover:text-txt-primary hover:bg-bg-hover bg-bg-card border border-border-interactive/60 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!inlineTaskTitle.trim()}
                className="h-10 px-4 text-label-lg text-white bg-primary rounded-xl hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                Save Task
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 2. Airy Editorial Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Priorities Card (7 Columns) */}
        <section className="lg:col-span-7 stitch-card p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="w-8 h-8 rounded-full bg-primary-light text-primary flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <h2 className="text-title-lg text-txt-primary tracking-tight">Priorities</h2>
              <span className="text-label-md bg-stitch-amber-bg dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-stitch-amber/30 px-2.5 py-0.5 rounded-full tabular-nums">
                {todaysTasksCandidates.length} pending
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/tasks')}
              className="inline-flex items-center gap-1 text-label-lg text-primary hover:text-primary-hover cursor-pointer transition-colors shrink-0"
            >
              <span>All tasks</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-center">
            {top3TodaysTasks.length === 0 ? (
              <div className="py-6 flex flex-col items-start gap-2">
                <p className="text-body-md text-txt-secondary">
                  No pending tasks due today or overdue.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {top3TodaysTasks.map(task => {
                  const isOverdue = !!task.dueDate && task.dueDate < todayStr;
                  const page = pagesMap.get(task.pageId);

                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between p-3.5 rounded-xl bg-bg-subtle/50 hover:bg-bg-subtle border border-border-subtle hover:border-border-interactive transition-colors duration-150 group"
                    >
                      <div className="flex items-center gap-3 overflow-hidden flex-1">
                        <button
                          type="button"
                          onClick={() => toggleTaskCompleted(task.id)}
                          className="w-5 h-5 rounded-[6px] flex items-center justify-center border-2 border-border-interactive hover:border-primary bg-bg-card text-txt-muted hover:text-primary transition-colors flex-shrink-0 cursor-pointer"
                          aria-label={`Mark task ${task.title} as completed`}
                        >
                          <Square className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateToTask(task.pageId, task.id)}
                          className="text-body-md font-semibold text-txt-primary break-words line-clamp-2 text-left transition-colors cursor-pointer leading-snug"
                          title={task.title}
                        >
                          {task.title}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        {isOverdue && (
                          <span className="text-label-md font-semibold px-2 py-0.5 rounded-md bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800">
                            Overdue
                          </span>
                        )}
                        {task.priority === 'high' && (
                          <span className="text-label-md font-semibold px-2 py-0.5 rounded-md bg-bg-card text-txt-primary border border-border">
                            High
                          </span>
                        )}
                        {task.priority === 'medium' && (
                          <span className="text-label-md px-2 py-0.5 rounded-md bg-bg-card text-txt-secondary border border-border">
                            Medium
                          </span>
                        )}
                        {page && (
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-1 ring-border"
                            style={{ backgroundColor: page.color }}
                            title={page.name}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Habits Card (5 Columns) */}
        <section className="lg:col-span-5 stitch-card p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-stitch-emerald-bg dark:bg-emerald-950/50 text-stitch-emerald dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4" />
              </span>
              <h2 className="text-title-lg text-txt-primary tracking-tight">Habits</h2>
              {habitsScheduledToday.length > 0 && (
                <span className="text-label-md px-2 py-0.5 rounded-full bg-stitch-emerald-bg dark:bg-emerald-950/50 text-stitch-emerald dark:text-emerald-400 border border-stitch-emerald/25 tabular-nums">
                  {habitsCompletedToday}/{habitsScheduledToday.length}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsHabitModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-stitch-emerald-bg dark:bg-emerald-950/50 border border-stitch-emerald/25 text-stitch-emerald dark:text-emerald-400 hover:opacity-90 transition-colors cursor-pointer text-label-lg shrink-0"
              aria-label="New Habit"
            >
              <Plus className="w-4 h-4" />
              <span>New Habit</span>
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-center">
            {habitsScheduledToday.length === 0 ? (
              <div className="py-6 flex flex-col items-start gap-2">
                <p className="text-body-md text-txt-secondary">
                  No habits scheduled today
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="w-full bg-bg-subtle h-2 rounded-full overflow-hidden border border-border-subtle">
                  <div
                    className="bg-stitch-emerald dark:bg-emerald-400 h-full rounded-full transition-all duration-300"
                    style={{ width: `${habitsTodayPercent}%` }}
                  />
                </div>
                <div className="space-y-2.5">
                  {habitsScheduledToday.map(habit => {
                    const isChecked = completedHabitLogKeys.has(`${habit.id}_${todayStr}`);
                    const streak = calculateCurrentStreak(habit, habitLogs, now);

                    return (
                      <div
                        key={habit.id}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-bg-subtle/50 hover:bg-bg-subtle border border-border-subtle hover:border-border-interactive transition-colors duration-150"
                      >
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleHabitLog(habit.id, todayStr)}
                            className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors cursor-pointer border-2 ${
                              isChecked
                                ? 'bg-stitch-emerald border-stitch-emerald text-white'
                                : 'border-border-interactive bg-bg-card hover:border-stitch-emerald text-transparent'
                            }`}
                            aria-label={isChecked ? `Mark ${habit.name} incomplete` : `Mark ${habit.name} complete`}
                          >
                            <Check className="w-4 h-4 stroke-[3]" />
                          </button>
                          <span className={`text-body-md font-semibold ${isChecked ? 'text-txt-muted line-through' : 'text-txt-primary'}`}>
                            {habit.name}
                          </span>
                        </div>

                        <span className="text-label-md text-txt-secondary tabular-nums">
                          {streak} {streak === 1 ? 'day' : 'days'} streak
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Evening Review Card (Full 12 Columns) */}
        <section className="lg:col-span-12 stitch-card p-6 sm:p-8 flex flex-col gap-5">
          <button
            type="button"
            onClick={() => setIsReviewExpanded(prev => !prev)}
            className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
            aria-expanded={isReviewExpanded}
          >
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-stitch-violet-bg dark:bg-violet-950/50 text-stitch-violet dark:text-violet-400 flex items-center justify-center shrink-0">
                <Moon className="w-4 h-4" />
              </span>
              <h2 className="text-title-lg text-txt-primary tracking-tight">Evening review</h2>
              {isReviewExpanded ? (
                <ChevronDown className="w-4 h-4 text-txt-muted" />
              ) : (
                <ChevronRight className="w-4 h-4 text-txt-muted" />
              )}
            </div>
            <span className="text-body-sm bg-stitch-violet-bg dark:bg-violet-950/50 text-primary border border-stitch-violet/25 px-3 py-0.5 rounded-full tabular-nums shrink-0">
              {reviewSaving ? 'Saving...' : hour < 18 && !isReviewExpanded ? 'Opens at 18:00' : todayStr}
            </span>
          </button>

          {isReviewExpanded && (
            <textarea
              value={reviewDraft}
              onChange={e => handleReviewChange(e.target.value)}
              onBlur={handleReviewBlur}
              rows={3}
              placeholder="How did today go? Write a quick reflection..."
              className="w-full p-4 rounded-xl bg-bg-subtle border border-border text-body-md text-txt-primary placeholder:text-txt-muted outline-hidden focus:border-border-focus focus:ring-2 focus:ring-primary/20 transition-colors resize-y"
              aria-label="Evening review journal entry"
            />
          )}
        </section>

        {/* Secondary Collapsible Sections: Upcoming events & Pages */}
        <section className="lg:col-span-6 stitch-card p-5 sm:p-6">
          <button
            type="button"
            onClick={() => setIsUpcomingOpen(prev => !prev)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
            aria-expanded={isUpcomingOpen}
          >
            <div className="flex items-center gap-2">
              {isUpcomingOpen ? (
                <ChevronDown className="w-4 h-4 text-txt-secondary" />
              ) : (
                <ChevronRight className="w-4 h-4 text-txt-secondary" />
              )}
              <span className="text-title-md text-txt-primary">Upcoming events</span>
            </div>
            <span className="text-label-md text-txt-muted tabular-nums">
              {next7DaysItems.length}
            </span>
          </button>

          {isUpcomingOpen && (
            <div className="mt-4 space-y-2">
              {next7DaysItems.length === 0 ? (
                <p className="text-body-sm text-txt-secondary">
                  No upcoming events or tasks in the next 7 days.
                </p>
              ) : (
                next7DaysItems.slice(0, 5).map(item => (
                  <div
                    key={`${item.type}-${item.id}`}
                    onClick={() => {
                      if (item.type === 'task' && item.pageId) {
                        navigateToTask(item.pageId, item.id);
                      } else {
                        navigate('/calendar');
                      }
                    }}
                    className="flex items-center justify-between p-3 rounded-xl bg-bg-subtle/60 hover:bg-bg-subtle border border-border cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <span className="text-label-md text-txt-muted tabular-nums flex-shrink-0">
                        {item.date}
                      </span>
                      <span className="text-body-md font-medium text-txt-primary truncate">
                        {item.title}
                      </span>
                    </div>
                    {item.time && (
                      <span className="text-label-md text-txt-secondary tabular-nums flex items-center gap-1 ml-2 flex-shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{item.time}</span>
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 stitch-card p-5 sm:p-6">
          <button
            type="button"
            onClick={() => setIsPagesOpen(prev => !prev)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
            aria-expanded={isPagesOpen}
          >
            <div className="flex items-center gap-2">
              {isPagesOpen ? (
                <ChevronDown className="w-4 h-4 text-txt-secondary" />
              ) : (
                <ChevronRight className="w-4 h-4 text-txt-secondary" />
              )}
              <span className="text-title-md text-txt-primary">Pages</span>
            </div>
            <span className="text-label-md text-txt-muted tabular-nums">
              {activePagesCount}
            </span>
          </button>

          {isPagesOpen && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activePages.length === 0 ? (
                <p className="text-body-sm text-txt-secondary">No active pages.</p>
              ) : (
                activePages.map(page => {
                  const pendingCount = tasks.filter(t => t.pageId === page.id && !t.completed).length;
                  return (
                    <button
                      type="button"
                      key={page.id}
                      onClick={() => navigate(`/pages/${page.id}`)}
                      className="flex items-center justify-between p-3 rounded-xl bg-bg-subtle/60 hover:bg-bg-subtle border border-border text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <IconRenderer name={page.icon} className="w-4 h-4 text-txt-secondary shrink-0" />
                        <span className="text-body-md font-medium text-txt-primary truncate">{page.name}</span>
                      </div>
                      <span className="text-label-md text-txt-muted tabular-nums shrink-0 ml-2">
                        {pendingCount} open
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </section>
      </div>

      {/* Modals */}
      {isHabitModalOpen && (
        <Suspense fallback={null}>
          <HabitModal
            isOpen={isHabitModalOpen}
            onClose={() => setIsHabitModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
