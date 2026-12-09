/**
 * The mascot polaroid ("me, today") and the yellow verdict sticky.
 * One DOM structure: below md it is a single yellow card with an 84px avatar; from md the wrapper
 * dissolves (display: contents) and the figure and sticky become separate hero-row cells.
 */
import { Mascot } from "@/components/Mascot";
import { Stamp } from "@/components/Stamp";
import { site } from "@/config/site";
import { verdictHeading } from "@/lib/hero";
import type { Latest, Status } from "@/lib/schema";

const ORDER: Status[] = ["bullish", "improving", "pending", "bearish", "neutral"];

export function Verdict({ board }: { board: Latest }) {
  const { counts } = board.verdict;
  return (
    <div className="flex items-start gap-3 bg-highlighter p-3 shadow-[3px_3px_0_var(--color-ink)] md:contents">
      <figure
        data-pose={board.zone}
        className="w-[84px] shrink-0 md:w-full md:max-w-[220px] md:justify-self-center md:rotate-2 md:bg-white md:p-3 md:pb-2 md:shadow-[4px_4px_0_var(--color-ink)]"
      >
        <div className="overflow-hidden rounded-full border-2 border-ink md:rounded-none md:border-0">
          <Mascot zone={board.zone} fluid />
        </div>
        <figcaption className="sr-only text-center font-marker text-lg md:not-sr-only md:mt-1">
          {site.mascotCaption}
        </figcaption>
      </figure>
      <section
        aria-labelledby="verdict-title"
        className="min-w-0 flex-1 md:-rotate-1 md:bg-highlighter md:p-4 md:shadow-[4px_4px_0_var(--color-ink)]"
      >
        <h2 id="verdict-title" className="font-display text-base uppercase tracking-wide md:text-lg">
          {verdictHeading(board.verdict.quarter, board.asOf, site)}
        </h2>
        <p className="mt-1 break-words font-marker text-xl leading-tight">{board.verdict.label}</p>
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
          {ORDER.filter((s) => s !== "neutral" || counts.neutral > 0).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <Stamp status={s} size="sm" />
              <span className="font-display text-lg">{counts[s]}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 break-words text-sm leading-snug">{board.verdict.reason}</p>
      </section>
    </div>
  );
}
