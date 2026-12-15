import React from 'react';
import { TimerMode, TimerStatus } from '../types';
import { Target, Timer } from 'lucide-react';
import { motion } from 'framer-motion';

interface ModeSelectorProps {
  mode: TimerMode;
  status: TimerStatus;
  onSelectMode: (mode: TimerMode) => void;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({
  mode,
  status,
  onSelectMode,
}) => {
  const isLocked = status === 'running' || status === 'paused';

  return (
    <div className="flex items-center justify-center">
      <div 
        className="inline-flex items-center p-1 bg-bg-subtle border border-border rounded-full shadow-2xs relative"
        role="tablist"
        aria-label="Timer Mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'pomodoro'}
          disabled={isLocked && mode !== 'pomodoro'}
          onClick={() => onSelectMode('pomodoro')}
          className={`relative flex items-center gap-1.5 px-4 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer z-10 ${
            mode === 'pomodoro'
              ? 'text-white'
              : 'text-txt-secondary hover:text-txt-primary'
          } ${isLocked && mode !== 'pomodoro' ? 'opacity-40 cursor-not-allowed' : ''}`}
        >
          {mode === 'pomodoro' && (
            <motion.div
              layoutId="timerModePill"
              className="absolute inset-0 bg-primary rounded-full -z-10 shadow-xs"
              transition={{ duration: 0.15 }}
            />
          )}
          <Target className="w-4 h-4" />
          <span>Pomodoro</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'stopwatch'}
          disabled={isLocked && mode !== 'stopwatch'}
          onClick={() => onSelectMode('stopwatch')}
          className={`relative flex items-center gap-1.5 px-4 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer z-10 ${
            mode === 'stopwatch'
              ? 'text-white'
              : 'text-txt-secondary hover:text-txt-primary'
          } ${isLocked && mode !== 'stopwatch' ? 'opacity-40 cursor-not-allowed' : ''}`}
        >
          {mode === 'stopwatch' && (
            <motion.div
              layoutId="timerModePill"
              className="absolute inset-0 bg-primary rounded-full -z-10 shadow-xs"
              transition={{ duration: 0.15 }}
            />
          )}
          <Timer className="w-4 h-4" />
          <span>Stopwatch</span>
        </button>
      </div>
    </div>
  );
};
