import React, { Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AuthProvider } from './context/AuthContext';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { Toast } from './components/common/Toast';
import { NotFoundPage } from './components/common/NotFoundPage';

const loadDashboardModule = () => import('./components/dashboard/DashboardModule');
const loadTodoModule = () => import('./components/todo/TodoModule');
const loadCalendarModule = () => import('./components/calendar/CalendarModule');
const loadHabitModule = () => import('./components/habits/HabitModule');
const loadJournalModule = () => import('./components/journal/JournalModule');
const loadNotesModule = () => import('./components/notes/NotesModule');
const loadSettingsView = () => import('./components/settings/SettingsView');
const loadTimerModule = () => import('./features/timer/pages/TimerModule');

const preloadInitialRoute = (): Promise<unknown> => {
  if (typeof window === 'undefined') return Promise.resolve();
  let path = window.location.pathname;
  if (path === '/') {
    const startupBehavior = localStorage.getItem('my_workspace_startup_behavior') ?? 'landing_page';
    if (startupBehavior === 'last_visited') {
      const lastRoute = localStorage.getItem('my_workspace_last_route');
      path = lastRoute && lastRoute !== '/' && !lastRoute.startsWith('/settings') ? lastRoute : '/dashboard';
    } else {
      const landing = localStorage.getItem('my_workspace_default_landing') || 'dashboard';
      path = landing === 'tasks' ? '/tasks' : `/${landing}`;
    }
  }
  if (path.startsWith('/tasks') || path.startsWith('/pages') || path.startsWith('/todo')) {
    return loadTodoModule();
  }
  if (path.startsWith('/calendar')) {
    return loadCalendarModule();
  }
  if (path.startsWith('/habits')) {
    return loadHabitModule();
  }
  if (path.startsWith('/journal')) {
    return loadJournalModule();
  }
  if (path.startsWith('/notes')) {
    return loadNotesModule();
  }
  if (path.startsWith('/timer') || path.startsWith('/activity')) {
    return loadTimerModule();
  }
  if (path.startsWith('/settings')) {
    return loadSettingsView();
  }
  return loadDashboardModule();
};

// Kick off landing route chunk fetch immediately in parallel with IndexedDB startup
const initialRoutePromise = preloadInitialRoute();

// Code-split route modules to drastically reduce initial bundle size and optimize startup time
const DashboardModule = React.lazy(() => loadDashboardModule().then(m => ({ default: m.DashboardModule })));
const TodoModule = React.lazy(() => loadTodoModule().then(m => ({ default: m.TodoModule })));
const CalendarModule = React.lazy(() => loadCalendarModule().then(m => ({ default: m.CalendarModule })));
const HabitModule = React.lazy(() => loadHabitModule().then(m => ({ default: m.HabitModule })));
const JournalModule = React.lazy(() => loadJournalModule().then(m => ({ default: m.JournalModule })));
const NotesModule = React.lazy(() => loadNotesModule().then(m => ({ default: m.NotesModule })));
const SettingsView = React.lazy(() => loadSettingsView().then(m => ({ default: m.SettingsView })));
const TimerModule = React.lazy(() => loadTimerModule().then(m => ({ default: m.TimerModule })));
const SearchModal = React.lazy(() => import('./components/modals/SearchModal').then(m => ({ default: m.SearchModal })));
const AIDrawer = React.lazy(() => import('./components/ai/AIDrawer').then(m => ({ default: m.AIDrawer })));

const ModuleLoadingFallback: React.FC = () => (
  <div className="px-6 md:px-8 py-6 max-w-5xl mx-auto space-y-6 animate-pulse">
    <div className="h-8 bg-bg-card/70 rounded-control w-48 border border-border/40" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="h-28 bg-bg-card/70 rounded-card border border-border/40" />
      <div className="h-28 bg-bg-card/70 rounded-card border border-border/40" />
      <div className="h-28 bg-bg-card/70 rounded-card border border-border/40" />
    </div>
    <div className="h-72 bg-bg-card/70 rounded-card border border-border/40" />
  </div>
);

const RootRedirect: React.FC = () => {
  const { settings } = useWorkspace();
  const startupBehavior = settings.globalPreferences?.startupBehavior ?? 'landing_page';

  if (startupBehavior === 'last_visited') {
    const lastRoute = localStorage.getItem('my_workspace_last_route');
    if (lastRoute && lastRoute !== '/' && !lastRoute.startsWith('/settings')) {
      return <Navigate to={lastRoute} replace />;
    }
  }

  const landing = settings.general?.defaultLandingPage || 'dashboard';
  const target = landing === 'tasks' ? '/tasks' : `/${landing}`;
  return <Navigate to={target} replace />;
};

