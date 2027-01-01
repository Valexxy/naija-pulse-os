"use client";

interface FuturisticAtmosphereProps {
  resolvedTheme: "dark" | "light" | "solar" | "storm" | "cyber";
  watHour?: number;
  rainProb?: number;
  aqi?: number;
  temperatureC?: number | null;
}

/**
 * Lightweight zero-JS, zero-RAF CSS atmospheric backdrop.
 * Adapts to time of day & weather with zero main-thread overhead on mobile.
 */
export function FuturisticAtmosphere({
  resolvedTheme,
  watHour = 12,
  rainProb = 0,
  aqi = 60,
}: FuturisticAtmosphereProps) {
  const tod =
    watHour >= 5 && watHour < 12
      ? "morning"
      : watHour >= 12 && watHour < 17
        ? "afternoon"
        : watHour >= 17 && watHour < 20
          ? "evening"
          : "night";
  const isRainy = rainProb >= 45;
  const isHazy = aqi >= 145 && !isRainy;

  const accent =
    isRainy
      ? "rgba(56,189,248,0.16)"
      : tod === "morning"
        ? "rgba(251,191,36,0.16)"
        : tod === "evening"
          ? "rgba(244,114,182,0.16)"
          : tod === "night"
            ? "rgba(99,102,241,0.16)"
            : resolvedTheme === "cyber"
              ? "rgba(217,70,239,0.15)"
              : resolvedTheme === "solar"
                ? "rgba(245,158,11,0.15)"
                : "rgba(16,185,129,0.14)";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        backgroundImage: `radial-gradient(ellipse 75% 45% at 50% 0%, ${accent}, transparent 70%)`,
      }}
    >
      {isHazy && (
        <div
          className="absolute inset-0 opacity-20"
          style={{ background: "linear-gradient(180deg, rgba(217,119,6,0.18), transparent 50%)" }}
        />
      )}
    </div>
  );
}
