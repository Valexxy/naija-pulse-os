import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string; audioOnly?: boolean };
    const targetUrl = (body.url || "").trim();
    if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
      return NextResponse.json({ ok: false, error: "Please enter a valid http/https video or audio link." }, { status: 400 });
    }

    const res = await fetch("https://cobalt.meowing.de/", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url: targetUrl,
        downloadMode: body.audioOnly ? "audio" : "auto",
        videoQuality: "720",
      }),
      signal: AbortSignal.timeout(8000),
    });

    const data = (await res.json().catch(() => null)) as {
      status?: string;
      url?: string;
      filename?: string;
      error?: { code?: string };
      picker?: Array<{ url?: string; type?: string }>;
    } | null;

    if (!res.ok || !data) {
      return NextResponse.json(
        { ok: false, error: "Cobalt instance is busy right now — try again in a moment." },
        { status: 502 }
      );
    }

    const mediaUrl = data.url || data.picker?.[0]?.url;
    if (!mediaUrl) {
      return NextResponse.json(
        { ok: false, error: data.error?.code || "Could not extract media from that link." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: data.status || "tunnel",
      mediaUrl,
      filename: data.filename || "naija-pulse-clip",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Network timeout reaching Cobalt media extractor." },
      { status: 504 }
    );
  }
}
