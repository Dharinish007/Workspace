import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function createFixtureSnapshot() {
  const now = '2026-12-15T10:00:00.000Z';
  return {
    pages: [
      { id: 'page-inbox', name: 'Inbox', icon: 'Inbox', color: '#4285F4', order: 0, archived: false, createdAt: now, updatedAt: now },
      { id: 'page-work', name: 'Work', icon: 'Briefcase', color: '#0D9488', order: 1, archived: false, createdAt: now, updatedAt: now },
    ],
    tasks: [
      {
        id: 'task-1',
        pageId: 'page-inbox',
        title: 'Buy almond milk',
        priority: 'medium',
        important: false,
        completed: false,
        completedAt: null,
        dueDate: '2026-12-15',
        order: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'task-2',
        pageId: 'page-work',
        title: 'Submit Q4 budget report',
        priority: 'high',
        important: true,
        completed: false,
        completedAt: null,
        dueDate: '2026-12-14', // overdue
        order: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'task-3',
        pageId: 'page-work',
        title: 'Archive old sprint docs',
        priority: 'low',
        important: false,
        completed: true,
        completedAt: now,
        dueDate: '2026-12-15',
        order: 1,
        createdAt: now,
        updatedAt: now,
      },
    ],
    habits: [
      {
        id: 'habit-1',
        name: 'Morning Walk',
        icon: 'Flame',
        color: '#0D9488',
        schedule: { type: 'daily' },
        createdAt: now,
        updatedAt: now,
      },
    ],
    habitLogs: [],
    events: [
      {
        id: 'event-1',
        title: 'Design Review',
        date: '2026-12-15',
        startTime: '14:00',
        endTime: '15:00',
        color: '#F97316',
        category: 'Work',
        createdAt: now,
        updatedAt: now,
      },
    ],
    notes: [
      {
        id: 'note-1',
        title: 'Project Ideas',
        content: 'Build local MCP bridge.',
        tags: ['ai', 'mcp'],
        pinned: true,
        pinnedOrder: 0,
        createdAt: now,
        updatedAt: now,
      },
    ],
    journalEntries: [],
    updatedAt: now,
  };
}

test('AI Providers: Presets, API key masking, and base URL validation', async () => {
  const { PROVIDER_PRESETS, maskApiKey, validateProviderBaseUrl } = await import('../src/ai/providers.ts');

  assert.equal(PROVIDER_PRESETS.nvidia.baseUrl, 'https://integrate.api.nvidia.com/v1');
  assert.equal(PROVIDER_PRESETS.openrouter.baseUrl, 'https://openrouter.ai/api/v1');

  const masked = maskApiKey('nvapi-1234567890abcdef');
  assert.ok(!masked.includes('1234567890'), 'Masked key must redact middle characters');
  assert.ok(masked.endsWith('cdef'), 'Masked key keeps only trailing 4 chars');
  assert.equal(maskApiKey(''), '');

  assert.equal(validateProviderBaseUrl('https://integrate.api.nvidia.com/v1'), true);
  assert.equal(validateProviderBaseUrl('http://localhost:11434/v1'), true);
  assert.equal(validateProviderBaseUrl('javascript:alert(1)'), false);
  assert.equal(validateProviderBaseUrl('file:///etc/passwd'), false);
});

