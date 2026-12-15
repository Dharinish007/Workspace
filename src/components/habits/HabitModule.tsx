import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import { HabitViewTemplate, Habit } from '../../types';
import { HabitTableView } from './HabitTableView';
import { HabitCardView } from './HabitCardView';
import { HabitHeatmapView } from './HabitHeatmapView';
import { HabitModal } from './HabitModal';
import { formatLocalDate } from '../../db/indexedDB';
import { calculateLongestStreak, isHabitScheduledOnDate } from '../../utils/habitCalculations';
import { 
  Table, 
  LayoutGrid, 
  Plus, 
  Calendar, 
  ChevronLeft, 
  ChevronRight,
  Settings
} from 'lucide-react';
import { motion } from 'framer-motion';

export const HabitModule: React.FC = () => {
  const { habits, habitLogs, deleteHabit, settings } = useWorkspace();
  const navigate = useNavigate();

  const [viewTemplate, setViewTemplate] = useState<HabitViewTemplate>('table');
  const [timeframe, setTimeframe] = useState<'week' | 'month'>('week');
  const [currentDate, setCurrentDate] = useState<Date>(new Date());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [habitToEdit, setHabitToEdit] = useState<Habit | null>(null);

  const showArchived = settings?.modules?.habits?.showArchived ?? false;
  const displayedHabits = useMemo(
    () => (showArchived ? habits : habits.filter(h => !(h as any).archived)),
    [habits, showArchived]
  );

  // Compute Stitch KPI metrics
  const kpis = useMemo(() => {
    const today = new Date();
    const todayStr = formatLocalDate(today);

    const activeCount = displayedHabits.length;
    let scheduledToday = 0;
    let doneToday = 0;
    let bestStreak = 0;

    for (const h of displayedHabits) {
      if (isHabitScheduledOnDate(h, today)) {
        scheduledToday++;
        if (habitLogs.some(l => l.habitId === h.id && l.date === todayStr && l.completed)) {
          doneToday++;
        }
      }
      const longest = calculateLongestStreak(h, habitLogs, today);
      if (longest > bestStreak) bestStreak = longest;
    }

    // Weekly rate across last 7 days
    let weekScheduled = 0;
    let weekCompleted = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dStr = formatLocalDate(d);
      for (const h of displayedHabits) {
        if (isHabitScheduledOnDate(h, d)) {
          weekScheduled++;
          if (habitLogs.some(l => l.habitId === h.id && l.date === dStr && l.completed)) {
            weekCompleted++;
          }
        }
      }
    }
    const weeklyRate = weekScheduled > 0 ? Math.round((weekCompleted / weekScheduled) * 100) : 0;

    return { activeCount, scheduledToday, doneToday, bestStreak, weeklyRate };
  }, [displayedHabits, habitLogs]);

  // Compute formatted period label for toolbar navigation
  const periodLabel = useMemo(() => {
    if (timeframe === 'month') {
      return currentDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    }
    const curr = new Date(currentDate);
    const day = curr.getDay();
    const diff = curr.getDate() - day + (settings.weekStart === 'sunday' ? 0 : (day === 0 ? -6 : 1));
    const weekStart = new Date(curr.setDate(diff));
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    const startMonth = weekStart.toLocaleDateString('en-US', { month: 'short' });
    const endMonth = weekEnd.toLocaleDateString('en-US', { month: 'short' });
    if (startMonth === endMonth) {
      return `${startMonth} ${weekStart.getDate()} – ${weekEnd.getDate()}`;
    }
    return `${startMonth} ${weekStart.getDate()} – ${endMonth} ${weekEnd.getDate()}`;
  }, [currentDate, timeframe, settings.weekStart]);

  const handlePrev = () => {
    const next = new Date(currentDate);
    if (timeframe === 'week') {
      next.setDate(next.getDate() - 7);
    } else {
      next.setMonth(next.getMonth() - 1);
    }
    setCurrentDate(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (timeframe === 'week') {
      next.setDate(next.getDate() + 7);
    } else {
      next.setMonth(next.getMonth() + 1);
    }
    setCurrentDate(next);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  return (
    <div className="p-6 md:p-8 lg:p-10 max-w-6xl mx-auto space-y-8">
      {/* Editorial Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-border">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-sm text-stitch-emerald uppercase tracking-widest">
              Daily Consistency
            </span>
            <h1 className="text-headline-lg sm:text-display-lg text-txt-primary tracking-tight tabular-nums">
              Habit Tracker
            </h1>
          </div>

          <div className="flex flex-wrap items-baseline gap-6 sm:gap-8">
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-primary">{kpis.activeCount}</span>
              <span className="metric-secondary text-txt-secondary">active habits</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-emerald">
                {kpis.doneToday}/{kpis.scheduledToday}
              </span>
              <span className="metric-secondary text-txt-secondary">done today</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-amber">{kpis.bestStreak}d</span>
              <span className="metric-secondary text-txt-secondary">best streak</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-violet">{kpis.weeklyRate}%</span>
              <span className="metric-secondary text-txt-secondary">weekly rate</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setHabitToEdit(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-primary text-white hover:bg-primary-hover shadow-xs transition-colors cursor-pointer text-label-lg"
          >
            <Plus className="w-4 h-4" />
            <span>Add Habit</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate('/settings?tab=habits')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full stitch-card text-txt-secondary hover:text-txt-primary transition-colors cursor-pointer"
            title="Habit Settings"
            aria-label="Habit Settings"
          >
            <Settings className="w-4 h-4" />
          </motion.button>
        </div>
      </header>

      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* View Format Switcher: Table | Cards | Heatmap */}
        <div
          role="tablist"
          aria-label="View format"
          className="inline-flex items-center p-1 rounded-full stitch-card relative"
        >
          {[
            { id: 'table' as HabitViewTemplate, label: 'Table', icon: Table },
            { id: 'card' as HabitViewTemplate, label: 'Cards', icon: LayoutGrid },
            { id: 'heatmap' as HabitViewTemplate, label: 'Heatmap', icon: Calendar },
          ].map(t => {
            const Icon = t.icon;
            const isSelected = viewTemplate === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={isSelected}
                onClick={() => setViewTemplate(t.id)}
                className={`relative inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer z-10 ${
                  isSelected ? 'text-white' : 'text-txt-secondary hover:text-txt-primary'
                }`}
              >
                {isSelected && (
                  <motion.div
                    layoutId="habitTemplatePill"
                    className="absolute inset-0 bg-primary rounded-full -z-10 shadow-xs"
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                  />
                )}
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Table timeframe switcher & period navigation */}
        {viewTemplate === 'table' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-1 rounded-full stitch-card">
              <button
                type="button"
                onClick={() => setTimeframe('week')}
                className={`px-3.5 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer ${
                  timeframe === 'week'
                    ? 'bg-nav-activeBg text-nav-activeText'
                    : 'text-txt-secondary hover:text-txt-primary'
                }`}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setTimeframe('month')}
                className={`px-3.5 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer ${
                  timeframe === 'month'
                    ? 'bg-nav-activeBg text-nav-activeText'
                    : 'text-txt-secondary hover:text-txt-primary'
                }`}
              >
                Month
              </button>
            </div>

            <div className="inline-flex items-center rounded-full stitch-card px-1">
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={handlePrev}
                className="p-2 text-txt-secondary hover:text-txt-primary rounded-full transition-colors cursor-pointer"
                title="Previous period"
                aria-label="Previous period"
              >
                <ChevronLeft className="w-4 h-4" />
              </motion.button>
              <button
                type="button"
                onClick={handleToday}
                title="Jump to Today"
                className="text-label-lg text-txt-primary hover:text-primary px-2.5 py-1.5 tabular-nums transition-colors cursor-pointer"
              >
                {periodLabel}
              </button>
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={handleNext}
                className="p-2 text-txt-secondary hover:text-txt-primary rounded-full transition-colors cursor-pointer"
                title="Next period"
                aria-label="Next period"
              >
                <ChevronRight className="w-4 h-4" />
              </motion.button>
            </div>
          </div>
        )}
      </div>

      {/* Main View Content */}
      {viewTemplate === 'table' && (
        <HabitTableView
          habits={displayedHabits}
          timeframe={timeframe}
          currentDate={currentDate}
          onEditHabit={h => {
            setHabitToEdit(h);
            setIsModalOpen(true);
          }}
          onDeleteHabit={id => deleteHabit(id)}
        />
      )}

      {viewTemplate === 'card' && (
        <HabitCardView
          habits={displayedHabits}
          onEditHabit={h => {
            setHabitToEdit(h);
            setIsModalOpen(true);
          }}
          onDeleteHabit={id => deleteHabit(id)}
        />
      )}

      {viewTemplate === 'heatmap' && (
        <HabitHeatmapView habits={displayedHabits} />
      )}

      {/* Habit Create / Edit Modal */}
      <HabitModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setHabitToEdit(null);
        }}
        habitToEdit={habitToEdit}
      />
    </div>
  );
};
