import { NextResponse } from "next/server";
import { buildPulseSnapshot } from "@/lib/live-feeds";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = await buildPulseSnapshot();
  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
