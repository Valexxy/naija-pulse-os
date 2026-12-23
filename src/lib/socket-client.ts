"use client";

import { io, type Socket } from "socket.io-client";

let socketInstance: Socket | null = null;
let bc: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!bc) {
    bc = new BroadcastChannel("naija-pulse-realtime");
  }
  return bc;
}

export function getRealtimeSocket(): Socket | null {
  if (typeof window === "undefined") return null;
  if (!socketInstance) {
    socketInstance = io({
      path: "/api/socket",
      transports: ["websocket", "polling"],
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
      autoConnect: true,
    });
  }
  return socketInstance;
}

export function emitRealtimeEvent<T = unknown>(event: string, payload: T) {
  const sock = getRealtimeSocket();
  if (sock?.connected) {
    sock.emit(event, payload);
  }
  const channel = getBroadcastChannel();
  channel?.postMessage({ event, payload });
}

export function subscribeRealtimeEvent<T = unknown>(
  event: string,
  handler: (payload: T) => void
): () => void {
  const sock = getRealtimeSocket();
  sock?.on(event, handler);

  const channel = getBroadcastChannel();
  const onBc = (msg: MessageEvent<{ event: string; payload: T }>) => {
    if (msg.data?.event === event) {
      handler(msg.data.payload);
    }
  };
  channel?.addEventListener("message", onBc);

  return () => {
    sock?.off(event, handler);
    channel?.removeEventListener("message", onBc);
  };
}
