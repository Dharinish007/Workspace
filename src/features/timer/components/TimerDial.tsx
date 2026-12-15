import React from 'react';
import { TimerMode, PomodoroPhase, TimerStatus } from '../types';
import { Timer, Target, Coffee, Moon } from 'lucide-react';

interface TimerDialProps {
  mode: TimerMode;
  phase: PomodoroPhase;
  status: TimerStatus;
  formattedTime: string;
  formattedPlannedTime: string;
  progressPercent: number;
}

export const TimerDial: React.FC<TimerDialProps> = ({
  mode,
  phase,
  status,
  formattedTime,
  formattedPlannedTime,
  progressPercent,
}) => {
  const size = 260;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  const getPhaseLabel = () => {
    if (mode === 'stopwatch') return 'Stopwatch';
    switch (phase) {
      case 'work':
        return 'Focus';
      case 'shortBreak':
        return 'Short Break';
      case 'longBreak':
        return 'Long Break';
    }
  };

  const renderPhaseIcon = () => {
    if (mode === 'stopwatch') return <Timer className="w-3.5 h-3.5" />;
    switch (phase) {
      case 'work':
        return <Target className="w-3.5 h-3.5" />;
      case 'shortBreak':
        return <Coffee className="w-3.5 h-3.5" />;
      case 'longBreak':
        return <Moon className="w-3.5 h-3.5" />;
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center select-none py-2">
      <div className="relative w-[260px] h-[260px] flex items-center justify-center">
        <svg
          width={size}
          height={size}
          className="transform -rotate-90 drop-shadow-xs"
          aria-hidden="true"
        >
          {/* Background Track Circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="var(--color-border-subtle)"
            strokeWidth={strokeWidth}
            className="transition-colors duration-200"
          />

          {/* Active Accent Progress Ring */}
          {mode === 'pomodoro' ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="var(--color-primary)"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-[stroke-dashoffset] duration-300 ease-out"
            />
          ) : (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="var(--color-primary)"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={status === 'running' ? circumference * 0.25 : circumference}
              strokeLinecap="round"
              className="transition-[stroke-dashoffset] duration-300 ease-out"
            />
          )}
        </svg>

        {/* Center Text Display */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
          {/* Phase Badge */}
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-nav-activeBg text-nav-activeText text-label-md mb-1.5">
            <span>{renderPhaseIcon()}</span>
            <span>{getPhaseLabel()}</span>
          </div>

          {/* Time Display */}
          <div 
            className="font-mono text-mono-lg sm:text-[42px] font-bold tracking-tight tabular-nums text-txt-primary my-0.5 leading-none"
            aria-live="polite"
          >
            {formattedTime}
          </div>

          {/* Subtitle */}
          <div className="text-body-sm text-txt-muted tabular-nums mt-1.5">
            {mode === 'pomodoro' && formattedPlannedTime ? (
              <span>of {formattedPlannedTime}</span>
            ) : status === 'running' ? (
              <span className="flex items-center gap-1.5 text-primary font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block animate-pulse" />
                Active Focus
              </span>
            ) : status === 'paused' ? (
              <span className="text-stitch-amber font-medium">Paused</span>
            ) : (
              <span>Ready</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
