import Fuse, { type IFuseOptions } from "fuse.js";

export interface SearchableItem {
  id: string;
  title: string;
  subtitle?: string;
  category: "state" | "business" | "emergency" | "radio" | "news" | "music" | "movie" | "command" | "function";
  location?: string;
  tags?: string[];
  action?: () => void;
  meta?: Record<string, unknown>;
}

const DEFAULT_FUSE_OPTIONS: IFuseOptions<SearchableItem> = {
  includeScore: true,
  threshold: 0.35,
  ignoreLocation: true,
  minMatchCharLength: 2,
  keys: [
    { name: "title", weight: 2.5 },
    { name: "location", weight: 2.0 },
    { name: "subtitle", weight: 1.2 },
    { name: "tags", weight: 1.5 },
    { name: "category", weight: 0.8 },
  ],
};

export function fuzzySearchItems<T extends SearchableItem>(
  query: string,
  items: T[],
  limit = 15
): T[] {
  const trimmed = query.trim();
  if (!trimmed) return items.slice(0, limit);

  const fuse = new Fuse(items, DEFAULT_FUSE_OPTIONS);
  return fuse
    .search(trimmed, { limit })
    .map((result) => result.item);
}
