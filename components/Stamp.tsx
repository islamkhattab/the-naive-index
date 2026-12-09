/**
 * The status stamp, shared by the evidence cards, the legend and (later) the verdict and share cards.
 * The word is always printed: color never carries meaning alone (principle 8).
 * Neutral is a dashed zone-3 stamp, never an opacity change.
 */
import { site } from "@/config/site";
import { STATUS_ORDER } from "@/components/evidence-model";
import type { Status } from "@/lib/schema";

export { STATUS_ORDER };

const COLOR: Record<Status, string> = {
  bullish: "bg-bull text-white border-2 border-solid border-ink",
  improving: "bg-improving text-ink border-2 border-solid border-ink",
  pending: "bg-pending text-ink border-2 border-solid border-ink",
  bearish: "bg-bear text-ink border-2 border-solid border-ink",
  neutral: "bg-zone-3 text-ink border-2 border-dashed border-ink",
};

const SIZE = {
  sm: "px-1.5 py-0.5 text-xs",
  md: "px-2 py-0.5 text-sm",
  lg: "px-3 py-1 text-xl",
} as const;

export function Stamp({
  status,
  size = "md",
  className = "",
}: {
  status: Status;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  return (
    <span
      data-stamp={status}
      className={`inline-block -rotate-6 font-display leading-tight tracking-wider whitespace-nowrap ${COLOR[status]} ${SIZE[size]} ${className}`}
    >
      {site.evidence.statusWord[status]}
    </span>
  );
}
