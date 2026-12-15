import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import { NavigationSection } from '../../types';
import { LayoutDashboard, CheckSquare, Flame, BookOpen, MoreHorizontal } from 'lucide-react';

export const MobileNav: React.FC = () => {
  const navigate = useNavigate();
  const { activeSection, settings, setIsMobileSidebarOpen } = useWorkspace();

  const items = [
    { id: 'dashboard' as NavigationSection, label: 'Today', icon: LayoutDashboard, path: '/dashboard' },
    { id: 'todo' as NavigationSection, label: 'Tasks', icon: CheckSquare, path: '/tasks' },
    { id: 'habits' as NavigationSection, label: 'Habits', icon: Flame, path: '/habits' },
    { id: 'journal' as NavigationSection, label: 'Journal', icon: BookOpen, path: '/journal' },
  ].filter((item) => {
    if (item.id === 'dashboard') return true;
    const mod = settings?.modules?.[item.id as keyof typeof settings.modules];
    return mod ? mod.enabled !== false : true;
  });

  return (
    <nav 
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-bg-sidebar/95 backdrop-blur-md border-t border-border flex items-center justify-around px-2 z-30 shadow-card transition-colors duration-200"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate(item.path)}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center flex-1 h-full py-1 text-label-md transition-all active:scale-95 cursor-pointer select-none ${
              isActive ? 'text-primary font-semibold' : 'text-txt-muted hover:text-txt-primary'
            }`}
          >
            {isActive && (
              <div className="absolute top-0 w-8 h-1 bg-primary rounded-full transition-opacity duration-150" />
            )}
            <Icon className={`w-5 h-5 mb-0.5 transition-colors ${isActive ? 'text-primary' : 'text-txt-muted'}`} />
            <span className="font-sans text-label-sm tracking-tight truncate max-w-full px-0.5">{item.label}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => setIsMobileSidebarOpen(true)}
        aria-label="More navigation"
        className="relative flex flex-col items-center justify-center flex-1 h-full py-1 text-label-md transition-all active:scale-95 cursor-pointer select-none text-txt-muted hover:text-txt-primary"
      >
        <MoreHorizontal className="w-5 h-5 mb-0.5 text-txt-muted" />
        <span className="font-sans text-label-sm tracking-tight truncate max-w-full px-0.5">More</span>
      </button>
    </nav>
  );
};
