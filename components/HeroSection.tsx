/** Hero slot (I0 placeholder). Owned by 002 (s2-hero): header, intro, gauge, mascot, verdict, caution tape. */
import { site } from "@/config/site";
import { zones } from "@/config/zones";
import type { Latest } from "@/lib/schema";

export function HeroSection({ board }: { board: Latest }) {
  const zone = zones.find((z) => z.id === board.zone);
  const { counts } = board.verdict;
  return (
    <header className="flex flex-col gap-6">
      <div className="bg-paper p-6 shadow-[4px_4px_0_var(--color-ink)]">
        <h1 className="font-display text-5xl leading-none tracking-tight sm:text-7xl">{site.name}</h1>
        <p className="mt-3 max-w-prose">{site.tagline}</p>
        <p className="mt-3 max-w-prose text-sm">{site.intro}</p>
      </div>
      <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
        <section aria-labelledby="meter-title" className="bg-paper p-6">
          <h2 id="meter-title" className="font-display text-xl">
            {site.meterName}
          </h2>
          <p
            role="img"
            aria-label={site.gauge.label.replace("{index}", String(board.index)).replace("{zone}", zone?.name ?? "")}
            className="font-display text-8xl leading-none"
          >
            {board.index}
          </p>
          <p className="font-marker text-2xl">{zone?.name}</p>
          <p className="mt-2">{zone?.playbook}</p>
        </section>
        <section aria-labelledby="verdict-title" className="-rotate-1 bg-highlighter p-6">
          <h2 id="verdict-title" className="font-display text-xl">
            Next quarter
          </h2>
          <p className="mt-2 text-lg font-semibold">{board.verdict.label}</p>
          <p className="mt-2 text-sm">
            {counts.bullish} bullish, {counts.improving} improving, {counts.pending} pending, {counts.bearish} bearish
          </p>
          <p className="mt-2 text-sm">{board.verdict.reason}</p>
        </section>
      </div>
    </header>
  );
}
