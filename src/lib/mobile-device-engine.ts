"use client";

export interface OfflineOutboxItem {
  id: string;
  url: string;
  method: "POST" | "PUT" | "PATCH";
  body: unknown;
  label: string;
  createdAt: number;
}

const OUTBOX_KEY = "naija_pulse_offline_outbox_v1";
const PASSKEY_ID_KEY = "naija_pulse_passkey_cred_v1";

/** 1. Auto Data-Saver detection via Network Information API */
export function getMobileNetworkProfile(): {
  saveData: boolean;
  effectiveType: string;
  shouldConserveData: boolean;
} {
  if (typeof navigator === "undefined") {
    return { saveData: false, effectiveType: "4g", shouldConserveData: false };
  }
  const conn = (navigator as unknown as {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  const saveData = Boolean(conn?.saveData);
  const effectiveType = (conn?.effectiveType || "4g").toLowerCase();
  const shouldConserveData =
    saveData || effectiveType === "slow-2g" || effectiveType === "2g";
  return { saveData, effectiveType, shouldConserveData };
}

/** 2. PWA Home-Screen App Badging API */
export function syncAppBadge(count: number): void {
  if (typeof navigator === "undefined") return;
  const nav = navigator as unknown as {
    setAppBadge?: (n?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0 && nav.setAppBadge) {
      void nav.setAppBadge(count).catch(() => {});
    } else if (nav.clearAppBadge) {
      void nav.clearAppBadge().catch(() => {});
    }
  } catch {}
}

/** 4. Offline Outbox Queue + Auto-Sync on Reconnect */
export function getOfflineOutbox(): OfflineOutboxItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    return raw ? (JSON.parse(raw) as OfflineOutboxItem[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(item: Omit<OfflineOutboxItem, "id" | "createdAt">): number {
  if (typeof window === "undefined") return 0;
  const list = getOfflineOutbox();
  list.push({
    ...item,
    id: `ob-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  });
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(list.slice(-30)));
  } catch {}
  return list.length;
}

export async function flushOfflineOutbox(): Promise<number> {
  if (typeof window === "undefined" || !navigator.onLine) return 0;
  const list = getOfflineOutbox();
  if (list.length === 0) return 0;
  const remaining: OfflineOutboxItem[] = [];
  let synced = 0;

  for (const item of list) {
    try {
      const res = await fetch(item.url, {
        method: item.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.body),
      });
      if (res.ok) synced++;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(remaining));
  } catch {}
  return synced;
}

/** 5. Trusted Emergency Contact Picker + WhatsApp Live-Location Check-In */
export async function shareCheckInWithTrustedContact(params: {
  town: string;
  state: string;
  lat?: number;
  lng?: number;
}): Promise<{ ok: boolean; via: string }> {
  const { town, state, lat, lng } = params;
  const coordsText =
    lat != null && lng != null
      ? `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
      : `${town}, ${state}`;
  const msg = `🚨 Naija Pulse Safety Check-In: I am currently around ${town}, ${state}. Location: ${coordsText}`;

  const nav = navigator as unknown as {
    contacts?: {
      select: (props: string[], opts?: { multiple?: boolean }) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
    };
  };

  let phoneDigits = "";
  if (nav.contacts?.select) {
    try {
      const picked = await nav.contacts.select(["name", "tel"], { multiple: false });
      const rawTel = picked?.[0]?.tel?.[0] || "";
      phoneDigits = rawTel.replace(/[^\d]/g, "");
      if (phoneDigits.startsWith("0") && phoneDigits.length === 11) {
        phoneDigits = `234${phoneDigits.slice(1)}`;
      }
    } catch {}
  }

  if (phoneDigits) {
    window.open(
      `https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
    return { ok: true, via: "contact-whatsapp" };
  }

  if (navigator.share) {
    try {
      await navigator.share({ title: "Naija Pulse Safety Check-In", text: msg });
      return { ok: true, via: "native-share" };
    } catch {}
  }

  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  return { ok: true, via: "whatsapp" };
}

/** 6. Mobile Camera Torch Control */
let activeTorchStream: MediaStream | null = null;

export async function setMobileTorch(enable: boolean): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return false;
  }
  try {
    if (!enable) {
      activeTorchStream?.getTracks().forEach((t) => t.stop());
      activeTorchStream = null;
      return false;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });
    const track = stream.getVideoTracks()[0];
    if (!track) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    await track.applyConstraints({
      advanced: [{ torch: true } as MediaTrackConstraintSet],
    });
    activeTorchStream = stream;
    return true;
  } catch {
    activeTorchStream?.getTracks().forEach((t) => t.stop());
    activeTorchStream = null;
    return false;
  }
}

export function headingToCompass(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

/** 8. Battery-Aware Ultra-Saver (<20% & discharging) */
export function subscribeBatterySaver(
  onUpdate: (state: { lowBattery: boolean; levelPct: number; charging: boolean }) => void
): () => void {
  if (typeof navigator === "undefined") return () => {};
  const nav = navigator as unknown as {
    getBattery?: () => Promise<{
      level: number;
      charging: boolean;
      addEventListener: (ev: string, fn: () => void) => void;
      removeEventListener: (ev: string, fn: () => void) => void;
    }>;
  };
  if (!nav.getBattery) return () => {};

  let cleanup = () => {};
  void nav
    .getBattery()
    .then((bat) => {
      const emit = () => {
        const levelPct = Math.round((bat.level ?? 1) * 100);
        onUpdate({
          lowBattery: levelPct <= 20 && !bat.charging,
          levelPct,
          charging: Boolean(bat.charging),
        });
      };
      emit();
      bat.addEventListener("levelchange", emit);
      bat.addEventListener("chargingchange", emit);
      cleanup = () => {
        bat.removeEventListener("levelchange", emit);
        bat.removeEventListener("chargingchange", emit);
      };
    })
    .catch(() => {});

  return () => cleanup();
}

/** 11. Local Biometric Passkey (WebAuthn Platform Authenticator) */
export function hasLocalPasskey(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(localStorage.getItem(PASSKEY_ID_KEY));
  } catch {
    return false;
  }
}

export async function registerLocalPasskey(username: string): Promise<boolean> {
  if (typeof window === "undefined" || !window.PublicKeyCredential || !navigator.credentials) {
    return false;
  }
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = new TextEncoder().encode(username || "naija-pulse-user");
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: "Naija Pulse OS", id: window.location.hostname },
        user: { id: userId, name: username, displayName: username },
        pubKeyCredParams: [
          { alg: -7, type: "public-key" },
          { alg: -257, type: "public-key" },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
        },
        timeout: 45_000,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return false;
    const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
    localStorage.setItem(PASSKEY_ID_KEY, JSON.stringify({ id: b64, username }));
    return true;
  } catch {
    return false;
  }
}

export async function authenticateLocalPasskey(): Promise<{ ok: boolean; username?: string }> {
  if (typeof window === "undefined" || !window.PublicKeyCredential || !navigator.credentials) {
    return { ok: false };
  }
  try {
    const raw = localStorage.getItem(PASSKEY_ID_KEY);
    if (!raw) return { ok: false };
    const saved = JSON.parse(raw) as { id: string; username: string };
    const rawId = Uint8Array.from(atob(saved.id), (c) => c.charCodeAt(0));
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ id: rawId, type: "public-key" }],
        userVerification: "required",
        timeout: 45_000,
      },
    });
    return assertion ? { ok: true, username: saved.username } : { ok: false };
  } catch {
    return { ok: false };
  }
}
