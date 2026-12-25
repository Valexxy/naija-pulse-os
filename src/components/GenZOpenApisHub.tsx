"use client";

import { useEffect, useState } from "react";
import { Briefcase, Code2, ExternalLink } from "lucide-react";

interface DevArticle {
  id: number;
  title: string;
  url: string;
  user: string;
  tags: string[];
  reactions: number;
}

interface RemoteGig {
  id: string;
  position: string;
  company: string;
  location: string;
  url: string;
  tags: string[];
}

export function GenZOpenApisHub() {
  const [devto, setDevto] = useState<DevArticle[]>([]);
  const [gigs, setGigs] = useState<RemoteGig[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/genz-feeds")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok) {
          setDevto(d.devtoArticles || []);
          setGigs(d.remoteGigs || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading && devto.length === 0 && gigs.length === 0) {
    return (
      <div className="bento-card rounded-2xl p-4 font-mono text-xs text-cyan-300 animate-pulse">
        Syncing Remote Gigs &amp; Trending Dev/AI Pulse...
      </div>
    );
  }

  return (
    <section className="bento-card min-w-0 space-y-3 rounded-2xl p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 animate-ping rounded-full bg-fuchsia-400" />
          <h3 className="font-mono text-[11px] font-extrabold uppercase tracking-[0.2em] text-fuchsia-300">
            TECH &amp; HUSTLE PULSE // REMOTE GIGS + TRENDING AI
          </h3>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {/* REMOTE GIGS (RemoteOK) */}
        <div className="min-w-0 rounded-xl border border-cyan-400/25 bg-slate-950/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-cyan-300">
              <Briefcase className="h-3.5 w-3.5" />
              LIVE REMOTE GIGS ({gigs.length})
            </span>
            <span className="font-mono text-[9px] text-slate-400">RemoteOK</span>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {gigs.map((g) => (
              <a
                key={g.id}
                href={g.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 hover:border-cyan-400/40 transition"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">{g.position}</div>
                  <div className="truncate font-mono text-[10px] text-cyan-300">
                    {g.company} · {g.location}
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </a>
            ))}
          </div>
        </div>

        {/* TRENDING DEV & AI (Dev.to) */}
        <div className="min-w-0 rounded-xl border border-violet-400/25 bg-slate-950/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-violet-300">
              <Code2 className="h-3.5 w-3.5" />
              TRENDING DEV &amp; AI ({devto.length})
            </span>
            <span className="font-mono text-[9px] text-slate-400">Dev.to</span>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {devto.map((a) => (
              <a
                key={a.id}
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 hover:border-violet-400/40 transition"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">{a.title}</div>
                  <div className="truncate font-mono text-[10px] text-violet-300">
                    by {a.user} · {a.tags.slice(0, 3).map((t) => `#${t}`).join(" ")}
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