const WorkspaceContent: React.FC = () => {
  const { isInitialized, loadProgress, loadStage, isSearchOpen, isAIDrawerOpen, errorMessage } = useWorkspace();
  const [isRouteReady, setIsRouteReady] = useState(false);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    initialRoutePromise
      .then(() => {
        if (active) setIsRouteReady(true);
      })
      .catch(() => {
        if (active) setIsRouteReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const effectiveProgress =
    isInitialized && isRouteReady
      ? 100
      : Math.min(99, Math.max(loadProgress, 15) + (isRouteReady ? 10 : 0));

  // Track last visited route for 'last_visited' startup behavior
  useEffect(() => {
    if (location.pathname && location.pathname !== '/' && !location.pathname.startsWith('/settings')) {
      localStorage.setItem('my_workspace_last_route', location.pathname + location.search);
    }
  }, [location.pathname, location.search]);

  if (errorMessage) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center p-4">
        <div className="bg-bg-card border border-red-500/30 rounded-2xl p-6 max-w-md w-full shadow-modal text-center space-y-3">
          <div className="text-red-500 font-bold text-base font-serif">Database Error</div>
          <p className="text-xs text-txt-secondary leading-relaxed">{errorMessage}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-primary text-white text-xs font-semibold rounded-xl shadow-xs hover:bg-primary-hover transition-colors"
          >
            Reload Workspace
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-bg-main flex transition-colors duration-200">
      {/* Stationary Full-Height Sidebar */}
      <Sidebar />

      {/* Main Layout Column: Independently Scrollable Content */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative bg-bg-main">
        <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 bg-bg-main pb-20 md:pb-6 scrollbar-thin">
          {!isInitialized || !isRouteReady ? (
            <div className="min-h-[70vh] flex items-center justify-center p-6">
              <div className="w-full max-w-xs flex flex-col items-center gap-3">
                <div className="w-10 h-10 rounded-control btn-primary flex items-center justify-center font-bold text-title-lg shadow-2xs">
                  W
                </div>
                <div className="w-full flex items-center justify-between text-label-md text-txt-secondary font-sans">
                  <span>{isRouteReady ? loadStage : 'Loading Workspace...'}</span>
                  <span className="tabular-nums font-semibold text-txt-primary">{effectiveProgress}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Workspace loading progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={effectiveProgress}
                  className="w-full h-1.5 rounded-full bg-bg-subtle overflow-hidden border border-border/50"
                >
                  <div
                    className="h-full bg-primary rounded-full transition-[width] duration-200 ease-out"
                    style={{ width: `${effectiveProgress}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <Suspense fallback={<ModuleLoadingFallback />}>
              <Routes location={location}>
                <Route path="/" element={<RootRedirect />} />
                <Route path="/dashboard" element={<DashboardModule />} />
                <Route path="/tasks" element={<TodoModule />} />
                <Route path="/pages" element={<TodoModule />} />
                <Route path="/pages/:pageId" element={<TodoModule />} />
                <Route path="/calendar" element={<CalendarModule />} />
                <Route path="/habits" element={<HabitModule />} />
                <Route path="/journal" element={<JournalModule />} />
                <Route path="/journal/:date" element={<JournalModule />} />
                <Route path="/notes" element={<NotesModule />} />
                <Route path="/notes/:noteId" element={<NotesModule />} />
                <Route path="/timer" element={<TimerModule />} />
                <Route path="/activity" element={<Navigate to="/timer" replace />} />
                <Route path="/settings" element={<SettingsView />} />
                <Route path="/todo" element={<Navigate to="/tasks" replace />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          )}
        </main>
      </div>

      <MobileNav />
      {isInitialized && isSearchOpen && (
        <Suspense fallback={null}>
          <SearchModal />
        </Suspense>
      )}
      {isInitialized && isAIDrawerOpen && (
        <Suspense fallback={null}>
          <AIDrawer />
        </Suspense>
      )}
      <Toast />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <WorkspaceContent />
      </WorkspaceProvider>
    </AuthProvider>
  );
}

export default App;
