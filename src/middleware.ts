import { NextRequest, NextResponse } from "next/server";

const ATTACK_SIG_RE = /(\.\.\/|\.\.\\|<script|%3cscript|union\s+select|sleep\(|benchmark\()/i;

export function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const fullTarget = `${url.pathname}${url.search}`;

  if (url.pathname.startsWith("/api/") && ATTACK_SIG_RE.test(fullTarget)) {
    return NextResponse.json(
      { ok: false, error: "Blocked by Naija Pulse Security Shield" },
      { status: 403 }
    );
  }

  const res = NextResponse.next();
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-XSS-Protection", "1; mode=block");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
