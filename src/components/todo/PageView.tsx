import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Task, TaskFilter } from '../../types';
import { IconRenderer } from '../common/IconRegistry';
import { TaskItem } from './TaskItem';
import { TaskModal } from './TaskModal';
import { PageModal } from './PageModal';
import { formatLocalDate } from '../../db/indexedDB';
import { 
  Plus, 
  ArrowLeft, 
  Archive, 
  Edit3, 
  CheckSquare,
  Settings
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface PageViewProps {
  pageId: string;
  onBackToOverview: () => void;
  onOpenArchived: () => void;
}

export const PageView: React.FC<PageViewProps> = ({
  pageId,
  onBackToOverview,
  onOpenArchived,
}) => {
  const navigate = useNavigate();
  const { 
    pages, 
    tasks, 
    archivePage, 
    reorderTasksInPage, 
    setSelectedPageId 
  } = useWorkspace();

  const [activeFilter, setActiveFilter] = useState<TaskFilter>('all');
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [isPageModalOpen, setIsPageModalOpen] = useState(false);
  const [moveTaskModalTarget, setMoveTaskModalTarget] = useState<Task | null>(null);

  const activePages = pages.filter(p => !p.archived);
  const currentPage = pages.find(p => p.id === pageId);

  // Keyboard shortcut: N for new task in page
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable ||
        target.getAttribute('role') === 'textbox'
      );

      if (!isInput && e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setTaskToEdit(null);
        setIsTaskModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!currentPage) {
    return (
      <div className="p-8 text-center bg-bg-card border border-border rounded-2xl max-w-md mx-auto my-12">
        <p className="text-txt-secondary text-sm mb-4 font-medium">Page not found or archived.</p>
        <button
          onClick={onBackToOverview}
          className="h-10 px-4 bg-primary text-white rounded-xl text-xs font-bold shadow-xs hover:bg-primary-hover transition-colors"
        >
          Return to To-Do Overview
        </button>
      </div>
    );
  }

  const allPageTasks = tasks.filter(t => t.pageId === pageId);
  const totalTasks = allPageTasks.length;
  const completedTasks = allPageTasks.filter(t => t.completed).length;
  const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const todayStr = formatLocalDate(new Date());

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return allPageTasks.filter(task => {
      if (activeFilter === 'open') return !task.completed;
      if (activeFilter === 'completed') return task.completed;
      if (activeFilter === 'important') return task.important;
      if (activeFilter === 'today') {
        return (
          (task.dueDate === todayStr) || 
          (task.dueDate && task.dueDate < todayStr && !task.completed)
        );
      }
      return true;
    });
  }, [allPageTasks, activeFilter, todayStr]);

  // Sort tasks
  const sortedTasks = useMemo(() => {
    const incomplete = filteredTasks.filter(t => !t.completed).sort((a, b) => {
      if (a.important !== b.important) return a.important ? -1 : 1;

      if (a.dueDate && b.dueDate) {
        const diff = a.dueDate.localeCompare(b.dueDate);
        if (diff !== 0) return diff;
      } else if (a.dueDate) return -1;
      else if (b.dueDate) return 1;

      const priorityWeight: Record<string, number> = { high: 3, medium: 2, low: 1 };
      const pDiff = priorityWeight[b.priority] - priorityWeight[a.priority];
      if (pDiff !== 0) return pDiff;

      return a.order - b.order;
    });

    const completed = filteredTasks.filter(t => t.completed).sort((a, b) => {
      const aTime = a.completedAt ? new Date(a.completedAt).getTime() : 0;
      const bTime = b.completedAt ? new Date(b.completedAt).getTime() : 0;
      return bTime - aTime;
    });

    return [...incomplete, ...completed];
  }, [filteredTasks]);

  // Counts for filter pills
  const filterCounts = useMemo(() => {
    return {
      all: allPageTasks.length,
      open: allPageTasks.filter(t => !t.completed).length,
      important: allPageTasks.filter(t => t.important).length,
      completed: allPageTasks.filter(t => t.completed).length,
      today: allPageTasks.filter(t => t.dueDate === todayStr || (t.dueDate && t.dueDate < todayStr && !t.completed)).length,
    };
  }, [allPageTasks, todayStr]);

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetTaskId: string) => {
    e.preventDefault();
    const sourceTaskId = e.dataTransfer.getData('text/plain');
    if (!sourceTaskId || sourceTaskId === targetTaskId) return;

    const currentIds = sortedTasks.map(t => t.id);
    const sourceIndex = currentIds.indexOf(sourceTaskId);
    const targetIndex = currentIds.indexOf(targetTaskId);

    if (sourceIndex === -1 || targetIndex === -1) return;

    const reordered = [...currentIds];
    const [moved] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    await reorderTasksInPage(pageId, reordered);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Secondary Navigation (inside To-Do section) */}
      <aside className="w-full lg:w-64 flex-shrink-0 space-y-4">
        <button
          onClick={onBackToOverview}
          className="h-10 px-3.5 rounded-full flex items-center gap-2 text-label-lg text-txt-secondary hover:text-primary hover:bg-bg-card border border-transparent hover:border-border transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Pages Overview</span>
        </button>

        <div className="stitch-card p-4 space-y-1.5">
          <div className="text-label-sm uppercase tracking-wider text-txt-muted px-2 py-1.5 flex items-center justify-between">
            <span>Pages</span>
            <span className="text-label-sm bg-bg-subtle px-2 py-0.5 rounded-full text-txt-secondary font-mono font-bold border border-border tabular-nums">
              {activePages.length}
            </span>
          </div>

          <div className="space-y-1">
            {activePages.map(p => {
              const isSelected = p.id === pageId;
              const count = tasks.filter(t => t.pageId === p.id && !t.completed).length;

              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedPageId(p.id)}
                  className={`w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl text-body-sm transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-nav-activeBg text-nav-activeText font-semibold'
                      : 'text-txt-secondary hover:text-txt-primary hover:bg-bg-hover font-medium'
                  }`}
                >
                  <div className="flex items-center gap-3 truncate">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{
                        backgroundColor: `${p.color}1A`,
                        color: p.color,
                      }}
                    >
                      <IconRenderer name={p.icon} className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate">{p.name}</span>
                  </div>
                  {count > 0 && (
                    <span className="text-label-sm font-mono font-semibold px-2 py-0.5 rounded-full bg-bg-subtle text-txt-muted border border-border tabular-nums">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <hr className="my-2 border-border/70" />

          {/* Archived Link */}
          <button
            onClick={onOpenArchived}
            className="w-full h-10 flex items-center gap-2.5 px-3 rounded-xl text-label-md text-txt-muted hover:text-txt-primary hover:bg-bg-hover transition-colors cursor-pointer"
          >
            <Archive className="w-4 h-4 text-txt-muted" />
            <span>Archived Pages</span>
          </button>
        </div>
      </aside>

      {/* Main Page Content */}
      <div className="flex-1 space-y-6 min-w-0">
        {/* Page Header */}
        <div className="stitch-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <motion.div
              whileHover={{ scale: 1.05 }}
              className="w-14 h-14 rounded-full flex items-center justify-center flex-shrink-0"
              style={{
                backgroundColor: `${currentPage.color}1A`,
                color: currentPage.color,
              }}
            >
              <IconRenderer name={currentPage.icon} className="w-7 h-7" />
            </motion.div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-headline-lg text-txt-primary tracking-tight">{currentPage.name}</h1>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setIsPageModalOpen(true)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-txt-muted hover:text-txt-primary hover:bg-bg-subtle transition-colors cursor-pointer"
                  title="Edit page name, icon, or color"
                  aria-label="Edit page"
                >
                  <Edit3 className="w-4 h-4" />
                </motion.button>
              </div>
              <p className="text-body-sm text-txt-secondary font-medium mt-1 tabular-nums">
                {totalTasks} total tasks · {completedTasks} completed ({progressPercent}%)
              </p>
              {/* Progress Bar */}
              <div className="w-48 sm:w-64 h-1.5 bg-bg-subtle rounded-full mt-2.5 overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  style={{ backgroundColor: currentPage.color }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => archivePage(currentPage.id)}
              className="px-4 py-2 rounded-full text-label-lg text-txt-secondary hover:text-txt-primary bg-bg-subtle hover:bg-bg-hover border border-border flex items-center gap-2 transition-colors cursor-pointer"
              title="Archive page"
            >
              <Archive className="w-4 h-4 text-txt-muted" />
              <span>Archive</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 500, damping: 25 }}
              onClick={() => {
                setTaskToEdit(null);
                setMoveTaskModalTarget(null);
                setIsTaskModalOpen(true);
              }}
              className="px-5 py-2 rounded-full text-label-lg text-white bg-primary hover:bg-primary-hover flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
              <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 text-mono-sm font-mono bg-white/20 text-white rounded-md">
                N
              </kbd>
            </motion.button>

            {/* Module Settings Shortcut */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/settings?tab=todo')}
              className="w-10 h-10 bg-bg-subtle border border-border hover:bg-bg-hover text-txt-secondary hover:text-txt-primary rounded-full flex items-center justify-center transition-colors cursor-pointer"
              title="To-Do Settings"
              aria-label="To-Do Settings"
            >
              <Settings className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              id: 'all' as TaskFilter,
              label: 'All Tasks',
              count: filterCounts.all,
              badgeClass: 'bg-bg-subtle text-txt-secondary',
            },
            {
              id: 'open' as TaskFilter,
              label: 'Open',
              count: filterCounts.open,
              badgeClass: 'bg-stitch-amber-bg text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
            },
            {
              id: 'important' as TaskFilter,
              label: 'Important',
              count: filterCounts.important,
              badgeClass: 'bg-stitch-rose-bg text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
            },
            {
              id: 'completed' as TaskFilter,
              label: 'Completed',
              count: filterCounts.completed,
              badgeClass: 'bg-stitch-emerald-bg text-stitch-emerald dark:bg-emerald-950/40 dark:text-emerald-300',
            },
            {
              id: 'today' as TaskFilter,
              label: 'Today',
              count: filterCounts.today,
              badgeClass: 'bg-stitch-blue-bg text-primary dark:bg-blue-950/40 dark:text-blue-300',
            },
          ].map(f => {
            const isActive = activeFilter === f.id;
            return (
              <motion.button
                key={f.id}
                whileTap={{ scale: 0.95 }}
                onClick={() => setActiveFilter(f.id)}
                className={`px-4 py-1.5 rounded-full text-label-lg flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white shadow-sm'
                    : 'stitch-card text-txt-secondary hover:text-txt-primary hover:border-border-interactive'
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`text-label-sm tabular-nums px-2 py-0.5 rounded-full ${
                    isActive ? 'bg-bg-card text-primary' : f.badgeClass
                  }`}
                >
                  {f.count}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Task List */}
        <div className="space-y-2.5">
          {sortedTasks.length === 0 ? (
            <div className="stitch-card p-12 text-center">
              <CheckSquare className="w-10 h-10 text-txt-muted mx-auto mb-3 opacity-60" />
              <h3 className="text-title-lg text-txt-primary">No tasks in this view</h3>
              <p className="text-body-sm text-txt-muted mt-1 max-w-sm mx-auto">
                {activeFilter === 'all'
                  ? 'Get started by creating your first task in this page.'
                  : `No tasks match the "${activeFilter}" filter.`}
              </p>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setTaskToEdit(null);
                  setMoveTaskModalTarget(null);
                  setIsTaskModalOpen(true);
                }}
                className="mt-5 px-5 py-2.5 bg-primary text-white text-label-lg rounded-full inline-flex items-center gap-2 shadow-sm hover:bg-primary-hover cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Task</span>
              </motion.button>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {sortedTasks.map((task, index) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  serialNumber={index + 1}
                  isDraggable={activeFilter === 'all'}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onEdit={t => {
                    setMoveTaskModalTarget(null);
                    setTaskToEdit(t);
                    setIsTaskModalOpen(true);
                  }}
                  onMove={t => {
                    setTaskToEdit(null);
                    setMoveTaskModalTarget(t);
                    setIsTaskModalOpen(true);
                  }}
                />
              ))}
            </AnimatePresence>
          )}
        </div>

        {/* Add Task control at bottom */}
        {sortedTasks.length > 3 && (
          <div className="pt-2">
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setTaskToEdit(null);
                setMoveTaskModalTarget(null);
                setIsTaskModalOpen(true);
              }}
              className="w-full h-12 border border-dashed border-border hover:border-primary rounded-card text-label-lg text-txt-secondary hover:text-primary bg-bg-card hover:bg-bg-hover flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add another task to {currentPage.name}</span>
            </motion.button>
          </div>
        )}
      </div>

      {/* Task Modal */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setTaskToEdit(null);
          setMoveTaskModalTarget(null);
        }}
        taskToEdit={taskToEdit || moveTaskModalTarget}
        defaultPageId={pageId}
      />

      {/* Page Edit Modal */}
      <PageModal
        isOpen={isPageModalOpen}
        onClose={() => setIsPageModalOpen(false)}
        pageToEdit={currentPage}
      />
    </div>
  );
};
