"use client";

import { useEffect, useRef, useState } from "react";

export interface CryptoTick {
  symbol: "BTC" | "ETH" | "SOL" | "BNB";
  priceUsd: number;
  openUsd: number;
  changePct: number;
  volume24hUsd: number;
  lastUpdate: number;
}

export interface SparkPoint {
  time: string;
  btc: number;
  sol: number;
  momentum: number;
}

const INITIAL_CRYPTOS: Record<CryptoTick["symbol"], CryptoTick> = {
  BTC: {
    symbol: "BTC",
    priceUsd: 97420,
    openUsd: 95800,
    changePct: 1.69,
    volume24hUsd: 2_840_000_000,
    lastUpdate: 0,
  },
  ETH: {
    symbol: "ETH",
    priceUsd: 3685,
    openUsd: 3610,
    changePct: 2.08,
    volume24hUsd: 1_410_000_000,
    lastUpdate: 0,
  },
  SOL: {
    symbol: "SOL",
    priceUsd: 218.4,
    openUsd: 211.0,
    changePct: 3.51,
    volume24hUsd: 920_000_000,
    lastUpdate: 0,
  },
  BNB: {
    symbol: "BNB",
    priceUsd: 694.2,
    openUsd: 685.5,
    changePct: 1.27,
    volume24hUsd: 480_000_000,
    lastUpdate: 0,
  },
};

export function useBinanceStream() {
  const [tickers, setTickers] =
    useState<Record<CryptoTick["symbol"], CryptoTick>>(INITIAL_CRYPTOS);
  const [status, setStatus] = useState<"CONNECTING" | "LIVE_WSS" | "FALLBACK">(
    "CONNECTING"
  );
  const [history, setHistory] = useState<SparkPoint[]>(() => {
    const base: SparkPoint[] = [];
    for (let i = 15; i >= 0; i--) {
      base.push({
        time: `-${i * 3}s`,
        btc: 97250 + Math.sin(i * 0.7) * 180,
        sol: 217.5 + Math.cos(i * 0.6) * 1.4,
        momentum: 62 + Math.round(Math.sin(i * 0.5) * 14 + i * 0.8),
      });
    }
    return base;
  });

  const latestRef = useRef(tickers);

  // Sync latestRef in effect (not during render)
  useEffect(() => {
    latestRef.current = tickers;
  }, [tickers]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let closed = false;
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;
    let sparkTimer: ReturnType<typeof setInterval> | null = null;

    const startFallback = () => {
      if (fallbackTimer) return;
      setStatus("FALLBACK");
      fallbackTimer = setInterval(() => {
        setTickers((prev) => {
          const next = { ...prev };
          (Object.keys(next) as CryptoTick["symbol"][]).forEach((sym) => {
            const jitter = (Math.random() - 0.49) * 0.0014;
            const p = Number((next[sym].priceUsd * (1 + jitter)).toFixed(sym === "BTC" ? 2 : 2));
            const chg = ((p - next[sym].openUsd) / next[sym].openUsd) * 100;
            next[sym] = {
              ...next[sym],
              priceUsd: p,
              changePct: Number(chg.toFixed(2)),
              lastUpdate: Date.now(),
            };
          });
          return next;
        });
      }, 2200);
    };

    try {
      ws = new WebSocket(
        "wss://stream.binance.com:9443/stream?streams=btcusdt@miniTicker/ethusdt@miniTicker/solusdt@miniTicker/bnbusdt@miniTicker"
      );

      const connectTimeout = setTimeout(() => {
        if (!closed && ws && ws.readyState !== WebSocket.OPEN) {
          startFallback();
        }
      }, 5000);

      ws.onopen = () => {
        clearTimeout(connectTimeout);
        if (closed) return;
        setStatus("LIVE_WSS");
        if (fallbackTimer) {
          clearInterval(fallbackTimer);
          fallbackTimer = null;
        }
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data) as {
            data?: {
              s?: string;
              c?: string;
              o?: string;
              q?: string;
            };
          };
          const d = msg.data;
          if (!d?.s || !d?.c || !d?.o) return;
          const map: Record<string, CryptoTick["symbol"]> = {
            BTCUSDT: "BTC",
            ETHUSDT: "ETH",
            SOLUSDT: "SOL",
            BNBUSDT: "BNB",
          };
          const sym = map[d.s];
          if (!sym) return;
          const priceUsd = parseFloat(d.c);
          const openUsd = parseFloat(d.o);
          const changePct = openUsd > 0 ? ((priceUsd - openUsd) / openUsd) * 100 : 0;
          const volume24hUsd = parseFloat(d.q ?? "0");

          setTickers((prev) => ({
            ...prev,
            [sym]: {
              symbol: sym,
              priceUsd,
              openUsd,
              changePct: Number(changePct.toFixed(2)),
              volume24hUsd,
              lastUpdate: Date.now(),
            },
          }));
        } catch {
          // ignore malformed tick
        }
      };

      ws.onerror = () => {
        startFallback();
      };

      ws.onclose = () => {
        if (!closed) startFallback();
      };
    } catch {
      startFallback();
    }

    sparkTimer = setInterval(() => {
      const cur = latestRef.current;
      const nowLabel = new Date().toLocaleTimeString("en-NG", {
        hour12: false,
        minute: "2-digit",
        second: "2-digit",
      });
      const avgAbsMove =
        (Math.abs(cur.BTC.changePct) +
          Math.abs(cur.SOL.changePct) +
          Math.abs(cur.ETH.changePct)) /
        3;
      const momentum = Math.min(
        99,
        Math.max(42, Math.round(58 + avgAbsMove * 8 + Math.random() * 6))
      );

      setHistory((prev) => [
        ...prev.slice(-22),
        {
          time: nowLabel,
          btc: Math.round(cur.BTC.priceUsd),
          sol: Number(cur.SOL.priceUsd.toFixed(2)),
          momentum,
        },
      ]);
    }, 1000);

    return () => {
      closed = true;
      if (ws) ws.close();
      if (fallbackTimer) clearInterval(fallbackTimer);
      if (sparkTimer) clearInterval(sparkTimer);
    };
  }, []);

  return { tickers, status, history };
}
