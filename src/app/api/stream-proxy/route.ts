import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function isPrivateOrBlockedHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return true;
    if (parsed.username || parsed.password) return true;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host) return true;
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "::1" ||
      host.startsWith("fe80:") ||
      host.startsWith("fc") ||
      host.startsWith("fd")
    ) {
      return true;
    }
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) {
        return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const targetUrl = (searchParams.get("url") ?? "").trim();

  if (!targetUrl || isPrivateOrBlockedHost(targetUrl)) {
    return NextResponse.json({ error: "Invalid or blocked stream URL" }, { status: 400 });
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

    if (upstream.url && isPrivateOrBlockedHost(upstream.url)) {
      return NextResponse.json({ error: "Blocked redirect target" }, { status: 403 });
    }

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
