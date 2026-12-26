"use client";

export const dynamic = "force-dynamic";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import NumberFlow from "@number-flow/react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowLeft,
  ArrowsDownUp,
  Briefcase,
  CalendarCheck,
  Crown,
  Flame,
  GameController,
  MapPin,
  MagnifyingGlass,
  Pulse,
  ShieldCheck,
  Trash,
  Users,
  WifiSlash,
  Lightning,
} from "@phosphor-icons/react";
import { AuthProvider, GeoProvider, useAuth, useGeo } from "@/contexts";
import { awardServerXp, getRankInfo } from "@/lib/xp-engine";
import { NaijaArcadeGames } from "@/components/NaijaArcadeGames";

interface AdminUserRow {
  username: string;
  xp: number;
  streak: number;
  state: string;
  town: string;
  level: number;
  title: string;
  badge: string;
}

interface AdminOverviewData {
  ok: boolean;
  stats: {
    totalUsers: number;
    totalXp: number;
    recentReportsCount: number;
    serverTime: string;
  };
  users: AdminUserRow[];
  recentReports: Array<{
    id?: string | number;
    kind?: string;
    message?: string;
    town?: string;
    ts?: number;
  }>;
}

interface LocalTask {
  id: string;
  title: string;
  time: string;
  category: string;
  done: boolean;
}

export default function DashboardPage() {
  return (
    <AuthProvider>
      <GeoProvider>
        <DashboardContent />
      </GeoProvider>
    </AuthProvider>
  );
}

