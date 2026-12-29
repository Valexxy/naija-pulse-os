import { LRUCache } from "lru-cache";
import pRetry from "p-retry";
import { nanoid } from "nanoid";

export function createBoundedCache<T extends object>(max = 200, ttlMs = 300_000) {
  return new LRUCache<string, T>({
    max,
    ttl: ttlMs,
  });
}

export async function resilientFetchText(
  url: string,
  init?: RequestInit,
  timeoutMs = 4500,
  retries = 1
): Promise<string> {
  return pRetry(
    async () => {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    },
    { retries, minTimeout: 250, maxTimeout: 800 }
  );
}

export function shortId(prefix = "np"): string {
  return `${prefix}-${nanoid(8)}`;
}
