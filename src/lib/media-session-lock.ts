/**
 * Lock-Screen Media Session + Background Service Worker Notification Helpers
 * Enables Radio, Music & Video playback controls when phone is locked (iOS & Android),
 * plus off-site / background notifications via Service Worker.
 */

export interface LockScreenMediaMeta {
  title: string;
  artist: string;
  album?: string;
  artwork?: string;
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
}

export function activateLockScreenMedia(meta: LockScreenMediaMeta): void {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  try {
    const imgUrl = meta.artwork && meta.artwork.startsWith("http") ? meta.artwork : "/icon.svg";
    navigator.mediaSession.metadata = new MediaMetadata({
      title: meta.title,
      artist: meta.artist,
      album: meta.album || "Naija Pulse OS · Live Stream",
      artwork: [
        { src: imgUrl, sizes: "192x192", type: "image/png" },
        { src: imgUrl, sizes: "512x512", type: "image/png" },
      ],
    });
    navigator.mediaSession.playbackState = "playing";

    navigator.mediaSession.setActionHandler("play", () => meta.onPlay?.());
    navigator.mediaSession.setActionHandler("pause", () => meta.onPause?.());
    navigator.mediaSession.setActionHandler("stop", () => meta.onStop?.());
    if (meta.onNext) navigator.mediaSession.setActionHandler("nexttrack", () => meta.onNext?.());
    if (meta.onPrev) navigator.mediaSession.setActionHandler("previoustrack", () => meta.onPrev?.());
  } catch {}
}

export function setLockScreenPlaybackState(state: "playing" | "paused" | "none"): void {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.playbackState = state;
  } catch {}
}

export async function triggerBackgroundNotification(
  title: string,
  body: string,
  tag = "naija-pulse-pa"
): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration("/");
      if (reg && Notification.permission === "granted") {
        await reg.showNotification(title, {
          body,
          icon: "/icon.svg",
          badge: "/icon.svg",
          tag,
          requireInteraction: true,
        });
        return true;
      }
    }
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body, icon: "/icon.svg", tag });
      return true;
    }
  } catch {}
  return false;
}