test('Shared Workspace Tool Registry: Read, fuzzy CRUD, and delete confirmation guardrails', async () => {
  const {
    createMemoryWorkspaceAdapter,
    executeWorkspaceTool,
    getOpenAIToolDefinitions,
  } = await import('../src/ai/toolRegistry.ts');

  const tools = getOpenAIToolDefinitions();
  assert.ok(tools.some(t => t.function.name === 'get_today_summary'));
  assert.ok(tools.some(t => t.function.name === 'delete_task'));

  const adapter = createMemoryWorkspaceAdapter(createFixtureSnapshot());

  // 1. Today summary
  const summaryRes = await executeWorkspaceTool(
    'get_today_summary',
    { date: '2026-12-15' },
    adapter,
    { todayDate: '2026-12-15', requireDeleteConfirmation: true }
  );
  assert.equal(summaryRes.ok, true);
  assert.equal(summaryRes.data.dueToday.length, 2);
  assert.equal(summaryRes.data.overdue.length, 1);
  assert.equal(summaryRes.data.eventsToday.length, 1);
  assert.equal(summaryRes.data.habitsToday.length, 1);

  // 2. Create task defaults to first active page when page omitted
  const createRes = await executeWorkspaceTool(
    'create_task',
    { title: 'Prepare demo slides', priority: 'high', dueDate: '2026-12-15' },
    adapter,
    { todayDate: '2026-12-15', requireDeleteConfirmation: true }
  );
  assert.equal(createRes.ok, true);
  assert.equal(createRes.data.task.pageId, 'page-inbox');

  // 3. Fuzzy update task by query
  const updateRes = await executeWorkspaceTool(
    'update_task',
    { taskQuery: 'almond milk', priority: 'high', completed: true },
    adapter,
    { todayDate: '2026-12-15', requireDeleteConfirmation: true }
  );
  assert.equal(updateRes.ok, true);
  assert.equal(updateRes.data.task.priority, 'high');
  assert.equal(updateRes.data.task.completed, true);

  // 4. Delete requires confirmation first when requireDeleteConfirmation = true
  const deletePromptRes = await executeWorkspaceTool(
    'delete_task',
    { taskQuery: 'Q4 budget' },
    adapter,
    { todayDate: '2026-12-15', requireDeleteConfirmation: true }
  );
  assert.equal(deletePromptRes.ok, true);
  assert.equal(deletePromptRes.status, 'confirmation_required');
  assert.equal(deletePromptRes.confirmation.entityId, 'task-2');
  assert.ok(adapter.getSnapshot().tasks.some(t => t.id === 'task-2'), 'Task must NOT be deleted before confirmation');

  // 5. Confirmed delete removes task
  const deleteExecRes = await executeWorkspaceTool(
    'delete_task',
    deletePromptRes.confirmation.args,
    adapter,
    { todayDate: '2026-12-15', requireDeleteConfirmation: true }
  );
  assert.equal(deleteExecRes.ok, true);
  assert.equal(deleteExecRes.status, 'executed');
  assert.ok(!adapter.getSnapshot().tasks.some(t => t.id === 'task-2'), 'Task must be deleted after confirmation');

  // 6. Habit toggle + note creation
  const habitRes = await executeWorkspaceTool(
    'toggle_habit_log',
    { habitQuery: 'Morning Walk', date: '2026-12-15', completed: true },
    adapter,
    { todayDate: '2026-12-15', requireDeleteConfirmation: true }
  );
  assert.equal(habitRes.ok, true);
  assert.equal(habitRes.data.log.completed, true);

  const noteRes = await executeWorkspaceTool(
    'create_note',
    { title: 'Standup Notes', content: 'Shipped AI phase 1', tags: ['work'] },
    adapter,
    { todayDate: '2026-12-15', requireDeleteConfirmation: true }
  );
  assert.equal(noteRes.ok, true);
  assert.equal(adapter.getSnapshot().notes.length, 2);
});

