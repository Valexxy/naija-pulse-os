"use client";

import {
  Disc3,
  Download,
  Drum,
  Flame,
  Image as ImageIcon,
  Pause,
  Play,
  Sliders,
  Sparkles,
  Upload,
  Video,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

type RemixPreset = "NORMAL" | "SLOWED_REVERB" | "SPED_UP" | "BASS_BOOST";

export function GenZViralMediaStudio() {
  const [tab, setTab] = useState<"remix" | "beatpad" | "meme">("remix");

  // 1. Slowed + Reverb / Nightcore Remix Studio
  const [fileName, setFileName] = useState<string>("Drop any MP3 / M4A / WAV to remix live");
  const [audioUrl, setAudioUrl] = useState<string>("");
  const [playing, setPlaying] = useState(false);
  const [preset, setPreset] = useState<RemixPreset>("SLOWED_REVERB");
  const [speed, setSpeed] = useState<number>(0.85);
  const [bassDb, setBassDb] = useState<number>(6);
  const [recording, setRecording] = useState(false);
  const [reactions, setReactions] = useState<Array<{ id: number; emoji: string }>>([]);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number>(0);

  // 3. Viral Meme & Status Card Studio
  const [memeTop, setMemeTop] = useState("WHEN NEPA BRING LIGHT");
  const [memeBottom, setMemeBottom] = useState("AT 2% BATTERY");
  const [memeTheme, setMemeTheme] = useState<"CYBER" | "AFRO" | "HEAT">("CYBER");
  const [memeTemplates, setMemeTemplates] = useState<Array<{ id: string; name: string; url: string }>>([]);
  const memeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (tab !== "meme" || memeTemplates.length > 0) return;
    fetch("https://api.imgflip.com/get_memes")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { data?: { memes?: Array<{ id: string; name: string; url: string }> } } | null) => {
        if (d?.data?.memes) setMemeTemplates(d.data.memes.slice(0, 6));
      })
      .catch(() => {});
  }, [tab, memeTemplates.length]);

  const triggerReaction = (emoji: string) => {
    const id = Date.now() + Math.random();
    setReactions((prev) => [...prev.slice(-8), { id, emoji }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 1500);
  };

  // Apply speed & bass preset
  useEffect(() => {
    const el = audioElRef.current;
    if (el) {
      el.playbackRate = speed;
      // Preserve pitch=false gives authentic TikTok Slowed/Nightcore feel
      (el as unknown as { preservesPitch?: boolean }).preservesPitch = preset === "NORMAL";
    }
    if (bassFilterRef.current) {
      bassFilterRef.current.gain.value = bassDb;
    }
  }, [speed, bassDb, preset]);

  const applyPreset = (p: RemixPreset) => {
    setPreset(p);
    if (p === "NORMAL") {
      setSpeed(1.0);
      setBassDb(0);
    } else if (p === "SLOWED_REVERB") {
      setSpeed(0.84);
      setBassDb(7);
    } else if (p === "SPED_UP") {
      setSpeed(1.24);
      setBassDb(3);
    } else if (p === "BASS_BOOST") {
      setSpeed(1.0);
      setBassDb(14);
    }
  };

  const setupAudioGraph = () => {
    const el = audioElRef.current;
    if (!el || ctxRef.current) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    ctxRef.current = ctx;

    const src = ctx.createMediaElementSource(el);
    const bass = ctx.createBiquadFilter();
    bass.type = "lowshelf";
    bass.frequency.value = 140;
    bass.gain.value = bassDb;
    bassFilterRef.current = bass;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyserRef.current = analyser;

    src.connect(bass);
    bass.connect(analyser);
    analyser.connect(ctx.destination);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const c = canvas.getContext("2d");
    if (!c) return;
    let phase = 0;

    let frame = 0;
    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      if (typeof document !== "undefined" && document.hidden) return;
      frame++;
      // Full 30fps when actively playing/recording, ~8fps idle to preserve battery
      if (!playing && !recording && frame % 7 !== 0) return;
      phase += 0.08;
      const w = canvas.width;
      const h = canvas.height;
      c.fillStyle = "rgba(2, 6, 23, 0.28)";
      c.fillRect(0, 0, w, h);

      const analyser = analyserRef.current;
      if (analyser && playing) {
        const arr = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(arr);
        const barW = w / arr.length - 1;
        for (let i = 0; i < arr.length; i++) {
          const bh = Math.max(4, (arr[i] / 255) * (h - 14));
          const grad = c.createLinearGradient(0, h - bh, 0, h);
          grad.addColorStop(0, "#e879f9");
          grad.addColorStop(0.5, "#22d3ee");
          grad.addColorStop(1, "#10b981");
          c.fillStyle = grad;
          c.fillRect(i * (barW + 1), h - bh, barW, bh);
        }
      } else {
        // Idle ambient pulse wave
        const bars = 36;
        const barW = w / bars - 2;
        for (let i = 0; i < bars; i++) {
          const bh = 8 + Math.abs(Math.sin(phase + i * 0.28)) * 22;
          c.fillStyle = "rgba(56, 189, 248, 0.35)";
          c.fillRect(i * (barW + 2), h - bh, barW, bh);
        }
      }

      // Overlay watermark for exported TikTok/Reels clips
      c.fillStyle = "rgba(255,255,255,0.75)";
      c.font = "bold 10px monospace";
      c.fillText(`NAIJA PULSE STUDIO · ${preset} (${speed.toFixed(2)}x)`, 10, 14);
    };
    draw();
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, recording, preset, speed]);

  const handleFileDrop = (file: File) => {
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setFileName(file.name);
    setPlaying(false);
  };

  const togglePlay = () => {
    const el = audioElRef.current;
    if (!el || !audioUrl) return;
    setupAudioGraph();
    if (ctxRef.current?.state === "suspended") {
      ctxRef.current.resume();
    }
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  const toggleRecordClip = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const chunks: Blob[] = [];
      const mr = new MediaRecorder(stream, { mimeType: "video/webm" });
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `naija-pulse-remix-${Date.now()}.webm`;
        a.click();
      };
      recorderRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  // 2. Synthesized Afrobeats / Amapiano Beat Pad (100% Web Audio API)
  const playBeatPad = (pad: string) => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") ctx.resume();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (pad === "LOG DRUM") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.28);
      gain.gain.setValueAtTime(0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    } else if (pad === "AFRO KICK") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
      gain.gain.setValueAtTime(1.0, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    } else if (pad === "TALKING DRUM") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(310, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.24);
      gain.gain.setValueAtTime(0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else if (pad === "808 SUB") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(70, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.45);
      gain.gain.setValueAtTime(0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    } else if (pad === "AIRHORN") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.setValueAtTime(485, now + 0.12);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    } else {
      // Rimshot / Shaker / Clap synth
      osc.type = "square";
      osc.frequency.setValueAtTime(pad === "RIMSHOT" ? 820 : pad === "CLAP" ? 540 : 1200, now);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  };

  // 3. Draw Meme Canvas
  useEffect(() => {
    if (tab !== "meme") return;
    const canvas = memeCanvasRef.current;
    if (!canvas) return;
    const c = canvas.getContext("2d");
    if (!c) return;
    const w = canvas.width;
    const h = canvas.height;
    const grad = c.createLinearGradient(0, 0, w, h);
    if (memeTheme === "CYBER") {
      grad.addColorStop(0, "#0f172a");
      grad.addColorStop(1, "#312e81");
    } else if (memeTheme === "AFRO") {
      grad.addColorStop(0, "#064e3b");
      grad.addColorStop(1, "#0f172a");
    } else {
      grad.addColorStop(0, "#7c2d12");
      grad.addColorStop(1, "#4c0519");
    }
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);

    c.strokeStyle = "#22d3ee";
    c.lineWidth = 3;
    c.strokeRect(8, 8, w - 16, h - 16);

    c.fillStyle = "#ffffff";
    c.textAlign = "center";
    c.font = "900 20px sans-serif";
    c.fillText(memeTop.toUpperCase().slice(0, 32), w / 2, 54);
    c.fillStyle = "#34d399";
    c.font = "900 22px sans-serif";
    c.fillText(memeBottom.toUpperCase().slice(0, 32), w / 2, h - 42);

    c.fillStyle = "rgba(255,255,255,0.6)";
    c.font = "bold 10px monospace";
    c.fillText("NAIJA PULSE OS // MEME STUDIO", w / 2, h - 16);
  }, [tab, memeTop, memeBottom, memeTheme]);

  const downloadMeme = () => {
    const canvas = memeCanvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `naija-pulse-meme-${Date.now()}.png`;
    a.click();
  };

  return (
    <section className="bento-card relative overflow-hidden rounded-2xl border-fuchsia-500/30 p-4">
      {/* Floating Live Co-Watch Reactions */}
      <div className="pointer-events-none absolute right-6 top-12 z-20 flex flex-col gap-1">
        {reactions.map((r) => (
          <span key={r.id} className="animate-bounce text-xl">
            {r.emoji}
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-fuchsia-300 uppercase">
            <Sparkles className="h-4 w-4 text-amber-400" />
            VIRAL MEDIA STUDIO // REMIX, BEAT PAD &amp; MEME MAKER
            <span className="rounded bg-fuchsia-500/15 px-1.5 py-0.5 text-[8px] text-fuchsia-200">
              100% BROWSER WEB AUDIO
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Slowed + Reverb &amp; Nightcore audio editor with clip export, Amapiano Beat Pad &amp; instant Meme Studio
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex gap-1 rounded-lg border border-slate-800 bg-slate-950 px-1.5 py-0.5">
            {["🔥", "💀", "💃", "🇳🇬", "⚡"].map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => triggerReaction(em)}
                className="text-sm transition hover:scale-125"
                title="Drop live reaction"
              >
                {em}
              </button>
            ))}
          </div>

          <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setTab("remix")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                tab === "remix" ? "bg-fuchsia-500/25 text-fuchsia-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <Sliders className="h-3 w-3" />
              SLOWED+REVERB
            </button>
            <button
              type="button"
              onClick={() => setTab("beatpad")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                tab === "beatpad" ? "bg-emerald-500/25 text-emerald-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <Drum className="h-3 w-3" />
              BEAT PAD
            </button>
            <button
              type="button"
              onClick={() => setTab("meme")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                tab === "meme" ? "bg-cyan-500/25 text-cyan-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <ImageIcon className="h-3 w-3" />
              MEME STUDIO
            </button>
          </div>
        </div>
      </div>

      {tab === "remix" && (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <audio
            ref={audioElRef}
            src={audioUrl || undefined}
            onEnded={() => setPlaying(false)}
            className="hidden"
          />
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3 lg:col-span-5">
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-fuchsia-500/40 bg-fuchsia-500/5 px-3 py-2.5 font-mono text-[10px] text-fuchsia-200 hover:bg-fuchsia-500/15">
              <span className="truncate">{fileName}</span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-fuchsia-500/25 px-2 py-1 font-bold">
                <Upload className="h-3 w-3" />
                LOAD AUDIO
              </span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileDrop(f);
                }}
              />
            </label>

            <div className="flex flex-wrap gap-1 font-mono text-[9px]">
              {(
                [
                  { id: "NORMAL", label: "NORMAL 1.0x" },
                  { id: "SLOWED_REVERB", label: "SLOWED + REVERB" },
                  { id: "SPED_UP", label: "SPED-UP (NIGHTCORE)" },
                  { id: "BASS_BOOST", label: "BASS BOOST 🔥" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`rounded-md px-2 py-1 font-bold ${
                    preset === p.id
                      ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                      : "border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>SPEED</span>
                  <span className="text-cyan-300">{speed.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.45}
                  step={0.01}
                  value={speed}
                  onChange={(e) => setSpeed(parseFloat(e.target.value))}
                  className="w-full accent-fuchsia-400"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>BASS BOOST</span>
                  <span className="text-emerald-300">+{bassDb} dB</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={18}
                  step={1}
                  value={bassDb}
                  onChange={(e) => setBassDb(parseInt(e.target.value, 10))}
                  className="w-full accent-emerald-400"
                />
              </div>
            </div>

            <div className="flex gap-2 font-mono text-[10px]">
              <button
                type="button"
                disabled={!audioUrl}
                onClick={togglePlay}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 py-2 font-bold text-emerald-200 ring-1 ring-emerald-400/50 hover:bg-emerald-500/30 disabled:opacity-40"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "PAUSE REMIX" : "PLAY REMIX"}
              </button>
              <button
                type="button"
                onClick={toggleRecordClip}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-bold ring-1 ${
                  recording
                    ? "animate-pulse bg-rose-500/25 text-rose-200 ring-rose-400"
                    : "bg-cyan-500/20 text-cyan-200 ring-cyan-400/50 hover:bg-cyan-500/30"
                }`}
              >
                <Video className="h-3.5 w-3.5" />
                {recording ? "STOP & SAVE" : "RECORD CLIP"}
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-xl border border-slate-800 bg-slate-950/90 p-3 lg:col-span-7">
            <canvas
              ref={canvasRef}
              width={560}
              height={150}
              className="h-[150px] w-full rounded-xl border border-slate-800/80 bg-slate-950"
            />
          </div>
        </div>
      )}

      {tab === "beatpad" && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { name: "LOG DRUM", color: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" },
            { name: "AFRO KICK", color: "border-cyan-500/40 bg-cyan-500/15 text-cyan-200" },
            { name: "TALKING DRUM", color: "border-amber-500/40 bg-amber-500/15 text-amber-200" },
            { name: "808 SUB", color: "border-violet-500/40 bg-violet-500/15 text-violet-200" },
            { name: "RIMSHOT", color: "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-200" },
            { name: "SHAKER", color: "border-sky-500/40 bg-sky-500/15 text-sky-200" },
            { name: "CLAP", color: "border-pink-500/40 bg-pink-500/15 text-pink-200" },
            { name: "AIRHORN", color: "border-rose-500/40 bg-rose-500/15 text-rose-200" },
          ].map((pad) => (
            <button
              key={pad.name}
              type="button"
              onClick={() => playBeatPad(pad.name)}
              className={`flex h-16 items-center justify-center gap-1.5 rounded-xl border font-mono text-xs font-black transition active:scale-95 ${pad.color}`}
            >
              <Disc3 className="h-4 w-4" />
              {pad.name}
            </button>
          ))}
        </div>
      )}

      {tab === "meme" && (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-mono text-[10px] lg:col-span-5">
            <input
              type="text"
              value={memeTop}
              onChange={(e) => setMemeTop(e.target.value)}
              placeholder="Top Caption..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
            />
            <input
              type="text"
              value={memeBottom}
              onChange={(e) => setMemeBottom(e.target.value)}
              placeholder="Bottom Punchline..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
            />
            <div className="flex gap-1.5">
              {(["CYBER", "AFRO", "HEAT"] as const).map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => setMemeTheme(th)}
                  className={`flex-1 rounded-lg py-1 font-bold ${
                    memeTheme === th
                      ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                      : "border border-slate-800 bg-slate-900 text-slate-400"
                  }`}
                >
                  {th}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={downloadMeme}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 py-2 font-bold text-emerald-200 ring-1 ring-emerald-400/50 hover:bg-emerald-500/30"
            >
              <Download className="h-3.5 w-3.5" />
              DOWNLOAD MEME PNG
            </button>
            {memeTemplates.length > 0 && (
              <div className="flex gap-1 overflow-x-auto pt-1">
                {memeTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setMemeTop(tpl.name.toUpperCase().slice(0, 28))}
                    title={tpl.name}
                    className="shrink-0 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[8px] text-cyan-200 hover:border-cyan-400"
                  >
                    {tpl.name.slice(0, 14)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center justify-center rounded-xl border border-slate-800 bg-slate-950 p-3 lg:col-span-7">
            <canvas
              ref={memeCanvasRef}
              width={440}
              height={170}
              className="max-w-full rounded-xl"
            />
          </div>
        </div>
      )}
    </section>
  );
}
