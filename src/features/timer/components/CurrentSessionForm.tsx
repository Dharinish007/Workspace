import React, { useState } from 'react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ActiveTimerState } from '../types';
import { formatTimerDisplay } from '../engine/calculations';
import { Tag, Link2, MessageSquare, Target, PauseCircle, Zap, Check, Trash2, X } from 'lucide-react';
import { motion } from 'framer-motion';

interface CurrentSessionFormProps {
  state: ActiveTimerState;
  activeDurationMs: number;
  onUpdateDraft: (fields: { label?: string; taskId?: string | null; note?: string }) => void;
  onTriggerSave: () => void;
  onTriggerDiscard: () => void;
  disabled?: boolean;
}

export const CurrentSessionForm: React.FC<CurrentSessionFormProps> = ({
  state,
  activeDurationMs,
  onUpdateDraft,
  onTriggerSave,
  onTriggerDiscard,
  disabled = false,
}) => {
  const { tasks, pages } = useWorkspace();
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Filter tasks to only active/open tasks or currently linked task
  const openTasks = tasks.filter(t => !t.completed || t.id === state.taskId);

  const handleTaskChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    onUpdateDraft({ taskId: val === '' ? null : val });
  };

  const handleClearTask = () => {
    onUpdateDraft({ taskId: null });
  };

  const isActive = state.status === 'running' || state.status === 'paused' || state.status === 'review';

  return (
    <section className="stitch-card p-6 sm:p-8 flex flex-col justify-between gap-5 h-full">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-border/80">
          <h2 className="text-title-lg text-txt-primary tracking-tight">
            Current Session
          </h2>
          {isActive && (
            <span className="inline-flex items-center gap-1.5 text-label-sm text-primary bg-nav-activeBg border border-primary/20 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span>Active</span>
            </span>
          )}
        </div>

        {/* Label Input */}
        <label className="flex flex-col gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-txt-primary">
            <Tag className="w-3.5 h-3.5 text-primary" />
            <span className="text-label-md">Label</span>
          </span>
          <input
            type="text"
            value={state.label}
            onChange={(e) => onUpdateDraft({ label: e.target.value })}
            placeholder="What are you focusing on?"
            disabled={disabled}
            className="w-full px-3.5 py-2 text-body-sm rounded-lg bg-bg-subtle border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none text-txt-primary placeholder:text-txt-muted transition-all"
          />
        </label>

        {/* Linked Task Selector */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-txt-primary">
              <Link2 className="w-3.5 h-3.5 text-stitch-emerald" />
              <span className="text-label-md">Linked Task</span>
            </span>
            {state.taskId && (
              <button
                type="button"
                onClick={handleClearTask}
                className="text-label-sm text-txt-muted hover:text-red-500 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <select
            value={state.taskId || ''}
            onChange={handleTaskChange}
            disabled={disabled}
            aria-label="Linked Task"
            className="w-full px-3.5 py-2 text-body-sm rounded-lg bg-bg-subtle border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none text-txt-primary transition-all cursor-pointer"
          >
            <option value="">No task linked</option>
            {pages.map((page) => {
              const pageTasks = openTasks.filter(t => t.pageId === page.id);
              if (pageTasks.length === 0) return null;
              return (
                <optgroup key={page.id} label={page.name}>
                  {pageTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {page.name} › {task.title}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>

        {/* Note Input */}
        <label className="flex flex-col gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-txt-primary">
            <MessageSquare className="w-3.5 h-3.5 text-stitch-violet" />
            <span className="text-label-md">Note</span>
          </span>
          <textarea
            rows={2}
            value={state.note}
            onChange={(e) => onUpdateDraft({ note: e.target.value })}
            placeholder="Add an optional session note..."
            disabled={disabled}
            className="w-full px-3.5 py-2 text-body-sm rounded-lg bg-bg-subtle border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none text-txt-primary placeholder:text-txt-muted transition-all resize-none"
          />
        </label>

        {/* Live Metrics Strip */}
        <div className="grid grid-cols-3 gap-2 p-3.5 rounded-xl bg-bg-subtle border border-border/80 text-center">
          <div>
            <span className="text-label-sm text-txt-muted block">Elapsed</span>
            <span className="text-label-lg text-primary tabular-nums">
              {formatTimerDisplay(activeDurationMs)}
            </span>
          </div>

          <div>
            <span className="text-label-sm text-txt-muted block">Pauses</span>
            <span className="text-label-lg text-stitch-amber tabular-nums">
              {state.pauseCount}
            </span>
          </div>

          <div>
            <span className="text-label-sm text-txt-muted block">Blocks</span>
            <span className="text-label-lg text-stitch-emerald tabular-nums">
              {state.mode === 'pomodoro' ? `${state.pomodoroCycle.completedWorkBlocks}/4` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Save / Discard Actions */}
      <footer className="flex items-center gap-2.5">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          type="button"
          disabled={!isActive || disabled}
          onClick={onTriggerSave}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-full text-label-lg shadow-xs transition-colors cursor-pointer disabled:bg-bg-subtle disabled:text-txt-muted disabled:border disabled:border-border disabled:shadow-none disabled:cursor-not-allowed"
        >
          <Check className="w-4 h-4" />
          <span>Save Session</span>
        </motion.button>

        {confirmDiscard ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onTriggerDiscard();
                setConfirmDiscard(false);
              }}
              className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-full text-label-md transition-colors cursor-pointer"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmDiscard(false)}
              className="p-2 text-txt-muted hover:text-txt-primary transition-colors cursor-pointer"
              aria-label="Cancel discard"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!isActive || disabled}
            onClick={() => setConfirmDiscard(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-border hover:border-red-400 hover:text-red-500 text-txt-secondary rounded-full text-label-lg bg-bg-card transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-4 h-4" />
            <span>Discard</span>
          </button>
        )}
      </footer>
    </section>
  );
};
