import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTimer } from '../hooks/useTimer';
import { TimerSession } from '../types';

// Components
import { TimerDial } from '../components/TimerDial';
import { ModeSelector } from '../components/ModeSelector';
import { TimerControls } from '../components/TimerControls';
import { PomodoroCycleCard } from '../components/PomodoroCycleCard';
import { CurrentSessionForm } from '../components/CurrentSessionForm';
import { TodayFocusCard } from '../components/TodayFocusCard';
import { SessionRecordsTable } from '../components/SessionRecordsTable';
import { TwoTabNotice } from '../components/TwoTabNotice';
import { SessionReviewModal } from '../components/SessionReviewModal';
import { ManualSessionModal } from '../components/ManualSessionModal';
import { CrashRecoveryDialog } from '../components/CrashRecoveryDialog';
import { ActivityLogModal } from '../components/ActivityLogModal';

import { 
  Activity, 
  Timer as TimerIcon, 
  ListFilter,
  Settings
} from 'lucide-react';
import { motion } from 'framer-motion';
import { formatDurationHuman } from '../engine/calculations';

export type TimerPageTab = 'focus' | 'records';

export const TimerModule: React.FC = () => {
  const navigate = useNavigate();
  const {
    state,
    config,
    activeDurationMs,
    formattedTime,
    formattedPlannedTime,
    progressPercent,
    isRecoveryRequired,
    isReadOnlyTab,
    sessions,
    dailySummary,
    start,
    pause,
    resume,
    stop,
    reset,
    setMode,
    setPhase,
    updateDraft,
    saveSession,
    discardSession,
    resolveCrashRecovery,
    takeOverOwnership,
    updateSession,
    deleteSession,
  } = useTimer();

  const [activeTab, setActiveTab] = useState<TimerPageTab>('focus');
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<TimerSession | null>(null);
  const [isActivityLogOpen, setIsActivityLogOpen] = useState(false);

  const handleStop = async () => {
    await stop();
    setIsReviewOpen(true);
  };

  const handleTriggerSave = async () => {
    if (state.status === 'running') {
      await stop();
    }
    setIsReviewOpen(true);
  };

  const handleTriggerDiscard = async () => {
    await discardSession();
    setIsReviewOpen(false);
  };

  const handleOpenEditSession = (session: TimerSession) => {
    setEditingSession(session);
    setIsManualModalOpen(true);
  };

  const handleSaveManualSession = async (session: TimerSession) => {
    if (editingSession) {
      await updateSession(session);
    } else {
      await saveSession({
        label: session.label,
        taskId: session.taskId,
        note: session.note,
        outcome: session.outcome,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        segments: session.segments,
      });
    }
    setEditingSession(null);
  };

  return (
    <div className="p-6 md:p-8 lg:p-10 max-w-6xl mx-auto flex flex-col gap-8">
      {/* Read-Only Notice if another tab owns the timer */}
      {isReadOnlyTab && <TwoTabNotice onTakeOver={takeOverOwnership} />}

      {/* Crash Recovery Alert Dialog */}
      <CrashRecoveryDialog
        isOpen={isRecoveryRequired}
        state={state}
        onResolve={resolveCrashRecovery}
      />

      {/* Editorial Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-border">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-sm text-primary uppercase tracking-widest">
              Deep Work
            </span>
            <h1 className="text-display-lg text-txt-primary tracking-tight tabular-nums text-balance">
              Focus Timer
            </h1>
          </div>

          <div className="flex flex-wrap items-baseline gap-8">
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-primary">
                {formatDurationHuman(dailySummary.totalActiveMs)}
              </span>
              <span className="metric-secondary text-txt-secondary">focused today</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-emerald">
                {dailySummary.sessions.length}
              </span>
              <span className="metric-secondary text-txt-secondary">sessions</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-violet">
                {state.pomodoroCycle.completedWorkBlocks}/{config.longBreakInterval || 4}
              </span>
              <span className="metric-secondary text-txt-secondary">cycle blocks</span>
            </div>
          </div>
        </div>

        {/* View Controls: Activity Log, Tab Switcher & Settings */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Activity Log */}
          <button
            type="button"
            onClick={() => setIsActivityLogOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full stitch-card text-txt-primary hover:text-primary text-label-lg transition-colors cursor-pointer active:scale-[0.98]"
            title="Open Activity Audit Log"
          >
            <Activity className="w-4 h-4 text-primary" />
            <span>Activity Log</span>
          </button>

          {/* Segmented Tab Switcher */}
          <div className="inline-flex items-center p-1 rounded-full stitch-card relative">
            <button
              type="button"
              onClick={() => setActiveTab('focus')}
              className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer z-10 ${
                activeTab === 'focus'
                  ? 'text-nav-activeText'
                  : 'text-txt-secondary hover:text-txt-primary'
              }`}
            >
              {activeTab === 'focus' && (
                <motion.div
                  layoutId="timerMainTabPill"
                  className="absolute inset-0 bg-nav-activeBg rounded-full -z-10"
                  transition={{ duration: 0.15 }}
                />
              )}
              <TimerIcon className="w-4 h-4" />
              <span>Focus Timer</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('records')}
              className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-label-lg tabular-nums transition-colors cursor-pointer z-10 ${
                activeTab === 'records'
                  ? 'text-nav-activeText'
                  : 'text-txt-secondary hover:text-txt-primary'
              }`}
            >
              {activeTab === 'records' && (
                <motion.div
                  layoutId="timerMainTabPill"
                  className="absolute inset-0 bg-nav-activeBg rounded-full -z-10"
                  transition={{ duration: 0.15 }}
                />
              )}
              <ListFilter className="w-4 h-4" />
              <span>Records ({sessions.filter(s => s.status === 'saved').length})</span>
            </button>
          </div>

          {/* Module Settings Shortcut */}
          <button
            type="button"
            onClick={() => navigate('/settings?tab=timer')}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full stitch-card text-txt-secondary hover:text-txt-primary transition-colors cursor-pointer active:scale-[0.98]"
            title="Focus Timer Settings"
            aria-label="Focus Timer Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Tab 1: Focus Timer Dashboard View */}
      {activeTab === 'focus' && (
        <div className="flex flex-col gap-6">
          {/* Main Top Grid: Timer Card (7 cols) & Current Session Form (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Column: Timer Card */}
            <section className="lg:col-span-7 stitch-card p-6 sm:p-8 flex flex-col items-center justify-between gap-7">
              {/* Pomodoro vs Stopwatch Toggle */}
              <ModeSelector
                mode={state.mode}
                status={state.status}
                onSelectMode={setMode}
              />

              {/* Main Timer Display & Optional Pomodoro Cycle Sidecar */}
              <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                <div className={state.mode === 'pomodoro' ? 'md:col-span-6' : 'md:col-span-12'}>
                  <TimerDial
                    mode={state.mode}
                    phase={state.phase}
                    status={state.status}
                    formattedTime={formattedTime}
                    formattedPlannedTime={formattedPlannedTime}
                    progressPercent={progressPercent}
                  />
                </div>

                {state.mode === 'pomodoro' && (
                  <div className="md:col-span-6 border-t md:border-t-0 md:border-l border-border/80 pt-5 md:pt-0 md:pl-6 h-full">
                    <PomodoroCycleCard
                      cycle={state.pomodoroCycle}
                      currentPhase={state.phase}
                      status={state.status}
                      config={config}
                      onSelectPhase={setPhase}
                    />
                  </div>
                )}
              </div>

              {/* Controls: Start/Pause/Resume, Stop, Reset */}
              <TimerControls
                status={state.status}
                onStart={start}
                onPause={pause}
                onResume={resume}
                onStop={handleStop}
                onReset={reset}
                disabled={isReadOnlyTab}
              />
            </section>

            {/* Right Column: Current Session Form */}
            <div className="lg:col-span-5">
              <CurrentSessionForm
                state={state}
                activeDurationMs={activeDurationMs}
                onUpdateDraft={updateDraft}
                onTriggerSave={handleTriggerSave}
                onTriggerDiscard={handleTriggerDiscard}
                disabled={isReadOnlyTab}
              />
            </div>
          </div>

          {/* Bottom Grid: Session Records (7 cols) & Today's Focus Card (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <SessionRecordsTable
                sessions={sessions}
                onOpenManualModal={() => {
                  setEditingSession(null);
                  setIsManualModalOpen(true);
                }}
                onEditSession={handleOpenEditSession}
                onDeleteSession={deleteSession}
              />
            </div>

            <div className="lg:col-span-5">
              <TodayFocusCard
                summary={dailySummary}
                config={config}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Dedicated Full Records View */}
      {activeTab === 'records' && (
        <div className="space-y-6">
          <SessionRecordsTable
            sessions={sessions}
            onOpenManualModal={() => {
              setEditingSession(null);
              setIsManualModalOpen(true);
            }}
            onEditSession={handleOpenEditSession}
            onDeleteSession={deleteSession}
          />
        </div>
      )}

      {/* Session Review Modal (Explicit Gate on Stop / Save) */}
      <SessionReviewModal
        isOpen={isReviewOpen || state.status === 'review'}
        initialLabel={state.label}
        initialTaskId={state.taskId}
        initialNote={state.note}
        startedAt={state.startedAt || (Date.now() - activeDurationMs)}
        endedAt={Date.now()}
        segments={state.segments}
        mode={state.mode}
        phase={state.phase}
        existingSessions={sessions}
        onSave={async (data) => {
          const res = await saveSession(data);
          if (res.success) {
            setIsReviewOpen(false);
          }
          return res;
        }}
        onDiscard={async () => {
          await discardSession();
          setIsReviewOpen(false);
        }}
        onClose={() => setIsReviewOpen(false)}
      />

      {/* Manual Session Entry / Edit Modal */}
      <ManualSessionModal
        isOpen={isManualModalOpen}
        existingSessions={sessions}
        editingSession={editingSession}
        onClose={() => {
          setIsManualModalOpen(false);
          setEditingSession(null);
        }}
        onSave={handleSaveManualSession}
      />

      {/* Activity Log Timeline Modal */}
      <ActivityLogModal
        isOpen={isActivityLogOpen}
        onClose={() => setIsActivityLogOpen(false)}
      />
    </div>
  );
};
