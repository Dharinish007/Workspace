import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatLocalDate } from '../../db/indexedDB';
import { parseLocalDate } from '../../utils/dateUtils';
import { CalendarView, CalendarEvent } from '../../types';
import { MonthView } from './MonthView';
import { WeekView } from './WeekView';
import { DayView } from './DayView';
import { EventModal } from './EventModal';
import { DayColorPickerModal } from './DayColorPickerModal';
import { 
  ChevronLeft, 
  ChevronRight, 
  Plus,
  Settings
} from 'lucide-react';
import { motion } from 'framer-motion';

export const CalendarModule: React.FC = () => {
  const { pages, tasks, habits, events, settings } = useWorkspace();
  const navigate = useNavigate();

  const [currentView, setCurrentView] = useState<CalendarView>(() => {
    return (settings?.modules?.calendar?.defaultView as CalendarView) || 'month';
  });
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(formatLocalDate(new Date()));

  // Visibility Toggles
  const [showTodos, setShowTodos] = useState(true);
  const [showHabits, setShowHabits] = useState(true);
  const [showEvents, setShowEvents] = useState(true);
  const [showCompleted, setShowCompleted] = useState(() => {
    return settings?.modules?.calendar?.showCompletedTasks ?? true;
  });

  // Modals
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [eventToEdit, setEventToEdit] = useState<CalendarEvent | null>(null);
  const [eventDefaultDate, setEventDefaultDate] = useState<string>(formatLocalDate(new Date()));
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(false);
  const [colorPickerDate, setColorPickerDate] = useState<string>(formatLocalDate(new Date()));

  // Navigation handlers
  const handlePrev = () => {
    const next = new Date(currentDate);
    if (currentView === 'month') {
      next.setMonth(next.getMonth() - 1);
    } else if (currentView === 'week') {
      next.setDate(next.getDate() - 7);
    } else if (currentView === 'day') {
      next.setDate(next.getDate() - 1);
      setSelectedDateStr(formatLocalDate(next));
    }
    setCurrentDate(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (currentView === 'month') {
      next.setMonth(next.getMonth() + 1);
    } else if (currentView === 'week') {
      next.setDate(next.getDate() + 7);
    } else if (currentView === 'day') {
      next.setDate(next.getDate() + 1);
      setSelectedDateStr(formatLocalDate(next));
    }
    setCurrentDate(next);
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDateStr(formatLocalDate(now));
  };

  const openCreateEventForDate = (dateStr: string) => {
    setEventToEdit(null);
    setEventDefaultDate(dateStr);
    setIsEventModalOpen(true);
  };

  const openEditEvent = (event: CalendarEvent) => {
    setEventToEdit(event);
    setEventDefaultDate(event.date);
    setIsEventModalOpen(true);
  };

  const openDayColorPicker = (dateStr: string) => {
    setColorPickerDate(dateStr);
    setIsColorPickerOpen(true);
  };

  const openDayView = (dateStr: string) => {
    setSelectedDateStr(dateStr);
    setCurrentDate(parseLocalDate(dateStr));
    setCurrentView('day');
  };

  // Header Title
  const monthYearTitle = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  // Summary metrics for the viewed month
  const periodStats = React.useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

    const monthEvents = events.filter(e => e.date.startsWith(monthPrefix)).length;
    const monthTasksDue = tasks.filter(
      t => t.dueDate && t.dueDate.startsWith(monthPrefix) && (showCompleted || !t.completed)
    ).length;

    return {
      events: monthEvents,
      tasksDue: monthTasksDue,
      habits: habits.length,
    };
  }, [currentDate, events, tasks, habits.length, showCompleted]);

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto flex flex-col gap-7">
      {/* Editorial Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-border">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-sm uppercase tracking-widest text-primary font-semibold">
              Schedule &amp; Time
            </span>
            <h1 className="text-headline-lg sm:text-display-lg text-txt-primary tracking-tight tabular-nums text-balance">
              {monthYearTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-baseline gap-8">
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-primary">{periodStats.events}</span>
              <span className="metric-secondary text-txt-secondary">events</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-amber">{periodStats.tasksDue}</span>
              <span className="metric-secondary text-txt-secondary">tasks due</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-emerald">{periodStats.habits}</span>
              <span className="metric-secondary text-txt-secondary">habits</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Navigation Pill */}
          <div className="inline-flex items-center rounded-full stitch-card px-1">
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={handlePrev}
              className="p-2 text-txt-secondary hover:text-txt-primary rounded-full transition-colors cursor-pointer"
              title="Previous"
              aria-label="Previous period"
            >
              <ChevronLeft className="w-4 h-4" />
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={handleToday}
              className="px-2.5 py-1.5 text-label-lg text-txt-primary hover:text-primary transition-colors cursor-pointer"
            >
              Today
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={handleNext}
              className="p-2 text-txt-secondary hover:text-txt-primary rounded-full transition-colors cursor-pointer"
              title="Next"
              aria-label="Next period"
            >
              <ChevronRight className="w-4 h-4" />
            </motion.button>
          </div>

          {/* Add Event Button */}
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => openCreateEventForDate(selectedDateStr)}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-primary text-white hover:bg-primary-hover shadow-xs transition-colors cursor-pointer text-label-lg"
          >
            <Plus className="w-4 h-4" />
            <span>Add Event</span>
          </motion.button>

          {/* Module Settings Shortcut */}
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => navigate('/settings?tab=calendar')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full stitch-card text-txt-secondary hover:text-txt-primary transition-colors cursor-pointer"
            title="Calendar Settings"
            aria-label="Calendar Settings"
          >
            <Settings className="w-4 h-4" />
          </motion.button>
        </div>
      </header>

      {/* View Switcher & Category Pills */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Calendar view"
          className="inline-flex items-center p-1 rounded-full stitch-card relative"
        >
          {(['month', 'week', 'day'] as CalendarView[]).map(v => {
            const isSelected = currentView === v;
            return (
              <button
                key={v}
                role="tab"
                aria-selected={isSelected}
                onClick={() => setCurrentView(v)}
                className={`relative px-4 py-1.5 rounded-full text-label-lg capitalize transition-colors cursor-pointer z-10 ${
                  isSelected ? 'text-white' : 'text-txt-secondary hover:text-txt-primary'
                }`}
              >
                {isSelected && (
                  <motion.div
                    layoutId="calendarViewPill"
                    className="absolute inset-0 bg-primary rounded-full -z-10 shadow-xs"
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                  />
                )}
                <span>{v}</span>
              </button>
            );
          })}
        </div>

        {/* Activity Category Toggles */}
        <div className="inline-flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTodos(!showTodos)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-md border transition-all cursor-pointer ${
              showTodos
                ? 'bg-primary-light text-primary border-primary/25'
                : 'stitch-card text-txt-muted hover:text-txt-primary opacity-65'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span>To-Do</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHabits(!showHabits)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-md border transition-all cursor-pointer ${
              showHabits
                ? 'bg-stitch-emerald/10 text-stitch-emerald dark:text-emerald-400 border-stitch-emerald/25'
                : 'stitch-card text-txt-muted hover:text-txt-primary opacity-65'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-stitch-emerald" />
            <span>Habits</span>
          </button>

          <button
            type="button"
            onClick={() => setShowEvents(!showEvents)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-md border transition-all cursor-pointer ${
              showEvents
                ? 'bg-stitch-violet/10 text-stitch-violet dark:text-violet-400 border-stitch-violet/25'
                : 'stitch-card text-txt-muted hover:text-txt-primary opacity-65'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-stitch-violet" />
            <span>Events</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCompleted(!showCompleted)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-md stitch-card transition-all cursor-pointer ${
              showCompleted ? 'text-txt-primary' : 'text-txt-muted line-through opacity-65'
            }`}
            title="Toggle show completed"
          >
            <span>Done</span>
          </button>
        </div>
      </div>

      {/* Main Calendar View */}
      {currentView === 'month' && (
        <MonthView
          currentDate={currentDate}
          selectedDate={selectedDateStr}
          onSelectDate={dStr => setSelectedDateStr(dStr)}
          onOpenDayView={openDayView}
          onOpenCreateEvent={openCreateEventForDate}
          onOpenEditEvent={openEditEvent}
          onOpenDayColorPicker={openDayColorPicker}
          showTodos={showTodos}
          showHabits={showHabits}
          showEvents={showEvents}
          showCompleted={showCompleted}
        />
      )}

      {currentView === 'week' && (
        <WeekView
          currentDate={currentDate}
          onSelectDate={dStr => setSelectedDateStr(dStr)}
          onOpenDayView={openDayView}
          onOpenCreateEvent={openCreateEventForDate}
          onOpenEditEvent={openEditEvent}
          onOpenDayColorPicker={openDayColorPicker}
          showTodos={showTodos}
          showHabits={showHabits}
          showEvents={showEvents}
          showCompleted={showCompleted}
        />
      )}

      {currentView === 'day' && (
        <DayView
          dateStr={selectedDateStr}
          onBackToMonth={() => setCurrentView('month')}
          onOpenCreateEvent={openCreateEventForDate}
          onOpenEditEvent={openEditEvent}
          onOpenDayColorPicker={openDayColorPicker}
          showTodos={showTodos}
          showHabits={showHabits}
          showEvents={showEvents}
          showCompleted={showCompleted}
        />
      )}

      {/* Category Legend & Colors Panel */}
      <div className="stitch-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs font-sans">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-txt-secondary text-label-md">Pages:</span>
            <div className="flex flex-wrap items-center gap-2">
              {pages.map(p => (
                <span key={p.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-bg-subtle text-txt-primary border border-border text-label-md">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                  <span>{p.name}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="text-txt-muted text-label-md">
          Tip: Click a date to select, or hover to set a custom day background color.
        </div>
      </div>

      {/* Event Modal */}
      <EventModal
        isOpen={isEventModalOpen}
        onClose={() => {
          setIsEventModalOpen(false);
          setEventToEdit(null);
        }}
        eventToEdit={eventToEdit}
        defaultDate={eventDefaultDate}
      />

      {/* Day Background Color Picker */}
      <DayColorPickerModal
        isOpen={isColorPickerOpen}
        onClose={() => setIsColorPickerOpen(false)}
        dateStr={colorPickerDate}
      />
    </div>
  );
};
