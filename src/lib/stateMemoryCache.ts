import crypto from "crypto";
import fs from "fs";
import path from "path";

export interface StateMemoryEntry<T = unknown> {
  key: string;
  data: T;
  contentHash: string;
  updatedAt: number;
  lastCheckedAt: number;
}

const DATA_DIR = path.join(process.cwd(), "data");
const MEMORY_FILE = path.join(DATA_DIR, "state-intel-memory.json");

const memStore = new Map<string, StateMemoryEntry>();
const inFlightRefresh = new Set<string>();
let diskLoaded = false;

function ensureDiskLoaded(): void {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    if (fs.existsSync(MEMORY_FILE)) {
      const raw = fs.readFileSync(MEMORY_FILE, "utf8");
      const parsed = JSON.parse(raw) as Record<string, StateMemoryEntry>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v && typeof v === "object" && "data" in v && "contentHash" in v) {
          memStore.set(k, v);
        }
      }
    }
  } catch {
    // Graceful fallback to in-memory only
  }
}

function persistToDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, StateMemoryEntry> = {};
    for (const [k, v] of memStore.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(MEMORY_FILE, JSON.stringify(obj), "utf8");
  } catch {
    // Ignore disk write issues on read-only environments
  }
}

export function computeStateHash(data: unknown): string {
  try {
    const serialized = JSON.stringify(data, (k, v) =>
      k === "lastUpdated" || k === "updatedAt" || k === "lastCheckedAt" || k === "cacheStatus"
        ? undefined
        : v
    );
    return crypto.createHash("sha256").update(serialized || "").digest("hex").slice(0, 16);
  } catch {
    return `${Date.now()}`;
  }
}

export function getStateMemory<T>(key: string): StateMemoryEntry<T> | null {
  ensureDiskLoaded();
  return (memStore.get(key) as StateMemoryEntry<T> | undefined) ?? null;
}

export function setStateMemory<T>(key: string, data: T): { changed: boolean; entry: StateMemoryEntry<T> } {
  ensureDiskLoaded();
  const contentHash = computeStateHash(data);
  const existing = memStore.get(key);
  const now = Date.now();
  const changed = !existing || existing.contentHash !== contentHash;

  const entry: StateMemoryEntry<T> = {
    key,
    data,
    contentHash,
    updatedAt: changed ? now : existing.updatedAt,
    lastCheckedAt: now,
  };
  memStore.set(key, entry);
  if (changed) {
    persistToDisk();
  }
  return { changed, entry };
}

/**
 * Serves state-scoped repeating data & portraits from persistent memory instantly,
 * and triggers background stale-while-revalidate change detection when TTL expires.
 */
export async function getOrRefreshStateMemory<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
  forceRefresh = false
): Promise<{ data: T; fromMemory: boolean; changed: boolean; contentHash: string; updatedAt: number }> {
  const existing = getStateMemory<T>(key);
  const now = Date.now();

  if (existing && !forceRefresh) {
    const isStale = now - existing.lastCheckedAt > ttlMs;
    if (isStale && !inFlightRefresh.has(key)) {
      inFlightRefresh.add(key);
      void fetcher()
        .then((fresh) => {
          setStateMemory(key, fresh);
        })
        .catch(() => {})
        .finally(() => {
          inFlightRefresh.delete(key);
        });
    }
    return {
      data: existing.data,
      fromMemory: true,
      changed: false,
      contentHash: existing.contentHash,
      updatedAt: existing.updatedAt,
    };
  }

  const fresh = await fetcher();
  const { changed, entry } = setStateMemory(key, fresh);
  return {
    data: entry.data,
    fromMemory: false,
    changed,
    contentHash: entry.contentHash,
    updatedAt: entry.updatedAt,
  };
}
