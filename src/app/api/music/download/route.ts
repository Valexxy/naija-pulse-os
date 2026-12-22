import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url") ?? "";
  const rawName = (searchParams.get("name") ?? "naija-pulse-track").replace(/[^a-zA-Z0-9._ -]/g, "_");

  if (!url.startsWith("https://")) {
    return NextResponse.json({ error: "Invalid audio URL" }, { status: 400 });
  }

  try {
    const upstream = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: { "User-Agent": "NaijaPulseOS/2.0" },
    });
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ error: "Audio stream unavailable" }, { status: 502 });
    }
    const contentType = upstream.headers.get("content-type") || "audio/mp4";
    const ext = contentType.includes("mpeg") || url.includes(".mp3") ? "mp3" : "m4a";

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${rawName}.${ext}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Download failed" }, { status: 502 });
  }
}
