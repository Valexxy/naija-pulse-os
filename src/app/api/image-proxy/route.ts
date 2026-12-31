import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BLOCKED_HOSTS = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0|\[::1\])/i;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawUrl = (searchParams.get("url") || "").trim();
  const download = searchParams.get("download") === "1";
  const filename = (searchParams.get("name") || "naija-pulse-image.jpg").replace(/[^a-zA-Z0-9._-]/g, "_");

  if (!rawUrl || !rawUrl.startsWith("https://")) {
    return NextResponse.json({ ok: false, error: "Valid https URL required" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid URL" }, { status: 400 });
  }

  if (BLOCKED_HOSTS.test(parsed.hostname)) {
    return NextResponse.json({ ok: false, error: "Blocked host" }, { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "NaijaPulseOS/1.0 (https://naija-pulse-os.onrender.com)",
        Accept: "image/*,*/*;q=0.8",
      },
    });
    if (!upstream.ok) {
      return NextResponse.json({ ok: false, error: "Upstream image unavailable" }, { status: 502 });
    }
    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return NextResponse.json({ ok: false, error: "Not an image" }, { status: 415 });
    }
    const buf = await upstream.arrayBuffer();
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400",
    };
    if (download) {
      headers["Content-Disposition"] = `attachment; filename="${filename}"`;
    }
    return new NextResponse(buf, { headers });
  } catch {
    return NextResponse.json({ ok: false, error: "Image fetch failed" }, { status: 502 });
  }
}
