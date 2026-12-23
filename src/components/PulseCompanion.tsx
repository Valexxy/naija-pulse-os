"use client";

import { Bot, Mic, Send, Sparkles, Volume2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { BrainMemoryEvent, getBrainMemories, recordBrainMemory } from "@/lib/memory-brain";

interface ChatMsg {
  role: "assistant" | "user";
  text: string;
  engine?: string;
}

export function PulseCompanion({
  lat,
  lng,
  city,
  state,
  tempC,
  usAqi,
  usdNgn,
  cnyNgn,
  headlines,
  onPinLocation,
}: {
  lat: number;
  lng: number;
  city: string;
  state: string;
  tempC: number | null;
  usAqi: number | null;
  usdNgn: number | null;
  cnyNgn: number | null;
  headlines: string[];
  onPinLocation?: (lat: number, lng: number, label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [showStarterBubble, setShowStarterBubble] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [memories, setMemories] = useState<BrainMemoryEvent[]>([]);
  const [messages, setMessages] = useState<ChatMsg[]>([]);

  useEffect(() => {
    getBrainMemories().then((mems) => {
      setMemories(mems);
      const lastRoute = mems.find((m) => m.type === "route")?.detail;
      const lastSearch = mems.find((m) => m.type === "search" || m.type === "place")?.detail;
      const memoryHint = lastRoute
        ? ` I remember your recent route to "${lastRoute}".`
        : lastSearch
          ? ` I remember you recently looked up "${lastSearch}".`
          : "";
      const aqiHint =
        usAqi != null && usAqi > 150 ? " Dust/haze is high (wear a mask if stepping out)." : "";
      setMessages([
        {
          role: "assistant",
          text: `Hey! I'm your Naija Pulse Companion synced to ${city}, ${state} (${tempC ?? "--"}°C).${aqiHint}${memoryHint} Ask me for directions anywhere, nearby businesses/churches/hospitals, news TL;DR, or FX rates!`,
          engine: "Pulse Universal Brain",
        },
      ]);
    });
  }, [city, state, tempC, usAqi]);

  const speak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
  };

  const listenMic = () => {
    if (typeof window === "undefined") return;
    const SR =
      (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } })
        .webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = "en-NG";
    rec.onresult = (e) => {
      const t = e.results?.[0]?.[0]?.transcript;
      if (t) sendPrompt(t);
    };
    rec.start();
  };

  const sendPrompt = async (customText?: string) => {
    const q = (customText ?? input).trim();
    if (!q || busy) return;
    if (!customText) setInput("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setBusy(true);
    await recordBrainMemory("chat", q);
    const latestMems = await getBrainMemories();
    setMemories(latestMems);

    try {
      const lower = q.toLowerCase();

      const pushReply = (text: string, engine: string) => {
        setMessages((prev) => [...prev, { role: "assistant", text, engine }]);
        if (autoSpeak) speak(text);
      };

      // 0A. Agentic Tool: Live Transport Fare & Surge Estimator
      const fareMatch = q.match(/(?:fare|how much|bolt|uber|keke|danfo)\s+(?:from\s+here\s+)?(?:to\s+)?(.+)/i);
      if (fareMatch?.[1] && !/fuel|rice|gas|garri/i.test(lower)) {
        const dest = fareMatch[1].trim();
        const fRes = await fetch("/api/nigeria-street-os", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "estimate_fare",
            originLat: lat,
            originLng: lng,
            originLabel: `${city}, ${state}`,
            destination: dest,
          }),
        });
        if (fRes.ok) {
          const fd = (await fRes.json()) as {
            destination?: string;
            distanceKm?: number;
            durationMin?: number;
            fares?: Array<{ mode: string; range: string }>;
            aiNote?: string;
          };
          const reply = `🚕 Live Fare Estimate (${city} → ${fd.destination || dest}):\n• Distance: ${fd.distanceKm} km (~${fd.durationMin} min)\n${(fd.fares ?? []).map((f) => `• ${f.mode}: ${f.range}`).join("\n")}\n\n${fd.aiNote || ""}`;
          pushReply(reply, "OSRM + Fare Surge Agent");
          setBusy(false);
          return;
        }
      }

      // 0B. Agentic Tool: Live Fuel, NEPA Grid & Traffic Hold-up
      if (/\b(fuel|petrol|diesel|nepa|light|power|grid|gridlock|hold-?up|traffic)\b/i.test(lower)) {
        const [nsRes, trRes] = await Promise.allSettled([
          fetch(`/api/nigeria-street-os?lat=${lat}&lng=${lng}&state=${encodeURIComponent(state)}&city=${encodeURIComponent(city)}`),
          fetch(`/api/traffic-radar?lat=${lat}&lng=${lng}`),
        ]);
        const ns = nsRes.status === "fulfilled" && nsRes.value.ok ? ((await nsRes.value.json()) as {
          powerLeaderboard?: Array<{ state: string; avgHoursPerDay: number; status: string }>;
          fuelStations?: Array<{ name: string; pmsPrice: number; queue: string; distM: number }>;
        }) : null;
        const tr = trRes.status === "fulfilled" && trRes.value.ok ? ((await trRes.value.json()) as {
          holdUpPct?: number;
          gridlockPct?: number;
          avgSpeedKmh?: number;
          roads?: Array<{ name: string; status: string; speedKmh: number }>;
        }) : null;
        const myPower = ns?.powerLeaderboard?.find((p) => p.state.toLowerCase() === state.toLowerCase()) || ns?.powerLeaderboard?.[0];
        const topFuel = ns?.fuelStations?.[0];
        const reply = [
          `⚡ Live Street Telemetry for ${city}, ${state}:`,
          myPower ? `• Grid Supply (${myPower.state}): ${myPower.avgHoursPerDay} hrs/day (${myPower.status})` : "",
          topFuel ? `• Nearest Fuel (${topFuel.name}): ₦${topFuel.pmsPrice}/L · ${topFuel.queue} (${topFuel.distM}m)` : "",
          tr ? `• Road Hold-up: ${tr.holdUpPct ?? tr.gridlockPct ?? 0}% · Avg ${tr.avgSpeedKmh} km/h (${tr.roads?.[0]?.name || "Arterial"}: ${tr.roads?.[0]?.status || "LIVE"})` : "",
        ].filter(Boolean).join("\n");
        pushReply(reply, "Grid + Fuel + Traffic Agent");
        setBusy(false);
        return;
      }

      // 0C. Agentic Tool: Scam / Link Shield
      if (/\b(scam|fraud|legit|fake link|verify link)\b/i.test(lower)) {
        const sRes = await fetch("/api/ai-brain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "copilot", mode: "scam", input: q }),
        });
        if (sRes.ok) {
          const sd = (await sRes.json()) as { output?: string; engine?: string };
          if (sd.output) {
            pushReply(sd.output, sd.engine || "Scam-Shield AI");
            setBusy(false);
            return;
          }
        }
      }

      // 1. Agentic Tool: Live Directions
      const dirMatch = q.match(/(?:direction|directions|route|how do i get|go to|take me to)\s+(?:to\s+)?(.+)/i);
      if (dirMatch?.[1]) {
        const dest = dirMatch[1].trim();
        await recordBrainMemory("route", dest);
        const rRes = await fetch(
          `/api/route-eta?fromLat=${lat}&fromLng=${lng}&toQ=${encodeURIComponent(dest)}`
        );
        if (rRes.ok) {
          const rd = (await rRes.json()) as { aiGuide?: string; destination?: string };
          if (rd.aiGuide) {
            setMessages((prev) => [
              ...prev,
              { role: "assistant", text: rd.aiGuide!, engine: "OSRM + Route Agent" },
            ]);
            setBusy(false);
            return;
          }
        }
      }

      // 2. Agentic Tool: User states current street/location ("am at owerri road", "i'm at ...") OR asks for nearby places
      const atLocMatch = q.match(/^(?:i\s*am|i'm|am|currently)\s+at\s+(.+)/i);
      if (atLocMatch || /church|hospital|pharmacy|school|market|bank|fuel|restaurant|hotel|business|near me|around me/i.test(lower)) {
        const streetHint = atLocMatch ? atLocMatch[1].trim() : "";
        let targetLat = lat;
        let targetLng = lng;
        let snappedNote = "";
        if (streetHint) {
          try {
            const gRes = await fetch(
              `/api/geo?q=${encodeURIComponent(`${streetHint}, ${city}, ${state}, Nigeria`)}`
            );
            if (gRes.ok) {
              const gd = (await gRes.json()) as { lat?: number; lng?: number; formatted?: string };
              if (typeof gd.lat === "number" && typeof gd.lng === "number") {
                targetLat = gd.lat;
                targetLng = gd.lng;
                snappedNote = `📍 Locked coordinates to **${gd.formatted || streetHint}** (${targetLat.toFixed(5)}, ${targetLng.toFixed(5)}).\n\n`;
                onPinLocation?.(targetLat, targetLng, `PINNED: ${streetHint.toUpperCase()}`);
              }
            }
          } catch {}
        }
        const cat = /church|mosque|worship/.test(lower)
          ? "church"
          : /hospital|pharmacy|clinic/.test(lower)
            ? "hospital"
            : /school|university|college/.test(lower)
              ? "school"
              : /market|supermarket|mall/.test(lower)
                ? "market"
                : /bank|atm|fuel/.test(lower)
                  ? "bank_fuel"
                  : /food|restaurant|hotel/.test(lower)
                    ? "food_hotel"
                    : "all";
        const pRes = await fetch(
          `/api/nearby-places?lat=${targetLat}&lng=${targetLng}&category=${cat}&ai=1${streetHint ? `&street=${encodeURIComponent(`${streetHint}, ${city}`)}` : ""}`
        );
        if (pRes.ok) {
          const pd = (await pRes.json()) as {
            places?: Array<{ name: string; kind: string; distM: number; phone?: string }>;
            aiSummary?: string;
          };
          const list = (pd.places ?? []).slice(0, 5);
          const reply =
            list.length > 0
              ? `${snappedNote}${pd.aiSummary || `Found ${list.length} places near ${city}:`}\n${list
                  .map(
                    (p, idx) =>
                      `${idx + 1}. ${p.name} (${p.kind} · ${p.distM}m${p.phone ? ` · 📞 ${p.phone}` : ""})`
                  )
                  .join("\n")}`
              : `${snappedNote}No mapped ${cat} places returned within 6km of (${targetLat.toFixed(4)}, ${targetLng.toFixed(4)}) right now.`;
          setMessages((prev) => [
            ...prev,
            { role: "assistant", text: reply, engine: "OSM + Places Agent" },
          ]);
          setBusy(false);
          return;
        }
      }

      // 3. Agentic Tool: Memory Recall
      if (/remember|memory|history|what did i|recent/i.test(lower)) {
        const memText =
          latestMems.length > 0
            ? `Here is what I remember from your recent actions:\n${latestMems
                .slice(0, 6)
                .map((m) => `• [${m.type.toUpperCase()}] ${m.detail}`)
                .join("\n")}`
            : "No saved activity yet — try searching a route, business, or topic and I will remember it!";
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: memText, engine: "IndexedDB Memory Brain" },
        ]);
        setBusy(false);
        return;
      }

      // 4. General Companion Brain (/api/ai-brain)
      const res = await fetch("/api/ai-brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "companion",
          input: q,
          city,
          state,
          tempC,
          usAqi,
          usdNgn,
          cnyNgn,
          headlines,
          memories: latestMems.slice(0, 5).map((m) => `${m.type}: ${m.detail}`),
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const d = (await res.json()) as { output?: string; engine?: string };
      const finalOut =
        d.output || "I'm synced to your location — ask about weather, routes, places, FX, or news!";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: finalOut,
          engine: d.engine || "Pulse Companion",
        },
      ]);
      if (autoSpeak) speak(finalOut);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: `Live brief for ${city}, ${state}: ${tempC ?? "--"}°C, AQI ${usAqi ?? "--"}, $1 = ₦${usdNgn ?? "--"}.`,
          engine: "Local Fallback",
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <div className="fixed bottom-16 right-4 z-40 flex flex-col items-end gap-2 sm:bottom-5">
          {showStarterBubble && (
            <div className="flex max-w-[270px] items-start gap-2 rounded-2xl border border-cyan-400/50 bg-slate-950/95 px-3 py-2 text-[11px] text-slate-100 shadow-2xl backdrop-blur-xl">
              <button
                type="button"
                onClick={() => {
                  setShowStarterBubble(false);
                  setOpen(true);
                }}
                className="text-left hover:text-cyan-200"
              >
                <span className="font-bold text-cyan-300">💬 Pulse AI:</span>{" "}
                Need directions, nearby businesses, or a quick brief for {city}?
              </button>
              <button
                type="button"
                onClick={() => setShowStarterBubble(false)}
                className="shrink-0 text-slate-500 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setShowStarterBubble(false);
              setOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-cyan-400/60 bg-gradient-to-r from-cyan-600/90 to-emerald-600/90 px-4 py-2.5 font-mono text-xs font-extrabold text-white shadow-2xl backdrop-blur-xl transition hover:scale-105"
          >
            <Sparkles className="h-4 w-4 animate-pulse" />
            PULSE AI COMPANION
          </button>
        </div>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 flex w-[370px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-cyan-500/45 bg-slate-950/95 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-2.5">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-cyan-300">
              <Bot className="h-4 w-4 text-emerald-400" />
              PULSE COMPANION · {city.toUpperCase()} ({memories.length} MEM)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoSpeak((s) => !s)}
                className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                  autoSpeak ? "bg-emerald-500/25 text-emerald-200" : "bg-slate-800 text-slate-400"
                }`}
                title="Auto-Speak Replies"
              >
                🔊 {autoSpeak ? "AUTO" : "MUTE"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 border-b border-slate-800/80 px-3 py-2 font-mono text-[9px]">
            {[
              "Check fuel, NEPA & hold-up",
              "Fare to Shoprite Onitsha",
              "Find businesses & hospitals near me",
              "What do you remember?",
              "Explain my area & FX",
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendPrompt(q)}
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-cyan-200 hover:border-cyan-400"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="max-h-72 flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-xl p-2.5 whitespace-pre-line ${
                  m.role === "user"
                    ? "ml-6 border border-violet-500/35 bg-violet-500/15 text-violet-100"
                    : "mr-4 border border-slate-800 bg-slate-900/90 text-slate-200"
                }`}
              >
                <div className="leading-relaxed">{m.text}</div>
                {m.role === "assistant" && (
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[8px] text-slate-400">
                    <span className="text-emerald-300">{m.engine}</span>
                    <button
                      type="button"
                      onClick={() => speak(m.text)}
                      className="inline-flex items-center gap-1 text-cyan-300 hover:text-white"
                    >
                      <Volume2 className="h-3 w-3" /> SPEAK
                    </button>
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="font-mono text-[10px] text-cyan-300 animate-pulse">
                Companion thinking...
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 border-t border-slate-800 p-2.5">
            <button
              type="button"
              onClick={listenMic}
              className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-cyan-300 hover:border-cyan-400"
              title="Voice input"
            >
              <Mic className="h-3.5 w-3.5" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendPrompt()}
              placeholder="Ask your companion anything..."
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !input.trim()}
              onClick={() => sendPrompt()}
              className="rounded-lg bg-cyan-500/25 p-2 text-cyan-200 ring-1 ring-cyan-400/50 hover:bg-cyan-500/40 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
