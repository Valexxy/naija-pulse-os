import { ImageResponse } from "next/og";
import { findStateBySlug } from "@/lib/nigeria-states";
import { getZoneForState } from "@/lib/visitor-intel";

export const alt = "Naija Pulse OS State Guide";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function StateOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const st = findStateBySlug(slug);
  const name = st?.name || "Nigeria";
  const capital = st?.capital || "Abuja";
  const zone = st ? getZoneForState(st.name) : "Nigeria";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #020617 0%, #072c2a 55%, #0f172a 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            padding: "8px 18px",
            borderRadius: "999px",
            border: "1px solid rgba(34,211,238,0.45)",
            background: "rgba(34,211,238,0.14)",
            color: "#67e8f9",
            fontSize: 20,
            fontWeight: 700,
            alignSelf: "flex-start",
          }}
        >
          {zone.toUpperCase()} · CAPITAL: {capital.toUpperCase()}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.08 }}>
            {name} State Guide
          </div>
          <div style={{ fontSize: 28, color: "#cbd5e1", lineHeight: 1.35 }}>
            Village Market Cycles · Palace Etiquette · Transit &amp; DisCo Power · Live Telemetry
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: "#34d399", fontWeight: 700 }}>
          <span>Naija Pulse OS</span>
          <span style={{ color: "#94a3b8" }}>naija-pulse-os</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
