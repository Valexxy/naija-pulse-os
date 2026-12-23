import { NextRequest, NextResponse } from "next/server";
import { addChatMessage, getRecentChat, reactToChatMessage } from "@/lib/chat-store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const room = new URL(req.url).searchParams.get("room") || "nigeria";
  return NextResponse.json({ room, messages: getRecentChat(room) });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "react" | "send";
      messageId?: string;
      emoji?: string;
      room?: string;
      handle?: string;
      hood?: string;
      state?: string;
      batteryPct?: number;
      text?: string;
      tag?: "GIST" | "TRAFFIC" | "HUSTLE" | "NEPA/SOLAR" | "WAVE";
    };

    if (body.action === "react" && body.messageId && body.emoji) {
      const updated = reactToChatMessage(body.messageId, body.emoji.slice(0, 4));
      if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
      return NextResponse.json({ message: updated });
    }

    const text = (body.text ?? "").trim().slice(0, 240);
    if (!text) {
      return NextResponse.json({ error: "Empty message" }, { status: 400 });
    }
    const handle = (body.handle ?? "@anon_ng").trim().slice(0, 24) || "@anon_ng";
    const hood = (body.hood ?? "Nigeria").trim().slice(0, 36) || "Nigeria";
    const tag = body.tag ?? "GIST";

    const saved = addChatMessage({
      room: body.room || "nigeria",
      handle,
      hood,
      state: body.state,
      batteryPct: typeof body.batteryPct === "number" ? body.batteryPct : undefined,
      text,
      tag,
    });
    return NextResponse.json({ message: saved });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
