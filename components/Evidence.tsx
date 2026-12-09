"use client";

/** Evidence slot (spec 003): legend, status groups of signal cards, mobile "Show all". */
import { useEffect, useRef, useState } from "react";
import { SignalCard } from "@/components/SignalCard";
import { StampLegend } from "@/components/StampLegend";
import { allStale, fill, groupSignals } from "@/components/evidence-model";
import { signals as configs } from "@/config/signals.config";
import { site } from "@/config/site";
import type { Latest } from "@/lib/schema";

const copy = site.evidence;

export function Evidence({ board }: { board: Latest }) {
  const [expanded, setExpanded] = useState(false);
  const focusPending = useRef(false);
  const groups = groupSignals(board.signals, configs, { copy, boardAsOf: board.asOf });
  const total = board.signals.length;

  useEffect(() => {
    if (expanded && focusPending.current) {
      focusPending.current = false;
      document.getElementById(`card-${firstHiddenId(groups)}`)?.focus();
    }
  });

  return (
    <section id="evidence" aria-labelledby="evidence-title" className="flex flex-col gap-5">
      <h2 id="evidence-title" className="self-start bg-ink px-4 py-2 font-marker text-3xl text-paper">
        {copy.heading}
      </h2>
      <StampLegend counts={board.verdict.counts} />
      {allStale(board.signals) && (
        <p data-testid="all-stale" className="self-start border-2 border-dashed border-ink bg-zone-3 px-3 py-2 font-mono text-sm font-bold">
          {copy.staleGlyph} {copy.allStale}
        </p>
      )}
      <div id="evidence-groups" className="flex flex-col gap-8">
        {groups.map((g) => (
          <section key={g.status} data-status={g.status} className="flex flex-col gap-4">
            <h3 className="self-start border-2 border-ink bg-paper px-3 py-1 font-display text-xl tracking-wide uppercase">
              {g.heading}
            </h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-x-6 gap-y-8">
              {g.cards.map((card) => (
                <li
                  key={card.signal.id}
                  className={!expanded && card.globalIndex >= copy.mobileInitial ? "max-sm:hidden" : undefined}
                >
                  <SignalCard card={card} copy={copy} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {total > copy.mobileInitial && (
        <button
          type="button"
          data-testid="show-all"
          aria-expanded={expanded}
          aria-controls="evidence-groups"
          onClick={() => {
            focusPending.current = !expanded;
            setExpanded((e) => !e);
          }}
          className="min-h-11 self-stretch border-2 border-ink bg-ink px-4 font-display text-lg tracking-wide text-paper uppercase sm:hidden"
        >
          {expanded ? copy.showFewer : fill(copy.showAll, { n: total })}
        </button>
      )}
      <p role="status" data-testid="show-all-status" className="sr-only">
        {expanded ? fill(copy.showingAll, { n: total }) : ""}
      </p>
    </section>
  );
}

function firstHiddenId(groups: ReturnType<typeof groupSignals>): string | undefined {
  const all = groups.flatMap((g) => g.cards);
  return (all.find((c) => c.globalIndex >= copy.mobileInitial) ?? all[0])?.signal.id;
}
