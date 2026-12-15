# Specification — AI Assistant & MCP Integration

> Status: Approved — Local Companion Server + Global AI Drawer + MCP Server.

## Overview
- Project: `my-workspace` (React 19, TypeScript, Vite, Tailwind CSS, IndexedDB).
- Goal: Add an in-app AI assistant supporting OpenAI-compatible providers (NVIDIA NIM, OpenRouter, custom endpoints) with full read/write workspace tools, plus an MCP server (`stdio`) for external AI clients (Claude Desktop, Claude Code, Cursor, Antigravity) backed by a local companion Node server.

## Architecture
1. **Shared Workspace Tool Registry (`src/ai/`)**:
   - Single source of truth for tool definitions, Zod schemas, fuzzy entity resolution, "Today Context" builder, and workspace snapshot mutations.
   - Read tools: `get_today_summary`, `list_pages`, `list_tasks`, `list_events`, `list_habits_status`, `list_notes`, `search_workspace`.
   - Write tools: `create_task`, `update_task`, `toggle_task_completed`, `delete_task`, `move_task_to_page`, `create_event`, `update_event`, `delete_event`, `toggle_habit_log`, `create_note`, `update_note`, `delete_note`.
2. **Local Companion Node Server (`server/`)**:
   - Binds strictly to `127.0.0.1` (default port `3031`).
   - Proxies streaming & non-streaming AI requests to configured providers (avoids CORS, keeps API keys out of browser storage and git).
   - Persists provider profiles/keys in `.workspace-data/providers.json` (gitignored, masked in API responses).
   - Persists synced workspace snapshot in `.workspace-data/workspace.json` (atomic writes) and broadcasts SSE change events so external MCP edits appear live in the web app.
3. **In-App AI Drawer (`src/components/ai/AIDrawer.tsx`)**:
   - Lazy-loaded global slide-over drawer toggled via `Ctrl+J` or Header trigger.
   - Interactive clickable task/event cards, tool-execution status pills, inline **Confirm / Cancel** card before delete execution, 1-click **Undo** (`undoLastSnapshot`), and Settings -> AI Providers management.
4. **MCP Server (`mcp-server/`)**:
   - Uses `@modelcontextprotocol/sdk` over `stdio` transport (`npm run mcp`).
   - Executes the Shared Workspace Tool Registry against `.workspace-data/workspace.json` and notifies the companion server to refresh connected browser tabs.

## Acceptance Criteria
1. Asking "What are my tasks today?" answers accurately from live workspace tasks/events/habits with clickable task items.
2. Asking to create, edit, complete, or move a task updates both IndexedDB (with snapshot Undo) and `.workspace-data/workspace.json`.
3. Asking to delete an item presents an inline Confirm/Cancel card before deleting.
4. Multiple OpenAI-compatible providers (NVIDIA NIM, OpenRouter, custom) can be configured, masked on read, and switched without CORS issues or key leakage.
5. External MCP clients can list tools, read today's tasks/notes/events/habits, and create/edit/delete records via `stdio` MCP, notifying the companion server for live UI sync.
6. `startup-performance.test.mjs` and `security-hardening.test.mjs` remain green.