test('Local Companion Store & HTTP Server: Provider key safety, AI proxy, and SSE sync', async () => {
  const { CompanionStore } = await import('../server/companionStore.ts');
  const { startCompanionServer } = await import('../server/index.ts');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-ai-test-'));
  let mockUpstream = null;
  let serverHandle = null;

  try {
    // Mock OpenAI-compatible upstream (simulating NVIDIA NIM / OpenRouter)
    let capturedAuthHeader = '';
    mockUpstream = http.createServer((req, res) => {
      capturedAuthHeader = req.headers.authorization || '';
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        const parsed = JSON.parse(body || '{}');
        if (parsed.stream) {
          res.writeHead(200, { 'Content-Type': 'text/event-stream' });
          res.write('data: {"choices":[{"delta":{"content":"Hello "}}]}\n\n');
          res.write('data: {"choices":[{"delta":{"content":"from mock provider"}}]}\n\n');
          res.write('data: [DONE]\n\n');
          res.end();
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            choices: [{ message: { role: 'assistant', content: 'Mock ok' } }],
          }));
        }
      });
    });

    await new Promise(resolve => mockUpstream.listen(0, '127.0.0.1', resolve));
    const upstreamPort = mockUpstream.address().port;

    const store = new CompanionStore(tmpDir);
    store.saveProvider({
      id: 'prov-nvidia',
      name: 'NVIDIA Test',
      preset: 'nvidia',
      baseUrl: `http://127.0.0.1:${upstreamPort}/v1`,
      model: 'meta/llama-3.3-70b-instruct',
      apiKey: 'nvapi-secret-test-key-9999',
      isDefault: true,
    });

    const publicProviders = store.getPublicProviders();
    assert.equal(publicProviders.length, 1);
    assert.equal(publicProviders[0].hasApiKey, true);
    assert.ok(!('apiKey' in publicProviders[0]), 'Public provider list must never include raw apiKey');
    assert.ok(!publicProviders[0].apiKeyMasked.includes('secret-test-key'));

    serverHandle = await startCompanionServer({ dataDir: tmpDir, port: 0, host: '127.0.0.1' });
    const baseUrl = `http://127.0.0.1:${serverHandle.port}`;

    // Verify AI chat proxy injects server-side Bearer key without exposing it
    const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        providerId: 'prov-nvidia',
        stream: true,
        messages: [{ role: 'user', content: 'hi' }],
      }),
    });
    assert.equal(chatRes.status, 200);
    const streamText = await chatRes.text();
    assert.match(streamText, /Hello/);
    assert.equal(capturedAuthHeader, 'Bearer nvapi-secret-test-key-9999');

    // Verify workspace sync round-trip
    const snapshot = createFixtureSnapshot();
    const syncPut = await fetch(`${baseUrl}/api/sync/workspace`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snapshot, clientId: 'test-client' }),
    });
    assert.equal(syncPut.status, 200);

    const syncGet = await fetch(`${baseUrl}/api/sync/workspace`);
    const syncPayload = await syncGet.json();
    assert.equal(syncPayload.snapshot.tasks.length, 3);
  } finally {
    if (serverHandle) await serverHandle.close();
    if (mockUpstream) await new Promise(resolve => mockUpstream.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Agent Loop: Multi-step tool execution + delete confirmation pause', async () => {
  const { runAgentTurn } = await import('../src/ai/agentLoop.ts');
  const { createMemoryWorkspaceAdapter } = await import('../src/ai/toolRegistry.ts');

  const adapter = createMemoryWorkspaceAdapter(createFixtureSnapshot());

  // Mock fetch implementing OpenAI SSE tool call -> final answer
  let turnCount = 0;
  const mockFetch = async () => {
    turnCount++;
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        if (turnCount === 1) {
          controller.enqueue(encoder.encode(
            'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"get_today_summary","arguments":"{\\"date\\":\\"2026-12-15\\"}"}}]}}]}\n\n'
          ));
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        } else {
          controller.enqueue(encoder.encode(
            'data: {"choices":[{"delta":{"content":"You have 2 tasks today."}}]}\n\n'
          ));
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        }
        controller.close();
      },
    });
    return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };

  let streamed = '';
  const result = await runAgentTurn({
    messages: [{ role: 'user', content: 'What are my tasks today?' }],
    adapter,
    todayDate: '2026-12-15',
    providerId: 'prov-1',
    fetchImpl: mockFetch,
    onToken: (delta) => { streamed += delta; },
  });

  assert.equal(turnCount, 2);
  assert.equal(streamed, 'You have 2 tasks today.');
  assert.equal(result.content, 'You have 2 tasks today.');
  assert.ok(result.interactiveItems.length >= 2, 'Interactive task/event cards must be returned');
  assert.equal(result.pendingConfirmations.length, 0);
});

