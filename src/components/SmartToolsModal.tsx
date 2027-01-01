"use client";

import { Building2, Calculator, Calendar, Coins, PhoneCall, QrCode, Satellite, ShieldAlert, Sun, Wrench, X } from "lucide-react";
import { useEffect, useState } from "react";

export function SmartToolsModal({
  open,
  onClose,
  solarWm2,
  cityLabel,
}: {
  open: boolean;
  onClose: () => void;
  solarWm2: number | null;
  cityLabel: string;
}) {
  const [tool, setTool] = useState<"fx" | "solar" | "qr" | "vat" | "uni" | "holidays" | "ussd" | "planet" | "scam" | "scan">("fx");
  const [scanResult, setScanResult] = useState("");
  const [scanningCam, setScanningCam] = useState(false);
  const [planet, setPlanet] = useState<{
    elevationM: number | null;
    riverDischargeM3s: number | null;
    iss: { lat: number; lng: number; altitudeKm: number; velocityKmh: number } | null;
    kpIndex: string | null;
  } | null>(null);
  const [scamUrl, setScamUrl] = useState("");
  const [scamResult, setScamResult] = useState<{
    domain: string;
    certCount: number;
    earliestCert: string;
    registrar: string;
    riskHint: string;
  } | null>(null);
  const [scamLoading, setScamLoading] = useState(false);
  const [unis, setUnis] = useState<Array<{ name: string; web_pages?: string[] }>>([]);
  const [uniSearch, setUniSearch] = useState("");
  const [holidays, setHolidays] = useState<Array<{ date: string; localName: string }>>([]);

  // 1. Live FX & Crypto Converter
  const [usdNgn, setUsdNgn] = useState<number>(1550);
  const [amount, setAmount] = useState<string>("100");
  const [currency, setCurrency] = useState<"USD" | "GBP" | "EUR">("USD");
  const [rates, setRates] = useState<{ USD: number; GBP: number; EUR: number }>({
    USD: 1550,
    GBP: 1950,
    EUR: 1680,
  });

  // 2. Solar & Inverter Calculator
  const [panelWatts, setPanelWatts] = useState<string>("800");
  const [batteryAh, setBatteryAh] = useState<string>("200");
  const [loadWatts, setLoadWatts] = useState<string>("250");

  // 3. QR Generator
  const [qrText, setQrText] = useState<string>("https://localhost:3001");

  // 4. VAT & Hustle Fee Calculator
  const [grossNgn, setGrossNgn] = useState<string>("50000");

  useEffect(() => {
    if (!open) return;
    fetch("/api/market-index")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { fx?: { usdNgn?: number; gbpNgn?: number; eurNgn?: number } } | null) => {
        if (d?.fx?.usdNgn) {
          setUsdNgn(d.fx.usdNgn);
          setRates({
            USD: d.fx.usdNgn,
            GBP: d.fx.gbpNgn ?? Math.round(d.fx.usdNgn * 1.26),
            EUR: d.fx.eurNgn ?? Math.round(d.fx.usdNgn * 1.08),
          });
        }
      })
      .catch(() => {});
    fetch("https://universities.hipolabs.com/search?country=Nigeria")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Array<{ name: string; web_pages?: string[] }>) => {
        if (Array.isArray(list)) setUnis(list);
      })
      .catch(() => {});
    fetch(`https://date.nager.at/api/v3/PublicHolidays/${new Date().getFullYear()}/NG`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Array<{ date: string; localName: string }>) => {
        if (Array.isArray(list)) setHolidays(list);
      })
      .catch(() => {});
    fetch("/api/planet-intel")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setPlanet(d);
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const numAmount = parseFloat(amount) || 0;
  const convertedNgn = Math.round(numAmount * (rates[currency] || usdNgn));

  const liveSunFactor = Math.max(0.1, Math.min(1, (solarWm2 ?? 650) / 1000));
  const actualSolarHarvestW = Math.round((parseFloat(panelWatts) || 0) * liveSunFactor * 0.8);
  const batteryWh = (parseFloat(batteryAh) || 0) * 12 * 0.85;
  const backupHours =
    (parseFloat(loadWatts) || 1) > 0 ? (batteryWh / (parseFloat(loadWatts) || 1)).toFixed(1) : "0";
  const chargeHours =
    actualSolarHarvestW > 20 ? (batteryWh / actualSolarHarvestW).toFixed(1) : "Low Sun";

  const grossVal = parseFloat(grossNgn) || 0;
  const vat75 = Math.round(grossVal * 0.075);
  const netAfterVat = grossVal - vat75;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-emerald-500/40 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-emerald-300">
            <Wrench className="h-4 w-4 text-cyan-400" />
            INTELLIGENT OPEN-SOURCE TOOLS
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1 font-mono text-[10px]">
          {[
            { id: "fx", label: "FX CONVERTER", icon: Coins },
            { id: "solar", label: "SOLAR & INVERTER", icon: Sun },
            { id: "qr", label: "QR GENERATOR", icon: QrCode },
            { id: "vat", label: "VAT & HUSTLE", icon: Calculator },
            { id: "uni", label: "NG CAMPUSES", icon: Building2 },
            { id: "holidays", label: "NG HOLIDAYS", icon: Calendar },
            { id: "ussd", label: "112 & USSD", icon: PhoneCall },
            { id: "planet", label: "ISS & FLOOD", icon: Satellite },
            { id: "scam", label: "SCAM LINK", icon: ShieldAlert },
            { id: "scan", label: "SCAN QR", icon: QrCode },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id as typeof tool)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold transition ${
                tool === t.id
                  ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/50"
                  : "bg-slate-950 text-slate-400 hover:text-white"
              }`}
            >
              <t.icon className="h-3 w-3" />
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          {tool === "fx" && (
            <div className="space-y-3 font-mono">
              <div className="text-[11px] text-slate-400">
                Live Open-ER Rate Converter (1 USD = ₦{rates.USD})
              </div>
              <div className="flex gap-2">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as "USD" | "GBP" | "EUR")}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-cyan-300"
                >
                  <option value="USD">USD ($)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-bold text-white"
                />
              </div>
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div className="text-[9px] text-emerald-300">CONVERTED NAIRA VALUE</div>
                <div className="text-2xl font-black text-white tabular-nums">
                  ₦{convertedNgn.toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {tool === "uni" && (
            <div className="space-y-2 font-mono">
              <input
                type="text"
                value={uniSearch}
                onChange={(e) => setUniSearch(e.target.value)}
                placeholder={`Search ${unis.length || "Nigerian"} universities (UNILAG, UNN, UNIZIK)...`}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <div className="max-h-48 space-y-1 overflow-y-auto pr-1 text-[10px]">
                {unis
                  .filter((u) => !uniSearch.trim() || u.name.toLowerCase().includes(uniSearch.toLowerCase()))
                  .slice(0, 20)
                  .map((u) => (
                    <a
                      key={u.name}
                      href={u.web_pages?.[0] || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-slate-200 hover:border-emerald-400"
                    >
                      <span className="truncate">{u.name}</span>
                      <span className="ml-2 shrink-0 text-[9px] text-cyan-300">PORTAL ↗</span>
                    </a>
                  ))}
              </div>
            </div>
          )}

          {tool === "holidays" && (
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 font-mono text-[10px]">
              {holidays.length === 0 ? (
                <div className="text-slate-400">Loading {new Date().getFullYear()} Nigeria Public Holidays...</div>
              ) : (
                holidays.map((h) => (
                  <div
                    key={`${h.date}-${h.localName}`}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5"
                  >
                    <span className="font-bold text-white">{h.localName}</span>
                    <span className="text-emerald-300">{h.date}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {tool === "ussd" && (
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              {[
                { label: "National Emergency", code: "112", cls: "border-rose-500/40 text-rose-200" },
                { label: "FRSC Road Safety", code: "122", cls: "border-amber-500/40 text-amber-200" },
                { label: "GTBank USSD", code: "*737#", cls: "border-slate-700 text-emerald-200" },
                { label: "Access Bank", code: "*901#", cls: "border-slate-700 text-cyan-200" },
                { label: "UBA Magic", code: "*919#", cls: "border-slate-700 text-rose-200" },
                { label: "FirstBank", code: "*894#", cls: "border-slate-700 text-amber-200" },
                { label: "Zenith Bank", code: "*966#", cls: "border-slate-700 text-cyan-200" },
                { label: "NCDC Health", code: "6232", cls: "border-emerald-500/40 text-emerald-200" },
              ].map((item) => (
                <a
                  key={item.code}
                  href={`tel:${encodeURIComponent(item.code)}`}
                  className={`flex items-center justify-between rounded-lg border bg-slate-900/80 px-2.5 py-2 hover:bg-slate-800 ${item.cls}`}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="ml-1 font-bold">{item.code}</span>
                </a>
              ))}
            </div>
          )}

          {tool === "planet" && (
            <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">PINPOINT ELEVATION</div>
                <div className="mt-1 text-sm font-bold text-emerald-300">
                  {planet?.elevationM !== null && planet?.elevationM !== undefined ? `${planet.elevationM} m` : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">RIVER DISCHARGE (FLOOD)</div>
                <div className="mt-1 text-sm font-bold text-cyan-300">
                  {planet?.riverDischargeM3s !== null && planet?.riverDischargeM3s !== undefined
                    ? `${planet.riverDischargeM3s} m³/s`
                    : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">LIVE ISS POSITION</div>
                <div className="mt-1 text-xs font-bold text-amber-300">
                  {planet?.iss ? `${planet.iss.lat}°, ${planet.iss.lng}° (${planet.iss.altitudeKm}km)` : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">NOAA SPACE KP INDEX</div>
                <div className="mt-1 text-sm font-bold text-violet-300">
                  {planet?.kpIndex ?? "--"}
                </div>
              </div>
            </div>
          )}

          {tool === "scam" && (
            <div className="space-y-2.5 font-mono text-[10px]">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={scamUrl}
                  onChange={(e) => setScamUrl(e.target.value)}
                  placeholder="Paste domain or link (e.g. promo-bank-ng.com)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const clip = await navigator.clipboard.readText();
                      if (clip) setScamUrl(clip.trim());
                    } catch {}
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-bold text-cyan-200 hover:border-cyan-400"
                >
                  PASTE
                </button>
                <button
                  type="button"
                  disabled={scamLoading || !scamUrl.trim()}
                  onClick={async () => {
                    setScamLoading(true);
                    try {
                      const res = await fetch(`/api/scam-inspect?url=${encodeURIComponent(scamUrl.trim())}`);
                      if (res.ok) setScamResult(await res.json());
                    } finally {
                      setScamLoading(false);
                    }
                  }}
                  className="rounded-lg bg-rose-500/20 px-3 py-1.5 font-bold text-rose-200 ring-1 ring-rose-400/50 hover:bg-rose-500/30 disabled:opacity-50"
                >
                  {scamLoading ? "..." : "INSPECT"}
                </button>
              </div>
              {scamResult && (
                <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-bold text-amber-300">{scamResult.riskHint}</div>
                  <div className="text-slate-300">Domain: {scamResult.domain}</div>
                  <div className="text-slate-300">
                    SSL Certs (crt.sh): {scamResult.certCount} · Earliest: {scamResult.earliestCert}
                  </div>
                  <div className="text-cyan-300">Registrar (RDAP): {scamResult.registrar}</div>
                </div>
              )}
            </div>
          )}

          {tool === "scan" && (
            <div className="space-y-2.5 text-center font-mono text-[10px]">
              <button
                type="button"
                onClick={async () => {
                  if (!("BarcodeDetector" in window)) {
                    setScanResult("BarcodeDetector not supported on this browser — use Chrome/Edge/Android.");
                    return;
                  }
                  setScanningCam(true);
                  try {
                    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
                    const video = document.createElement("video");
                    video.srcObject = stream;
                    await video.play();
                    const detector = new (window as unknown as { BarcodeDetector: new () => { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector();
                    const codes = await detector.detect(video);
                    stream.getTracks().forEach((t) => t.stop());
                    setScanResult(codes[0]?.rawValue || "No QR/Barcode detected — hold steady and retry.");
                  } catch {
                    setScanResult("Camera permission denied or unavailable.");
                  } finally {
                    setScanningCam(false);
                  }
                }}
                className="w-full rounded-xl bg-cyan-500/20 py-2.5 font-bold text-cyan-200 ring-1 ring-cyan-400/50 hover:bg-cyan-500/30"
              >
                {scanningCam ? "SCANNING CAMERA..." : "TAP TO SCAN QR / BARCODE"}
              </button>
              {scanResult && (
                <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-emerald-300 break-all">
                  {scanResult}
                </div>
              )}
            </div>
          )}

          {tool === "solar" && (
            <div className="space-y-3 font-mono">
              <div className="text-[11px] text-amber-300">
                Live Solar Irradiance in {cityLabel}: <strong>{solarWm2 ?? 650} W/m²</strong>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <div>
                  <label className="block text-slate-400">PANELS (W)</label>
                  <input
                    type="number"
                    value={panelWatts}
                    onChange={(e) => setPanelWatts(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400">12V BATT (Ah)</label>
                  <input
                    type="number"
                    value={batteryAh}
                    onChange={(e) => setBatteryAh(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400">LOAD (W)</label>
                  <input
                    type="number"
                    value={loadWatts}
                    onChange={(e) => setLoadWatts(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-center">
                <div>
                  <div className="text-[8px] text-slate-300">LIVE HARVEST</div>
                  <div className="text-sm font-bold text-amber-300">{actualSolarHarvestW} W</div>
                </div>
                <div>
                  <div className="text-[8px] text-slate-300">CHARGE TIME</div>
                  <div className="text-sm font-bold text-cyan-300">{chargeHours} h</div>
                </div>
                <div>
                  <div className="text-[8px] text-slate-300">BACKUP RUN</div>
                  <div className="text-sm font-bold text-emerald-300">{backupHours} h</div>
                </div>
              </div>
            </div>
          )}

          {tool === "uni" && (
            <div className="space-y-2 font-mono">
              <input
                type="text"
                value={uniSearch}
                onChange={(e) => setUniSearch(e.target.value)}
                placeholder={`Search ${unis.length || "Nigerian"} universities (UNILAG, UNN, UNIZIK)...`}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <div className="max-h-48 space-y-1 overflow-y-auto pr-1 text-[10px]">
                {unis
                  .filter((u) => !uniSearch.trim() || u.name.toLowerCase().includes(uniSearch.toLowerCase()))
                  .slice(0, 20)
                  .map((u) => (
                    <a
                      key={u.name}
                      href={u.web_pages?.[0] || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-slate-200 hover:border-emerald-400"
                    >
                      <span className="truncate">{u.name}</span>
                      <span className="ml-2 shrink-0 text-[9px] text-cyan-300">PORTAL ↗</span>
                    </a>
                  ))}
              </div>
            </div>
          )}

          {tool === "holidays" && (
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 font-mono text-[10px]">
              {holidays.length === 0 ? (
                <div className="text-slate-400">Loading {new Date().getFullYear()} Nigeria Public Holidays...</div>
              ) : (
                holidays.map((h) => (
                  <div
                    key={`${h.date}-${h.localName}`}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5"
                  >
                    <span className="font-bold text-white">{h.localName}</span>
                    <span className="text-emerald-300">{h.date}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {tool === "ussd" && (
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              {[
                { label: "National Emergency", code: "112", cls: "border-rose-500/40 text-rose-200" },
                { label: "FRSC Road Safety", code: "122", cls: "border-amber-500/40 text-amber-200" },
                { label: "GTBank USSD", code: "*737#", cls: "border-slate-700 text-emerald-200" },
                { label: "Access Bank", code: "*901#", cls: "border-slate-700 text-cyan-200" },
                { label: "UBA Magic", code: "*919#", cls: "border-slate-700 text-rose-200" },
                { label: "FirstBank", code: "*894#", cls: "border-slate-700 text-amber-200" },
                { label: "Zenith Bank", code: "*966#", cls: "border-slate-700 text-cyan-200" },
                { label: "NCDC Health", code: "6232", cls: "border-emerald-500/40 text-emerald-200" },
              ].map((item) => (
                <a
                  key={item.code}
                  href={`tel:${encodeURIComponent(item.code)}`}
                  className={`flex items-center justify-between rounded-lg border bg-slate-900/80 px-2.5 py-2 hover:bg-slate-800 ${item.cls}`}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="ml-1 font-bold">{item.code}</span>
                </a>
              ))}
            </div>
          )}

          {tool === "planet" && (
            <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">PINPOINT ELEVATION</div>
                <div className="mt-1 text-sm font-bold text-emerald-300">
                  {planet?.elevationM !== null && planet?.elevationM !== undefined ? `${planet.elevationM} m` : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">RIVER DISCHARGE (FLOOD)</div>
                <div className="mt-1 text-sm font-bold text-cyan-300">
                  {planet?.riverDischargeM3s !== null && planet?.riverDischargeM3s !== undefined
                    ? `${planet.riverDischargeM3s} m³/s`
                    : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">LIVE ISS POSITION</div>
                <div className="mt-1 text-xs font-bold text-amber-300">
                  {planet?.iss ? `${planet.iss.lat}°, ${planet.iss.lng}° (${planet.iss.altitudeKm}km)` : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">NOAA SPACE KP INDEX</div>
                <div className="mt-1 text-sm font-bold text-violet-300">
                  {planet?.kpIndex ?? "--"}
                </div>
              </div>
            </div>
          )}

          {tool === "scam" && (
            <div className="space-y-2.5 font-mono text-[10px]">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={scamUrl}
                  onChange={(e) => setScamUrl(e.target.value)}
                  placeholder="Paste domain or link (e.g. promo-bank-ng.com)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const clip = await navigator.clipboard.readText();
                      if (clip) setScamUrl(clip.trim());
                    } catch {}
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-bold text-cyan-200 hover:border-cyan-400"
                >
                  PASTE
                </button>
                <button
                  type="button"
                  disabled={scamLoading || !scamUrl.trim()}
                  onClick={async () => {
                    setScamLoading(true);
                    try {
                      const res = await fetch(`/api/scam-inspect?url=${encodeURIComponent(scamUrl.trim())}`);
                      if (res.ok) setScamResult(await res.json());
                    } finally {
                      setScamLoading(false);
                    }
                  }}
                  className="rounded-lg bg-rose-500/20 px-3 py-1.5 font-bold text-rose-200 ring-1 ring-rose-400/50 hover:bg-rose-500/30 disabled:opacity-50"
                >
                  {scamLoading ? "..." : "INSPECT"}
                </button>
              </div>
              {scamResult && (
                <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-bold text-amber-300">{scamResult.riskHint}</div>
                  <div className="text-slate-300">Domain: {scamResult.domain}</div>
                  <div className="text-slate-300">
                    SSL Certs (crt.sh): {scamResult.certCount} · Earliest: {scamResult.earliestCert}
                  </div>
                  <div className="text-cyan-300">Registrar (RDAP): {scamResult.registrar}</div>
                </div>
              )}
            </div>
          )}

          {tool === "scan" && (
            <div className="space-y-2.5 text-center font-mono text-[10px]">
              <button
                type="button"
                onClick={async () => {
                  if (!("BarcodeDetector" in window)) {
                    setScanResult("BarcodeDetector not supported on this browser — use Chrome/Edge/Android.");
                    return;
                  }
                  setScanningCam(true);
                  try {
                    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
                    const video = document.createElement("video");
                    video.srcObject = stream;
                    await video.play();
                    const detector = new (window as unknown as { BarcodeDetector: new () => { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector();
                    const codes = await detector.detect(video);
                    stream.getTracks().forEach((t) => t.stop());
                    setScanResult(codes[0]?.rawValue || "No QR/Barcode detected — hold steady and retry.");
                  } catch {
                    setScanResult("Camera permission denied or unavailable.");
                  } finally {
                    setScanningCam(false);
                  }
                }}
                className="w-full rounded-xl bg-cyan-500/20 py-2.5 font-bold text-cyan-200 ring-1 ring-cyan-400/50 hover:bg-cyan-500/30"
              >
                {scanningCam ? "SCANNING CAMERA..." : "TAP TO SCAN QR / BARCODE"}
              </button>
              {scanResult && (
                <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-emerald-300 break-all">
                  {scanResult}
                </div>
              )}
            </div>
          )}

          {tool === "qr" && (
            <div className="space-y-3 text-center font-mono">
              <input
                type="text"
                value={qrText}
                onChange={(e) => setQrText(e.target.value)}
                placeholder="Paste any URL, phone, or text..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              {qrText.trim() && (
                <div className="flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                      qrText.trim()
                    )}`}
                    alt="QR Code"
                    width={160}
                    height={160}
                    className="rounded-lg bg-white p-1.5"
                  />
                </div>
              )}
            </div>
          )}

          {tool === "vat" && (
            <div className="space-y-3 font-mono">
              <div>
                <label className="block text-[10px] text-slate-400">GROSS AMOUNT (₦)</label>
                <input
                  type="number"
                  value={grossNgn}
                  onChange={(e) => setGrossNgn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-bold text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 p-3">
                <div>
                  <div className="text-[9px] text-violet-200">NIGERIA 7.5% VAT</div>
                  <div className="text-base font-bold text-amber-300">₦{vat75.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[9px] text-violet-200">NET TAKE-HOME</div>
                  <div className="text-base font-bold text-emerald-300">
                    ₦{netAfterVat.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tool === "uni" && (
            <div className="space-y-2 font-mono">
              <input
                type="text"
                value={uniSearch}
                onChange={(e) => setUniSearch(e.target.value)}
                placeholder={`Search ${unis.length || "Nigerian"} universities (UNILAG, UNN, UNIZIK)...`}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <div className="max-h-48 space-y-1 overflow-y-auto pr-1 text-[10px]">
                {unis
                  .filter((u) => !uniSearch.trim() || u.name.toLowerCase().includes(uniSearch.toLowerCase()))
                  .slice(0, 20)
                  .map((u) => (
                    <a
                      key={u.name}
                      href={u.web_pages?.[0] || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-slate-200 hover:border-emerald-400"
                    >
                      <span className="truncate">{u.name}</span>
                      <span className="ml-2 shrink-0 text-[9px] text-cyan-300">PORTAL ↗</span>
                    </a>
                  ))}
              </div>
            </div>
          )}

          {tool === "holidays" && (
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 font-mono text-[10px]">
              {holidays.length === 0 ? (
                <div className="text-slate-400">Loading {new Date().getFullYear()} Nigeria Public Holidays...</div>
              ) : (
                holidays.map((h) => (
                  <div
                    key={`${h.date}-${h.localName}`}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5"
                  >
                    <span className="font-bold text-white">{h.localName}</span>
                    <span className="text-emerald-300">{h.date}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {tool === "ussd" && (
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              {[
                { label: "National Emergency", code: "112", cls: "border-rose-500/40 text-rose-200" },
                { label: "FRSC Road Safety", code: "122", cls: "border-amber-500/40 text-amber-200" },
                { label: "GTBank USSD", code: "*737#", cls: "border-slate-700 text-emerald-200" },
                { label: "Access Bank", code: "*901#", cls: "border-slate-700 text-cyan-200" },
                { label: "UBA Magic", code: "*919#", cls: "border-slate-700 text-rose-200" },
                { label: "FirstBank", code: "*894#", cls: "border-slate-700 text-amber-200" },
                { label: "Zenith Bank", code: "*966#", cls: "border-slate-700 text-cyan-200" },
                { label: "NCDC Health", code: "6232", cls: "border-emerald-500/40 text-emerald-200" },
              ].map((item) => (
                <a
                  key={item.code}
                  href={`tel:${encodeURIComponent(item.code)}`}
                  className={`flex items-center justify-between rounded-lg border bg-slate-900/80 px-2.5 py-2 hover:bg-slate-800 ${item.cls}`}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="ml-1 font-bold">{item.code}</span>
                </a>
              ))}
            </div>
          )}

          {tool === "planet" && (
            <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">PINPOINT ELEVATION</div>
                <div className="mt-1 text-sm font-bold text-emerald-300">
                  {planet?.elevationM !== null && planet?.elevationM !== undefined ? `${planet.elevationM} m` : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">RIVER DISCHARGE (FLOOD)</div>
                <div className="mt-1 text-sm font-bold text-cyan-300">
                  {planet?.riverDischargeM3s !== null && planet?.riverDischargeM3s !== undefined
                    ? `${planet.riverDischargeM3s} m³/s`
                    : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">LIVE ISS POSITION</div>
                <div className="mt-1 text-xs font-bold text-amber-300">
                  {planet?.iss ? `${planet.iss.lat}°, ${planet.iss.lng}° (${planet.iss.altitudeKm}km)` : "--"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[8px] text-slate-400">NOAA SPACE KP INDEX</div>
                <div className="mt-1 text-sm font-bold text-violet-300">
                  {planet?.kpIndex ?? "--"}
                </div>
              </div>
            </div>
          )}

          {tool === "scam" && (
            <div className="space-y-2.5 font-mono text-[10px]">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={scamUrl}
                  onChange={(e) => setScamUrl(e.target.value)}
                  placeholder="Paste domain or link (e.g. promo-bank-ng.com)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const clip = await navigator.clipboard.readText();
                      if (clip) setScamUrl(clip.trim());
                    } catch {}
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-bold text-cyan-200 hover:border-cyan-400"
                >
                  PASTE
                </button>
                <button
                  type="button"
                  disabled={scamLoading || !scamUrl.trim()}
                  onClick={async () => {
                    setScamLoading(true);
                    try {
                      const res = await fetch(`/api/scam-inspect?url=${encodeURIComponent(scamUrl.trim())}`);
                      if (res.ok) setScamResult(await res.json());
                    } finally {
                      setScamLoading(false);
                    }
                  }}
                  className="rounded-lg bg-rose-500/20 px-3 py-1.5 font-bold text-rose-200 ring-1 ring-rose-400/50 hover:bg-rose-500/30 disabled:opacity-50"
                >
                  {scamLoading ? "..." : "INSPECT"}
                </button>
              </div>
              {scamResult && (
                <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-bold text-amber-300">{scamResult.riskHint}</div>
                  <div className="text-slate-300">Domain: {scamResult.domain}</div>
                  <div className="text-slate-300">
                    SSL Certs (crt.sh): {scamResult.certCount} · Earliest: {scamResult.earliestCert}
                  </div>
                  <div className="text-cyan-300">Registrar (RDAP): {scamResult.registrar}</div>
                </div>
              )}
            </div>
          )}

          {tool === "scan" && (
            <div className="space-y-2.5 text-center font-mono text-[10px]">
              <button
                type="button"
                onClick={async () => {
                  if (!("BarcodeDetector" in window)) {
                    setScanResult("BarcodeDetector not supported on this browser — use Chrome/Edge/Android.");
                    return;
                  }
                  setScanningCam(true);
                  try {
                    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
                    const video = document.createElement("video");
                    video.srcObject = stream;
                    await video.play();
                    const detector = new (window as unknown as { BarcodeDetector: new () => { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector();
                    const codes = await detector.detect(video);
                    stream.getTracks().forEach((t) => t.stop());
                    setScanResult(codes[0]?.rawValue || "No QR/Barcode detected — hold steady and retry.");
                  } catch {
                    setScanResult("Camera permission denied or unavailable.");
                  } finally {
                    setScanningCam(false);
                  }
                }}
                className="w-full rounded-xl bg-cyan-500/20 py-2.5 font-bold text-cyan-200 ring-1 ring-cyan-400/50 hover:bg-cyan-500/30"
              >
                {scanningCam ? "SCANNING CAMERA..." : "TAP TO SCAN QR / BARCODE"}
              </button>
              {scanResult && (
                <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-emerald-300 break-all">
                  {scanResult}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
