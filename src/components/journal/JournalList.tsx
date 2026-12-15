import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import { JournalMood } from '../../types';
import { formatLocalDate } from '../../db/indexedDB';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  ChevronDown,
  Calendar,
  BookOpen,
  Frown,
  Meh,
  Smile,
  Laugh,
  Trash2,
  Edit2,
  Settings,
} from 'lucide-react';
import { motion } from 'framer-motion';

const MOOD_ICONS: Record<JournalMood, React.ComponentType<{ className?: string }>> = {
  terrible: Frown,
  bad: Frown,
  neutral: Meh,
  good: Smile,
  great: Laugh,
};

const MOOD_LABELS: Record<JournalMood, string> = {
  terrible: 'Terrible',
  bad: 'Low',
  neutral: 'Neutral',
  good: 'Good',
  great: 'Great',
};

const MOOD_STYLES: Record<JournalMood, { icon: string; badge: string; hoverBorder: string }> = {
  terrible: {
    icon: 'bg-red-500/10 text-red-600 dark:text-red-400',
    badge: 'bg-red-500/10 text-red-600 dark:text-red-400',
    hoverBorder: 'hover:border-red-500/50',
  },
  bad: {
    icon: 'bg-stitch-rose-bg dark:bg-rose-500/15 text-stitch-rose dark:text-rose-400',
    badge: 'bg-stitch-rose-bg dark:bg-rose-500/15 text-stitch-rose dark:text-rose-400',
    hoverBorder: 'hover:border-stitch-rose/50',
  },
  neutral: {
    icon: 'bg-stitch-amber-bg dark:bg-amber-500/15 text-stitch-amber dark:text-amber-400',
    badge: 'bg-stitch-amber-bg dark:bg-amber-500/15 text-stitch-amber dark:text-amber-400',
    hoverBorder: 'hover:border-stitch-amber/50',
  },
  good: {
    icon: 'bg-stitch-blue-bg dark:bg-blue-500/15 text-primary',
    badge: 'bg-stitch-blue-bg dark:bg-blue-500/15 text-primary',
    hoverBorder: 'hover:border-primary/50',
  },
  great: {
    icon: 'bg-stitch-emerald-bg dark:bg-emerald-500/15 text-stitch-emerald dark:text-emerald-400',
    badge: 'bg-stitch-emerald-bg dark:bg-emerald-500/15 text-stitch-emerald dark:text-emerald-400',
    hoverBorder: 'hover:border-stitch-emerald/60',
  },
};

interface JournalListProps {
  onOpenDate: (date: string) => void;
}

