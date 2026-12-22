import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const raw = (new URL(req.url).searchParams.get("url") ?? "").trim();
  if (!raw) {
    return NextResponse.json({ error: "Provide a domain or URL" }, { status: 400 });
  }

  const domain = raw.replace(/^https?:\/\//i, "").split("/")[0].split(":")[0].toLowerCase();
  if (!domain.includes(".")) {
    return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
  }

  const [crtRes, rdapRes] = await Promise.allSettled([
    fetch(`https://crt.sh/?q=${encodeURIComponent(domain)}&output=json`, {
      signal: AbortSignal.timeout(5000),
    }),
    fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      signal: AbortSignal.timeout(5000),
    }),
  ]);

  let certCount = 0;
  let earliestCert = "";
  if (crtRes.status === "fulfilled" && crtRes.value.ok) {
    try {
      const arr = (await crtRes.value.json()) as Array<{ not_before?: string }>;
      certCount = arr.length;
      if (arr.length > 0) {
        const dates = arr
          .map((c) => c.not_before ?? "")
          .filter(Boolean)
          .sort();
        earliestCert = (dates[0] ?? "").slice(0, 10);
      }
    } catch {}
  }

  let registrar = "Unknown";
  if (rdapRes.status === "fulfilled" && rdapRes.value.ok) {
    try {
      const rj = (await rdapRes.value.json()) as {
        entities?: Array<{ vcardArray?: [string, Array<[string, unknown, string, string]>] }>;
      };
      const fn = rj.entities?.[0]?.vcardArray?.[1]?.find((v) => v[0] === "fn")?.[3];
      if (fn) registrar = fn;
    } catch {}
  }

  return NextResponse.json({
    domain,
    certCount,
    earliestCert: earliestCert || "Not found",
    registrar,
    riskHint:
      certCount === 0
        ? "NO SSL HISTORY FOUND — BE CAREFUL"
        : certCount <= 2
          ? "VERY NEW / LOW SSL HISTORY — VERIFY CAREFULLY"
          : "ESTABLISHED SSL HISTORY",
  });
}
