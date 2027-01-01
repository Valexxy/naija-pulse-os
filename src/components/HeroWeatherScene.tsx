"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";

interface HeroWeatherSceneProps {
  watHour: number;
  rainProb: number;
  aqi: number;
  solarWm2: number;
  temperatureC: number | null;
}

type SkyKind = "dawn" | "sun" | "sunset" | "rain" | "night" | "haze";

const WIKI_SKY_TOPIC: Record<SkyKind, string> = {
  dawn: "Sunrise",
  sun: "Sunlight",
  sunset: "Sunset",
  rain: "Rain",
  night: "Night_sky",
  haze: "Dust_storm",
};

const skyCache: Partial<Record<SkyKind, string>> = {};

/**
 * HeroWeatherScene — real photographic sky backdrop (sourced live from
 * open-source Wikipedia/Wikimedia Commons) with smooth Ken-Burns drift,
 * edge-feathered mask, and subtle atmospheric shimmer.
 */
export function HeroWeatherScene({
  watHour,
  rainProb,
  aqi,
  solarWm2,
  temperatureC,
}: HeroWeatherSceneProps) {
  const isNight = watHour >= 20 || watHour < 5;
  const isDawn = watHour >= 5 && watHour < 9;
  const isSunset = watHour >= 17 && watHour < 20;
  const isRainy = rainProb >= 40;
  const isHazy = aqi >= 145 && !isRainy;

  const skyKind: SkyKind = isRainy
    ? "rain"
    : isNight
      ? "night"
      : isDawn
        ? "dawn"
        : isSunset
          ? "sunset"
          : isHazy && solarWm2 < 250
            ? "haze"
            : solarWm2 >= 80 || (temperatureC ?? 28) >= 22
              ? "sun"
              : "sun";

  const [imgUrl, setImgUrl] = useState<string | null>(() => skyCache[skyKind] || null);

  useEffect(() => {
    if (skyCache[skyKind]) {
      setImgUrl(skyCache[skyKind]!);
      return;
    }
    let cancelled = false;
    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(WIKI_SKY_TOPIC[skyKind])}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { originalimage?: { source?: string }; thumbnail?: { source?: string } } | null) => {
        const src = d?.originalimage?.source || d?.thumbnail?.source;
        if (!cancelled && src && !/\.svg$/i.test(src)) {
          skyCache[skyKind] = src;
          setImgUrl(src);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [skyKind]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl z-0"
    >
      {imgUrl && (
        <motion.div
          key={imgUrl}
          initial={{ opacity: 0, scale: 1.06 }}
          animate={{
            opacity: 0.55,
            scale: [1.04, 1.12, 1.04],
            x: [0, -14, 0],
            y: [0, -6, 0],
          }}
          transition={{
            opacity: { duration: 0.8 },
            scale: { duration: 22, repeat: Infinity, ease: "easeInOut" },
            x: { duration: 22, repeat: Infinity, ease: "easeInOut" },
            y: { duration: 22, repeat: Infinity, ease: "easeInOut" },
          }}
          className="absolute inset-0"
          style={{
            maskImage: "linear-gradient(to left, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 48%, rgba(0,0,0,0.12) 85%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to left, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 48%, rgba(0,0,0,0.12) 85%, transparent 100%)",
          }}
        >
          <img
            src={imgUrl}
            alt=""
            referrerPolicy="no-referrer"
            data-no-lightbox="true"
            className="h-full w-full object-cover object-center"
          />
        </motion.div>
      )}

      {/* Atmospheric tint & rain/star motion overlay (adapts to Light & Dark theme) */}
      <div
        className="np-hero-scrim absolute inset-0"
        data-sky={skyKind}
      />

      {/* Visible Animated Weather Element in Upper-Right (Sun, Raindrops, Stars/Moon, Dawn/Sunset) */}
      {skyKind === "rain" ? (
        <div className="pointer-events-none absolute inset-y-0 right-0 w-1/2 overflow-hidden">
          {[12, 26, 42, 58, 72, 86, 20, 48, 66, 92].map((leftPct, i) => (
            <motion.span
              key={`drop-${i}`}
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 260, opacity: [0, 0.85, 0.85, 0] }}
              transition={{
                duration: 1.1 + (i % 4) * 0.22,
                repeat: Infinity,
                delay: (i % 5) * 0.25,
                ease: "linear",
              }}
              style={{ left: `${leftPct}%` }}
              className="absolute top-0 h-6 w-[2px] rotate-[14deg] rounded-full bg-gradient-to-b from-transparent via-sky-300 to-cyan-200 shadow-[0_0_8px_rgba(56,189,248,0.8)]"
            />
          ))}
        </div>
      ) : skyKind === "night" ? (
        <div className="pointer-events-none absolute top-3 right-5 h-32 w-48">
          <motion.div
            animate={{ scale: [1, 1.06, 1], opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-1 right-2 h-11 w-11 rounded-full bg-gradient-to-br from-indigo-100 via-sky-200 to-indigo-300 shadow-[0_0_28px_rgba(165,180,252,0.85)]"
          />
          {[
            { top: "14%", right: "58%", d: 2.1 },
            { top: "38%", right: "76%", d: 2.8 },
            { top: "24%", right: "36%", d: 1.8 },
            { top: "62%", right: "48%", d: 3.2 },
            { top: "55%", right: "18%", d: 2.4 },
          ].map((s, i) => (
            <motion.span
              key={`star-${i}`}
              animate={{ opacity: [0.25, 1, 0.25], scale: [0.8, 1.35, 0.8] }}
              transition={{ duration: s.d, repeat: Infinity, delay: i * 0.3 }}
              style={{ top: s.top, right: s.right }}
              className="absolute h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_#fff]"
            />
          ))}
        </div>
      ) : (
        <div className="pointer-events-none absolute -top-6 -right-6 h-40 w-40">
          {/* Outer rotating sunbeams */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-full opacity-75"
            style={{
              background:
                skyKind === "sunset" || skyKind === "dawn"
                  ? "conic-gradient(from 0deg, transparent 0deg 25deg, rgba(251,146,60,0.45) 35deg 45deg, transparent 55deg 90deg, rgba(251,191,36,0.4) 100deg 115deg, transparent 125deg 180deg, rgba(249,115,22,0.45) 190deg 205deg, transparent 215deg 270deg, rgba(251,191,36,0.4) 280deg 295deg, transparent 305deg 360deg)"
                  : "conic-gradient(from 0deg, transparent 0deg 25deg, rgba(253,224,71,0.5) 35deg 45deg, transparent 55deg 90deg, rgba(251,191,36,0.45) 100deg 115deg, transparent 125deg 180deg, rgba(253,224,71,0.5) 190deg 205deg, transparent 215deg 270deg, rgba(251,191,36,0.45) 280deg 295deg, transparent 305deg 360deg)",
              maskImage: "radial-gradient(circle, black 35%, transparent 72%)",
              WebkitMaskImage: "radial-gradient(circle, black 35%, transparent 72%)",
            }}
          />
          {/* Glowing sun core */}
          <motion.div
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute top-10 right-10 h-14 w-14 rounded-full ${
              skyKind === "sunset" || skyKind === "dawn"
                ? "bg-gradient-to-br from-amber-200 via-orange-400 to-rose-500 shadow-[0_0_40px_rgba(251,146,60,0.9)]"
                : "bg-gradient-to-br from-yellow-100 via-amber-300 to-orange-400 shadow-[0_0_42px_rgba(253,224,71,0.9)]"
            }`}
          />
        </div>
      )}
    </div>
  );
}
