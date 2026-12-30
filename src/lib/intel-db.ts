import fs from "node:fs";
import os from "node:os";
import path from "node:path";

interface SqlStatement {
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
  run: (...params: unknown[]) => unknown;
}

interface SqlDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqlStatement;
}

interface DbStore {
  users: Array<Record<string, unknown>>;
  ground_truth_intel: Array<Record<string, unknown>>;
  market_prices_intel: Array<Record<string, unknown>>;
  community_poll_votes: Array<{ question_id: string; option_id: string; votes: number }>;
  pin_recovery_codes: Array<{ username: string; code_hash: string; expires_at: number }>;
  businesses_directory: Array<Record<string, unknown>>;
}

let cachedStore: DbStore | null = null;
let cachedPath: string | null = null;

function resolveDbPath(): string {
  if (cachedPath) return cachedPath;
  const localDir = path.join(process.cwd(), ".data");
  try {
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
    cachedPath = path.join(localDir, "naija_pulse_intel.json");
    return cachedPath;
  } catch {
    const tmpDir = path.join(os.tmpdir(), "naija-pulse-os-data");
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    cachedPath = path.join(tmpDir, "naija_pulse_intel.json");
    return cachedPath;
  }
}

function loadStore(): DbStore {
  if (cachedStore) return cachedStore;
  const file = resolveDbPath();
  try {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<DbStore>;
      cachedStore = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        ground_truth_intel: Array.isArray(parsed.ground_truth_intel) ? parsed.ground_truth_intel : [],
        market_prices_intel: Array.isArray(parsed.market_prices_intel) ? parsed.market_prices_intel : [],
        community_poll_votes: Array.isArray(parsed.community_poll_votes) ? parsed.community_poll_votes : [],
        pin_recovery_codes: Array.isArray(parsed.pin_recovery_codes) ? parsed.pin_recovery_codes : [],
        businesses_directory: Array.isArray(parsed.businesses_directory) ? parsed.businesses_directory : [],
      };
      return cachedStore;
    }
  } catch {}
  cachedStore = {
    users: [],
    ground_truth_intel: [],
    market_prices_intel: [],
    community_poll_votes: [],
    pin_recovery_codes: [],
    businesses_directory: [],
  };
  return cachedStore;
}

function saveStore(store: DbStore) {
  try {
    fs.writeFileSync(resolveDbPath(), JSON.stringify(store), "utf8");
  } catch {}
}

