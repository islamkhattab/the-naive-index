/**
 * The Patience-o-Meter dial: Satori-safe SVG (contracts/svg-art.md). Server-safe, no hooks.
 * There is no text inside the SVG: BEAR/BULL and the big number are HTML siblings.
 * Arcs come from the zone boundaries in config/zones.ts; colors from config/tokens.ts.
 */
import { colors } from "@/config/tokens";
import { zones } from "@/config/zones";
import { needleAngle } from "@/lib/hero";
import type { CSSProperties } from "react";

export type GaugeProps = {
  index: number;
  label: string;
  width?: number;
  height?: number;
  /** Page only: enables the load sweep (Gauge.module.css). Leave unset for Satori renders. */
  needleClassName?: string;
};

const CX = 150;
const CY = 150;
const R = 112;

/** A point on the dial: 0 = far left (BEAR), 180 = far right (BULL). */
function point(deg: number, r: number): string {
  const rad = (deg * Math.PI) / 180;
  return `${(CX - r * Math.cos(rad)).toFixed(2)} ${(CY - r * Math.sin(rad)).toFixed(2)}`;
}

function arc(from: number, to: number, r: number): string {
  return `M ${point(from, r)} A ${r} ${r} 0 0 1 ${point(to, r)}`;
}

export function Gauge({ index, label, width = 300, height = 160, needleClassName }: GaugeProps) {
  const theta = needleAngle(index);
  const sweep = needleClassName ? ({ "--sweep-from": `${-theta}deg` } as CSSProperties) : undefined;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 300 160"
      width={width}
      height={height}
      role="img"
      aria-label={label}
    >
      {zones.map((z) => (
        <path
          key={z.id}
          d={arc(needleAngle(z.min), needleAngle(z.max + 1), R)}
          fill="none"
          stroke={colors[z.color]}
          strokeWidth="22"
        />
      ))}
      <path d={arc(0, 180, R - 20)} fill="none" stroke={colors.ink} strokeWidth="2" strokeDasharray="2 6" />
      <path d={arc(0, 180, R + 12)} fill="none" stroke={colors.ink} strokeWidth="3" />
      <path d={arc(0, 180, R - 12)} fill="none" stroke={colors.ink} strokeWidth="3" />
      <g transform={`rotate(${theta} ${CX} ${CY})`}>
        <g className={needleClassName} style={sweep}>
          <path d="M 42 150 L 150 144 L 150 156 Z" fill={colors.ink} stroke={colors.ink} strokeWidth="2" />
        </g>
      </g>
      <circle cx={CX} cy={CY} r="10" fill={colors.pin} stroke={colors.ink} strokeWidth="3" />
    </svg>
  );
}
