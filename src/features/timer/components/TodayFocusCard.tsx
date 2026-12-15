import React from 'react';
import { DailyFocusSummary, TimerConfig } from '../types';
import { formatDurationHuman } from '../engine/calculations';
import { BarChart2, Flame, Target, Clock } from 'lucide-react';

interface TodayFocusCardProps {
  summary: DailyFocusSummary;
  config: TimerConfig;
}

export const TodayFocusCard: React.FC<TodayFocusCardProps> = ({
  summary,
  config,
}) => {
  const totalMinutes = Math.floor(summary.totalActiveMs / 60000);
  const goalMinutes = config.dailyGoalMinutes;

  const progressPercent = goalMinutes && goalMinutes > 0
    ? Math.min(100, Math.round((totalMinutes / goalMinutes) * 100))
    : null;

  const totalSessions = summary.pomodoroCount + summary.stopwatchCount;

  return (
    <section className="stitch-card p-6 sm:p-8 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-stitch-emerald-bg text-stitch-emerald flex items-center justify-center shrink-0">
            <BarChart2 className="w-4 h-4" />
          </span>
          <h2 className="text-title-md text-txt-primary tracking-tight">
            Today's Focus
          </h2>
        </div>

        {goalMinutes && progressPercent !== null && (
          <div className="inline-flex items-center gap-1 text-label-sm text-stitch-emerald bg-stitch-emerald-bg px-2.5 py-0.5 rounded-full">
            <Flame className="w-3 h-3" />
            <span>{progressPercent}% of Goal</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-baseline gap-6">
        <div className="flex items-baseline gap-1.5">
          <span className="metric-primary text-stitch-emerald">
            {formatDurationHuman(summary.totalActiveMs)}
          </span>
          <span className="metric-secondary text-txt-secondary">focused</span>
        </div>

        <div className="flex items-baseline gap-1.5">
          <span className="metric-primary text-primary">
            {totalSessions}
          </span>
          <span className="metric-secondary text-txt-secondary">
            {totalSessions === 1 ? 'session completed' : 'sessions completed'}
          </span>
        </div>
      </div>

      {/* Breakdown & Progress Bar (if goal configured in settings) */}
      {goalMinutes && goalMinutes > 0 ? (
        <div className="space-y-1.5 pt-2 border-t border-border/80">
          <div className="flex items-center justify-between text-label-md text-txt-muted">
            <span>Daily Goal ({goalMinutes} min)</span>
            <span className="tabular-nums font-semibold text-txt-primary">{totalMinutes} / {goalMinutes} min</span>
          </div>
          <div className="w-full h-2 rounded-full bg-bg-subtle overflow-hidden border border-border">
            <div
              className="h-full bg-stitch-emerald rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="text-label-md text-txt-muted border-t border-border/80 pt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Target className="w-3.5 h-3.5 text-primary" />
              <span>{summary.pomodoroCount} Pomodoro</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-txt-secondary" />
              <span>{summary.stopwatchCount} Stopwatch</span>
            </span>
          </div>
          <span>Set a daily goal in Settings</span>
        </div>
      )}
    </section>
  );
};
