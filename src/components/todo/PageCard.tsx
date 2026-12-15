import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Page } from '../../types';
import { IconRenderer } from '../common/IconRegistry';
import { ChevronRight, Square, Flag } from 'lucide-react';
import { motion } from 'framer-motion';

interface PageCardProps {
  page: Page;
  onOpenPage: (pageId: string) => void;
  onEditPage: (page: Page) => void;
}

export const PageCard: React.FC<PageCardProps> = ({ page, onOpenPage }) => {
  const { tasks, toggleTaskCompleted } = useWorkspace();

  const pageTasks = tasks.filter(t => t.pageId === page.id);
  const totalCount = pageTasks.length;
  const completedCount = pageTasks.filter(t => t.completed).length;
  const completionPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Pending task previews: up to 5
  const pendingTasks = pageTasks.filter(t => !t.completed);
  const highPriority = pendingTasks.filter(t => t.priority === 'high').sort((a, b) => a.order - b.order);
  const otherPriority = pendingTasks.filter(t => t.priority !== 'high').sort((a, b) => a.order - b.order);
  const previews = [...highPriority, ...otherPriority].slice(0, 5);

  return (
    <div
      onClick={() => onOpenPage(page.id)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenPage(page.id);
        }
      }}
      className="h-full stitch-card p-6 flex flex-col justify-between gap-6 hover:border-primary transition-colors duration-150 cursor-pointer group select-none"
      role="button"
      tabIndex={0}
      aria-label={`Open page ${page.name}`}
    >
      <div className="flex flex-col gap-5">
        {/* Card Header: Circular Tinted Icon, Name, and Percentage Pill */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${page.color}1A`,
                color: page.color,
              }}
            >
              <IconRenderer name={page.icon} className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-title-md text-txt-primary tracking-tight truncate group-hover:text-primary transition-colors">
                {page.name}
              </h3>
              <p className="text-body-sm text-txt-muted tabular-nums">
                {totalCount} task{totalCount === 1 ? '' : 's'} · {completedCount} done
              </p>
            </div>
          </div>

          <span
            className="text-label-md px-2.5 py-0.5 rounded-full tabular-nums shrink-0 font-semibold"
            style={{
              backgroundColor: `${page.color}1A`,
              color: page.color,
            }}
          >
            {completionPercentage}%
          </span>
        </div>

        {/* Slim Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-bg-subtle overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${completionPercentage}%` }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            style={{ backgroundColor: page.color }}
          />
        </div>

        {/* Pending Previews (up to 5) */}
        <div className="space-y-1.5">
          {previews.length === 0 ? (
            <p className="text-body-sm text-txt-secondary text-center py-6">
              {totalCount === 0 ? 'No tasks yet' : 'All tasks completed'}
            </p>
          ) : (
            previews.map(task => (
              <div
                key={task.id}
                onClick={e => e.stopPropagation()}
                className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-bg-subtle transition-colors text-body-sm group/item"
              >
                <div className="flex items-center gap-2.5 overflow-hidden flex-1">
                  <button
                    type="button"
                    onClick={() => toggleTaskCompleted(task.id)}
                    className="w-4 h-4 rounded flex items-center justify-center border border-border bg-bg-card text-txt-muted hover:border-primary hover:text-primary transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    title="Mark complete"
                    aria-label={`Mark task ${task.title} complete`}
                  >
                    <Square className="w-3 h-3" />
                  </button>
                  <span
                    className="truncate text-txt-primary font-medium hover:text-primary transition-colors"
                    title={task.title}
                  >
                    {task.title}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {task.priority === 'high' && (
                    <span className="text-xs font-bold text-red-600 dark:text-red-400">
                      <Flag className="w-3.5 h-3.5 fill-current" />
                    </span>
                  )}
                  {task.dueDate && (
                    <span
                      className="text-mono-sm font-mono text-txt-secondary bg-bg-subtle px-1.5 py-0.5 rounded border border-border tabular-nums"
                      title={`Due: ${task.dueDate}`}
                    >
                      {task.dueDate.slice(5)}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Footer */}
      <div
        className="pt-4 border-t border-border/70 flex items-center justify-between text-label-lg"
        style={{ color: page.color }}
      >
        <span>Open Page</span>
        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </div>
    </div>
  );
};