export const JournalList: React.FC<JournalListProps> = ({ onOpenDate }) => {
  const { journalEntries, deleteJournalEntry, settings } = useWorkspace();
  const navigate = useNavigate();

  // Search query & sort order
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  // Calendar navigation state (supports compact week view + expandable month view)
  const [calendarMode, setCalendarMode] = useState<'week' | 'month'>('week');
  const [currentCalendarDate, setCurrentCalendarDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => formatLocalDate(new Date()));

  const todayDateStr = useMemo(() => formatLocalDate(new Date()), []);

  // Filtered & sorted journal entries (search matches title, body, and tags)
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = [...journalEntries];

    if (q) {
      list = list.filter((item) => {
        const titleMatch = item.title ? item.title.toLowerCase().includes(q) : false;
        const bodyMatch = item.body ? item.body.toLowerCase().includes(q) : false;
        const tagMatch = item.tags ? item.tags.some((t) => t.toLowerCase().includes(q)) : false;
        return titleMatch || bodyMatch || tagMatch;
      });
    }

    list.sort((a, b) => {
      if (sortOrder === 'newest') {
        return b.date.localeCompare(a.date);
      }
      return a.date.localeCompare(b.date);
    });

    return list;
  }, [journalEntries, searchQuery, sortOrder]);

  // Set of dates that have entries for O(1) calendar lookup
  const entryDateSet = useMemo(() => {
    return new Set(journalEntries.map((e) => e.date));
  }, [journalEntries]);

  // Calendar calculations for current calendar month
  const calYear = currentCalendarDate.getFullYear();
  const calMonth = currentCalendarDate.getMonth();
  const daysInCalMonth = useMemo(
    () => new Date(calYear, calMonth + 1, 0).getDate(),
    [calYear, calMonth]
  );

  const monthName = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
      currentCalendarDate
    );
  }, [currentCalendarDate]);

  const monthShort = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', { month: 'short' }).format(currentCalendarDate);
  }, [currentCalendarDate]);

  // Week-view days (Sun..Sat containing currentCalendarDate)
  const weekDays = useMemo(() => {
    const base = new Date(
      currentCalendarDate.getFullYear(),
      currentCalendarDate.getMonth(),
      currentCalendarDate.getDate()
    );
    const startOfWeek = new Date(base);
    startOfWeek.setDate(base.getDate() - base.getDay());

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      return {
        dayName: new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d),
        dayNum: d.getDate(),
        dateStr: formatLocalDate(d),
        dateObj: d,
      };
    });
  }, [currentCalendarDate]);

  const weekRangeLabel = useMemo(() => {
    const first = weekDays[0].dateObj;
    const last = weekDays[6].dateObj;
    const fmtMonthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
    if (first.getFullYear() === last.getFullYear()) {
      return `${fmtMonthDay.format(first)} – ${fmtMonthDay.format(last)}, ${last.getFullYear()}`;
    }
    const fmtFull = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return `${fmtFull.format(first)} – ${fmtFull.format(last)}`;
  }, [weekDays]);

  const weekEntriesCount = useMemo(() => {
    const weekSet = new Set(weekDays.map((w) => w.dateStr));
    return journalEntries.filter((e) => weekSet.has(e.date)).length;
  }, [journalEntries, weekDays]);

  // Generate month calendar days
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(calYear, calMonth, 1).getDay();
    const days: { day: number; dateStr: string; isCurrentMonth: boolean }[] = [];

    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ day: 0, dateStr: '', isCurrentMonth: false });
    }

    for (let d = 1; d <= daysInCalMonth; d++) {
      const monthStr = String(calMonth + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      const dateStr = `${calYear}-${monthStr}-${dayStr}`;
      days.push({ day: d, dateStr, isCurrentMonth: true });
    }

    return days;
  }, [calYear, calMonth, daysInCalMonth]);

  // "This Month" counts
  const monthStats = useMemo(() => {
    const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
    const thisMonthEntries = journalEntries.filter((e) => e.date.startsWith(monthPrefix));
    const activeDays = new Set(thisMonthEntries.map((e) => e.date)).size;

    return {
      entriesCount: thisMonthEntries.length,
      activeDaysCount: activeDays,
      totalEntriesCount: journalEntries.length,
    };
  }, [journalEntries, calYear, calMonth]);

  const lastEntryDateLabel = useMemo(() => {
    if (journalEntries.length === 0) return null;
    const latest = [...journalEntries].sort((a, b) => b.date.localeCompare(a.date))[0];
    const [y, m, d] = latest.date.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(dateObj);
  }, [journalEntries]);

  // Circular progress ring math
  const ringCircumference = 2 * Math.PI * 50; // ~314.16
  const ringProgress = daysInCalMonth > 0 ? Math.min(1, monthStats.activeDaysCount / daysInCalMonth) : 0;
  const ringDashOffset = ringCircumference * (1 - ringProgress);

  // Selected date entry check
  const selectedDateEntry = useMemo(() => {
    return journalEntries.find((e) => e.date === selectedDate);
  }, [journalEntries, selectedDate]);

  const formatRowDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(dateObj);
  };

  const formatHeaderDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(dateObj);
  };

  const handlePrevPeriod = () => {
    setCurrentCalendarDate((prev) =>
      calendarMode === 'week'
        ? new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 7)
        : new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  };

  const handleNextPeriod = () => {
    setCurrentCalendarDate((prev) =>
      calendarMode === 'week'
        ? new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 7)
        : new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  };

  const handleJumpToday = () => {
    const now = new Date();
    setCurrentCalendarDate(now);
    setSelectedDate(formatLocalDate(now));
  };

  const handleSelectDay = (dateStr: string) => {
    if (!dateStr) return;
    setSelectedDate(dateStr);
  };

  const handleDeleteEntry = async (e: React.MouseEvent, dateStr: string) => {
    e.stopPropagation();
    const shouldConfirm = settings?.globalPreferences?.confirmBeforeDelete ?? true;
    if (!shouldConfirm || window.confirm(`Delete journal entry for ${formatRowDate(dateStr)}?`)) {
      await deleteJournalEntry(dateStr);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 lg:p-10 flex flex-col gap-8">
      {/* Editorial Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-border">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-sm text-primary uppercase tracking-widest">
              Reflection &amp; Mind
            </span>
            <h1 className="text-headline-lg sm:text-display-lg text-txt-primary tracking-tight tabular-nums">
              Your Journal
            </h1>
          </div>

          <div className="flex flex-wrap items-baseline gap-6 sm:gap-8">
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-primary">{monthStats.entriesCount}</span>
              <span className="metric-secondary text-txt-secondary">this month</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-emerald dark:text-emerald-400">
                {monthStats.activeDaysCount}d
              </span>
              <span className="metric-secondary text-txt-secondary">days active</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-violet dark:text-violet-400">
                {monthStats.totalEntriesCount}
              </span>
              <span className="metric-secondary text-txt-secondary">total entries</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => onOpenDate(todayDateStr)}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-white shadow-xs transition-colors duration-fast cursor-pointer text-label-lg"
          >
            <Plus className="w-4 h-4" />
            <span>New Entry</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => navigate('/settings?tab=journal_notes')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full stitch-card text-txt-secondary hover:text-txt-primary hover:bg-bg-hover cursor-pointer"
            title="Journal & Notes Settings"
            aria-label="Journal settings"
          >
            <Settings className="w-4 h-4" />
          </motion.button>
        </div>
      </header>

      {/* Airy Editorial Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Calendar Card (8 Columns) */}
        <section className="lg:col-span-8 stitch-card p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevPeriod}
                aria-label={calendarMode === 'week' ? 'Previous week' : 'Previous month'}
                className="p-1.5 rounded-full text-txt-secondary hover:text-txt-primary hover:bg-bg-hover transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h2 className="text-title-lg text-txt-primary tracking-tight tabular-nums">
                {calendarMode === 'week' ? weekRangeLabel : monthName}
              </h2>
              <button
                type="button"
                onClick={handleNextPeriod}
                aria-label={calendarMode === 'week' ? 'Next week' : 'Next month'}
                className="p-1.5 rounded-full text-txt-secondary hover:text-txt-primary hover:bg-bg-hover transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-3 py-1 rounded-full bg-primary-light dark:bg-primary/15 text-primary text-label-md hover:opacity-90 transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCalendarMode((prev) => (prev === 'week' ? 'month' : 'week'))}
                className="px-3 py-1 rounded-full bg-bg-subtle border border-border text-txt-secondary hover:text-txt-primary text-label-md transition-colors cursor-pointer"
              >
                {calendarMode === 'week' ? 'Month' : 'Week'}
              </button>
            </div>
          </div>

          {calendarMode === 'week' ? (
            <div className="grid grid-cols-7 gap-2.5 text-center">
              {weekDays.map((wd) => {
                const hasEntry = entryDateSet.has(wd.dateStr);
                const isSelected = selectedDate === wd.dateStr;
                const isToday = todayDateStr === wd.dateStr;

                return (
                  <button
                    key={wd.dateStr}
                    type="button"
                    aria-current={isSelected ? 'date' : undefined}
                    onClick={() => handleSelectDay(wd.dateStr)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl transition-colors duration-fast cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-white shadow-xs'
                        : hasEntry
                        ? 'bg-bg-subtle/90 border border-border hover:border-stitch-emerald text-txt-primary'
                        : isToday
                        ? 'bg-bg-subtle/70 border border-primary/60 text-primary'
                        : 'bg-bg-subtle/60 border border-border-subtle hover:border-primary/40 text-txt-secondary'
                    }`}
                  >
                    <span
                      className={`text-label-sm ${
                        isSelected ? 'text-white/90' : 'text-txt-muted'
                      }`}
                    >
                      {wd.dayName}
                    </span>
                    <span
                      className={`text-title-md tabular-nums ${
                        isSelected
                          ? 'text-white'
                          : isToday
                          ? 'text-primary'
                          : 'text-txt-primary'
                      }`}
                    >
                      {wd.dayNum}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        hasEntry
                          ? isSelected
                            ? 'bg-white'
                            : 'bg-stitch-emerald dark:bg-emerald-400'
                          : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-7 text-center text-label-sm text-txt-muted mb-2">
                <span>Sun</span>
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {calendarDays.map((c, i) => {
                  if (!c.isCurrentMonth) {
                    return <div key={`empty-${i}`} className="h-9" />;
                  }

                  const hasEntry = entryDateSet.has(c.dateStr);
                  const isSelected = selectedDate === c.dateStr;
                  const isToday = todayDateStr === c.dateStr;

                  return (
                    <button
                      key={c.dateStr}
                      type="button"
                      onClick={() => handleSelectDay(c.dateStr)}
                      className={`h-9 rounded-xl text-xs font-medium flex flex-col items-center justify-center relative transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-primary text-white font-bold shadow-xs'
                          : isToday
                          ? 'border border-primary text-primary font-bold hover:bg-primary/10'
                          : 'hover:bg-bg-hover text-txt-primary'
                      }`}
                    >
                      <span className="tabular-nums">{c.day}</span>
                      {hasEntry && (
                        <span
                          className={`w-1 h-1 rounded-full mt-0.5 ${
                            isSelected ? 'bg-white' : 'bg-stitch-emerald dark:bg-emerald-400'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border-subtle">
            <span className="inline-flex items-center gap-2 text-body-sm text-txt-secondary tabular-nums">
              <span className="w-2 h-2 rounded-full bg-stitch-emerald dark:bg-emerald-400" />
              {calendarMode === 'week'
                ? `${weekEntriesCount} ${weekEntriesCount === 1 ? 'entry' : 'entries'} logged this week`
                : `${monthStats.entriesCount} ${monthStats.entriesCount === 1 ? 'entry' : 'entries'} logged this month`}
            </span>
            <span className="text-body-sm text-txt-muted tabular-nums">
              {lastEntryDateLabel ? `Last entry: ${lastEntryDateLabel}` : 'No entries yet'}
            </span>
          </div>
        </section>

        {/* This Month Minimal Circular Indicator Card (4 Columns) */}
        <section className="lg:col-span-4 stitch-card p-6 flex flex-col items-center justify-between gap-4">
          <div className="w-full flex items-center justify-between">
            <h2 className="text-title-lg text-txt-primary tracking-tight">This Month</h2>
            <span className="text-label-sm bg-stitch-violet-bg dark:bg-violet-500/15 text-primary px-2.5 py-0.5 rounded-full">
              {monthShort}
            </span>
          </div>

          <div className="relative w-32 h-32 flex items-center justify-center">
            <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-border"
              />
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference.toFixed(2)}
                strokeDashoffset={ringDashOffset.toFixed(2)}
                className="text-primary transition-all duration-slow"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="metric-primary text-primary">{monthStats.activeDaysCount}</span>
              <span className="text-label-sm text-txt-muted tabular-nums">
                of {daysInCalMonth} days
              </span>
            </div>
          </div>

          <div className="w-full flex items-center justify-center gap-5 pt-3 border-t border-border-subtle">
            <div className="flex items-baseline gap-1.5">
              <span className="text-title-md text-stitch-emerald dark:text-emerald-400 tabular-nums">
                {monthStats.entriesCount}
              </span>
              <span className="text-body-sm text-txt-secondary">entries</span>
            </div>
            <span className="w-1 h-1 rounded-full bg-border" />
            <div className="flex items-baseline gap-1.5">
              <span className="text-title-md text-primary tabular-nums">
                {monthStats.totalEntriesCount}
              </span>
              <span className="text-body-sm text-txt-secondary">all-time</span>
            </div>
          </div>
        </section>

        {/* Empty Past Day Alert Banner */}
        {!selectedDateEntry && selectedDate <= todayDateStr && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-12 p-4 rounded-card border border-dashed border-border bg-bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-body-sm"
          >
            <div className="flex items-center gap-2.5 text-txt-secondary">
              <Calendar className="w-4 h-4 text-primary shrink-0" />
              <span>
                No entry for <strong className="text-txt-primary">{formatHeaderDate(selectedDate)}</strong>. Write one?
              </span>
            </div>

            <button
              type="button"
              onClick={() => onOpenDate(selectedDate)}
              className="self-start sm:self-center px-4 py-1.5 rounded-full bg-primary hover:bg-primary-hover text-white text-label-md shadow-2xs transition-colors cursor-pointer"
            >
              Write one
            </button>
          </motion.div>
        )}

        {/* Journal Entries Card (Full 12 Columns) */}
        <section className="lg:col-span-12 stitch-card p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-title-lg text-txt-primary tracking-tight">All Journal Entries</h2>
              <span className="text-label-md bg-stitch-violet-bg dark:bg-violet-500/15 text-primary border border-stitch-violet/25 px-2.5 py-0.5 rounded-full tabular-nums">
                {filteredEntries.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search Input: Matches Title, Body & Tags */}
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-txt-muted absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search journal..."
                  aria-label="Search journal"
                  className="pl-9 pr-3 py-1.5 rounded-full bg-bg-subtle border border-border text-body-sm text-txt-primary placeholder:text-txt-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                />
              </div>

              {/* Sort Toggle: Newest First / Oldest First */}
              <button
                type="button"
                onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-bg-subtle border border-border hover:bg-bg-hover text-txt-primary text-label-lg transition-colors cursor-pointer shrink-0"
              >
                <span>{sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-txt-secondary" />
              </button>
            </div>
          </div>

          {/* Entries List */}
          {filteredEntries.length === 0 ? (
            <div className="p-12 text-center bg-bg-subtle/60 border border-border rounded-card text-txt-muted space-y-3">
              <BookOpen className="w-10 h-10 text-txt-muted/60 mx-auto" />
              <p className="text-body-md font-medium text-txt-secondary">
                {searchQuery ? 'No journal entries match your search.' : 'No journal entries yet.'}
              </p>
              {!searchQuery && (
                <button
                  type="button"
                  onClick={() => onOpenDate(todayDateStr)}
                  className="px-5 py-2 bg-primary text-white text-label-lg rounded-full hover:bg-primary-hover transition-colors cursor-pointer"
                >
                  Write your first entry
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {filteredEntries.map((entry) => {
                const MoodIcon = entry.mood ? MOOD_ICONS[entry.mood] : BookOpen;
                const moodStyle = entry.mood
                  ? MOOD_STYLES[entry.mood]
                  : {
                      icon: 'bg-stitch-blue-bg dark:bg-primary/15 text-primary',
                      badge: 'bg-stitch-blue-bg dark:bg-primary/15 text-primary',
                      hoverBorder: 'hover:border-primary/50',
                    };
                const displayTitle = entry.title || formatRowDate(entry.date);
                const previewText =
                  entry.body.trim().replace(/^[#\->\*\`\s]+/gm, '').substring(0, 140) ||
                  'Empty entry...';

                return (
                  <article
                    key={entry.date}
                    onClick={() => onOpenDate(entry.date)}
                    className={`bg-bg-subtle/60 hover:bg-bg-subtle border border-border ${moodStyle.hoverBorder} rounded-card p-5 flex items-start justify-between gap-4 transition-colors duration-fast cursor-pointer group`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${moodStyle.icon}`}
                      >
                        <MoodIcon className="w-5 h-5" />
                      </span>

                      <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-title-md text-txt-primary group-hover:text-primary transition-colors truncate">
                            {displayTitle}
                          </h3>
                          {entry.mood && (
                            <span
                              className={`text-label-sm px-2.5 py-0.5 rounded-full ${moodStyle.badge}`}
                            >
                              {MOOD_LABELS[entry.mood]}
                            </span>
                          )}
                        </div>

                        <p className="text-body-sm text-txt-secondary line-clamp-2">
                          {previewText}
                        </p>

                        {entry.tags && entry.tags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {entry.tags.map((t) => (
                              <span
                                key={t}
                                className="text-label-sm bg-stitch-blue-bg dark:bg-primary/15 text-primary px-2.5 py-0.5 rounded-full"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="text-body-sm text-txt-muted tabular-nums">
                        {formatRowDate(entry.date)}
                      </span>

                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDate(entry.date);
                          }}
                          title="Edit entry"
                          aria-label="Edit entry"
                          className="w-7 h-7 rounded-full hover:bg-bg-hover text-txt-secondary hover:text-primary flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteEntry(e, entry.date)}
                          title="Delete entry"
                          aria-label="Delete entry"
                          className="w-7 h-7 rounded-full hover:bg-red-500/10 text-txt-secondary hover:text-red-500 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
