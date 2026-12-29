/**
 * Multi-Source Truth Comparison & Consensus Engine
 *
 * Compares candidate values across independent Nigerian & global truth sources
 * (Official FX, CoinGecko USDT/NGN P2P, NBS/WFP baselines, Daily Social Scans,
 * and Crowdsourced Reports) BEFORE updating platform displays.
 */

export interface TruthCandidate {
  source: string;
  value: number;
  weight?: number; // 1.0 = standard, 1.5 = official/institutional, 0.8 = social
  timestamp?: string;
}

export type ConsensusStatus = "VERIFIED_CONSENSUS" | "CORROBORATED" | "SINGLE_SOURCE_WATCH";

export interface TruthConsensusResult {
  finalValue: number;
  minAccepted: number;
  maxAccepted: number;
  confidencePct: number;
  status: ConsensusStatus;
  acceptedSources: Array<{ name: string; priceNgn: number }>;
  rejectedOutliers: Array<{ name: string; priceNgn: number; reason: string }>;
  spreadPct: number;
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Compares multiple independent price candidates:
 * 1. Computes median baseline.
 * 2. Rejects extreme outliers (>38% deviation from median when >= 3 sources exist).
 * 3. Computes weighted consensus price & confidence score (0-100%).
 */
export function comparePriceConsensus(candidates: TruthCandidate[]): TruthConsensusResult {
  const valid = candidates.filter((c) => Number.isFinite(c.value) && c.value > 0);
  if (valid.length === 0) {
    return {
      finalValue: 0,
      minAccepted: 0,
      maxAccepted: 0,
      confidencePct: 0,
      status: "SINGLE_SOURCE_WATCH",
      acceptedSources: [],
      rejectedOutliers: [],
      spreadPct: 0,
    };
  }

  const med = median(valid.map((c) => c.value));
  const accepted: TruthCandidate[] = [];
  const rejectedOutliers: Array<{ name: string; priceNgn: number; reason: string }> = [];

  for (const c of valid) {
    const dev = med > 0 ? Math.abs(c.value - med) / med : 0;
    if (valid.length >= 3 && dev > 0.38) {
      rejectedOutliers.push({
        name: c.source,
        priceNgn: Math.round(c.value),
        reason: `${Math.round(dev * 100)}% off median`,
      });
    } else {
      accepted.push(c);
    }
  }

  const pool = accepted.length > 0 ? accepted : valid;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const p of pool) {
    const w = p.weight ?? 1.0;
    weightedSum += p.value * w;
    totalWeight += w;
  }

  const finalValue = Math.round((weightedSum / (totalWeight || 1)) / 5) * 5;
  const vals = pool.map((p) => p.value);
  const minAccepted = Math.round(Math.min(...vals) / 5) * 5;
  const maxAccepted = Math.round(Math.max(...vals) / 5) * 5;
  const spreadPct = finalValue > 0 ? Math.round(((maxAccepted - minAccepted) / finalValue) * 100) : 0;

  // Confidence rises with independent source count and tight spread
  const sourceBonus = Math.min(40, pool.length * 12);
  const spreadPenalty = Math.min(25, Math.round(spreadPct * 0.6));
  const confidencePct = Math.max(45, Math.min(99, 58 + sourceBonus - spreadPenalty));

  const status: ConsensusStatus =
    pool.length >= 3 && spreadPct <= 25
      ? "VERIFIED_CONSENSUS"
      : pool.length >= 2
      ? "CORROBORATED"
      : "SINGLE_SOURCE_WATCH";

  return {
    finalValue,
    minAccepted,
    maxAccepted,
    confidencePct,
    status,
    acceptedSources: pool.map((p) => ({ name: p.source, priceNgn: Math.round(p.value) })),
    rejectedOutliers,
    spreadPct,
  };
}

/**
 * Fetches live parallel FX truth (CoinGecko USDT/NGN) to cross-check official USD/NGN.
 */
export async function fetchParallelUsdtNgn(): Promise<number | null> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=ngn",
      { signal: AbortSignal.timeout(3500), next: { revalidate: 180 } }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { tether?: { ngn?: number } };
    const rate = json?.tether?.ngn;
    return rate && rate > 500 && rate < 5000 ? rate : null;
  } catch {
    return null;
  }
}
