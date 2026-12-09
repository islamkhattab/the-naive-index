/** Hand-drawn SVG sparkline with the dashed "bullish" threshold (research R8). Decorative: the receipt text says it all. */
const W = 100;
const H = 28;
const PAD = 3;

export function Sparkline({ values, threshold }: { values: readonly number[]; threshold: number | null }) {
  if (values.length < 2) return null;
  const domain = threshold === null ? [...values] : [...values, threshold];
  const lo = Math.min(...domain);
  const hi = Math.max(...domain);
  const span = hi - lo || 1;
  const y = (v: number) => PAD + (H - PAD * 2) * (1 - (v - lo) / span);
  const x = (i: number) => PAD + ((W - PAD * 2) * i) / (values.length - 1);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = values.length - 1;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-8 w-full text-ink"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      data-testid="sparkline"
    >
      {threshold !== null && (
        <line
          x1={0}
          x2={W}
          y1={y(threshold)}
          y2={y(threshold)}
          stroke="currentColor"
          strokeWidth={1}
          strokeDasharray="3 2"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={x(last)} cy={y(values[last])} r={2} fill="currentColor" />
    </svg>
  );
}
