# Changelog

## 2026-12-15 — In-App AI Assistant, Provider Proxy & MCP Server
- `src/ai/types.ts`, `src/ai/providers.ts`, `src/ai/toolRegistry.ts`, `src/ai/contextBuilder.ts`, `src/ai/agentLoop.ts`, `src/ai/companionClient.ts`: Added shared workspace tool registry (Tasks, Pages, Events, Habits, Notes) with fuzzy resolution and delete-confirmation guardrails, OpenAI-compatible provider presets (NVIDIA NIM, OpenRouter, OpenAI, Custom), key masking, and streaming tool-calling loop.
- `server/companionStore.ts`, `server/index.ts`, `vite.config.ts`: Added `127.0.0.1` local companion server with server-side API key storage (`.workspace-data/providers.json`), CORS-free `/api/ai/chat` proxy, atomic `.workspace-data/workspace.json` sync store, SSE live update broadcast (`/api/sync/events`), and automatic companion startup inside Vite dev/preview (`companionAutoStartPlugin`).
- `src/components/ai/AIDrawer.tsx`, `src/components/ai/AIProvidersSettings.tsx`, `src/App.tsx`, `src/context/WorkspaceContext.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/Header.tsx`, `src/components/settings/SettingsContent.tsx`, `src/db/repository.ts`: Added lazy-loaded global `Ctrl+J` AI drawer with interactive task/event cards, inline delete confirmation, and 1-click snapshot undo; added `AI & MCP` Settings tab and live SSE sync bridge.
- `mcp-server/server.ts`, `mcp-server/index.ts`, `package.json`: Added `stdio` MCP server (`npm run mcp`) exposing the shared workspace tools to external AI clients (Claude Desktop, Claude Code, Cursor) with live browser refresh notification.
- `.gitignore`, `docs/SPEC.md`, `docs/TASKS.md`, `docs/DECISIONS.md`, `tests/ai-assistant.test.mjs`: Ignored `.workspace-data/`, documented architecture, and added end-to-end tests for providers, tools, companion proxy, agent loop, and MCP client calls.

## 2026-12-15 — Startup Performance, Scalability & % Progress Optimization
- `index.html`: Deferred external Google Fonts stylesheet load until `window.load` (removed `<link rel="preload" as="style">` that stalled startup by 11.7s on slow networks).
- `src/context/AuthContext.tsx`: Dynamically imported `../lib/supabase` and gated startup check behind `hasStoredSupabaseSession()` so `vendor-supabase` (228.75 kB prod / 761 kB dev) is skipped when no session exists.
- `src/App.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/MobileNav.tsx`, `src/components/layout/ProfileDropdown.tsx`, `src/components/layout/DateSelectorPopover.tsx`, `src/components/common/Toast.tsx`, `src/components/common/NotFoundPage.tsx`: Removed `framer-motion` from the eager app shell, gated `<SearchModal />` behind `isSearchOpen`, added `preloadInitialRoute()` in parallel with DB init, and added a 0–100% progress bar (`loadProgress`, `loadStage`) eliminating the double-skeleton flash.
- `src/components/dashboard/DashboardModule.tsx`: Lazy-loaded `HabitModal` when opened so `framer-motion` (143.64 kB prod / 553 kB dev) is not downloaded on `/dashboard` startup.
- `src/db/repository.ts`, `src/context/WorkspaceContext.tsx`, `src/components/notes/NotesModule.tsx`, `src/components/journal/JournalModule.tsx`, `src/components/modals/SearchModal.tsx`: Added `getCoreWorkspaceData(onProgress)` and on-demand `ensureNotesLoaded()` / `ensureJournalLoaded()`, and memoized `WorkspaceContext` `value` with `useMemo`.
- `vite.config.ts`: Switched `manualChunks` to a function so `react/jsx-runtime` stays in `vendor-react`.
- `tests/startup-performance.test.mjs`: Added 6 tests verifying startup bundle hygiene, `%` progress UI, and on-demand secondary store loading.

## 2026-12-02 — Phase 3: Rework Habit Tracker, Calendar, Notes, Journal, Focus Timer & Settings
- `src/components/habits/HabitModule.tsx`, `src/components/habits/HabitTableView.tsx`: Reworked Habit Tracker masthead, KPIs, and table/card containers to Stitch design while preserving Card, Table, and Heatmap views.
- `src/components/calendar/CalendarModule.tsx`, `src/components/calendar/MonthView.tsx`, `src/components/calendar/WeekView.tsx`, `src/components/calendar/DayView.tsx`: Reworked Calendar masthead, grid, and event views to Stitch card styling while preserving Month, Week, Day views and modals.
- `src/components/notes/NotesModule.tsx`, `src/components/notes/NotesOverview.tsx`, `src/components/notes/NoteRow.tsx`, `src/components/notes/PinnedNotesSection.tsx`: Reworked My Notes to Stitch card layout while preserving pinned notes, markdown, and editor flows.
- `src/components/journal/JournalModule.tsx`, `src/components/journal/JournalList.tsx`: Reworked Your Journal to Stitch card layout while preserving mood/entry stats and editor.
- `src/features/timer/**`, `src/components/settings/SettingsView.tsx`: Reworked Focus Timer (dial, controls, mode selector, cycle card, today focus, session form, records table) and Settings view to Stitch card styling; fixed closing `</section>` tag in `SessionRecordsTable.tsx`.

## 2026-12-02 — Phase 2: Rework App Shell, Today Dashboard, and To-Do
- `src/App.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/MobileNav.tsx`: Reworked global shell, `w-60` Stitch sidebar, `Ctrl K` search trigger, active nav pills, header, and mobile bottom nav.
- `src/components/dashboard/DashboardModule.tsx`: Reworked Today dashboard with Stitch editorial masthead, KPI metrics, 12-col bento grid (Priorities, Habits, Evening review, Upcoming events, Pages).
- `src/components/todo/TodoModule.tsx`, `src/components/todo/TodoLanding.tsx`, `src/components/todo/PageCard.tsx`, `src/components/todo/PageView.tsx`, `src/components/todo/TaskItem.tsx`: Reworked To-Do to Stitch card-based UI while preserving both Category and List views, filters, and all modals.

## 2026-12-02 — Phase 1: Extract Stitch Design System & Tokens
- `tailwind.config.js`: Added Stitch semantic accent colors (`stitch.*`), typography scale (`display-lg`..`mono-sm`), and Stitch card elevation shadows.
- `src/index.css`: Updated `minimal-light` and `minimal-dark` CSS variables to Stitch's cool light-gray canvas (`#F3F4F6`) / dark canvas (`#11131B`), cobalt-blue primary (`#004AC6`), and added `.stitch-card`, `.metric-primary`, `.metric-secondary` utilities.

## 2026-12-02 — Initialize §9 project standard files
- `CHANGELOG.md`: Created changelog skeleton.
- `WORKLOG.md`: Created session worklog skeleton.
- `docs/SPEC.md`: Created project specification skeleton.
- `docs/TASKS.md`: Created task checklist skeleton.
- `docs/DECISIONS.md`: Created decisions log skeleton.
