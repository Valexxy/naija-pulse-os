import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Naija Pulse OS — 37 States + 774 LGAs Live Nigerian Intelligence";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
          background: "linear-gradient(135deg, #020617 0%, #052e2b 52%, #090d24 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(52,211,153,0.45)",
              background: "rgba(16,185,129,0.16)",
              color: "#6ee7b7",
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            36 STATES + FCT ABUJA · 774 LGAs
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
            NAIJA PULSE OS
          </div>
          <div style={{ fontSize: 30, color: "#cbd5e1", lineHeight: 1.35, maxWidth: "960px" }}>
            Live Nigerian Village &amp; Town Intel · Market Cycles · Weather &amp; Solar · Local News · AI Twin
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, color: "#67e8f9" }}>
          <span>English · Pidgin · Hausa · Yorùbá · Igbo</span>
          <span style={{ color: "#34d399", fontWeight: 700 }}>Open-Source Civic &amp; Travel OS</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