export function getIntelDb(): SqlDatabase {
  const store = loadStore();
  return {
    exec: () => {},
    prepare: (sql: string): SqlStatement => {
      const norm = sql.replace(/\s+/g, " ").trim().toLowerCase();

      return {
        get: (...params: unknown[]) => {
          if (norm.includes("from users where")) {
            const key = String(params[0] ?? "").toLowerCase();
            return store.users.find(
              (u) =>
                String(u.username ?? "").toLowerCase() === key ||
                String(u.email ?? "").toLowerCase() === key
            );
          }
          if (norm.includes("count(*) as c from ground_truth_intel")) {
            return { c: store.ground_truth_intel.length };
          }
          if (norm.includes("from ground_truth_intel where id =")) {
            const id = String(params[0] ?? "");
            return store.ground_truth_intel.find((r) => String(r.id) === id);
          }
          if (norm.includes("count(*) as c from market_prices_intel")) {
            return { c: store.market_prices_intel.length };
          }
          if (norm.includes("from pin_recovery_codes where username =")) {
            const uname = String(params[0] ?? "");
            return store.pin_recovery_codes.find((r) => r.username === uname);
          }
          return undefined;
        },
        all: (...params: unknown[]) => {
          if (norm.includes("from users order by xp desc")) {
            return [...store.users]
              .sort((a, b) => Number(b.xp ?? 0) - Number(a.xp ?? 0))
              .slice(0, 20);
          }
          if (norm.includes("from community_poll_votes where question_id =")) {
            const qid = String(params[0] ?? "");
            return store.community_poll_votes.filter((v) => v.question_id === qid);
          }
          if (norm.includes("from ground_truth_intel")) {
            return [...store.ground_truth_intel]
              .filter((r) => !(Number(r.flag_count ?? 0) >= 3 && Number(r.flag_count ?? 0) > Number(r.confirm_count ?? 0)))
              .sort((a, b) => Number(b.ts ?? 0) - Number(a.ts ?? 0))
              .slice(0, 30);
          }
          if (norm.includes("from market_prices_intel")) {
            return [...store.market_prices_intel]
              .sort((a, b) => Number(b.ts ?? 0) - Number(a.ts ?? 0))
              .slice(0, 16);
          }
          return [];
        },
        run: (...params: unknown[]) => {
          if (norm.startsWith("insert into users")) {
            const row = {
              id: params[0],
              username: params[1],
              email: params[2],
              password_hash: params[3],
              xp: params[4],
              streak: params[5],
              last_visit_date: params[6],
              missions_json: params[7],
              state: params[8],
              town: params[9],
              lat: params[10],
              lng: params[11],
              updated_at: params[12],
            };
            const idx = store.users.findIndex((u) => u.username === row.username);
            if (idx >= 0) store.users[idx] = row;
            else store.users.push(row);
            saveStore(store);
          } else if (norm.startsWith("insert") && norm.includes("into ground_truth_intel")) {
            const row = {
              id: params[0],
              kind: params[1],
              message: params[2],
              town: params[3],
              lga: params[4],
              state: params[5],
              lat: params[6],
              lng: params[7],
              reporter_handle: params[8],
              trust_score: params[9],
              verification_tags_json: params[10],
              confirm_count: params[11],
              flag_count: params[12],
              created_at: params[13],
              ts: params[14],
            };
            const exists = store.ground_truth_intel.some((r) => r.id === row.id);
            if (!exists) {
              store.ground_truth_intel.push(row);
              saveStore(store);
            }
          } else if (norm.startsWith("update ground_truth_intel")) {
            const id = String(params[4] ?? "");
            const row = store.ground_truth_intel.find((r) => String(r.id) === id);
            if (row) {
              row.confirm_count = params[0];
              row.flag_count = params[1];
              row.trust_score = params[2];
              row.verification_tags_json = params[3];
              saveStore(store);
            }
          } else if (norm.startsWith("insert") && norm.includes("into market_prices_intel")) {
            const row = {
              id: params[0],
              item: params[1],
              price_ngn: params[2],
              unit: params[3],
              town: params[4],
              state: params[5],
              updated_at: params[6],
              ts: params[7],
            };
            if (!store.market_prices_intel.some((r) => r.id === row.id)) {
              store.market_prices_intel.push(row);
              saveStore(store);
            }
          } else if (norm.startsWith("insert into community_poll_votes")) {
            const qid = String(params[0] ?? "");
            const oid = String(params[1] ?? "");
            const existing = store.community_poll_votes.find(
              (v) => v.question_id === qid && v.option_id === oid
            );
            if (existing) existing.votes += 1;
            else store.community_poll_votes.push({ question_id: qid, option_id: oid, votes: 1 });
            saveStore(store);
          } else if (norm.startsWith("insert into pin_recovery_codes")) {
            const row = {
              username: String(params[0] ?? ""),
              code_hash: String(params[1] ?? ""),
              expires_at: Number(params[2] ?? 0),
            };
            const idx = store.pin_recovery_codes.findIndex((r) => r.username === row.username);
            if (idx >= 0) store.pin_recovery_codes[idx] = row;
            else store.pin_recovery_codes.push(row);
            saveStore(store);
          } else if (norm.startsWith("delete from pin_recovery_codes")) {
            const uname = String(params[0] ?? "");
            store.pin_recovery_codes = store.pin_recovery_codes.filter((r) => r.username !== uname);
            saveStore(store);
          } else if (norm.startsWith("delete from users")) {
            const uname = String(params[0] ?? "").toLowerCase();
            store.users = store.users.filter(
              (u) => String(u.username ?? "").toLowerCase() !== uname
            );
            saveStore(store);
          }
          return { changes: 1 };
        },
      };
    },
  };
}

export function getCommunityBusinesses(): Array<Record<string, unknown>> {
  const store = loadStore();
  return [...(store.businesses_directory ?? [])];
}

export function saveCommunityBusiness(entry: Record<string, unknown>) {
  const store = loadStore();
  if (!Array.isArray(store.businesses_directory)) store.businesses_directory = [];
  store.businesses_directory.unshift(entry);
  saveStore(store);
}
