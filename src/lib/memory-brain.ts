"use client";

import { get as idbGet, set as idbSet } from "idb-keyval";

export interface BrainMemoryEvent {
  type: "route" | "search" | "place" | "location" | "vote" | "chat";
  detail: string;
  ts: number;
}

const MEMORY_KEY = "np_universal_memory_v1";

export async function recordBrainMemory(
  type: BrainMemoryEvent["type"],
  detail: string
): Promise<void> {
  if (typeof window === "undefined" || !detail.trim()) return;
  try {
    const existing = (await idbGet<BrainMemoryEvent[]>(MEMORY_KEY)) ?? [];
    const filtered = existing.filter(
      (e) => !(e.type === type && e.detail.toLowerCase() === detail.toLowerCase())
    );
    const next = [{ type, detail: detail.trim(), ts: Date.now() }, ...filtered].slice(0, 25);
    await idbSet(MEMORY_KEY, next);
  } catch {}
}

export async function getBrainMemories(): Promise<BrainMemoryEvent[]> {
  if (typeof window === "undefined") return [];
  try {
    return (await idbGet<BrainMemoryEvent[]>(MEMORY_KEY)) ?? [];
  } catch {
    return [];
  }
}
