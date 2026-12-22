"use client";

import { toPng } from "html-to-image";
import { Check, Share2 } from "lucide-react";
import { RefObject, useState } from "react";

export function ReceiptShareButton({
  targetRef,
  fileName,
}: {
  targetRef: RefObject<HTMLDivElement | null>;
  fileName: string;
}) {
  const [done, setDone] = useState(false);

  const handleExport = async () => {
    if (!targetRef.current) return;
    try {
      const dataUrl = await toPng(targetRef.current, {
        cacheBust: true,
        backgroundColor: "#05070d",
        pixelRatio: 2,
      });
      const link = document.createElement("a");
      link.download = `${fileName}-naijapulse.png`;
      link.href = dataUrl;
      link.click();
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      // ignore export error
    }
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      title="Download dark-mode receipt PNG for WhatsApp Status / X"
      className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] text-slate-300 transition hover:border-emerald-400/60 hover:text-emerald-300"
    >
      {done ? (
        <>
          <Check className="h-3 w-3 text-emerald-400" />
          SAVED
        </>
      ) : (
        <>
          <Share2 className="h-3 w-3" />
          RECEIPT
        </>
      )}
    </button>
  );
}
