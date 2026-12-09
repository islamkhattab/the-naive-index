"use client";
/** "UPDATED 2:00 PM ET · NEXT DROP 4:00 PM". Shows SOON once the browser clock passes nextRefresh (research R2). */
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { chipText } from "@/lib/hero";

export function RefreshChip({ asOf, nextRefresh }: { asOf: string; nextRefresh: string }) {
  // The first render uses the board's own clock so it matches the static HTML.
  const [text, setText] = useState(() => chipText(asOf, nextRefresh, new Date(asOf), site));
  useEffect(() => {
    const tick = () => setText(chipText(asOf, nextRefresh, new Date(), site));
    const first = setTimeout(tick, 0);
    const every = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [asOf, nextRefresh]);
  return (
    <p className="inline-block min-w-[18rem] max-w-full bg-ink px-3 py-1.5 font-mono text-sm text-paper">{text}</p>
  );
}
