import React, { useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  Flame,
  BookOpen,
  FileText,
  Timer,
  Search,
  Sparkles,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ChevronDown,
  ChevronRight,
  Menu,
} from 'lucide-react';
import { DateSelectorPopover } from './DateSelectorPopover';
import { ProfileDropdown } from './ProfileDropdown';

interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: React.FC<{ className?: string }>;
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Today', path: '/dashboard', icon: LayoutDashboard },
  { id: 'todo', label: 'Tasks', path: '/tasks', icon: CheckSquare },
  { id: 'habits', label: 'Habits', path: '/habits', icon: Flame },
  { id: 'journal', label: 'Journal', path: '/journal', icon: BookOpen },
];

const MORE_NAV_ITEMS: NavItem[] = [
  { id: 'calendar', label: 'Calendar', path: '/calendar', icon: Calendar },
  { id: 'notes', label: 'Notes', path: '/notes', icon: FileText },
  { id: 'timer', label: 'Timer', path: '/timer', icon: Timer },
];

export const Sidebar: React.FC = () => {
  const {
    isSidebarCollapsed,
    toggleSidebar,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    toggleMobileSidebar,
    setIsSearchOpen,
    setIsAIDrawerOpen,
    setSelectedPageId,
    settings,
  } = useWorkspace();
  const location = useLocation();
  const navigate = useNavigate();

  const filterEnabled = (items: NavItem[]) =>
    items.filter((item) => {
      if (item.id === 'dashboard') return true;
      const mod = settings?.modules?.[item.id as keyof typeof settings.modules];
      return mod ? mod.enabled !== false : true;
    });

  const visiblePrimaryItems = useMemo(() => filterEnabled(PRIMARY_NAV_ITEMS), [settings?.modules]);
  const visibleMoreItems = useMemo(() => filterEnabled(MORE_NAV_ITEMS), [settings?.modules]);
  const [isMoreOpen, setIsMoreOpen] = React.useState(
    () =>
      location.pathname.startsWith('/calendar') ||
      location.pathname.startsWith('/notes') ||
      location.pathname.startsWith('/timer') ||
      location.pathname.startsWith('/activity')
  );

  // Prevent background scrolling when mobile drawer is open
  useEffect(() => {
    if (isMobileSidebarOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isMobileSidebarOpen]);

  // Determine active item from current route
  const isItemActive = (path: string) => {
    if (path === '/tasks') {
      return (
        location.pathname === '/tasks' ||
        location.pathname === '/todo' ||
        location.pathname.startsWith('/pages')
      );
    }
    if (path === '/journal') {
      return location.pathname.startsWith('/journal');
    }
    if (path === '/notes') {
      return location.pathname.startsWith('/notes');
    }
    if (path === '/timer') {
      return location.pathname.startsWith('/timer') || location.pathname.startsWith('/activity');
    }
    return location.pathname === path;
  };

  const isSettingsActive = location.pathname.startsWith('/settings');

  const handleNavClick = (path: string) => {
    if (path === '/tasks') {
      setSelectedPageId(null);
    }
    navigate(path);
    if (isMobileSidebarOpen) {
      setIsMobileSidebarOpen(false);
    }
  };

  const activeNavClasses =
    'bg-nav-activeBg text-nav-activeText border border-primary/20 font-semibold shadow-2xs';
  const inactiveNavClasses =
    'text-txt-secondary hover:bg-bg-subtle hover:text-txt-primary border border-transparent font-medium';

  return (
    <>
      {/* Mobile Drawer Trigger (Floating button for mobile viewports) */}
      <button
        type="button"
        onClick={toggleMobileSidebar}
        className="md:hidden fixed top-3 left-3 z-30 w-9 h-9 rounded-control bg-bg-card/95 backdrop-blur-md border border-border shadow-2xs flex items-center justify-center text-txt-secondary hover:text-txt-primary hover:bg-bg-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-label="Open navigation drawer"
      >
        <Menu className="w-4 h-4" />
      </button>

      {/* Desktop Stationary Sidebar */}
      <aside
        aria-label="Main Navigation"
        className={`hidden md:flex flex-col justify-between h-full border-r border-border bg-bg-sidebar text-txt-primary shadow-2xs transition-[width] duration-300 ease-in-out shrink-0 select-none z-30 ${
          isSidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Top & Scrollable Middle */}
        <div className="flex flex-col flex-1 min-h-0">
          {/* 1. BRAND HEADER: Logo, Workspace Name & Collapse Button */}
          {isSidebarCollapsed ? (
            <div className="h-16 flex items-center justify-center border-b border-border-subtle shrink-0 px-2">
              <button
                type="button"
                onClick={toggleSidebar}
                title="Expand sidebar (Ctrl+B)"
                aria-label="Expand sidebar"
                className="w-10 h-10 rounded-control hover:bg-bg-subtle text-txt-muted hover:text-txt-primary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <PanelLeftOpen className="w-[18px] h-[18px]" />
              </button>
            </div>
          ) : (
            <div className="px-4 pt-5 pb-3 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleNavClick('/dashboard')}
                className="flex items-center gap-2.5 cursor-pointer min-w-0 group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-control"
                title="My Workspace"
              >
                <span className="w-7 h-7 rounded-control btn-primary flex items-center justify-center font-bold text-title-md shrink-0 shadow-2xs">
                  W
                </span>
                <span className="font-semibold text-title-md text-txt-primary tracking-tight truncate">
                  My Workspace
                </span>
              </button>
              <button
                type="button"
                onClick={toggleSidebar}
                title="Collapse sidebar (Ctrl+B)"
                aria-label="Collapse sidebar"
                className="p-1.5 rounded-control hover:bg-bg-subtle text-txt-muted hover:text-txt-primary flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <PanelLeftClose className="w-[18px] h-[18px]" />
              </button>
            </div>
          )}

          {/* 2. SEARCH & AI ASSISTANT: Command Triggers */}
          {isSidebarCollapsed ? (
            <div className="px-2 py-2.5 shrink-0 flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                title="Search workspace (Ctrl+K)"
                aria-label="Search workspace"
                className="w-10 h-10 rounded-control bg-bg-subtle border border-border hover:border-primary/40 hover:bg-bg-hover text-txt-muted hover:text-txt-primary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsAIDrawerOpen(true)}
                title="AI Assistant (Ctrl+J)"
                aria-label="Open AI Assistant"
                className="w-10 h-10 rounded-control bg-primary/10 border border-primary/25 hover:bg-primary/15 text-primary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="px-4 py-2 shrink-0 space-y-1.5">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                title="Search workspace (Ctrl+K)"
                aria-label="Search workspace"
                className="w-full px-3 py-1.5 rounded-control border border-border bg-bg-subtle hover:bg-bg-hover hover:border-primary/40 text-txt-muted hover:text-txt-primary flex items-center justify-between text-body-sm transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Search className="w-4 h-4 text-txt-muted group-hover:text-primary transition-colors shrink-0" />
                  <span className="truncate">Search workspace</span>
                </span>
                <kbd className="font-mono text-mono-sm text-txt-muted bg-bg-card border border-border px-1.5 py-0.5 rounded shrink-0">
                  Ctrl K
                </kbd>
              </button>
              <button
                type="button"
                onClick={() => setIsAIDrawerOpen(true)}
                title="Open AI Assistant (Ctrl+J)"
                aria-label="Open AI Assistant"
                className="w-full px-3 py-1.5 rounded-control border border-primary/25 bg-primary/10 hover:bg-primary/15 text-primary flex items-center justify-between text-body-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="truncate">AI Assistant</span>
                </span>
                <kbd className="font-mono text-mono-sm text-primary/80 bg-bg-card border border-primary/25 px-1.5 py-0.5 rounded shrink-0">
                  Ctrl J
                </kbd>
              </button>
            </div>
          )}

          {/* 3. MAIN NAVIGATION: Scrollable Module Navigation */}
          <nav
            aria-label="Primary"
            className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 space-y-5 scrollbar-thin"
          >
            <div className="space-y-1">
              {!isSidebarCollapsed && (
                <div className="px-2.5 mb-1 text-label-sm uppercase tracking-wider text-txt-muted select-none">
                  Navigation
                </div>
              )}

              {visiblePrimaryItems.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item.path);

                return isSidebarCollapsed ? (
                  <div key={item.id} className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.path)}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={active ? 'page' : undefined}
                      className={`w-10 h-10 rounded-control flex items-center justify-center transition-colors duration-fast cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active ? activeNavClasses : inactiveNavClasses
                      }`}
                    >
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                          active
                            ? 'text-nav-activeText'
                            : 'text-txt-secondary group-hover:text-txt-primary'
                        }`}
                      />
                    </button>
                  </div>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.path)}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-body-sm transition-colors duration-fast text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      active ? activeNavClasses : inactiveNavClasses
                    }`}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                        active
                          ? 'text-nav-activeText'
                          : 'text-txt-secondary group-hover:text-txt-primary'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {visibleMoreItems.length > 0 && (
              <div className="space-y-1">
                {!isSidebarCollapsed && (
                  <button
                    type="button"
                    onClick={() => setIsMoreOpen((prev) => !prev)}
                    className="w-full px-2.5 py-1 flex items-center justify-between text-label-sm uppercase tracking-wider text-txt-muted hover:text-txt-secondary select-none cursor-pointer rounded-control"
                    aria-expanded={isMoreOpen}
                  >
                    <span>More</span>
                    {isMoreOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                {(isSidebarCollapsed || isMoreOpen) && (
                  <div className="space-y-1">
                    {visibleMoreItems.map((item) => {
                      const Icon = item.icon;
                      const active = isItemActive(item.path);

                      return isSidebarCollapsed ? (
                        <div key={item.id} className="flex justify-center">
                          <button
                            type="button"
                            onClick={() => handleNavClick(item.path)}
                            title={item.label}
                            aria-label={item.label}
                            aria-current={active ? 'page' : undefined}
                            className={`w-10 h-10 rounded-control flex items-center justify-center transition-colors duration-fast cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                              active ? activeNavClasses : inactiveNavClasses
                            }`}
                          >
                            <Icon
                              className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                                active
                                  ? 'text-nav-activeText'
                                  : 'text-txt-secondary group-hover:text-txt-primary'
                              }`}
                            />
                          </button>
                        </div>
                      ) : (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavClick(item.path)}
                          aria-label={item.label}
                          aria-current={active ? 'page' : undefined}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-body-sm transition-colors duration-fast text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                            active ? activeNavClasses : inactiveNavClasses
                          }`}
                        >
                          <Icon
                            className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                              active
                                ? 'text-nav-activeText'
                                : 'text-txt-secondary group-hover:text-txt-primary'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 4. WORKSPACE CONTROLS: Date Selector & Appearance */}
            <div className="pt-3 border-t border-border-subtle space-y-1">
              {!isSidebarCollapsed && (
                <div className="px-2.5 mb-1 text-label-sm uppercase tracking-wider text-txt-muted select-none">
                  Workspace
                </div>
              )}
              <DateSelectorPopover isCollapsed={isSidebarCollapsed} />
            </div>
          </nav>
        </div>

        {/* 5. BOTTOM SECTION: Settings & Profile */}
        <div className="shrink-0 p-3 border-t border-border-subtle overflow-visible relative space-y-1.5">
          {isSidebarCollapsed ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => handleNavClick('/settings')}
                title="Settings"
                aria-label="Settings"
                aria-current={isSettingsActive ? 'page' : undefined}
                className={`w-10 h-10 rounded-control flex items-center justify-center transition-colors duration-fast cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isSettingsActive ? activeNavClasses : inactiveNavClasses
                }`}
              >
                <Settings
                  className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                    isSettingsActive
                      ? 'text-nav-activeText'
                      : 'text-txt-secondary group-hover:text-txt-primary'
                  }`}
                />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleNavClick('/settings')}
              aria-label="Settings"
              aria-current={isSettingsActive ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-body-sm transition-colors duration-fast text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isSettingsActive ? activeNavClasses : inactiveNavClasses
              }`}
            >
              <Settings
                className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                  isSettingsActive
                    ? 'text-nav-activeText'
                    : 'text-txt-secondary group-hover:text-txt-primary'
                }`}
              />
              <span className="truncate">Settings</span>
            </button>
          )}

          <ProfileDropdown isCollapsed={isSidebarCollapsed} onNavigate={() => {}} />
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer (with backdrop) */}
      {isMobileSidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            onClick={() => setIsMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs cursor-pointer z-40 transition-opacity duration-200"
            aria-label="Close navigation backdrop"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
                setIsMobileSidebarOpen(false);
              }
            }}
          />

          {/* Slide-out Drawer */}
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation drawer"
            className="relative z-50 w-72 max-w-[85vw] h-full bg-bg-sidebar text-txt-primary border-r border-border shadow-modal flex flex-col justify-between transition-transform duration-200 ease-out"
          >
              {/* Top Row: Workspace Brand & Close Button */}
              <div className="px-4 pt-5 pb-3 flex items-center justify-between border-b border-border-subtle shrink-0">
                <button
                  type="button"
                  onClick={() => handleNavClick('/dashboard')}
                  className="flex items-center gap-2.5 cursor-pointer text-left"
                >
                  <span className="w-7 h-7 rounded-control btn-primary flex items-center justify-center font-bold text-title-md shrink-0 shadow-2xs">
                    W
                  </span>
                  <span className="font-semibold text-title-md text-txt-primary tracking-tight">
                    My Workspace
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className="w-9 h-9 rounded-control border border-border bg-bg-card hover:bg-bg-subtle text-txt-secondary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Close navigation drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile Search & AI Assistant */}
              <div className="px-4 pt-3 pb-1 shrink-0 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileSidebarOpen(false);
                    setIsSearchOpen(true);
                  }}
                  className="w-full px-3 py-1.5 rounded-control border border-border bg-bg-subtle hover:bg-bg-hover text-txt-muted hover:text-txt-primary flex items-center justify-between text-body-sm transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Search className="w-4 h-4 text-txt-muted shrink-0" />
                    <span className="truncate">Search workspace</span>
                  </span>
                  <kbd className="font-mono text-mono-sm text-txt-muted bg-bg-card border border-border px-1.5 py-0.5 rounded shrink-0">
                    Ctrl K
                  </kbd>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileSidebarOpen(false);
                    setIsAIDrawerOpen(true);
                  }}
                  className="w-full px-3 py-1.5 rounded-control border border-primary/25 bg-primary/10 hover:bg-primary/15 text-primary flex items-center justify-between text-body-sm font-medium transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span className="truncate">AI Assistant</span>
                  </span>
                  <kbd className="font-mono text-mono-sm text-primary/80 bg-bg-card border border-primary/25 px-1.5 py-0.5 rounded shrink-0">
                    Ctrl J
                  </kbd>
                </button>
              </div>

              {/* Scrollable Navigation List */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5 scrollbar-thin">
                <div className="space-y-1">
                  <div className="px-2.5 mb-1 text-label-sm uppercase tracking-wider text-txt-muted select-none">
                    Navigation
                  </div>
                  {visiblePrimaryItems.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActive(item.path);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavClick(item.path)}
                        aria-current={active ? 'page' : undefined}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-body-sm transition-colors text-left cursor-pointer ${
                          active ? activeNavClasses : inactiveNavClasses
                        }`}
                      >
                        <Icon
                          className={`w-[18px] h-[18px] shrink-0 ${
                            active ? 'text-nav-activeText' : 'text-txt-secondary'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {visibleMoreItems.length > 0 && (
                  <div className="space-y-1">
                    <div className="px-2.5 mb-1 text-label-sm uppercase tracking-wider text-txt-muted select-none">
                      More
                    </div>
                    {visibleMoreItems.map((item) => {
                      const Icon = item.icon;
                      const active = isItemActive(item.path);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavClick(item.path)}
                          aria-current={active ? 'page' : undefined}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-body-sm transition-colors text-left cursor-pointer ${
                            active ? activeNavClasses : inactiveNavClasses
                          }`}
                        >
                          <Icon
                            className={`w-[18px] h-[18px] shrink-0 ${
                              active ? 'text-nav-activeText' : 'text-txt-secondary'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Mobile Workspace Controls */}
                <div className="pt-3 border-t border-border-subtle space-y-1">
                  <div className="px-2.5 mb-1 text-label-sm uppercase tracking-wider text-txt-muted select-none">
                    Workspace
                  </div>
                  <DateSelectorPopover
                    isCollapsed={false}
                    onNavigate={() => setIsMobileSidebarOpen(false)}
                  />
                </div>
              </div>

              {/* Mobile Bottom Section: Settings & Profile */}
              <div className="shrink-0 p-3 border-t border-border-subtle space-y-1.5">
                <button
                  type="button"
                  onClick={() => handleNavClick('/settings')}
                  aria-current={isSettingsActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-body-sm transition-colors text-left cursor-pointer ${
                    isSettingsActive ? activeNavClasses : inactiveNavClasses
                  }`}
                >
                  <Settings
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isSettingsActive ? 'text-nav-activeText' : 'text-txt-secondary'
                    }`}
                  />
                  <span className="truncate">Settings</span>
                </button>
                <ProfileDropdown
                  isCollapsed={false}
                  onNavigate={() => setIsMobileSidebarOpen(false)}
                />
              </div>
            </aside>
          </div>
        )}
    </>
  );
};
