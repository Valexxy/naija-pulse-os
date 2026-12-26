"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Crosshair, Loader2, MapPin, Navigation, Search, X } from "lucide-react";
import { NIGERIA_STATES_LGAS } from "@/lib/nigeria-states-lgas";

interface StateLgaPickerModalProps {
  open: boolean;
  onClose: () => void;
  currentState?: string;
  currentLga?: string;
  currentTown?: string;
  onDetectGps: () => void;
}

const POPULAR_STATES = [
  "Lagos",
  "FCT Abuja",
  "Anambra",
  "Rivers",
  "Oyo",
  "Kano",
  "Enugu",
  "Delta",
];

function matchStateName(raw?: string): string {
  if (!raw) return "Lagos";
  const cleaned = raw.replace(/\s+state$/i, "").trim().toLowerCase();
  if (cleaned.includes("abuja") || cleaned.includes("fct")) return "FCT Abuja";
  const found = NIGERIA_STATES_LGAS.find((s) => s.state.toLowerCase() === cleaned);
  return found ? found.state : "Lagos";
}

export function StateLgaPickerModal({
  open,
  onClose,
  currentState,
  currentLga,
  currentTown,
  onDetectGps,
}: StateLgaPickerModalProps) {
  const [selectedState, setSelectedState] = useState<string>(() => matchStateName(currentState));
  const [selectedLga, setSelectedLga] = useState<string>("");
  const [townInput, setTownInput] = useState<string>(currentTown || "");
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const stateEntry = useMemo(
    () => NIGERIA_STATES_LGAS.find((s) => s.state === selectedState) || NIGERIA_STATES_LGAS[0],
    [selectedState]
  );

  useEffect(() => {
    if (!open) return;
    const matched = matchStateName(currentState);
    setSelectedState(matched);
    const entry = NIGERIA_STATES_LGAS.find((s) => s.state === matched) || NIGERIA_STATES_LGAS[0];
    const cleanLga = (currentLga || "").replace(/\s+lga$/i, "").trim().toLowerCase();
    const lgaMatch = entry.lgas.find((l) => l.toLowerCase() === cleanLga);
    setSelectedLga(lgaMatch || entry.lgas[0] || "");
    setTownInput(currentTown || "");
    setErrMsg("");
  }, [open, currentState, currentLga, currentTown]);

  useEffect(() => {
    if (!stateEntry.lgas.includes(selectedLga)) {
      setSelectedLga(stateEntry.lgas[0] || "");
    }
  }, [stateEntry, selectedLga]);

  const geocodeAndApply = async (query: string): Promise<boolean> => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=ng&q=${encodeURIComponent(query)}&limit=1`
    );
    if (!res.ok) return false;
    const arr = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (arr?.[0]) {
      window.location.href = `/?lat=${arr[0].lat}&lng=${arr[0].lon}`;
      return true;
    }
    return false;
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrMsg("");
    try {
      const stateQuery = selectedState === "FCT Abuja" ? "Abuja" : `${selectedState} State`;
      const cleanLga = selectedLga.replace(/\s*\(AMAC\)/i, "");
      const queries = [
        townInput.trim() ? `${townInput.trim()}, ${cleanLga}, ${stateQuery}, Nigeria` : "",
        `${cleanLga}, ${stateQuery}, Nigeria`,
        `${stateEntry.capital}, ${stateQuery}, Nigeria`,
        `${stateQuery}, Nigeria`,
      ].filter(Boolean);

      for (const q of queries) {
        const ok = await geocodeAndApply(q);
        if (ok) return;
      }
      setErrMsg("Could not resolve coordinates for that selection. Try another LGA or town.");
    } catch {
      setErrMsg("Network error resolving location. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 8 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-cyan-500/35 bg-[#090e1a] p-4 shadow-2xl shadow-cyan-950/50"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
                  <MapPin className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-white">
                    Switch State &amp; Local Govt (LGA)
                  </h3>
                  <p className="font-mono text-[10px] text-slate-400">
                    36 States + FCT · 774 LGAs · Syncs Map, Radio, News &amp; AI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Close location picker"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3">
              <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Quick State Jump
              </span>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_STATES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setSelectedState(st);
                      setTownInput("");
                    }}
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                      selectedState === st
                        ? "border-cyan-400 bg-cyan-500/25 text-cyan-100"
                        : "border-white/10 bg-white/5 text-slate-300 hover:border-cyan-500/40 hover:text-white"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleApply} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-300">
                    State (36 + FCT)
                  </label>
                  <select
                    value={selectedState}
                    onChange={(e) => {
                      setSelectedState(e.target.value);
                      setTownInput("");
                    }}
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 font-sans text-xs text-white focus:border-cyan-400 focus:outline-none"
                  >
                    {NIGERIA_STATES_LGAS.map((entry) => (
                      <option key={entry.state} value={entry.state}>
                        {entry.state}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-300">
                    Local Government ({stateEntry.lgas.length})
                  </label>
                  <select
                    value={selectedLga}
                    onChange={(e) => setSelectedLga(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 font-sans text-xs text-white focus:border-cyan-400 focus:outline-none"
                  >
                    {stateEntry.lgas.map((lga) => (
                      <option key={lga} value={lga}>
                        {lga}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-300">
                  Town / Street / Area (Optional)
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={townInput}
                    onChange={(e) => setTownInput(e.target.value)}
                    placeholder={`e.g. ${stateEntry.capital}, Market Road, Estate...`}
                    className="w-full rounded-xl border border-white/15 bg-slate-900 py-2 pl-8 pr-3 font-sans text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              {errMsg && (
                <p className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 font-mono text-[10px] text-rose-200">
                  {errMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onDetectGps();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 font-mono text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  Use Live GPS
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 font-mono text-[11px] font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      LOCKING...
                    </>
                  ) : (
                    <>
                      <Navigation className="h-3.5 w-3.5" />
                      LOCK LOCATION
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
