"use client";

import { Eye, EyeOff, Lock, LogIn, LogOut, Mail, UserCheck, UserPlus, X } from "lucide-react";
import { useState } from "react";

export interface AuthUserInfo {
  username: string;
  email?: string;
  xp: number;
  streak: number;
  missionsDone?: string[];
}

export function AuthModal({
  open,
  required = false,
  onClose,
  user,
  onAuthSuccess,
  onLogout,
}: {
  open: boolean;
  required?: boolean;
  onClose: () => void;
  user: AuthUserInfo | null;
  onAuthSuccess: (u: AuthUserInfo) => void;
  onLogout: () => void;
}) {
  const [mode, setMode] = useState<"continue" | "login" | "register" | "recover">("continue");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoverySent, setRecoverySent] = useState(false);
  const [infoMsg, setInfoMsg] = useState("");
  const [username, setUsername] = useState(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("np_last_user") || "";
  });
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !pin.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode === "login" ? "continue" : mode,
          username: username.trim(),
          email: email.trim(),
          pin: pin.trim(),
        }),
      });
      const d = (await res.json()) as { user?: AuthUserInfo; error?: string };
      if (!res.ok || !d.user) {
        setError(d.error || "Authentication failed");
        return;
      }
      try {
        localStorage.setItem("np_last_user", d.user.username);
      } catch {}
      onAuthSuccess(d.user);
      setPin("");
      onClose();
    } catch {
      setError("Network error — try again");
    } finally {
      setBusy(false);
    }
  };

  const handleRecover = async () => {
    setBusy(true);
    setError("");
    setInfoMsg("");
    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          recoverySent
            ? { action: "verify", username: username.trim(), code: recoveryCode.trim(), newPin: pin.trim() }
            : { action: "request", username: username.trim(), email: email.trim() }
        ),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setError(d.error || "Recovery failed");
        return;
      }
      if (!recoverySent) {
        setRecoverySent(true);
        setInfoMsg(d.message || "Code sent.");
      } else {
        setInfoMsg(d.message || "PIN updated!");
        setRecoverySent(false);
        setRecoveryCode("");
        setMode("continue");
      }
    } catch {
      setError("Network error — try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-cyan-500/40 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-cyan-300">
            <LogIn className="h-4 w-4 text-emerald-400" />
            NAIJA PULSE OS // ACCOUNT
          </div>
          {!required && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {user ? (
          <div className="mt-4 space-y-3 font-mono">
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <UserCheck className="h-5 w-5 text-emerald-400" />
              <div>
                <div className="text-xs font-bold text-white">{user.username}</div>
                <div className="text-[10px] text-emerald-300">
                  {user.xp} XP · {user.streak}-Day Streak · SQLite Synced
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              SIGN OUT
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-3 space-y-3 font-mono">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-bold ${
                  mode === "login"
                    ? "bg-cyan-500/25 text-cyan-200"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <LogIn className="h-3 w-3" />
                SIGN IN
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-bold ${
                  mode === "register"
                    ? "bg-emerald-500/25 text-emerald-200"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <UserPlus className="h-3 w-3" />
                CREATE ACCOUNT
              </button>
            </div>

            <div>
              <label className="block text-[9px] text-slate-400">USERNAME OR PHONE</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. @chidi_onitsha"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            {(mode === "register" || mode === "recover" || mode === "continue") && (
              <div>
                <label className="block text-[9px] text-slate-400">
                  {mode === "recover" ? "RECOVERY EMAIL" : "EMAIL (OPTIONAL · FOR PIN RECOVERY)"}
                </label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === "recover" && recoverySent && (
              <div>
                <label className="block text-[9px] text-slate-400">6-DIGIT RECOVERY CODE</label>
                <input
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder="123456"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-[9px] text-slate-400">
                {mode === "recover" ? "NEW PASSWORD / PIN (4+ CHARS)" : "PASSWORD / PIN (4+ CHARS)"}
              </label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type={showPin ? "text" : "password"}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-9 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {error && <p className="text-[10px] text-rose-400">{error}</p>}
            {infoMsg && <p className="text-[10px] text-emerald-300">{infoMsg}</p>}

            {mode === "recover" ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRecover}
                  className="w-full rounded-xl bg-cyan-500/25 py-2.5 text-xs font-bold text-cyan-200 ring-1 ring-cyan-400/60 hover:bg-cyan-500/35 disabled:opacity-50"
                >
                  {busy ? "PLEASE WAIT..." : recoverySent ? "VERIFY CODE & RESET PIN" : "SEND RECOVERY CODE"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("continue");
                    setRecoverySent(false);
                    setError("");
                  }}
                  className="w-full text-center text-[10px] text-slate-400 hover:text-white"
                >
                  ← BACK TO SIGN IN
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-emerald-500/25 py-2.5 text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/60 hover:bg-emerald-500/35 disabled:opacity-50"
                >
                  {busy
                    ? "PLEASE WAIT..."
                    : mode === "register"
                      ? "CREATE ACCOUNT & SYNC"
                      : "CONTINUE / SIGN IN"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("recover");
                    setError("");
                    setInfoMsg("");
                  }}
                  className="w-full text-center text-[10px] text-cyan-300 hover:underline"
                >
                  Forgot PIN? Recover via Email
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
