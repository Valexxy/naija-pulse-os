import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const targetUrl = (searchParams.get("url") ?? "").trim();

  if (!targetUrl || (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://"))) {
    return NextResponse.json({ error: "Invalid stream URL" }, { status: 400 });
  }

  const connectCtrl = new AbortController();
  const connectTimer = setTimeout(() => connectCtrl.abort(), 9000);

  try {
    const reqHeaders: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (compatible; NaijaPulseOS/3.0)",
    };
    const range = req.headers.get("range");
    if (range) reqHeaders["Range"] = range;

    const upstream = await fetch(targetUrl, {
      signal: connectCtrl.signal,
      redirect: "follow",
      headers: reqHeaders,
    });
    clearTimeout(connectTimer);

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: `Upstream HTTP ${upstream.status}` },
        { status: upstream.status || 502 }
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "application/octet-stream";

    // Rewrite HLS playlists so sub-playlists and .ts segments also bypass CORS
    if (
      targetUrl.includes(".m3u8") ||
      contentType.includes("mpegurl") ||
      contentType.includes("x-mpegURL")
    ) {
      const playlistText = await upstream.text();
      const baseUrl = new URL(upstream.url || targetUrl);
      const rewritten = playlistText
        .split(/\r?\n/)
        .map((line) => {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) return line;
          try {
            const abs = new URL(trimmed, baseUrl).toString();
            return `/api/stream-proxy?url=${encodeURIComponent(abs)}`;
          } catch {
            return line;
          }
        })
        .join("\n");

      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.apple.mpegurl",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "no-store",
        },
      });
    }

    // Stream full-length audio or .ts video chunks with Range/Content-Length preserved
    const respHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    };
    const cl = upstream.headers.get("content-length");
    const cr = upstream.headers.get("content-range");
    const ar = upstream.headers.get("accept-ranges");
    if (cl) respHeaders["Content-Length"] = cl;
    if (cr) respHeaders["Content-Range"] = cr;
    if (ar) respHeaders["Accept-Ranges"] = ar;

    return new NextResponse(upstream.body, {
      status: upstream.status === 206 ? 206 : 200,
      headers: respHeaders,
    });
  } catch {
    clearTimeout(connectTimer);
    return NextResponse.json({ error: "Stream unreachable" }, { status: 502 });
  }
}
