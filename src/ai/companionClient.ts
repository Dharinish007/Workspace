import type { PublicProviderProfile, SaveProviderInput, WorkspaceSnapshotData } from './types';

export async function fetchCompanionHealth(): Promise<{ ok: boolean; revision?: number }> {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return { ok: false };
    return (await res.json()) as { ok: boolean; revision?: number };
  } catch {
    return { ok: false };
  }
}

export async function fetchProviders(): Promise<PublicProviderProfile[]> {
  const res = await fetch('/api/ai/providers');
  if (!res.ok) {
    throw new Error('Failed to load AI providers from local companion server.');
  }
  const data = (await res.json()) as { providers: PublicProviderProfile[] };
  return data.providers || [];
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function saveProvider(input: SaveProviderInput): Promise<PublicProviderProfile> {
  const res = await fetch('/api/ai/providers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ provider?: PublicProviderProfile; error?: string }>(res);
  if (!res.ok || !data?.provider) {
    if (!data && res.status >= 500) {
      throw new Error(`Local companion server is offline (HTTP ${res.status}). Start it with "npm run companion" or restart "npm run dev".`);
    }
    throw new Error(data?.error || `Failed to save provider (HTTP ${res.status}).`);
  }
  return data.provider;
}

export async function deleteProvider(id: string): Promise<void> {
  const res = await fetch(`/api/ai/providers/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) {
    throw new Error('Failed to delete provider.');
  }
}

export async function testProvider(id: string): Promise<{ ok: boolean; message: string; models?: string[] }> {
  const res = await fetch(`/api/ai/providers/${encodeURIComponent(id)}/test`, { method: 'POST' });
  return (await res.json()) as { ok: boolean; message: string; models?: string[] };
}

export async function pushWorkspaceSnapshot(
  snapshot: WorkspaceSnapshotData,
  clientId: string
): Promise<{ ok: boolean; revision?: number }> {
  try {
    const res = await fetch('/api/sync/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snapshot, clientId }),
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as { ok: boolean; revision?: number };
  } catch {
    return { ok: false };
  }
}

export async function pullWorkspaceSnapshot(): Promise<{
  revision: number;
  snapshot: WorkspaceSnapshotData;
} | null> {
  try {
    const res = await fetch('/api/sync/workspace');
    if (!res.ok) return null;
    return (await res.json()) as { revision: number; snapshot: WorkspaceSnapshotData };
  } catch {
    return null;
  }
}
