/** Caution tape: only while a Tier-1 event is inside the engine's window from the board clock. Never animated. */
import { scoring } from "@/config/scoring";
import { site } from "@/config/site";
import { isWithinEventWindow } from "@/lib/calendar";
import { tapeEvents, tapeText } from "@/lib/hero";
import type { BoardEvent } from "@/lib/schema";

export function CautionTape({ events, asOf }: { events: readonly BoardEvent[]; asOf: string }) {
  const text = tapeText(
    tapeEvents(events, asOf, (at, now) => isWithinEventWindow(at, now, scoring.eventWindowHours)),
    site,
  );
  if (!text) return null;
  return (
    <div className="overflow-x-clip py-3">
      <div className="relative -mx-4 w-[calc(100%+2rem)] -rotate-[1.2deg] sm:-mx-6 sm:w-[calc(100%+3rem)]">
        <div
          aria-hidden="true"
          className="h-4 bg-[repeating-linear-gradient(135deg,var(--color-highlighter)_0_14px,var(--color-ink)_14px_28px)]"
        />
        <p
          role="note"
          className="bg-ink px-4 py-2 text-center font-display text-lg uppercase leading-snug tracking-wide text-highlighter md:text-xl"
        >
          {text}
        </p>
        <div
          aria-hidden="true"
          className="h-4 bg-[repeating-linear-gradient(135deg,var(--color-highlighter)_0_14px,var(--color-ink)_14px_28px)]"
        />
      </div>
    </div>
  );
}
