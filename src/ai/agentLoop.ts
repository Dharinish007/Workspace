import { buildWorkspaceSystemPrompt } from './contextBuilder';
import { executeWorkspaceTool, getOpenAIToolDefinitions } from './toolRegistry';
import type {
  InteractiveWorkspaceItem,
  PendingDeleteConfirmation,
  ToolExecutionTrace,
  WorkspaceMutationAdapter,
} from './types';

interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
}

export interface AgentTurnOptions {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  adapter: WorkspaceMutationAdapter;
  todayDate: string;
  providerId?: string;
  model?: string;
  maxSteps?: number;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  onToken?: (delta: string) => void;
  onToolTrace?: (traces: ToolExecutionTrace[]) => void;
}

export interface AgentTurnResult {
  content: string;
  toolTraces: ToolExecutionTrace[];
  interactiveItems: InteractiveWorkspaceItem[];
  pendingConfirmations: PendingDeleteConfirmation[];
  mutated: boolean;
}

interface ParsedStreamOutput {
  content: string;
  toolCalls: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
}

async function consumeChatResponse(
  response: Response,
  onToken?: (delta: string) => void
): Promise<ParsedStreamOutput> {
  const contentType = response.headers.get('content-type') || '';

  if (!contentType.includes('text/event-stream') || !response.body) {
    const json = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: ParsedStreamOutput['toolCalls'];
        };
      }>;
    };
    const msg = json.choices?.[0]?.message;
    const text = msg?.content || '';
    if (text && onToken) onToken(text);
    return {
      content: text,
      toolCalls: msg?.tool_calls || [],
    };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullContent = '';
  const toolCallMap = new Map<number, { id: string; name: string; arguments: string }>();

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const payloadStr = trimmed.slice(5).trim();
    if (!payloadStr || payloadStr === '[DONE]') return;

    let parsed: {
      choices?: Array<{
        delta?: {
          content?: string | null;
          tool_calls?: Array<{
            index?: number;
            id?: string;
            function?: { name?: string; arguments?: string };
          }>;
        };
      }>;
    };
    try {
      parsed = JSON.parse(payloadStr);
    } catch {
      return;
    }

    const delta = parsed.choices?.[0]?.delta;
    if (!delta) return;

    if (typeof delta.content === 'string' && delta.content.length > 0) {
      fullContent += delta.content;
      onToken?.(delta.content);
    }

    if (Array.isArray(delta.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = typeof tc.index === 'number' ? tc.index : 0;
        const current = toolCallMap.get(idx) || { id: tc.id || `call_${idx}`, name: '', arguments: '' };
        if (tc.id) current.id = tc.id;
        if (tc.function?.name) current.name += tc.function.name;
        if (tc.function?.arguments) current.arguments += tc.function.arguments;
        toolCallMap.set(idx, current);
      }
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      processLine(line);
    }
  }
  if (buffer.trim()) {
    processLine(buffer);
  }

  const toolCalls = Array.from(toolCallMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => ({
      id: v.id,
      type: 'function' as const,
      function: { name: v.name, arguments: v.arguments },
    }));

  return { content: fullContent, toolCalls };
}

function dedupeInteractiveItems(items: InteractiveWorkspaceItem[]): InteractiveWorkspaceItem[] {
  const map = new Map<string, InteractiveWorkspaceItem>();
  for (const item of items) {
    map.set(`${item.kind}:${item.id}`, item);
  }
  return Array.from(map.values());
}

export async function runAgentTurn(options: AgentTurnOptions): Promise<AgentTurnResult> {
  const {
    messages,
    adapter,
    todayDate,
    providerId,
    model,
    maxSteps = 6,
    fetchImpl = fetch,
    signal,
    onToken,
    onToolTrace,
  } = options;

  const tools = getOpenAIToolDefinitions();
  const conversation: OpenAIMessage[] = [
    { role: 'system', content: buildWorkspaceSystemPrompt(adapter.getSnapshot(), todayDate) },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const traces: ToolExecutionTrace[] = [];
  const interactiveItems: InteractiveWorkspaceItem[] = [];
  const pendingConfirmations: PendingDeleteConfirmation[] = [];
  let mutated = false;
  let finalContent = '';

  for (let step = 0; step < maxSteps; step++) {
    const response = await fetchImpl('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        providerId,
        model,
        messages: conversation,
        tools,
        tool_choice: 'auto',
        stream: true,
      }),
    });

    if (!response.ok) {
      let errMsg = `AI request failed (${response.status})`;
      try {
        const errJson = (await response.json()) as { error?: string };
        if (errJson?.error) errMsg = errJson.error;
      } catch {
        // ignore parse failure
      }
      throw new Error(errMsg);
    }

    const parsed = await consumeChatResponse(response, onToken);
    if (parsed.toolCalls.length === 0) {
      finalContent = parsed.content;
      break;
    }

    conversation.push({
      role: 'assistant',
      content: parsed.content || null,
      tool_calls: parsed.toolCalls,
    });

    for (const tc of parsed.toolCalls) {
      const traceId = tc.id || `${tc.function.name}-${traces.length}`;
      const runningTrace: ToolExecutionTrace = {
        id: traceId,
        name: tc.function.name,
        status: 'running',
        summary: `Running ${tc.function.name}...`,
      };
      traces.push(runningTrace);
      onToolTrace?.([...traces]);

      let parsedArgs: unknown = {};
      try {
        parsedArgs = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        parsedArgs = {};
      }

      const result = await executeWorkspaceTool(tc.function.name, parsedArgs, adapter, {
        todayDate,
        requireDeleteConfirmation: true,
      });

      runningTrace.status = result.status;
      runningTrace.summary = result.summary;
      onToolTrace?.([...traces]);

      if (result.mutated) mutated = true;
      if (result.interactiveItems) {
        interactiveItems.push(...result.interactiveItems);
      }
      if (result.confirmation) {
        pendingConfirmations.push(result.confirmation);
      }

      conversation.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify({
          ok: result.ok,
          status: result.status,
          summary: result.summary,
          data: result.data,
          error: result.error,
        }),
      });
    }
  }

  return {
    content: finalContent,
    toolTraces: traces,
    interactiveItems: dedupeInteractiveItems(interactiveItems),
    pendingConfirmations,
    mutated,
  };
}

export async function executeConfirmedDelete(
  confirmation: PendingDeleteConfirmation,
  adapter: WorkspaceMutationAdapter,
  todayDate: string
) {
  return executeWorkspaceTool(confirmation.toolName, confirmation.args, adapter, {
    todayDate,
    requireDeleteConfirmation: false,
  });
}
