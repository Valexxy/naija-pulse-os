import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "NAIJA PULSE OS",
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    env: {
      customJwtSecret: Boolean(process.env.NAIJA_PULSE_JWT_SECRET),
      databaseConfigured: Boolean(process.env.DATABASE_URL),
      redisConfigured: Boolean(process.env.REDIS_URL),
    },
  });
}
