/**
 * "The whole checklist" (spec 006): every scored signal and the context tile on one paper receipt,
 * then "The math at a glance". Server component; every word comes from config (principle 3),
 * every colour from the PRD §2 tokens. Red is the pin dot only.
 */
import { Stamp } from "@/components/Stamp";
import { checklistModel, type ChecklistRow } from "@/components/checklist-model";
import { fill } from "@/components/evidence-model";
import { signals as configs } from "@/config/signals.config";
import { scoring } from "@/config/scoring";
import { site } from "@/config/site";
import type { Latest } from "@/lib/schema";

const copy = site.ledger;
const evidence = site.evidence;

const CELL = "min-w-0 break-words";
const LINK = "inline-flex min-h-11 items-center font-mono text-sm font-bold underline underline-offset-2";

function Row({ row }: { row: ChecklistRow }) {
  return (
    <li
      data-testid="checklist-row"
      data-id={row.id}
      data-stale={row.stale}
      data-unread={row.unread}
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 border-b-2 border-dashed border-ink px-3 py-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_auto_auto_minmax(0,1.5fr)_auto] sm:items-center sm:gap-x-4 ${
        row.stale ? "bg-zone-3" : ""
      }`}
    >
      <p data-cell="label" className={`${CELL} font-display text-lg leading-tight uppercase max-sm:col-start-1 max-sm:row-start-1`}>
        {row.label}
      </p>
      <p data-cell="summary" className={`${CELL} text-sm max-sm:col-start-1 max-sm:row-start-2`}>
        {row.summary}
      </p>
      <p data-cell="weight" className={`${CELL} font-mono text-sm font-bold max-sm:col-start-2 max-sm:row-start-3 max-sm:text-right`}>
        <span className="sr-only">{copy.columns.weight}: </span>
        {row.weightLabel}
      </p>
      <p data-cell="score" className={`${CELL} font-mono text-sm font-bold max-sm:col-start-2 max-sm:row-start-2 max-sm:text-right`}>
        <span className="sr-only">{copy.columns.score}: </span>
        {row.scored ? (
          row.scoreLabel
        ) : (
          <>
            <span aria-hidden="true">{row.scoreLabel}</span>
            <span className="sr-only">{row.scoreSrLabel}</span>
          </>
        )}
      </p>
      <div data-cell="value" className={`${CELL} flex flex-col font-mono text-sm max-sm:col-start-1 max-sm:row-start-3`}>
        <span className="font-bold">
          <span className="sr-only">{copy.columns.reading}: </span>
          {row.valueLabel}
        </span>
        {row.asOfLabel && <span>{row.asOfLabel}</span>}
        {row.stale && (
          <span data-cell="stale" className="font-bold">
            <span aria-hidden="true">{evidence.staleGlyph} </span>
            {copy.stale}
          </span>
        )}
        {row.sourceUrl && (
          <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
            {fill(evidence.sourceRow, { source: row.sourceName })}
          </a>
        )}
      </div>
      <div data-cell="stamp" className="justify-self-end max-sm:col-start-2 max-sm:row-start-1 sm:justify-self-start">
        <span className="sr-only">{copy.columns.stamp}: </span>
        <Stamp status={row.status} unread={row.unread} size="sm" />
      </div>
    </li>
  );
}

export function Checklist({ board }: { board: Latest }) {
  const model = checklistModel(board, configs, { copy, evidenceCopy: evidence, staleTradingDays: scoring.staleTradingDays });
  return (
    <section id="checklist" aria-labelledby="checklist-title" className="flex flex-col gap-5">
      <h2 id="checklist-title" className="self-start bg-ink px-4 py-2 font-marker text-3xl text-paper">
        {copy.heading}
      </h2>
      <div className="relative max-w-3xl -rotate-[0.4deg] bg-paper pt-5 shadow-[4px_4px_0_var(--color-ink)]">
        <span aria-hidden="true" className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rounded-full border-2 border-ink bg-pin" />
        <div
          aria-hidden="true"
          className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_auto_auto_minmax(0,1.5fr)_auto] gap-x-4 border-y-2 border-ink px-3 py-1 font-display text-sm uppercase max-sm:hidden"
        >
          <span>{copy.columns.signal}</span>
          <span />
          <span>{copy.columns.weight}</span>
          <span>{copy.columns.score}</span>
          <span>{copy.columns.reading}</span>
          <span>{copy.columns.stamp}</span>
        </div>
        <ol>
          {model.rows.map((row) => (
            <Row key={row.id} row={row} />
          ))}
        </ol>
        <p data-testid="checklist-sum" className="border-t-2 border-ink px-3 py-2 font-mono text-sm break-words">
          {model.sumLine}
        </p>
        <div data-testid="checklist-total" className="flex flex-col gap-1 border-t-4 border-double border-ink px-3 py-3">
          <p className="flex justify-between gap-3 font-display text-xl uppercase">
            <span>{copy.totalLabel}</span>
            <span>{model.totalLabel}</span>
          </p>
          {model.showNeverReadNote && (
            <p data-testid="never-read-note" className="font-mono text-sm">
              {copy.neverReadNote}
            </p>
          )}
        </div>
      </div>
      <div className="max-w-3xl rotate-[0.3deg] bg-paper p-4 shadow-[4px_4px_0_var(--color-ink)]">
        <h3 id="math-title" tabIndex={-1} className="scroll-mt-16 font-marker text-2xl outline-offset-4">
          {copy.mathHeading}
        </h3>
        <ol data-testid="math-lines" className="mt-2 list-decimal pl-6 leading-7 marker:font-display">
          {model.mathLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}
