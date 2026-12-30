"use client";

import { get as idbGet, set as idbSet } from "idb-keyval";
import { pulseBus } from "./pulse-event-bus";

const OUTBOX_KEY = "np_offline_outbox_v1";

export interface OutboxMutation {
  id: string;
  url: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

/**
 * Sends a POST mutation immediately when online, or queues it in IndexedDB
 * for automatic replay when connectivity returns.
 */
export async function resilientPost(
  url: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; queued: boolean }> {
  const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;

  if (!isOffline) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        return { ok: true, queued: false };
      }
      if (res.status >= 400 && res.status < 500) {
        return { ok: false, queued: false };
      }
    } catch {
      // Fall through to IndexedDB outbox on network failure
    }
  }

  try {
    const current = (await idbGet<OutboxMutation[]>(OUTBOX_KEY)) ?? [];
    const next: OutboxMutation[] = [
      ...current.slice(-49),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url,
        payload,
        createdAt: new Date().toISOString(),
      },
    ];
    await idbSet(OUTBOX_KEY, next);
    return { ok: true, queued: true };
  } catch {
    return { ok: false, queued: false };
  }
}

/**
 * Replays any queued offline mutations when the browser regains connectivity.
 */
export async function flushOfflineOutbox(): Promise<number> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return 0;
  try {
    const current = (await idbGet<OutboxMutation[]>(OUTBOX_KEY)) ?? [];
    if (current.length === 0) return 0;

    const remaining: OutboxMutation[] = [];
    let synced = 0;

    for (const item of current) {
      try {
        const res = await fetch(item.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item.payload),
        });
        if (res.ok || (res.status >= 400 && res.status < 500)) {
          synced++;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }

    await idbSet(OUTBOX_KEY, remaining);
    if (synced > 0) {
      pulseBus.emit("ground-truth:updated", {});
    }
    return synced;
  } catch {
    return 0;
  }
}

export async function getOfflineOutboxCount(): Promise<number> {
  try {
    const current = (await idbGet<OutboxMutation[]>(OUTBOX_KEY)) ?? [];
    return current.length;
  } catch {
    return 0;
  }
}
