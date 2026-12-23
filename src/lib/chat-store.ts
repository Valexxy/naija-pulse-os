export interface ChatMessage {
  id: string;
  room: string;
  handle: string;
  hood: string;
  state?: string;
  batteryPct?: number;
  text: string;
  tag: "GIST" | "TRAFFIC" | "HUSTLE" | "NEPA/SOLAR" | "WAVE";
  reactions: Record<string, number>;
  timestamp: string;
}

const messages: ChatMessage[] = [
  {
    id: "chat-seed-1",
    room: "nigeria",
    handle: "@yaba_dev",
    hood: "Yaba · Lagos",
    state: "Lagos",
    batteryPct: 84,
    text: "Herb Macaulay smooth tonight, co-work WiFi flying ⚡",
    tag: "TRAFFIC",
    reactions: { "🔥": 4, "⚡": 2 },
    timestamp: new Date(Date.now() - 180_000).toISOString(),
  },
  {
    id: "chat-seed-2",
    room: "nigeria",
    handle: "@042_pixel",
    hood: "Enugu",
    state: "Enugu",
    batteryPct: 67,
    text: "Just dropped a remote design sprint update from 042 🚀",
    tag: "HUSTLE",
    reactions: { "💯": 3, "🔥": 2 },
    timestamp: new Date(Date.now() - 95_000).toISOString(),
  },
  {
    id: "chat-seed-3",
    room: "nigeria",
    handle: "@abj_alpha",
    hood: "Wuse II · Abuja",
    state: "Abuja",
    batteryPct: 92,
    text: "Solar inverter holding 92% steady in Wuse II tonight ☀️",
    tag: "NEPA/SOLAR",
    reactions: { "⚡": 5 },
    timestamp: new Date(Date.now() - 42_000).toISOString(),
  },
  {
    id: "chat-seed-4",
    room: "nigeria",
    handle: "@onitsha_godseye",
    hood: "Onitsha · Anambra",
    state: "Anambra",
    batteryPct: 76,
    text: "Checking in from Onitsha — Head Bridge moving clear right now 🟢",
    tag: "TRAFFIC",
    reactions: { "👋": 4 },
    timestamp: new Date(Date.now() - 25_000).toISOString(),
  },
];

type Listener = (msg: ChatMessage) => void;
const listeners = new Set<Listener>();

export function getRecentChat(room?: string): ChatMessage[] {
  const target = (room || "nigeria").toLowerCase();
  if (target === "nigeria") return [...messages].slice(-30);
  return messages.filter((m) => m.room.toLowerCase() === target).slice(-30);
}

export function addChatMessage(
  input: Omit<ChatMessage, "id" | "timestamp" | "reactions" | "room"> & { room?: string }
): ChatMessage {
  const msg: ChatMessage = {
    ...input,
    room: (input.room || "nigeria").toLowerCase(),
    reactions: {},
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  messages.push(msg);
  if (messages.length > 120) messages.shift();
  listeners.forEach((fn) => fn(msg));
  return msg;
}

export function reactToChatMessage(messageId: string, emoji: string): ChatMessage | null {
  const found = messages.find((m) => m.id === messageId);
  if (!found) return null;
  found.reactions[emoji] = (found.reactions[emoji] ?? 0) + 1;
  return { ...found, reactions: { ...found.reactions } };
}

export function subscribeChat(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