test('MCP Server: Exposes workspace tools and executes read/write via MCP client', async () => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js');
  const { CompanionStore } = await import('../server/companionStore.ts');
  const { createWorkspaceMcpServer } = await import('../mcp-server/server.ts');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-mcp-test-'));
  try {
    const store = new CompanionStore(tmpDir);
    store.saveWorkspaceSnapshot(createFixtureSnapshot());

    const mcpServer = createWorkspaceMcpServer({ dataDir: tmpDir });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await mcpServer.connect(serverTransport);
    const client = new Client({ name: 'test-claude-client', version: '1.0.0' });
    await client.connect(clientTransport);

    const listed = await client.listTools();
    assert.ok(listed.tools.some(t => t.name === 'get_today_summary'));
    assert.ok(listed.tools.some(t => t.name === 'create_task'));
    assert.ok(listed.tools.some(t => t.name === 'delete_task'));

    const summary = await client.callTool({
      name: 'get_today_summary',
      arguments: { date: '2026-12-15' },
    });
    assert.ok(summary.content[0].text.includes('Buy almond milk'));

    const created = await client.callTool({
      name: 'create_task',
      arguments: { title: 'Added from Claude MCP', priority: 'high', dueDate: '2026-12-15' },
    });
    assert.ok(created.content[0].text.includes('Added from Claude MCP'));

    const persisted = store.getWorkspaceSnapshot();
    assert.ok(persisted.tasks.some(t => t.title === 'Added from Claude MCP'));

    await client.close();
    await mcpServer.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AI Integration Security & Startup Hygiene', () => {
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  assert.match(gitignore, /\.workspace-data\//, '.gitignore must exclude .workspace-data/');

  const appSource = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(!appSource.includes("from './components/ai/AIDrawer'"), 'AIDrawer must be lazy-loaded in App.tsx');
});

test('AI Providers Save Flow: Save button is not locked offline, errors are readable, and Vite auto-starts companion', async () => {
  const settingsSource = fs.readFileSync(path.join(ROOT, 'src/components/ai/AIProvidersSettings.tsx'), 'utf8');
  assert.doesNotMatch(
    settingsSource,
    /disabled=\{isSaving\s*\|\|\s*companionOnline\s*===\s*false\}/,
    'Save Provider button must stay clickable even if companion check failed'
  );

  const viteSource = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
  assert.match(viteSource, /configureServer/, 'vite.config.ts must auto-start companion server in dev');

  const { saveProvider } = await import('../src/ai/companionClient.ts');
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('Bad Gateway', { status: 502 });
  try {
    await assert.rejects(
      () =>
        saveProvider({
          name: 'NVIDIA Test',
          preset: 'nvidia',
          baseUrl: 'https://integrate.api.nvidia.com/v1',
          model: 'meta/llama-3.3-70b-instruct',
          apiKey: 'nvapi-test-1234',
        }),
      (err) => err instanceof Error && !err.message.includes('Unexpected token') && /companion|502|offline/i.test(err.message)
    );
  } finally {
    globalThis.fetch = origFetch;
  }

  // Verify customModels persistence and drawer custom model UI
  const { CompanionStore } = await import('../server/companionStore.ts');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-custom-models-'));
  try {
    const store = new CompanionStore(tmpDir);
    const saved = store.saveProvider({
      name: 'OpenRouter Multi',
      preset: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'openai/gpt-4o-mini',
      customModels: ['anthropic/claude-3.7-sonnet', 'deepseek/deepseek-r1'],
      apiKey: 'sk-or-test-1234',
    });
    assert.deepEqual(saved.customModels, ['anthropic/claude-3.7-sonnet', 'deepseek/deepseek-r1']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const drawerSource = fs.readFileSync(path.join(ROOT, 'src/components/ai/AIDrawer.tsx'), 'utf8');
  assert.match(drawerSource, /Custom model ID/, 'AIDrawer must provide a custom model ID input');
});
