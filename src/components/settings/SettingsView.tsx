import React from 'react';
import { useNavigate } from 'react-router-dom';
import { SettingsContent } from './SettingsContent';
import { Sliders, ArrowLeft } from 'lucide-react';

export const SettingsView: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="p-6 md:p-8 lg:p-10 max-w-6xl mx-auto flex flex-col gap-8">
      {/* Editorial Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full stitch-card text-txt-secondary hover:text-txt-primary transition-colors cursor-pointer active:scale-[0.98]"
            title="Go back"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex flex-col gap-1">
            <span className="text-label-sm text-primary uppercase tracking-widest">
              Preferences
            </span>
            <h1 className="text-display-lg text-txt-primary tracking-tight">
              Settings
            </h1>
            <p className="text-body-sm text-txt-secondary">
              Preferences, appearance, module configurations, and local storage
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full stitch-card text-label-md text-txt-secondary">
          <Sliders className="w-4 h-4 text-primary" />
          <span>Local Workspace</span>
        </div>
      </header>

      {/* Main Settings Card */}
      <div className="stitch-card p-5 sm:p-6 lg:p-8">
        <SettingsContent />
      </div>
    </div>
  );
};