function DashboardContent() {
  const { user, setUser } = useAuth();
  const { locationIntel } = useGeo();
  const [tab, setTab] = useState<"USER" | "ADMIN">("USER");
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [notice, setNotice] = useState<string>("");
  const [searchUsers, setSearchUsers] = useState("");
  const [sorting, setSorting] = useState<SortingState>([{ id: "xp", desc: true }]);

  // User editable local tasks & memories
  const [tasks, setTasks] = useState<LocalTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [editTown, setEditTown] = useState("");
  const [editState, setEditState] = useState("");

  const town = locationIntel?.town || "Atani";
  const stateName = locationIntel?.state || "Anambra";
  const rank = getRankInfo(user?.xp ?? 0);
  const isAdmin = Boolean(
    user?.email && user.email.trim().toLowerCase() === "azunnaukah@gmail.com"
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem("np_pa_tasks_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setTasks(parsed);
      }
    } catch {}
  }, []);

  const saveTasks = (next: LocalTask[]) => {
    setTasks(next);
    try {
      localStorage.setItem("np_pa_tasks_v1", JSON.stringify(next));
    } catch {}
  };

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch("/api/admin/overview");
      if (res.ok) {
        const data = (await res.json()) as AdminOverviewData;
        setOverview(data);
      }
    } catch {}
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) void loadOverview();
    else if (tab === "ADMIN") setTab("USER");
  }, [isAdmin, loadOverview, tab]);

  const runAdminAction = async (payload: Record<string, unknown>) => {
    try {
      const res = await fetch("/api/admin/overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok: boolean; message?: string; error?: string };
      setNotice(data.message || data.error || "Updated");
      await loadOverview();
    } catch {
      setNotice("Action failed");
    }
  };

  const colHelper = useMemo(() => createColumnHelper<AdminUserRow>(), []);
  const columns = useMemo(
    () => [
      colHelper.accessor("username", {
        header: "Scout",
        cell: (info) => <span className="font-semibold text-white">@{info.getValue()}</span>,
      }),
      colHelper.accessor("title", {
        header: "Rank",
        cell: (info) => (
          <span className="text-zinc-300">
            {info.row.original.badge} {info.getValue()}
          </span>
        ),
      }),
      colHelper.accessor("town", {
        header: "Location",
        cell: (info) => (
          <span className="text-zinc-400">
            {info.getValue() || "—"}, {info.row.original.state || "NG"}
          </span>
        ),
      }),
      colHelper.accessor("xp", {
        header: "XP",
        cell: (info) => <span className="font-mono font-bold text-amber-300">{info.getValue()}</span>,
      }),
      colHelper.display({
        id: "actions",
        header: "Admin Controls",
        cell: (info) => {
          const u = info.row.original;
          return (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => void runAdminAction({ action: "grant_xp", username: u.username, bonusXp: 25 })}
                className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30"
              >
                +25 XP
              </button>
              <button
                type="button"
                onClick={() => void runAdminAction({ action: "grant_xp", username: u.username, bonusXp: -10 })}
                className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/30"
              >
                -10 XP
              </button>
              <button
                type="button"
                onClick={() => void runAdminAction({ action: "reset_streak", username: u.username })}
                className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200 hover:bg-rose-500/30"
              >
                Reset Streak
              </button>
            </div>
          );
        },
      }),
    ],
    [colHelper]
  );

  const table = useReactTable({
    data: overview?.users ?? [],
    columns,
    state: { sorting, globalFilter: searchUsers },
    onSortingChange: setSorting,
    onGlobalFilterChange: setSearchUsers,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <main className="bg-telemetry-grid min-h-screen text-slate-100 p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Top Control Bar */}
        <header className="bento-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 font-sans text-xs font-semibold text-zinc-200 hover:border-emerald-400/50 hover:text-emerald-300 transition"
            >
              <ArrowLeft weight="bold" className="h-3.5 w-3.5" /> Live Map
            </Link>
            <Link
              href="/offline"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 font-sans text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition"
            >
              <WifiSlash weight="duotone" className="h-3.5 w-3.5" /> Offline Vault
            </Link>
            <div>
              <h1 className="font-sans text-sm md:text-base font-bold tracking-tight text-white">
                Naija Pulse OS · Control Center
              </h1>
              <p className="font-sans text-xs text-zinc-400">
                {town}, {stateName} · Role: {isAdmin ? "Admin & System Owner" : user ? "Member Scout" : "Guest"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("USER")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-sans text-xs font-semibold transition ${
                tab === "USER"
                  ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                  : "border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              }`}
            >
              <GameController weight="duotone" className="h-4 w-4" /> User Workspace
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setTab("ADMIN")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-sans text-xs font-semibold transition ${
                  tab === "ADMIN"
                    ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                    : "border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
                }`}
              >
                <ShieldCheck weight="duotone" className="h-4 w-4" /> Admin Console
              </button>
            )}
          </div>
        </header>

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 font-sans text-xs font-semibold text-emerald-300">
            {notice}
          </div>
        )}

        {tab === "USER" || !isAdmin ? (
          <div className="space-y-5">
            {/* User Stats Bento (4-Col) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <div className="bento-card rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-zinc-400">Active Profile</span>
                <p className="mt-1 font-sans text-lg font-bold text-white">
                  {user ? `@${user.username}` : "Guest Scout"}
                </p>
                <p className="font-sans text-xs text-emerald-300 mt-0.5">
                  {rank.badge} {rank.title}
                </p>
              </div>

              <div className="bento-card rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-zinc-400">Total XP</span>
                <p className="mt-1 font-sans text-lg font-bold text-amber-300 flex items-center gap-1.5">
                  <Lightning weight="duotone" className="h-4 w-4" /> <NumberFlow value={user?.xp ?? 0} /> XP
                </p>
                <p className="font-sans text-xs text-zinc-400 mt-0.5">Level {rank.level}</p>
              </div>

              <div className="bento-card rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-zinc-400">Daily Streak</span>
                <p className="mt-1 font-sans text-lg font-bold text-orange-300 flex items-center gap-1.5">
                  <Flame weight="duotone" className="h-4 w-4" /> {user?.streak ?? 1} Days
                </p>
                <p className="font-sans text-xs text-zinc-400 mt-0.5">Keep playing to level up</p>
              </div>

              <div className="bento-card rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-zinc-400">Current Sector</span>
                <p className="mt-1 font-sans text-lg font-bold text-cyan-300 flex items-center gap-1.5">
                  <MapPin weight="duotone" className="h-4 w-4" /> {town}
                </p>
                <p className="font-sans text-xs text-zinc-400 mt-0.5">{stateName}, Nigeria</p>
              </div>
            </div>

            {/* User Editable Planner & Profile Sector */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="bento-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-sans text-sm font-semibold text-white">
                    <CalendarCheck weight="duotone" className="h-4 w-4 text-amber-400" />
                    My Editable Day Planner ({tasks.length})
                  </span>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newTaskTitle.trim()) return;
                    saveTasks([
                      { id: `dash-${Date.now()}`, title: newTaskTitle.trim(), time: "10:00", category: "Hustle", done: false },
                      ...tasks,
                    ]);
                    setNewTaskTitle("");
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Add or edit tasks..."
                    className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 font-sans text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 font-sans text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    Add
                  </button>
                </form>
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {tasks.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-sans text-xs">
                      <button
                        type="button"
                        onClick={() => saveTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                        className={`text-left flex-1 truncate ${t.done ? "line-through text-zinc-500" : "text-white"}`}
                      >
                        {t.title} · <span className="text-cyan-300">{t.time}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveTasks(tasks.filter((x) => x.id !== t.id))}
                        className="text-zinc-400 hover:text-rose-400"
                        aria-label="Delete task"
                      >
                        <Trash weight="duotone" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {tasks.length === 0 && <p className="font-sans text-xs text-zinc-500">No tasks yet.</p>}
                </div>
              </div>

              <div className="bento-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-1.5 font-sans text-sm font-semibold text-white">
                  <Briefcase weight="duotone" className="h-4 w-4 text-cyan-400" />
                  <span>Edit Profile Location</span>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!user) {
                      setNotice("Sign in on the main page to save profile location to database.");
                      return;
                    }
                    void runAdminAction({
                      action: "update_location",
                      username: user.username,
                      town: editTown || town,
                      state: editState || stateName,
                    });
                  }}
                  className="space-y-2.5 font-sans text-xs"
                >
                  <input
                    type="text"
                    value={editTown}
                    onChange={(e) => setEditTown(e.target.value)}
                    placeholder={`Town / Area (current: ${town})`}
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white placeholder:text-zinc-500"
                  />
                  <input
                    type="text"
                    value={editState}
                    onChange={(e) => setEditState(e.target.value)}
                    placeholder={`State (current: ${stateName})`}
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white placeholder:text-zinc-500"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-4 py-2 font-semibold text-cyan-200 hover:bg-cyan-500/30 transition"
                  >
                    Save Profile Location
                  </button>
                </form>
              </div>
            </div>

            {/* Wired Naija Arcade Games */}
            <NaijaArcadeGames
              town={town}
              stateName={stateName}
              onAwardXp={async (actionKey, amount, label) => {
                const res = await awardServerXp(actionKey, amount);
                if (res.ok && res.user) {
                  setUser(res.user);
                  setNotice(`${label} banked to your account!`);
                  void loadOverview();
                } else {
                  setNotice(res.requiresAuth ? "Sign in on the main page to bank XP!" : "Could not bank XP.");
                }
              }}
            />
          </div>
        ) : (
          <div className="space-y-5">
            {!isAdmin && (
              <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3 font-sans text-xs text-rose-200">
                Access Denied — Admin Console is strictly restricted to azunnaukah@gmail.com.
              </div>
            )}

            {/* Admin Telemetry Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bento-card rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-zinc-400 flex items-center gap-1">
                  <Users weight="duotone" className="h-3.5 w-3.5 text-fuchsia-400" /> Registered Scouts
                </span>
                <p className="mt-1 font-sans text-2xl font-bold text-white">
                  <NumberFlow value={overview?.stats.totalUsers ?? 0} />
                </p>
              </div>

              <div className="bento-card rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-zinc-400 flex items-center gap-1">
                  <Crown weight="duotone" className="h-3.5 w-3.5 text-amber-400" /> Network Total XP
                </span>
                <p className="mt-1 font-sans text-2xl font-bold text-amber-300">
                  <NumberFlow value={overview?.stats.totalXp ?? 0} />
                </p>
              </div>

              <div className="bento-card rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-zinc-400 flex items-center gap-1">
                  <Pulse weight="duotone" className="h-3.5 w-3.5 text-cyan-400" /> Crowd Reports
                </span>
                <p className="mt-1 font-sans text-2xl font-bold text-cyan-300">
                  <NumberFlow value={overview?.stats.recentReportsCount ?? 0} />
                </p>
              </div>
            </div>

            {/* TanStack Sortable & Searchable User Management Table */}
            <div className="bento-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-sans text-sm font-semibold text-fuchsia-300">
                  Scout Leaderboard &amp; XP Moderation
                </h2>
                <div className="relative">
                  <MagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={searchUsers}
                    onChange={(e) => setSearchUsers(e.target.value)}
                    placeholder="Filter scouts..."
                    className="rounded-xl border border-white/10 bg-white/5 py-1.5 pl-8 pr-3 font-sans text-xs text-white placeholder:text-zinc-500 focus:border-fuchsia-400 focus:outline-none"
                  />
                </div>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left font-sans text-xs">
                  <thead>
                    {table.getHeaderGroups().map((hg) => (
                      <tr key={hg.id} className="border-b border-white/10 text-zinc-400 font-mono text-[10px] uppercase">
                        {hg.headers.map((header) => (
                          <th key={header.id} className="py-2 pr-3">
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="inline-flex items-center gap-1 hover:text-white"
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              <ArrowsDownUp className="h-3 w-3 opacity-60" />
                            </button>
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {table.getRowModel().rows.map((row) => (
                      <tr key={row.id} className="hover:bg-white/5 transition">
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="py-2.5 pr-3">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Crowd Reports Moderation */}
            <div className="bento-card rounded-2xl p-4 space-y-3">
              <h2 className="font-sans text-sm font-semibold text-cyan-300">
                Live Community Reports Moderation ({overview?.recentReports?.length ?? 0})
              </h2>
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {(overview?.recentReports ?? []).map((r, i) => (
                  <div
                    key={String(r.id ?? i)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-sans text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] text-cyan-300 mr-2">[{r.kind || "DROP"}]</span>
                      <span className="text-white">{r.message}</span>
                      <span className="ml-2 text-zinc-400">· {r.town || "NG"}</span>
                    </div>
                    {r.id !== undefined && (
                      <button
                        type="button"
                        onClick={() => void runAdminAction({ action: "delete_report", reportId: r.id })}
                        className="shrink-0 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-1 font-mono text-[10px] text-rose-200 hover:bg-rose-500/30"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                {(overview?.recentReports ?? []).length === 0 && (
                  <p className="font-sans text-xs text-zinc-500">No recent reports.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
