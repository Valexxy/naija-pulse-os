import { NextRequest, NextResponse } from "next/server";
import { addChatMessage, getRecentChat } from "@/lib/chat-store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ messages: getRecentChat() });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      handle?: string;
      hood?: string;
      text?: string;
      tag?: "GIST" | "TRAFFIC" | "HUSTLE" | "NEPA/SOLAR" | "WAVE";
    };
    const text = (body.text ?? "").trim().slice(0, 240);
    if (!text) {
      return NextResponse.json({ error: "Empty message" }, { status: 400 });
    }
    const handle = (body.handle ?? "@anon_ng").trim().slice(0, 24) || "@anon_ng";
    const hood = (body.hood ?? "Nigeria").trim().slice(0, 36) || "Nigeria";
    const tag = body.tag ?? "GIST";

    const saved = addChatMessage({ handle, hood, text, tag });
    return NextResponse.json({ message: saved });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
