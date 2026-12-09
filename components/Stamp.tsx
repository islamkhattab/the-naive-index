/**
 * Minimal status stamp (I0). Owned by 003 (s3-evidence), which replaces the look.
 * The word is always printed: color never carries meaning alone (principle 8).
 */
import type { Status } from "@/lib/schema";

const STYLE: Record<Status, string> = {
  bullish: "bg-bull text-white",
  improving: "bg-improving text-ink",
  pending: "bg-pending text-ink",
  bearish: "bg-bear text-ink",
  neutral: "bg-zone-3 text-ink border-dashed",
};

export function Stamp({ status }: { status: Status }) {
  return (
    <span
      className={`inline-block border-2 border-ink px-2 py-0.5 font-display text-sm tracking-wide uppercase ${STYLE[status]}`}
    >
      {status}
    </span>
  );
}
