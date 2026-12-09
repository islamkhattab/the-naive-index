/**
 * What each stamp means, with `verdict.counts`. Those count scored signals only (no event tiles), so they
 * can be lower than the group headings. Neutral is omitted: it is not part of the verdict line.
 */
import { Stamp, STATUS_ORDER } from "@/components/Stamp";
import { site } from "@/config/site";
import type { Counts } from "@/lib/schema";

export function StampLegend({ counts }: { counts: Counts }) {
  return (
    <div
      data-testid="stamp-legend"
      className="flex flex-wrap items-center gap-x-5 gap-y-3 self-start border-2 border-ink bg-paper px-4 py-3"
    >
      {STATUS_ORDER.filter((s) => s !== "neutral").map((status) => (
        <span key={status} className="inline-flex items-center gap-2">
          <Stamp status={status} size="sm" />
          <span className="font-mono text-lg font-bold">{counts[status]}</span>
        </span>
      ))}
      <span className="font-marker text-base">{site.evidence.legendSuffix}</span>
    </div>
  );
}
