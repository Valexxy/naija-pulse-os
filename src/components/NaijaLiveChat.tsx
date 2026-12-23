"use client";

import { MessageCircle, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { ChatMessage } from "@/lib/chat-store";

export function NaijaLiveChat({
  currentHood,
  incomingChat,
}: {
  currentHood: string;
  incomingChat: ChatMessage | null;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [handle, setHandle] = useState("@naija_genz");
  const [text, setText] = useState("");
  const [tag, setTag] = useState<ChatMessage["tag"]>("GIST");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d: { messages?: ChatMessage[] }) => {
        if (d.messages) setMessages(d.messages);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!incomingChat) return;
    setMessages((prev) => {
      if (prev.some((m) => m.id === incomingChat.id)) return prev;
      return [...prev, incomingChat].slice(-40);
    });
  }, [incomingChat]);

  const sendMessage = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle,
          hood: currentHood,
          text: text.trim(),
          tag,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { message?: ChatMessage };
        if (d.message) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === d.message!.id)) return prev;
            return [...prev, d.message!].slice(-40);
          });
        }
        setText("");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bento-card flex h-[430px] flex-col rounded-2xl p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <MessageCircle className="h-4 w-4 text-emerald-400" />
            <span className="font-mono text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
              NAIJA LIVE STREET CHAT
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            Real-time SSE broadcast · Tagged to {currentHood}
          </p>
        </div>
        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
          SSE LIVE
        </span>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
        {messages.map((m) => (
          <div
            key={m.id}
            className="rounded-xl border border-slate-800/80 bg-slate-950/75 px-2.5 py-2"
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
              <span className="font-bold text-cyan-300">
                {m.handle}{" "}
                <span className="font-normal text-slate-400">· {m.hood}</span>
              </span>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.2 text-amber-300">
                {m.tag}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-100">{m.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-2.5 space-y-1.5 border-t border-slate-800/80 pt-2">
        <div className="flex gap-1.5">
          <input
            type="text"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-cyan-300 focus:border-emerald-400 focus:outline-none"
            placeholder="@handle"
          />
          <select
            value={tag}
            onChange={(e) => setTag(e.target.value as ChatMessage["tag"])}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-amber-300 focus:border-emerald-400 focus:outline-none"
          >
            <option value="GIST">GIST</option>
            <option value="TRENDING">TRENDING</option>
            <option value="VIRAL">VIRAL</option>
            <option value="MUSIC">MUSIC</option>
            <option value="DANCE">DANCE CHALLENGE</option>
            <option value="SLANG">SLANG</option>
            <option value="TECH">TECH/INNOVATION</option>
            <option value="JAPA">JAPA</option>
            <option value="ENTERTAINMENT">ENTERTAINMENT</option>
          </select>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder={`Drop live update from ${currentHood}...`}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={sending}
            onClick={sendMessage}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Send className="h-3 w-3" />
            SEND
          </button>
        </div>
      </div>
    </div>
  );
}
