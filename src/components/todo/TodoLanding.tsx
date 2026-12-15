import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Task, TaskFilter } from '../../types';
import { PageCard } from './PageCard';
import { PageModal } from './PageModal';
import { TaskModal } from './TaskModal';
import { ArchivedPagesModal } from './ArchivedPagesModal';
import { TaskItem } from './TaskItem';
import { formatLocalDate } from '../../db/indexedDB';
import {
  Plus,
  Archive,
  FolderPlus,
  Settings,
  LayoutGrid,
  List,
  CheckSquare,
} from 'lucide-react';
import { AnimatePresence } from 'framer-motion';

interface TodoLandingProps {
  onOpenPage: (pageId: string) => void;
}

type TodoViewMode = 'category' | 'list';

export const TodoLanding: React.FC<TodoLandingProps> = ({ onOpenPage }) => {
  const { pages, tasks, reorderPages } = useWorkspace();
  const navigate = useNavigate();

  const [activeFilter, setActiveFilter] = useState<TaskFilter>('all');
  const [viewMode, setViewMode] = useState<TodoViewMode>('category');
  const [isPageModalOpen, setIsPageModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);

  const activePages = pages.filter(p => !p.archived);
  const archivedPagesCount = pages.filter(p => p.archived).length;
  const pageMap = useMemo(() => new Map(activePages.map(p => [p.id, p])), [activePages]);

  const todayStr = formatLocalDate(new Date());

  // Global counts across active pages
  const activePageIds = useMemo(() => new Set(activePages.map(p => p.id)), [activePages]);
  const activeTasks = useMemo(
    () => tasks.filter(t => activePageIds.has(t.pageId)),
    [tasks, activePageIds]
  );

  const totalTasks = activeTasks.length;
  const openTasks = activeTasks.filter(t => !t.completed).length;
  const importantTasks = activeTasks.filter(t => t.important && !t.completed).length;
  const completedTasks = activeTasks.filter(t => t.completed).length;
  const todayTasks = activeTasks.filter(
    t => t.dueDate === todayStr || (t.dueDate && t.dueDate < todayStr && !t.completed)
  ).length;

  // Filtered & sorted tasks across all pages
  const filteredTasksAcrossPages = useMemo(() => {
    const filtered = activeTasks.filter(task => {
      if (activeFilter === 'open') return !task.completed;
      if (activeFilter === 'completed') return task.completed;
      if (activeFilter === 'important') return task.important;
      if (activeFilter === 'today') {
        return (
          task.dueDate === todayStr ||
          (task.dueDate && task.dueDate < todayStr && !task.completed)
        );
      }
      return true;
    });

    const priorityWeight: Record<string, number> = { high: 3, medium: 2, low: 1 };
    const incomplete = filtered
      .filter(t => !t.completed)
      .sort((a, b) => {
        if (a.important !== b.important) return a.important ? -1 : 1;
        if (a.dueDate && b.dueDate) {
          const diff = a.dueDate.localeCompare(b.dueDate);
          if (diff !== 0) return diff;
        } else if (a.dueDate) return -1;
        else if (b.dueDate) return 1;
        const pDiff = priorityWeight[b.priority] - priorityWeight[a.priority];
        if (pDiff !== 0) return pDiff;
        return a.order - b.order;
      });

    const completed = filtered
      .filter(t => t.completed)
      .sort((a, b) => {
        const aTime = a.completedAt ? new Date(a.completedAt).getTime() : 0;
        const bTime = b.completedAt ? new Date(b.completedAt).getTime() : 0;
        return bTime - aTime;
      });

    return [...incomplete, ...completed];
  }, [activeTasks, activeFilter, todayStr]);

  // Drag and drop for page cards
  const handleCardDragStart = (e: React.DragEvent, pageId: string) => {
    e.dataTransfer.setData('text/plain', pageId);
  };

  const handleCardDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleCardDrop = async (e: React.DragEvent, targetPageId: string) => {
    e.preventDefault();
    const sourcePageId = e.dataTransfer.getData('text/plain');
    if (!sourcePageId || sourcePageId === targetPageId) return;

    const currentIds = activePages.map(p => p.id);
    const sourceIndex = currentIds.indexOf(sourcePageId);
    const targetIndex = currentIds.indexOf(targetPageId);

    if (sourceIndex === -1 || targetIndex === -1) return;

    const reordered = [...currentIds];
    const [moved] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    await reorderPages(reordered);
  };

  const filterOptions: {
    id: TaskFilter;
    label: string;
    count: number;
    badgeClass: string;
  }[] = [
    {
      id: 'all',
      label: 'All Tasks',
      count: totalTasks,
      badgeClass: 'bg-bg-subtle text-txt-secondary',
    },
    {
      id: 'open',
      label: 'Open',
      count: openTasks,
      badgeClass: 'bg-stitch-amber-bg text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
    },
    {
      id: 'important',
      label: 'Important',
      count: importantTasks,
      badgeClass: 'bg-stitch-rose-bg text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
    },
    {
      id: 'completed',
      label: 'Completed',
      count: completedTasks,
      badgeClass: 'bg-stitch-emerald-bg text-stitch-emerald dark:bg-emerald-950/40 dark:text-emerald-300',
    },
    {
      id: 'today',
      label: 'Today',
      count: todayTasks,
      badgeClass: 'bg-stitch-blue-bg text-primary dark:bg-blue-950/40 dark:text-blue-300',
    },
  ];

  const showTaskListPanel = viewMode === 'list' || activeFilter !== 'all';

  return (
    <div className="flex flex-col gap-8">
      {/* Editorial Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-border/80">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-sm text-primary uppercase tracking-widest">
              Task Workspace
            </span>
            <h1 className="text-display-lg text-txt-primary tracking-tight tabular-nums">
              To-Do
            </h1>
          </div>

          <div className="flex flex-wrap items-baseline gap-6 sm:gap-8">
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-primary">{totalTasks}</span>
              <span className="metric-secondary text-txt-secondary">total tasks</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-amber-600 dark:text-amber-400">{openTasks}</span>
              <span className="metric-secondary text-txt-secondary">open</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-emerald dark:text-emerald-400">
                {completedTasks}
              </span>
              <span className="metric-secondary text-txt-secondary">completed</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-violet dark:text-violet-400">
                {activePages.length}
              </span>
              <span className="metric-secondary text-txt-secondary">pages</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {archivedPagesCount > 0 && (
            <button
              type="button"
              onClick={() => setIsArchivedModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full stitch-card text-txt-secondary hover:text-txt-primary hover:border-border-interactive transition-colors text-label-lg cursor-pointer"
            >
              <Archive className="w-4 h-4 text-txt-muted" />
              <span>Archived ({archivedPagesCount})</span>
            </button>
          )}

          {activePages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setTaskToEdit(null);
                setIsTaskModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full stitch-card text-txt-primary hover:border-primary transition-colors text-label-lg cursor-pointer"
            >
              <Plus className="w-4 h-4 text-primary" />
              <span>New Task</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsPageModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-primary text-white hover:bg-primary-hover shadow-sm transition-colors text-label-lg cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            <span>New Page</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/settings?tab=todo')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full stitch-card text-txt-secondary hover:text-txt-primary hover:border-border-interactive transition-colors cursor-pointer"
            title="To-Do Settings"
            aria-label="To-Do Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Filter Bar & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {filterOptions.map(f => {
            const isActive = activeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFilter(f.id)}
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full transition-colors cursor-pointer text-label-lg ${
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
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {/* Category vs List View Switcher */}
          <div className="tab-group rounded-full p-1" role="group" aria-label="View mode">
            <button
              type="button"
              onClick={() => setViewMode('category')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-md transition-colors cursor-pointer ${
                viewMode === 'category'
                  ? 'bg-bg-card text-txt-primary shadow-xs font-semibold'
                  : 'text-txt-secondary hover:text-txt-primary'
              }`}
              title="Category card view"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Category</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-bg-card text-txt-primary shadow-xs font-semibold'
                  : 'text-txt-secondary hover:text-txt-primary'
              }`}
              title="List view"
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
          </div>

          {viewMode === 'category' && (
            <div className="hidden sm:flex items-center gap-3">
              <h2 className="text-label-md text-txt-secondary uppercase tracking-wider tabular-nums">
                Pages ({activePages.length})
              </h2>
              <span className="text-body-sm text-txt-muted">Drag cards to reorder</span>
            </div>
          )}
        </div>
      </div>

      {/* List View or Cross-Page Filtered Task List */}
      {showTaskListPanel && (
        <section className="stitch-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/80">
            <div className="flex items-center gap-2.5">
              <h2 className="text-title-lg text-txt-primary tracking-tight capitalize">
                {activeFilter === 'all' ? 'All Tasks' : `${activeFilter} Tasks`}
              </h2>
              <span className="text-label-sm px-2.5 py-0.5 rounded-full bg-bg-subtle text-txt-secondary border border-border tabular-nums">
                {filteredTasksAcrossPages.length}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {activeFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="text-label-md text-primary hover:underline cursor-pointer"
                >
                  Clear filter
                </button>
              )}
              {activePages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTaskToEdit(null);
                    setIsTaskModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary text-white hover:bg-primary-hover text-label-md transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredTasksAcrossPages.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CheckSquare className="w-9 h-9 text-txt-muted mx-auto opacity-60" />
                <p className="text-body-md text-txt-secondary font-medium">
                  {activeFilter === 'all'
                    ? 'No tasks yet across your pages.'
                    : `No tasks match the "${activeFilter}" filter.`}
                </p>
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                {filteredTasksAcrossPages.map((task, idx) => {
                  const parentPage = pageMap.get(task.pageId);
                  return (
                    <div key={task.id} className="space-y-1">
                      {parentPage && (
                        <div className="flex items-center gap-1.5 px-2">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: parentPage.color }}
                          />
                          <button
                            type="button"
                            onClick={() => onOpenPage(parentPage.id)}
                            className="text-label-sm text-txt-muted hover:text-primary transition-colors cursor-pointer"
                          >
                            {parentPage.name}
                          </button>
                        </div>
                      )}
                      <TaskItem
                        task={task}
                        serialNumber={idx + 1}
                        onEdit={t => {
                          setTaskToEdit(t);
                          setIsTaskModalOpen(true);
                        }}
                        onMove={t => {
                          setTaskToEdit(t);
                          setIsTaskModalOpen(true);
                        }}
                      />
                    </div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </section>
      )}

      {/* Category View: Airy Editorial Pages Grid */}
      {viewMode === 'category' && (
        <section className="space-y-4">
          <div className="flex sm:hidden items-center justify-between">
            <h2 className="text-label-md text-txt-secondary uppercase tracking-wider tabular-nums">
              Pages ({activePages.length})
            </h2>
          </div>

          {activePages.length === 0 ? (
            <div className="stitch-card p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-primary-light text-primary flex items-center justify-center mx-auto mb-2">
                <FolderPlus className="w-6 h-6" />
              </div>
              <h3 className="text-title-lg text-txt-primary">No active pages</h3>
              <p className="text-body-sm text-txt-muted max-w-sm mx-auto">
                Create your first page to start organizing tasks, projects, and personal routines.
              </p>
              <button
                type="button"
                onClick={() => setIsPageModalOpen(true)}
                className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-white text-label-lg shadow-sm hover:bg-primary-hover cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create Page</span>
              </button>
            </div>
          ) : (
            <div
              className={`grid gap-6 items-stretch ${
                activePages.length === 4
                  ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
                  : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {activePages.map(page => (
                <div
                  key={page.id}
                  draggable
                  onDragStart={e => handleCardDragStart(e, page.id)}
                  onDragOver={handleCardDragOver}
                  onDrop={e => handleCardDrop(e, page.id)}
                  className="h-full"
                >
                  <PageCard
                    page={page}
                    onOpenPage={onOpenPage}
                    onEditPage={() => {}}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modals */}
      <PageModal
        isOpen={isPageModalOpen}
        onClose={() => setIsPageModalOpen(false)}
      />

      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setTaskToEdit(null);
        }}
        taskToEdit={taskToEdit}
      />

      <ArchivedPagesModal
        isOpen={isArchivedModalOpen}
        onClose={() => setIsArchivedModalOpen(false)}
      />
    </div>
  );
};
