"use client";

export const dynamic = "force-dynamic";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Crown,
  Flame,
  Gamepad2,
  MapPin,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { AuthProvider, GeoProvider, useAuth, useGeo } from "@/contexts";
import { awardServerXp, getRankInfo } from "@/lib/xp-engine";
import { NaijaArcadeGames } from "@/components/NaijaArcadeGames";

interface AdminOverviewData {
  ok: boolean;
  stats: {
    totalUsers: number;
    totalXp: number;
    recentReportsCount: number;
    serverTime: string;
  };
  users: Array<{
    username: string;
    xp: number;
    streak: number;
    state: string;
    town: string;
    level: number;
    title: string;
    badge: string;
  }>;
  recentReports: Array<{
    id?: string | number;
    kind?: string;
    message?: string;
    town?: string;
    ts?: number;
  }>;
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

  const town = locationIntel?.town || "Atani";
  const stateName = locationIntel?.state || "Anambra";
  const rank = getRankInfo(user?.xp ?? 0);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview");
      if (res.ok) {
        const data = (await res.json()) as AdminOverviewData;
        setOverview(data);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const grantXp = async (username: string, bonusXp: number) => {
    try {
      const res = await fetch("/api/admin/overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "grant_xp", username, bonusXp }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string; error?: string };
      setNotice(data.message || data.error || "Updated");
      await loadOverview();
    } catch {
      setNotice("Failed to grant XP");
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Navigation Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/70 p-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-300 hover:border-emerald-400/50 hover:text-emerald-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Live Map
            </Link>
            <div>
              <h1 className="font-mono text-sm md:text-base font-extrabold tracking-wider text-emerald-300 uppercase">
                NAIJA PULSE OS // COMMAND DASHBOARD
              </h1>
              <p className="text-[11px] text-slate-400">
                {town}, {stateName} · Open-Source User &amp; Admin Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("USER")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === "USER"
                  ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                  : "bg-slate-950 text-slate-400 hover:text-slate-200"
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" /> User Dashboard
            </button>
            <button
              type="button"
              onClick={() => setTab("ADMIN")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === "ADMIN"
                  ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                  : "bg-slate-950 text-slate-400 hover:text-slate-200"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Admin Console
            </button>
          </div>
        </header>

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-300">
            {notice}
          </div>
        )}

        {tab === "USER" ? (
          <div className="space-y-5">
            {/* User Stats Bento */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                <span className="text-[10px] font-mono uppercase text-slate-400">Active Profile</span>
                <p className="mt-1 text-lg font-extrabold text-white">
                  {user ? `@${user.username}` : "Guest Scout"}
                </p>
                <p className="text-xs text-emerald-300 mt-0.5">
                  {rank.badge} {rank.title}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                <span className="text-[10px] font-mono uppercase text-slate-400">Total XP</span>
                <p className="mt-1 text-lg font-extrabold text-amber-300 flex items-center gap-1.5">
                  <Zap className="h-4 w-4" /> {user?.xp ?? 0} XP
                </p>
                <p className="text-xs text-slate-400 mt-0.5">Level {rank.level}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                <span className="text-[10px] font-mono uppercase text-slate-400">Daily Streak</span>
                <p className="mt-1 text-lg font-extrabold text-orange-300 flex items-center gap-1.5">
                  <Flame className="h-4 w-4" /> {user?.streak ?? 1} Days
                </p>
                <p className="text-xs text-slate-400 mt-0.5">Keep playing to level up</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                <span className="text-[10px] font-mono uppercase text-slate-400">Current Sector</span>
                <p className="mt-1 text-lg font-extrabold text-cyan-300 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {town}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{stateName}, Nigeria</p>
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
            {/* Admin Telemetry Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl border border-fuchsia-500/25 bg-slate-900/70 p-4">
                <span className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-fuchsia-400" /> Registered Scouts
                </span>
                <p className="mt-1 text-2xl font-extrabold text-white">
                  {overview?.stats.totalUsers ?? 0}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/25 bg-slate-900/70 p-4">
                <span className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1">
                  <Crown className="h-3.5 w-3.5 text-amber-400" /> Network Total XP
                </span>
                <p className="mt-1 text-2xl font-extrabold text-amber-300">
                  {overview?.stats.totalXp ?? 0}
                </p>
              </div>

              <div className="rounded-2xl border border-cyan-500/25 bg-slate-900/70 p-4">
                <span className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1">
                  <Activity className="h-3.5 w-3.5 text-cyan-400" /> Crowd Reports
                </span>
                <p className="mt-1 text-2xl font-extrabold text-cyan-300">
                  {overview?.stats.recentReportsCount ?? 0}
                </p>
              </div>
            </div>

            {/* User Management Table */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
              <h2 className="font-mono text-xs font-extrabold uppercase tracking-wider text-fuchsia-300 mb-3">
                SCOUT LEADERBOARD &amp; XP MODERATION
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400 font-mono text-[10px] uppercase">
                      <th className="py-2 pr-3">Scout</th>
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 pr-3">Location</th>
                      <th className="py-2 pr-3">XP</th>
                      <th className="py-2">Admin Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(overview?.users ?? []).map((u) => (
                      <tr key={u.username}>
                        <td className="py-2 pr-3 font-bold text-white">@{u.username}</td>
                        <td className="py-2 pr-3 text-slate-300">
                          {u.badge} {u.title}
                        </td>
                        <td className="py-2 pr-3 text-slate-400">
                          {u.town || "—"}, {u.state || "NG"}
                        </td>
                        <td className="py-2 pr-3 font-mono text-amber-300">{u.xp}</td>
                        <td className="py-2">
                          <button
                            type="button"
                            onClick={() => void grantXp(u.username, 25)}
                            className="rounded-md bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                          >
                            +25 XP
                          </button>
                        </td>
                      </tr>
                    ))}
                    {(overview?.users ?? []).length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          No registered users yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
