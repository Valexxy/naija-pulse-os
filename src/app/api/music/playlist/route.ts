import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawId = (searchParams.get("id") ?? "").trim();
  const source = (searchParams.get("source") ?? "").trim();

  if (!rawId) {
    return NextResponse.json({ tracks: [] });
  }

  try {
    if (source.includes("Audius")) {
      const cleanId = rawId.replace(/^aud-pl-/, "");
      const res = await fetch(
        `https://api.audius.co/v1/playlists/${encodeURIComponent(
          cleanId
        )}/tracks?app_name=NaijaPulseOS`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const j = (await res.json()) as {
          data?: Array<{
            id: string;
            title?: string;
            genre?: string;
            user?: { name?: string };
            artwork?: { "150x150"?: string; "480x480"?: string };
            permalink?: string;
          }>;
        };
        const tracks = (j.data ?? []).slice(0, 16).map((t) => ({
          id: `aud-${t.id}`,
          title: t.title ?? "Audius Track",
          artist: t.user?.name ?? "Creator",
          cover: t.artwork?.["150x150"] ?? t.artwork?.["480x480"] ?? "",
          previewUrl: `https://api.audius.co/v1/tracks/${t.id}/stream?app_name=NaijaPulseOS`,
          source: "Audius Open",
          genreTag: t.genre || "Playlist",
          link: `https://audius.co${t.permalink ?? ""}`,
        }));
        return NextResponse.json({ tracks });
      }
    }

    if (source.includes("Deezer")) {
      const cleanId = rawId.replace(/^dz-pl-/, "");
      const res = await fetch(
        `https://api.deezer.com/playlist/${encodeURIComponent(cleanId)}/tracks?limit=16`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const j = (await res.json()) as {
          data?: Array<{
            id: number;
            title?: string;
            preview?: string;
            link?: string;
            artist?: { name?: string };
            album?: { cover_medium?: string };
          }>;
        };
        const tracks = (j.data ?? []).map((t) => ({
          id: `dz-${t.id}`,
          title: t.title ?? "Deezer Track",
          artist: t.artist?.name ?? "Artist",
          cover: t.album?.cover_medium ?? "",
          previewUrl: t.preview ?? "",
          source: "Deezer",
          genreTag: "Playlist",
          link: t.link ?? "https://www.deezer.com",
        }));
        return NextResponse.json({ tracks });
      }
    }
  } catch {
    // fallback empty
  }

  return NextResponse.json({ tracks: [] });
}
