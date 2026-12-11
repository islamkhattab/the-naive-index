"use client";

/**
 * Evidence slot (spec 003, order toggle from spec 006): legend, signal cards in weight order (default)
 * or grouped by trend, mobile "Show all". One keyed grid in both modes, so a flipped card and the
 * "Show all" state survive a switch (spec 006 research R1).
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SignalCard } from "@/components/SignalCard";
import { StampLegend } from "@/components/StampLegend";
import { ORDER_MODES, allStale, fill, groupSignals, orderByWeight, type CardModel, type OrderMode } from "@/components/evidence-model";
import { signals as configs } from "@/config/signals.config";
import { site } from "@/config/site";
import type { Latest } from "@/lib/schema";

const copy = site.evidence;
const ledger = site.ledger;

const noopSubscribe = () => () => {};
/** false in the server HTML and during hydration, true afterwards: the toggle is disabled until React is live. */
const useHydrated = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

const TOGGLE_BASE =
  "min-h-11 min-w-11 px-4 font-display text-lg tracking-wide uppercase disabled:cursor-default disabled:opacity-60";

export function Evidence({ board }: { board: Latest }) {
  const [expanded, setExpanded] = useState(false);
  /** Ids of cards the user flipped: reported up only so a flipped card stays visible when collapsed. Not persisted. */
  const [flippedIds, setFlippedIds] = useState<ReadonlySet<string>>(new Set());
  const [mode, setMode] = useState<OrderMode>("weight");
  const ready = useHydrated();
  const focusPending = useRef(false);
  const ctx = { copy, boardAsOf: board.asOf };
  const groups = mode === "trend" ? groupSignals(board.signals, configs, ctx) : [];
  const flat: CardModel[] = mode === "trend" ? groups.flatMap((g) => g.cards) : orderByWeight(board.signals, configs, ctx);
  const total = board.signals.length;
  /** Collapsed on phones: weight mode keeps the heaviest cards, trend mode the first ones in display order (s10). */
  const hiddenWhenCollapsed = (card: CardModel): boolean => !flippedIds.has(card.signal.id) && collapsedHidden(card, flat, mode);

  useEffect(() => {
    if (expanded && focusPending.current) {
      focusPending.current = false;
      document.getElementById(`card-${firstHiddenId(flat, mode, flippedIds)}`)?.focus();
    }
  });

  const cardEl = (card: CardModel): ReactNode => (
    <div key={card.signal.id} className={!expanded && hiddenWhenCollapsed(card) ? "max-sm:hidden" : undefined}>
      <SignalCard
        card={card}
        copy={copy}
        onFlipChange={(id, f) =>
          setFlippedIds((prev) => {
            const next = new Set(prev);
            if (f) next.add(id);
            else next.delete(id);
            return next;
          })
        }
      />
    </div>
  );
  const items: ReactNode[] =
    mode === "trend"
      ? groups.flatMap((g) => [
          <h3
            key={`h-${g.status}${g.unread ? "-unread" : ""}`}
            className={`col-span-full self-start justify-self-start border-2 border-ink bg-paper px-3 py-1 font-display text-xl tracking-wide uppercase${
              !expanded && g.cards.every(hiddenWhenCollapsed) ? " max-sm:hidden" : ""
            }`}
          >
            {g.heading}
          </h3>,
          ...g.cards.map(cardEl),
        ])
      : flat.map(cardEl);
  const toggle = (value: OrderMode, label: string) => {
    const pressed = mode === value;
    return (
      <button
        type="button"
        data-testid={`order-${value}`}
        aria-pressed={pressed}
        aria-controls="evidence-groups"
        disabled={!ready}
        onClick={() => setMode(value)}
        className={`${TOGGLE_BASE} ${pressed ? "bg-ink text-paper" : "bg-paper text-ink"}`}
      >
        {pressed && (
          <span aria-hidden="true" className="mr-1.5">
            {ledger.pressedGlyph}
          </span>
        )}
        {label}
      </button>
    );
  };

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
      <div
        data-testid="order-toggle"
        role="group"
        aria-label={ledger.orderLabel}
        className="inline-flex self-start border-2 border-ink"
      >
        {ORDER_MODES.map((m) => toggle(m, m === "weight" ? ledger.byWeight : ledger.byTrend))}
      </div>
      {mode === "weight" && <h3 className="sr-only">{ledger.byWeight}</h3>}
      <div
        id="evidence-groups"
        data-order={mode}
        className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-x-6 gap-y-8"
      >
        {items}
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

function collapsedHidden(card: CardModel, flat: readonly CardModel[], mode: OrderMode): boolean {
  return mode === "trend" ? flat.indexOf(card) >= copy.mobileInitial : card.weightRank >= copy.mobileInitial;
}

function firstHiddenId(all: readonly CardModel[], mode: OrderMode, flipped: ReadonlySet<string>): string | undefined {
  return (all.find((c) => !flipped.has(c.signal.id) && collapsedHidden(c, all, mode)) ?? all[0])?.signal.id;
}
