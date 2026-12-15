import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { CompanionStore, createFileWorkspaceAdapter } from '../server/companionStore';
import { WORKSPACE_TOOLS, executeWorkspaceTool } from '../src/ai/toolRegistry';

export interface WorkspaceMcpServerOptions {
  dataDir?: string;
  companionUrl?: string;
}

function getLocalTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function notifyCompanion(companionUrl: string): Promise<void> {
  try {
    await fetch(`${companionUrl}/api/sync/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'mcp' }),
      signal: AbortSignal.timeout(1200),
    });
  } catch {
    // Companion server may not be running during standalone CLI/test runs; ignore.
  }
}

export function createWorkspaceMcpServer(options: WorkspaceMcpServerOptions = {}): McpServer {
  const store = new CompanionStore(options.dataDir);
  const companionUrl = options.companionUrl || process.env.WORKSPACE_COMPANION_URL || 'http://127.0.0.1:3031';

  const server = new McpServer({
    name: 'my-workspace',
    version: '1.0.0',
  });

  for (const tool of WORKSPACE_TOOLS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.schema,
        annotations: {
          readOnlyHint: tool.readOnly,
        },
      },
      async (args: Record<string, unknown>) => {
        // Re-create adapter per call so external browser updates written to disk are always visible.
        const adapter = createFileWorkspaceAdapter(store);
        const result = await executeWorkspaceTool(tool.name, args, adapter, {
          todayDate: getLocalTodayDate(),
          requireDeleteConfirmation: false,
        });

        if (result.mutated) {
          await notifyCompanion(companionUrl);
        }

        const payload = {
          ok: result.ok,
          status: result.status,
          summary: result.summary,
          data: result.data,
          error: result.error,
        };

        return {
          isError: !result.ok,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(payload, null, 2),
            },
          ],
        };
      }
    );
  }

  return server;
}
