# Tasks

> Status: Approved — AI Assistant & MCP Integration (following §8 & §9).
> Rule: Tick a step only when its check has passed (§9).

- [x] 1. Update docs (`docs/SPEC.md`, `docs/TASKS.md`, `docs/DECISIONS.md`, `.gitignore`) and install `@modelcontextprotocol/sdk` + `zod` | Check: `npm test` and `@modelcontextprotocol/sdk` + `zod` installed
- [x] 2. Write failing acceptance tests in `tests/ai-assistant.test.mjs` | Check: `npx tsx --test tests/ai-assistant.test.mjs` fails before implementation
- [x] 3. Implement Shared Workspace Tool Registry (`src/ai/`) | Check: Tool unit tests in `tests/ai-assistant.test.mjs` pass
- [x] 4. Implement Local Companion Server (`server/`) + Vite proxy (`vite.config.ts`) | Check: Server proxy, masked key store, and sync/SSE tests pass
- [x] 5. Implement Multi-Provider LLM Client & Tool-Calling Loop (`src/ai/agentLoop.ts`) | Check: Streaming & tool-loop tests pass
- [x] 6. Build lazy-loaded Global `Ctrl+J` AI Drawer (`src/components/ai/`) + Settings AI Providers UI + live SSE sync in `WorkspaceContext.tsx` | Check: `npm run build` & `npm test` pass
- [x] 7. Build MCP Server (`mcp-server/`) + verify end-to-end MCP & full test suite + update `CHANGELOG.md` / `WORKLOG.md` | Check: `npm test` and `npm run build` pass with zero errors
