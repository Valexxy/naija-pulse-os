"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { OTPInput, type SlotProps } from "input-otp";
import {
  EnvelopeSimple,
  Eye,
  EyeSlash,
  LockKey,
  ShieldCheck,
  SignIn,
  SignOut,
  Sparkle,
  UserCheck,
  UserPlus,
  X,
} from "@phosphor-icons/react";
import { playUiSuccess, playUiSwitch, playUiTap } from "@/lib/ui-sounds";
import { authenticateLocalPasskey, hasLocalPasskey, registerLocalPasskey } from "@/lib/mobile-device-engine";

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
  const [mode, setMode] = useState<"continue" | "login" | "register" | "recover">("login");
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
      playUiSuccess();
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
      playUiSuccess();
      if (!recoverySent) {
        setRecoverySent(true);
        setInfoMsg(d.message || "6-digit verification code sent.");
      } else {
        setInfoMsg(d.message || "PIN updated! Sign in now.");
        setRecoverySent(false);
        setRecoveryCode("");
        setMode("login");
      }
    } catch {
      setError("Network error — try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={!required ? onClose : undefined}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="bento-card magic-border-beam w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <Sparkle weight="duotone" className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-sans text-sm font-bold text-white">Naija Pulse Account</h2>
              <p className="font-sans text-[11px] text-zinc-400">
                Encrypted JWT · Email OTP Recovery · Cross-Device XP
              </p>
            </div>
          </div>
          {!required && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
              aria-label="Close"
            >
              <X weight="bold" className="h-4 w-4" />
            </button>
          )}
        </div>

        {user ? (
          <div className="mt-4 space-y-3 font-sans">
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <UserCheck weight="duotone" className="h-6 w-6 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{user.username}</div>
                <div className="text-xs text-emerald-300">
                  {user.xp} XP · {user.streak}-Day Streak · Cloud Synced
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await registerLocalPasskey(user.username);
                if (ok) {
                  playUiSuccess();
                  setInfoMsg("Fingerprint / FaceID Passkey enabled on this device!");
                } else {
                  setError("Biometric passkey unavailable or cancelled on this device.");
                }
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition"
            >
              <ShieldCheck weight="duotone" className="h-4 w-4" />
              Enable Fingerprint / FaceID Passkey
            </button>
            <button
              type="button"
              onClick={() => {
                playUiTap();
                onLogout();
                onClose();
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/15 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 transition"
            >
              <SignOut weight="duotone" className="h-4 w-4" />
              Sign Out
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!window.confirm("Permanently delete your account & synced cloud XP?")) return;
                setBusy(true);
                try {
                  const res = await fetch("/api/auth", { method: "DELETE" });
                  if (res.ok) {
                    try {
                      localStorage.removeItem("np_last_user");
                      localStorage.removeItem("naija_pulse_passkey_cred_v1");
                    } catch {}
                    onLogout();
                    onClose();
                  } else {
                    setError("Could not delete account right now.");
                  }
                } catch {
                  setError("Network error while deleting account.");
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 py-2 text-[11px] font-medium text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition disabled:opacity-50"
            >
              Delete Account Permanently
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 font-sans">
            {hasLocalPasskey() && (
              <button
                type="button"
                onClick={async () => {
                  const res = await authenticateLocalPasskey();
                  if (res.ok && res.username) {
                    playUiSuccess();
                    onAuthSuccess({ username: res.username, xp: 0, streak: 1 });
                    onClose();
                  } else {
                    setError("Passkey verification cancelled or unavailable.");
                  }
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/45 bg-emerald-500/20 py-2.5 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 transition"
              >
                <ShieldCheck weight="duotone" className="h-4 w-4 text-emerald-300" />
                Sign In With Fingerprint / FaceID
              </button>
            )}
            <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  playUiSwitch();
                  setMode("login");
                  setError("");
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
                  mode === "login" || mode === "continue"
                    ? "bg-white text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <SignIn weight="duotone" className="h-3.5 w-3.5" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  playUiSwitch();
                  setMode("register");
                  setError("");
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
                  mode === "register"
                    ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <UserPlus weight="duotone" className="h-3.5 w-3.5" />
                Create Account
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-400">Username or Phone</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. @chidi_onitsha"
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            {(mode === "register" || mode === "recover" || mode === "continue") && (
              <div>
                <label className="block text-[11px] font-medium text-zinc-400">
                  {mode === "recover" ? "Recovery Email" : "Email (for 6-Digit OTP Recovery & Sync)"}
                </label>
                <div className="relative mt-1">
                  <EnvelopeSimple weight="duotone" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === "recover" && recoverySent && (
              <div>
                <label className="block text-[11px] font-medium text-zinc-300 mb-1.5">
                  6-Digit Email Verification Code
                </label>
                <OTPInput
                  maxLength={6}
                  value={recoveryCode}
                  onChange={setRecoveryCode}
                  containerClassName="flex items-center justify-between gap-1.5"
                  render={({ slots }) => (
                    <div className="flex w-full items-center justify-between gap-1.5">
                      {slots.map((slot: SlotProps, idx: number) => (
                        <div
                          key={idx}
                          className={`flex h-11 flex-1 items-center justify-center rounded-xl border font-mono text-sm font-bold text-white transition ${
                            slot.isActive
                              ? "border-emerald-400 bg-white/10 ring-2 ring-emerald-400/25"
                              : "border-white/10 bg-white/5"
                          }`}
                        >
                          {slot.char ?? <span className="text-zinc-600">•</span>}
                        </div>
                      ))}
                    </div>
                  )}
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-zinc-400">
                {mode === "recover" ? "New PIN / Password (4+ chars)" : "PIN / Password (4+ chars)"}
              </label>
              <div className="relative mt-1">
                <LockKey weight="duotone" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type={showPin ? "text" : "password"}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••"
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-9 pr-10 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                  aria-label="Toggle PIN visibility"
                >
                  {showPin ? <EyeSlash weight="duotone" className="h-4 w-4" /> : <Eye weight="duotone" className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && <p className="text-xs font-medium text-rose-400">{error}</p>}
            {infoMsg && <p className="text-xs font-medium text-emerald-300">{infoMsg}</p>}

            {mode === "recover" ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRecover}
                  className="w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-xs font-bold text-zinc-950 hover:opacity-95 disabled:opacity-50 transition"
                >
                  {busy ? "Please wait..." : recoverySent ? "Verify 6-Digit Code & Reset PIN" : "Send 6-Digit Verification Code"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setRecoverySent(false);
                    setError("");
                  }}
                  className="w-full text-center text-xs text-zinc-400 hover:text-white"
                >
                  ← Back to Sign In
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 via-cyan-400 to-sky-400 py-2.5 text-xs font-bold text-zinc-950 hover:opacity-95 disabled:opacity-50 transition"
                >
                  {busy
                    ? "Syncing..."
                    : mode === "register"
                      ? "Create Account & Sync"
                      : "Sign In & Sync"}
                </button>
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck weight="duotone" className="h-3.5 w-3.5" /> bcrypt + JWT
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playUiSwitch();
                      setMode("recover");
                      setError("");
                      setInfoMsg("");
                    }}
                    className="text-cyan-300 hover:underline"
                  >
                    Forgot PIN? Email OTP Recovery
                  </button>
                </div>
              </div>
            )}
          </form>
        )}
      </motion.div>
    </div>
  );
}
