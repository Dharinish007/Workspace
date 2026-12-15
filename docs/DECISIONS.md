# Decisions

## 2026-12-15 — Local Companion Node Server + Shared Tool Registry for AI & MCP
- **What:** Added a local `127.0.0.1` Node companion server (`server/`) storing synced workspace data in `.workspace-data/workspace.json` and AI provider keys in `.workspace-data/providers.json`, paired with a shared workspace tool registry (`src/ai/`) used by both the lazy-loaded in-app AI drawer (`Ctrl+J`) and the `stdio` MCP server (`mcp-server/`).
- **Why:** Browser IndexedDB cannot be accessed directly by external MCP clients like Claude, and NVIDIA NIM blocks direct browser CORS requests. Routing AI requests through the local companion server solves CORS, keeps API keys out of `localStorage`/git, and enables live SSE synchronization when external MCP clients mutate records.
- **Alternatives considered:** Live Supabase sync + Edge Function proxy (requires cloud credentials and internet access); browser-only proxy (cannot bridge external MCP clients to local IndexedDB).

## 2026-12-15 — Core-First IndexedDB Loading & Lazy SDK/Animation Shell
- **What:** Split `Repository.getInitialWorkspaceData()` into `getCoreWorkspaceData()` (7 core stores + today's journal entry) and `getDeferredWorkspaceData()` (`notes` + full `journalEntries`), lazy-loaded Supabase in `AuthContext.tsx`, removed `framer-motion` from the app shell, and switched `vite.config.ts` `manualChunks` to a function.
- **Why:** Eliminates ~372 kB (`vendor-supabase` + `vendor-motion`) from initial HTML modulepreload, prevents `react/jsx-runtime` from bundling into `vendor-motion`, and breaks the IndexedDB-before-route-fetch waterfall.
- **Alternatives considered:** Leaving `classic-paper.jpg` and `charcoal-paper.jpg` uncompressed because they are only loaded when the `paper` theme is active and `tests/paper-texture.test.mjs` asserts they exceed 100 KB.

<!-- Format:
## YYYY-MM-DD — Decision title
- **What:** ...
- **Why:** ...
- **Alternatives considered:** ...
-->
