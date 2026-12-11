"use client";

/**
 * One pinned post with its receipt. The card owns its flip; flipping changes nothing else.
 * All copy comes from config (principle 3); colors from the PRD §2 theme tokens only.
 */
import { useState } from "react";
import { Sparkline } from "@/components/Sparkline";
import { Stamp } from "@/components/Stamp";
import { fill, type CardModel, type EvidenceCopy } from "@/components/evidence-model";
import { site } from "@/config/site";

const AVATAR = {
  highlighter: "bg-highlighter",
  improving: "bg-improving",
  manila: "bg-manila",
  "zone-3": "bg-zone-3",
  "zone-4": "bg-zone-4",
  paper: "bg-paper",
} as const;

const LINK = "inline-flex min-h-11 items-center font-mono text-sm font-bold underline underline-offset-2";

export function SignalCard({ card, copy, onFlipChange }: { card: CardModel; copy: EvidenceCopy; onFlipChange?: (id: string, flipped: boolean) => void }) {
  const [flipped, setFlipped] = useState(false);
  const { signal: s, config: c, variant } = card;
  const flipLabel = fill(copy.flipLabel, { label: c.label });
  // WCAG 2.5.3: the accessible name always contains the visible text, in both states.
  const flipName = flipped ? flipLabel.replace(copy.flip, copy.flipBack) : flipLabel;
  const labelId = `label-${s.id}`;
  const backId = `back-${s.id}`;
  const unread = card.unread;
  const stale = s.stale || unread;
  const src = s.source;

  const face = "[grid-area:1/1] min-w-0 motion-safe:transition-[opacity,transform,visibility] motion-safe:duration-300";
  const shown = "visible opacity-100";
  const hidden = "invisible opacity-0 motion-safe:scale-95";

  return (
    <article
      id={`card-${s.id}`}
      tabIndex={-1}
      aria-labelledby={labelId}
      data-status={s.status}
      data-stale={stale}
      style={{ rotate: `${card.tiltDeg}deg` }}
      className="relative flex h-full flex-col gap-3 pt-3 outline-offset-4"
    >
      <span aria-hidden="true" className="absolute -top-0 left-1/2 z-10 size-4 -translate-x-1/2 rounded-full border-2 border-ink bg-pin" />

      <div className="flex min-w-0 flex-col gap-2 border-2 border-ink bg-white p-3 shadow-[3px_3px_0_0_var(--color-ink)]">
        <div className="flex items-center gap-2">
          <span
            data-testid="avatar"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-sm ${AVATAR[c.post.avatar]}`}
          >
            {c.post.initials}
          </span>
          <div className="min-w-0">
            <p className="font-bold break-words">{c.post.name}</p>
            <p className="text-xs break-words">{fill(site.parodyLabel, { where: c.post.where })}</p>
          </div>
        </div>
        <p className="text-sm break-words">{c.post.text}</p>
      </div>

      <div className="grid min-w-0 flex-1">
        <div
          data-face="front"
          inert={flipped}
          className={`${face} flex min-w-0 flex-col gap-2 border-t-2 border-dashed border-ink p-3 ${
            stale ? "border-2 bg-zone-3" : "bg-paper"
          } ${flipped ? hidden : shown}`}
        >
          {stale && (
            <p className="flex items-start gap-1.5 border-b-2 border-dashed border-ink pb-1 font-mono text-xs font-bold">
              <span aria-hidden="true">{copy.staleGlyph}</span>
              <span>{unread ? copy.notReadYet : fill(copy.stale, { date: card.asOfLabel ?? "" })}</span>
            </p>
          )}
          <div className="flex items-start justify-between gap-2">
            <h4 id={labelId} className="min-w-0 font-display text-lg leading-tight uppercase break-words">
              {c.label}
            </h4>
            <Stamp status={s.status} unread={card.unread} size="sm" className="mt-1 shrink-0" />
          </div>

          {variant === "human" ? (
            <>
              <p className="font-mono text-xs font-bold">
                {fill(copy.humanReadRow, { label: site.humanReadLabel, date: card.readAtLabel ?? copy.notReadYet })}
              </p>
              {unread ? (
                <p className="font-mono text-xl leading-tight font-bold break-words">{copy.notReadYet}</p>
              ) : (
                <>
                  <p className="text-base font-semibold break-words">{s.display}</p>
                  <p className="text-sm break-words">{s.note}</p>
                </>
              )}
            </>
          ) : unread ? (
            <p className="font-mono text-xl leading-tight font-bold break-words">{copy.notReadYet}</p>
          ) : (
            <>
              {s.kind !== "scored" && <p className="font-mono text-xs font-bold">{card.weightLabel}</p>}
              <p className="font-mono text-3xl leading-none font-bold break-words">{s.display}</p>
              {card.countdown && <p className="font-mono text-sm font-bold">{card.countdown}</p>}
              <p className="text-sm break-words">{s.note}</p>
              {s.spark && <Sparkline values={s.spark} threshold={card.threshold} />}
            </>
          )}

          <p className="text-sm break-words">
            <span className="font-bold">{copy.bullIf}</span> {c.bullIf}
          </p>
          <p className="text-sm break-words">
            <span className="font-bold">{copy.bearIf}</span> {c.bearIf}
          </p>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 border-t-2 border-dashed border-ink pt-1">
            {src.kind === "human" ? (
              <>
                {src.url ? (
                  <a href={src.url} className={LINK}>
                    {copy.chartLink} {copy.linkGlyph}
                  </a>
                ) : (
                  <span className="inline-flex min-h-11 items-center font-mono text-sm">{src.name}</span>
                )}
                {card.expiresLabel && (
                  <span className="font-mono text-xs">{fill(copy.goodUntil, { date: card.expiresLabel })}</span>
                )}
              </>
            ) : (
              <>
                {src.url ? (
                  <a href={src.url} className={LINK}>
                    {fill(copy.sourceRow, { source: src.name })}
                  </a>
                ) : (
                  <span className="inline-flex min-h-11 items-center font-mono text-sm">{src.name}</span>
                )}
                <span className="font-mono text-xs">{card.asOfLabel ? fill(copy.asOf, { date: card.asOfLabel }) : copy.notReadYet}</span>
              </>
            )}
          </div>
        </div>

        <div
          id={backId}
          data-face="back"
          role="region"
          aria-labelledby={labelId}
          inert={!flipped}
          className={`${face} flex min-w-0 flex-col gap-2 border-2 border-ink bg-highlighter p-3 ${flipped ? shown : hidden}`}
        >
          <p className="font-display text-lg leading-tight uppercase break-words">
            {fill(copy.backHeading, { label: c.label, weight: card.weightLabel })}
          </p>
          <p className="text-sm break-words">
            <span className="font-bold">{copy.why}</span> {c.why}
          </p>
          <p className="text-sm break-words">
            <span className="font-bold">{copy.watchFor}</span> {c.watchFor}
          </p>
          <p className="mt-auto font-mono text-xs font-bold break-words">{fill(copy.backSource, { source: c.source.name })}</p>
        </div>
      </div>

      <button
        type="button"
        aria-expanded={flipped}
        aria-controls={backId}
        aria-label={flipName}
        onClick={() => {
          setFlipped(!flipped);
          onFlipChange?.(s.id, !flipped);
        }}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 self-stretch bg-ink px-3 font-display text-sm tracking-wide text-highlighter uppercase"
      >
        <span aria-hidden="true">{copy.flipGlyph}</span>
        <span aria-hidden="true">{flipped ? copy.flipBack : copy.flip}</span>
      </button>
    </article>
  );
}
