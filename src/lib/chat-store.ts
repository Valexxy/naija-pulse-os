export interface ChatMessage {
  id: string;
  handle: string;
  hood: string;
  text: string;
  tag: "GIST" | "TRAFFIC" | "HUSTLE" | "NEPA/SOLAR" | "WAVE";
  timestamp: string;
}

const messages: ChatMessage[] = [
  {
    id: "chat-seed-1",
    handle: "@yaba_dev",
    hood: "Yaba · Lagos",
    text: "Herb Macaulay smooth this morning, co-work WiFi flying ⚡",
    tag: "TRAFFIC",
    timestamp: new Date(Date.now() - 180_000).toISOString(),
  },
  {
    id: "chat-seed-2",
    handle: "@042_pixel",
    hood: "Enugu",
    text: "Just landed a UK remote design sprint off the Hustle Radar drop 🚀",
    tag: "HUSTLE",
    timestamp: new Date(Date.now() - 95_000).toISOString(),
  },
  {
    id: "chat-seed-3",
    handle: "@abj_alpha",
    hood: "Wuse II · Abuja",
    text: "Sun out heavy today, solar battery already at 100% by 10am ☀️",
    tag: "NEPA/SOLAR",
    timestamp: new Date(Date.now() - 42_000).toISOString(),
  },
];

type Listener = (msg: ChatMessage) => void;
const listeners = new Set<Listener>();

export function getRecentChat(): ChatMessage[] {
  return [...messages];
}

export function addChatMessage(
  input: Omit<ChatMessage, "id" | "timestamp">
): ChatMessage {
  const msg: ChatMessage = {
    ...input,
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  messages.push(msg);
  if (messages.length > 40) messages.shift();
  listeners.forEach((fn) => fn(msg));
  return msg;
}

export function subscribeChat(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
