import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createWorkspaceMcpServer } from './server';

async function main() {
  const server = createWorkspaceMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[my-workspace-mcp] fatal error:', err);
  process.exit(1);
});
