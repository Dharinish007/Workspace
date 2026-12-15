import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CompanionStore } from './companionStore';
import type { SaveProviderInput, WorkspaceSnapshotData } from '../src/ai/types';

export interface CompanionServerOptions {
  dataDir?: string;
  port?: number;
  host?: string;
}

export interface CompanionServerHandle {
  port: number;
  host: string;
  store: CompanionStore;
  close: () => Promise<void>;
}

const MAX_BODY_BYTES = 5 * 1024 * 1024;

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve((text ? JSON.parse(text) : {}) as T);
      } catch {
        reject(new Error('Invalid JSON request body'));
      }
    });
    req.on('error', reject);
  });
}

function redactSecret(text: string, secret: string): string {
  if (!secret || !text) return text;
  return text.split(secret).join('[REDACTED]');
}

function buildUpstreamHeaders(baseUrl: string, apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (baseUrl.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = 'http://localhost:5173';
    headers['X-Title'] = 'My Workspace AI';
  }
  return headers;
}

export async function startCompanionServer(
  options: CompanionServerOptions = {}
): Promise<CompanionServerHandle> {
  const host = options.host || '127.0.0.1';
  const port = options.port ?? Number(process.env.COMPANION_PORT || 3031);
  const store = new CompanionStore(options.dataDir);
  const sseClients = new Set<ServerResponse>();

  const broadcastSyncEvent = (eventName: string, data: unknown) => {
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(frame);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${host}:${port}`);
    const pathname = reqUrl.pathname;
    const method = req.method || 'GET';

    try {
      if (method === 'GET' && pathname === '/api/health') {
        const state = store.getWorkspaceState();
        sendJson(res, 200, { ok: true, revision: state.revision });
        return;
      }

      // --- PROVIDERS ---
      if (method === 'GET' && pathname === '/api/ai/providers') {
        sendJson(res, 200, { providers: store.getPublicProviders() });
        return;
      }

      if (method === 'POST' && pathname === '/api/ai/providers') {
        const body = await readJsonBody<SaveProviderInput>(req);
        const provider = store.saveProvider(body);
        sendJson(res, 200, { provider });
        return;
      }

      if (method === 'DELETE' && pathname.startsWith('/api/ai/providers/')) {
        const id = decodeURIComponent(pathname.replace('/api/ai/providers/', ''));
        const deleted = store.deleteProvider(id);
        sendJson(res, deleted ? 200 : 404, { ok: deleted });
        return;
      }

      if (method === 'POST' && /^\/api\/ai\/providers\/[^/]+\/test$/.test(pathname)) {
        const id = decodeURIComponent(pathname.split('/')[4] || '');
        const provider = store.getProviderSecret(id);
        if (!provider) {
          sendJson(res, 404, { ok: false, message: 'Provider not found.' });
          return;
        }
        const headers = buildUpstreamHeaders(provider.baseUrl, provider.apiKey);
        try {
          const modelsRes = await fetch(`${provider.baseUrl}/models`, {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(10000),
          });
          if (modelsRes.ok) {
            const data = (await modelsRes.json()) as { data?: Array<{ id?: string }> };
            const models = Array.isArray(data.data)
              ? data.data.map((m) => m.id).filter((idVal): idVal is string => Boolean(idVal)).slice(0, 20)
              : [];
            sendJson(res, 200, {
              ok: true,
              message: `Connected to ${provider.name} (${models.length || 'ready'} models visible).`,
              models,
            });
            return;
          }
          const errText = redactSecret(await modelsRes.text(), provider.apiKey);
          sendJson(res, 200, {
            ok: false,
            message: `Upstream returned ${modelsRes.status}: ${errText.slice(0, 240)}`,
          });
        } catch (err) {
          const msg = redactSecret(err instanceof Error ? err.message : String(err), provider.apiKey);
          sendJson(res, 200, { ok: false, message: `Connection failed: ${msg}` });
        }
        return;
      }

      // --- AI CHAT PROXY ---
      if (method === 'POST' && pathname === '/api/ai/chat') {
        const body = await readJsonBody<{
          providerId?: string;
          model?: string;
          messages: unknown[];
          tools?: unknown[];
          tool_choice?: unknown;
          stream?: boolean;
          temperature?: number;
        }>(req);

        const provider = store.getProviderSecret(body.providerId);
        if (!provider) {
          sendJson(res, 400, {
            error: 'No AI provider configured. Open Settings -> AI & MCP to add NVIDIA NIM, OpenRouter, or a custom provider.',
          });
          return;
        }

        const isLocal = provider.baseUrl.includes('localhost') || provider.baseUrl.includes('127.0.0.1');
        if (!provider.apiKey && !isLocal) {
          sendJson(res, 400, {
            error: `Provider "${provider.name}" is missing an API key. Add it in Settings -> AI & MCP.`,
          });
          return;
        }

        const upstreamPayload: Record<string, unknown> = {
          model: body.model || provider.model,
          messages: body.messages,
          stream: body.stream !== false,
        };
        if (Array.isArray(body.tools) && body.tools.length > 0) {
          upstreamPayload.tools = body.tools;
          upstreamPayload.tool_choice = body.tool_choice || 'auto';
        }
        if (typeof body.temperature === 'number') {
          upstreamPayload.temperature = body.temperature;
        }

        const upstreamRes = await fetch(`${provider.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: buildUpstreamHeaders(provider.baseUrl, provider.apiKey),
          body: JSON.stringify(upstreamPayload),
        });

        if (!upstreamRes.ok) {
          const rawErr = await upstreamRes.text();
          const safeErr = redactSecret(rawErr, provider.apiKey);
          sendJson(res, upstreamRes.status, {
            error: `Provider error (${upstreamRes.status}): ${safeErr.slice(0, 400)}`,
          });
          return;
        }

        if (upstreamPayload.stream && upstreamRes.body) {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
          });
          const reader = upstreamRes.body.getReader();
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) res.write(Buffer.from(value));
          }
          res.end();
          return;
        }

        const jsonPayload = await upstreamRes.text();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(jsonPayload);
        return;
      }

      // --- WORKSPACE SYNC ---
      if (method === 'GET' && pathname === '/api/sync/workspace') {
        sendJson(res, 200, store.getWorkspaceState());
        return;
      }

      if (method === 'POST' && pathname === '/api/sync/workspace') {
        const body = await readJsonBody<{ snapshot: WorkspaceSnapshotData; clientId?: string }>(req);
        if (!body || !body.snapshot || typeof body.snapshot !== 'object') {
          sendJson(res, 400, { error: 'Missing snapshot payload' });
          return;
        }
        const saved = store.saveWorkspaceSnapshot(body.snapshot);
        broadcastSyncEvent('workspace-updated', {
          revision: saved.revision,
          source: body.clientId || 'browser',
          updatedAt: saved.snapshot.updatedAt,
        });
        sendJson(res, 200, { ok: true, revision: saved.revision });
        return;
      }

      if (method === 'POST' && pathname === '/api/sync/notify') {
        const body = await readJsonBody<{ source?: string }>(req);
        const state = store.getWorkspaceState();
        broadcastSyncEvent('workspace-updated', {
          revision: state.revision,
          source: body?.source || 'mcp',
          updatedAt: state.snapshot.updatedAt,
        });
        sendJson(res, 200, { ok: true, revision: state.revision });
        return;
      }

      if (method === 'GET' && pathname === '/api/sync/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        });
        const state = store.getWorkspaceState();
        res.write(`event: connected\ndata: ${JSON.stringify({ revision: state.revision })}\n\n`);
        sseClients.add(res);
        const heartbeat = setInterval(() => {
          try {
            res.write(': keep-alive\n\n');
          } catch {
            clearInterval(heartbeat);
            sseClients.delete(res);
          }
        }, 25000);
        req.on('close', () => {
          clearInterval(heartbeat);
          sseClients.delete(res);
        });
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal server error';
      sendJson(res, 500, { error: msg });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;

  return {
    port: actualPort,
    host,
    store,
    close: () =>
      new Promise<void>((resolve, reject) => {
        for (const client of sseClients) {
          try {
            client.end();
          } catch {
            // ignore
          }
        }
        sseClients.clear();
        server.closeAllConnections?.();
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

const isEntryPoint =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntryPoint) {
  startCompanionServer()
    .then((handle) => {
      console.log(`[workspace-companion] listening on http://${handle.host}:${handle.port}`);
      console.log(`[workspace-companion] data dir: ${handle.store.dataDir}`);
    })
    .catch((err) => {
      console.error('[workspace-companion] failed to start:', err);
      process.exit(1);
    });
}
