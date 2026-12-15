import React from 'react';
import { PomodoroPhase, PomodoroCycleState, TimerConfig, TimerStatus } from '../types';
import { getNextPhasePreview } from '../engine/pomodoroEngine';
import { Check, Coffee, Brain, Moon } from 'lucide-react';

interface PomodoroCycleCardProps {
  cycle: PomodoroCycleState;
  currentPhase: PomodoroPhase;
  status: TimerStatus;
  config: TimerConfig;
  onSelectPhase: (phase: PomodoroPhase) => void;
}

export const PomodoroCycleCard: React.FC<PomodoroCycleCardProps> = ({
  cycle,
  currentPhase,
  status,
  config,
  onSelectPhase,
}) => {
  const isIdle = status === 'idle';
  const previewText = getNextPhasePreview(cycle, currentPhase, config);
  const totalBlocks = config.longBreakInterval || 4;

  return (
    <div className="flex flex-col justify-between h-full gap-5">
      <div className="flex flex-col gap-2">
        <span className="text-label-md text-txt-secondary">
          Pomodoro Cycle
        </span>

        {/* 4 Steps Indicator Dots */}
        <div className="flex items-center gap-2">
          {Array.from({ length: totalBlocks }).map((_, idx) => {
            const isCompleted = idx < cycle.completedWorkBlocks;
            const isCurrent = idx === cycle.completedWorkBlocks;

            if (isCompleted) {
              return (
                <div
                  key={idx}
                  className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-2xs text-label-md font-bold"
                  title={`Block ${idx + 1}: Completed`}
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                </div>
              );
            }

            if (isCurrent) {
              return (
                <div
                  key={idx}
                  className="w-7 h-7 rounded-full border-2 border-primary bg-nav-activeBg flex items-center justify-center"
                  title={`Block ${idx + 1}: In Progress`}
                >
                  <div className="w-2 h-2 rounded-full bg-primary" />
                </div>
              );
            }

            return (
              <div
                key={idx}
                className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-txt-secondary text-label-md tabular-nums"
                title={`Block ${idx + 1}: Upcoming`}
              >
                {idx + 1}
              </div>
            );
          })}
        </div>

        {/* Cycle Count & Next Preview */}
        <p className="text-body-sm text-txt-secondary tabular-nums">
          <span className="font-semibold text-txt-primary">
            {cycle.completedWorkBlocks} / {totalBlocks}
          </span>
          <span className="mx-1.5">·</span>
          <span>{previewText}</span>
        </p>
      </div>

      {/* Phase Quick Reference & Idle Switcher */}
      <div className="flex flex-col gap-1.5 pt-3 border-t border-border/80">
        {/* Work */}
        <button
          type="button"
          disabled={!isIdle}
          onClick={() => onSelectPhase('work')}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors ${
            currentPhase === 'work'
              ? 'bg-nav-activeBg text-nav-activeText border border-primary/25 text-label-lg'
              : 'text-txt-secondary hover:bg-bg-hover text-body-sm'
          } ${!isIdle ? 'cursor-default' : 'cursor-pointer'}`}
        >
          <span className="inline-flex items-center gap-2">
            <Brain className="w-4 h-4 text-primary" />
            <span>Work</span>
          </span>
          <span className="tabular-nums text-label-md">
            {config.workMinutes} min
          </span>
        </button>

        {/* Short Break */}
        <button
          type="button"
          disabled={!isIdle}
          onClick={() => onSelectPhase('shortBreak')}
          className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-left transition-colors ${
            currentPhase === 'shortBreak'
              ? 'bg-nav-activeBg text-nav-activeText border border-primary/25 text-label-lg'
              : 'text-txt-secondary hover:bg-bg-hover text-body-sm'
          } ${!isIdle ? 'cursor-default' : 'cursor-pointer'}`}
        >
          <span className="inline-flex items-center gap-2">
            <Coffee className="w-4 h-4 text-stitch-emerald" />
            <span>Short Break</span>
          </span>
          <span className="tabular-nums text-label-md">
            {config.shortBreakMinutes} min
          </span>
        </button>

        {/* Long Break */}
        <button
          type="button"
          disabled={!isIdle}
          onClick={() => onSelectPhase('longBreak')}
          className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-left transition-colors ${
            currentPhase === 'longBreak'
              ? 'bg-nav-activeBg text-nav-activeText border border-primary/25 text-label-lg'
              : 'text-txt-secondary hover:bg-bg-hover text-body-sm'
          } ${!isIdle ? 'cursor-default' : 'cursor-pointer'}`}
        >
          <span className="inline-flex items-center gap-2">
            <Moon className="w-4 h-4 text-stitch-violet" />
            <span>Long Break</span>
          </span>
          <span className="tabular-nums text-label-md">
            {config.longBreakMinutes} min
          </span>
        </button>
      </div>
    </div>
  );
};
