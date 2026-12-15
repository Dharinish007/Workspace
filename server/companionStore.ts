import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  ProviderProfileRecord,
  PublicProviderProfile,
  SaveProviderInput,
  WorkspaceMutationAdapter,
  WorkspaceSnapshotData,
} from '../src/ai/types';
import {
  normalizeBaseUrl,
  toPublicProviderProfile,
  validateProviderBaseUrl,
} from '../src/ai/providers';
import { createMemoryWorkspaceAdapter } from '../src/ai/toolRegistry';

interface ProvidersFilePayload {
  providers: ProviderProfileRecord[];
}

interface WorkspaceFilePayload {
  revision: number;
  snapshot: WorkspaceSnapshotData;
}

const EMPTY_SNAPSHOT: WorkspaceSnapshotData = {
  pages: [],
  tasks: [],
  habits: [],
  habitLogs: [],
  events: [],
  notes: [],
  journalEntries: [],
  updatedAt: new Date(0).toISOString(),
};

function writeJsonAtomic(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class CompanionStore {
  readonly dataDir: string;
  private readonly providersPath: string;
  private readonly workspacePath: string;

  constructor(dataDir: string = path.resolve(process.cwd(), '.workspace-data')) {
    this.dataDir = dataDir;
    this.providersPath = path.join(dataDir, 'providers.json');
    this.workspacePath = path.join(dataDir, 'workspace.json');
  }

  private readProviders(): ProviderProfileRecord[] {
    const data = readJsonSafe<ProvidersFilePayload>(this.providersPath, { providers: [] });
    return Array.isArray(data.providers) ? data.providers : [];
  }

  private writeProviders(providers: ProviderProfileRecord[]): void {
    writeJsonAtomic(this.providersPath, { providers });
  }

  getPublicProviders(): PublicProviderProfile[] {
    return this.readProviders().map(toPublicProviderProfile);
  }

  getProviderSecret(providerId?: string): ProviderProfileRecord | null {
    const providers = this.readProviders();
    if (providers.length === 0) return null;
    if (providerId) {
      return providers.find((p) => p.id === providerId) || null;
    }
    return providers.find((p) => p.isDefault) || providers[0];
  }

  saveProvider(input: SaveProviderInput): PublicProviderProfile {
    const name = input.name?.trim();
    if (!name) throw new Error('Provider name is required.');

    if (!validateProviderBaseUrl(input.baseUrl)) {
      throw new Error('Provider base URL must be a valid http:// or https:// URL.');
    }

    const model = input.model?.trim();
    if (!model) throw new Error('Default model ID is required.');

    const providers = this.readProviders();
    const now = new Date().toISOString();
    const existing = input.id ? providers.find((p) => p.id === input.id) : undefined;
    const nextKey = input.apiKey !== undefined && input.apiKey.trim() !== ''
      ? input.apiKey.trim()
      : existing?.apiKey || '';

    const shouldBeDefault = input.isDefault ?? (providers.length === 0 || existing?.isDefault || false);

    const customModels = Array.isArray(input.customModels)
      ? Array.from(new Set(input.customModels.map((m) => m.trim()).filter(Boolean)))
      : existing?.customModels || [];

    const record: ProviderProfileRecord = {
      id: existing?.id || input.id || crypto.randomUUID(),
      name,
      preset: input.preset,
      baseUrl: normalizeBaseUrl(input.baseUrl),
      model,
      customModels,
      apiKey: nextKey,
      isDefault: shouldBeDefault,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    const updatedList = existing
      ? providers.map((p) => (p.id === record.id ? record : p))
      : [...providers, record];

    const normalizedList = shouldBeDefault
      ? updatedList.map((p) => ({ ...p, isDefault: p.id === record.id }))
      : updatedList;

    this.writeProviders(normalizedList);
    return toPublicProviderProfile(record);
  }

  deleteProvider(id: string): boolean {
    const providers = this.readProviders();
    const filtered = providers.filter((p) => p.id !== id);
    if (filtered.length === providers.length) return false;
    if (filtered.length > 0 && !filtered.some((p) => p.isDefault)) {
      filtered[0] = { ...filtered[0], isDefault: true };
    }
    this.writeProviders(filtered);
    return true;
  }

  getWorkspaceState(): WorkspaceFilePayload {
    const payload = readJsonSafe<WorkspaceFilePayload>(this.workspacePath, {
      revision: 0,
      snapshot: EMPTY_SNAPSHOT,
    });
    if (!payload || typeof payload !== 'object' || !payload.snapshot) {
      return { revision: 0, snapshot: EMPTY_SNAPSHOT };
    }
    return {
      revision: typeof payload.revision === 'number' ? payload.revision : 0,
      snapshot: {
        ...EMPTY_SNAPSHOT,
        ...payload.snapshot,
      },
    };
  }

  getWorkspaceSnapshot(): WorkspaceSnapshotData {
    return this.getWorkspaceState().snapshot;
  }

  saveWorkspaceSnapshot(snapshot: WorkspaceSnapshotData): WorkspaceFilePayload {
    const current = this.getWorkspaceState();
    const next: WorkspaceFilePayload = {
      revision: current.revision + 1,
      snapshot: {
        pages: Array.isArray(snapshot.pages) ? snapshot.pages : [],
        tasks: Array.isArray(snapshot.tasks) ? snapshot.tasks : [],
        habits: Array.isArray(snapshot.habits) ? snapshot.habits : [],
        habitLogs: Array.isArray(snapshot.habitLogs) ? snapshot.habitLogs : [],
        events: Array.isArray(snapshot.events) ? snapshot.events : [],
        notes: Array.isArray(snapshot.notes) ? snapshot.notes : [],
        journalEntries: Array.isArray(snapshot.journalEntries) ? snapshot.journalEntries : [],
        updatedAt: snapshot.updatedAt || new Date().toISOString(),
      },
    };
    writeJsonAtomic(this.workspacePath, next);
    return next;
  }
}

export function createFileWorkspaceAdapter(
  store: CompanionStore,
  onCommitted?: (payload: WorkspaceFilePayload) => void | Promise<void>
): WorkspaceMutationAdapter {
  const initial = store.getWorkspaceSnapshot();
  return createMemoryWorkspaceAdapter(initial, async (next) => {
    const saved = store.saveWorkspaceSnapshot(next);
    if (onCommitted) {
      await onCommitted(saved);
    }
  });
}
