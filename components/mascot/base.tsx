/**
 * Shared couch-and-body base so the five poses read as one original character (contracts/svg-art.md).
 * Satori-safe: allowed tags only, fills and strokes from config/tokens.ts, no class/style/defs.
 */
import { colors } from "@/config/tokens";

export const INK = colors.ink;
export const PAPER = colors.paper;
export const W = 4; // outline weight in the 200×200 viewBox

export function Couch() {
  return (
    <g>
      <rect x="22" y="96" width="156" height="58" rx="14" fill={colors["zone-2"]} stroke={INK} strokeWidth={W} />
      <rect x="10" y="138" width="180" height="46" rx="12" fill={colors["zone-2"]} stroke={INK} strokeWidth={W} />
      <rect x="22" y="178" width="12" height="14" fill={INK} />
      <rect x="166" y="178" width="12" height="14" fill={INK} />
      <path d="M 60 152 L 140 152" stroke={INK} strokeWidth="2" fill="none" />
    </g>
  );
}

/** Torso and head. Faces are drawn per pose on top of the head circle (cx 100, cy 80, r 32). */
export function Body() {
  return (
    <g>
      <path d="M 62 150 Q 62 108 100 108 Q 138 108 138 150 Z" fill={colors.highlighter} stroke={INK} strokeWidth={W} />
      <circle cx="100" cy="80" r="32" fill={PAPER} stroke={INK} strokeWidth={W} />
      <path d="M 78 56 Q 88 40 100 52 Q 112 40 124 56" fill="none" stroke={INK} strokeWidth={W} />
    </g>
  );
}

export function Eye({ cx, cy, r = 5 }: { cx: number; cy: number; r?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 3} fill={colors.white} stroke={INK} strokeWidth="3" />
      <circle cx={cx} cy={cy} r={r - 1} fill={INK} />
    </g>
  );
}

export function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">
      <rect x="0" y="0" width="200" height="200" fill={colors.paper} />
      {children}
    </svg>
  );
}
