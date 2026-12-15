import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Repository } from '../src/db/repository.ts';
import { openDB, closeDB } from '../src/db/indexedDB.ts';

test('Startup Performance: AuthContext gates Supabase SDK behind session presence', () => {
  const authCtx = readFileSync(resolve('src/context/AuthContext.tsx'), 'utf-8');
  assert.doesNotMatch(
    authCtx,
    /^import\s+.*from\s+['"]\.\.\/lib\/supabase['"]/m,
    'AuthContext must not statically import ../lib/supabase'
  );
  assert.match(
    authCtx,
    /import\(['"]\.\.\/lib\/supabase['"]\)/,
    'AuthContext must dynamically import ../lib/supabase when needed'
  );
  assert.match(
    authCtx,
    /hasStoredSupabaseSession/,
    'AuthContext must check for an existing Supabase session before loading the SDK on startup'
  );
});

test('Startup Performance: App shell avoids eager framer-motion imports and gates SearchModal', () => {
  const shellFiles = [
    'src/App.tsx',
    'src/components/layout/Sidebar.tsx',
    'src/components/layout/MobileNav.tsx',
    'src/components/layout/ProfileDropdown.tsx',
    'src/components/layout/DateSelectorPopover.tsx',
    'src/components/common/Toast.tsx',
    'src/components/common/NotFoundPage.tsx',
  ];

  for (const file of shellFiles) {
    const content = readFileSync(resolve(file), 'utf-8');
    assert.doesNotMatch(
      content,
      /from\s+['"]framer-motion['"]/,
      `${file} must not statically import framer-motion`
    );
  }

  const appFile = readFileSync(resolve('src/App.tsx'), 'utf-8');
  assert.doesNotMatch(
    appFile,
    /AnimatePresence\s+mode=["']wait["']/,
    'App.tsx must not wrap <Routes> in blocking AnimatePresence mode="wait"'
  );
  assert.match(
    appFile,
    /isSearchOpen\s*&&[\s\S]*?<SearchModal/,
    'App.tsx must only mount lazy <SearchModal /> when isSearchOpen is true'
  );

  const dashboardFile = readFileSync(resolve('src/components/dashboard/DashboardModule.tsx'), 'utf-8');
  assert.doesNotMatch(
    dashboardFile,
    /^import\s+.*HabitModal/m,
    'DashboardModule must lazy-load HabitModal so framer-motion is not pulled on initial dashboard render'
  );
});

test('Startup Performance: index.html does not preload external Google Fonts stylesheet', () => {
  const html = readFileSync(resolve('index.html'), 'utf-8');
  assert.doesNotMatch(
    html,
    /<link[^>]*rel=["']preload["'][^>]*fonts\.googleapis\.com/,
    'index.html must not preload Google Fonts CSS at high priority before app scripts'
  );
});

test('Startup Performance: App.tsx shows % loaded progress indicator and preloads landing route', () => {
  const appFile = readFileSync(resolve('src/App.tsx'), 'utf-8');
  assert.match(
    appFile,
    /loadProgress/,
    'App.tsx must track and display real percentage loading progress'
  );
  assert.match(
    appFile,
    /aria-valuenow/,
    'App.tsx loading progress indicator must expose accessible progressbar value'
  );
  assert.match(
    appFile,
    /preloadInitialRoute/,
    'App.tsx must preload the initial landing route chunk in parallel with data initialization'
  );
});

test('Startup Performance: WorkspaceContext is memoized and loads notes/journal on demand', () => {
  const ctxFile = readFileSync(resolve('src/context/WorkspaceContext.tsx'), 'utf-8');
  assert.match(
    ctxFile,
    /ensureNotesLoaded/,
    'WorkspaceContext must expose ensureNotesLoaded for scalable on-demand notes hydration'
  );
  assert.match(
    ctxFile,
    /ensureJournalLoaded/,
    'WorkspaceContext must expose ensureJournalLoaded for scalable on-demand journal hydration'
  );
  assert.match(
    ctxFile,
    /const\s+value\s*=\s*useMemo\(/,
    'WorkspaceContext provider value must be memoized with useMemo'
  );
  assert.doesNotMatch(
    ctxFile,
    /requestIdleCallback[\s\S]*?getDeferredWorkspaceData/,
    'WorkspaceContext must not eagerly pull all notes and journal history on dashboard startup'
  );
});

test('Startup Performance: index.html provides instant pre-React splash and Vite warms up critical dev files', () => {
  const html = readFileSync(resolve('index.html'), 'utf-8');
  assert.doesNotMatch(
    html,
    /<div\s+id=["']root["']\s*>\s*<\/div>/,
    'index.html must include an instant pre-React loading shell inside #root'
  );
  assert.match(
    html,
    /boot-shell/,
    'index.html must style the pre-React boot shell inline'
  );

  const viteConfig = readFileSync(resolve('vite.config.ts'), 'utf-8');
  assert.match(
    viteConfig,
    /warmup\s*:/,
    'vite.config.ts must configure server.warmup for faster dev cold starts'
  );
  assert.match(
    viteConfig,
    /optimizeDeps\s*:/,
    'vite.config.ts must pre-include core deps in optimizeDeps'
  );
});

test('Startup Performance: Repository supports core-first startup loading and on-demand secondary stores', async () => {
  closeDB();
  await openDB();

  assert.equal(
    typeof Repository.getCoreWorkspaceData,
    'function',
    'Repository.getCoreWorkspaceData must exist to load critical startup stores first'
  );
  assert.equal(
    typeof Repository.getDeferredWorkspaceData,
    'function',
    'Repository.getDeferredWorkspaceData must exist to load notes and full journal history on demand'
  );

  const core = await Repository.getCoreWorkspaceData();
  assert.ok(Array.isArray(core.pages), 'core.pages should be an array');
  assert.ok(Array.isArray(core.tasks), 'core.tasks should be an array');
  assert.ok(Array.isArray(core.habits), 'core.habits should be an array');
  assert.ok(Array.isArray(core.habitLogs), 'core.habitLogs should be an array');
  assert.ok(Array.isArray(core.events), 'core.events should be an array');
  assert.ok(Array.isArray(core.dayColors), 'core.dayColors should be an array');
  assert.ok(core.settings && typeof core.settings === 'object', 'core.settings should be an object');

  const deferred = await Repository.getDeferredWorkspaceData();
  assert.ok(Array.isArray(deferred.notes), 'deferred.notes should be an array');
  assert.ok(Array.isArray(deferred.journalEntries), 'deferred.journalEntries should be an array');
});
