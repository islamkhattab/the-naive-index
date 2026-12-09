/** Zone 5: sunglasses, grin, rockets. */
import { colors } from "@/config/tokens";
import { Body, Couch, Frame, INK, W } from "./base";

function Rocket({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="0,-22 8,-4 8,10 -8,10 -8,-4" fill={colors.paper} stroke={INK} strokeWidth="3" />
      <circle cx="0" cy="-4" r="4" fill={colors["zone-2"]} stroke={INK} strokeWidth="2" />
      <polygon points="-8,4 -16,14 -8,10" fill={colors["zone-5"]} stroke={INK} strokeWidth="2" />
      <polygon points="8,4 16,14 8,10" fill={colors["zone-5"]} stroke={INK} strokeWidth="2" />
      <polygon points="-5,10 0,26 5,10" fill={colors.highlighter} stroke={INK} strokeWidth="2" />
    </g>
  );
}

export function PostingRockets() {
  return (
    <Frame>
      <Couch />
      <Rocket x={40} y={52} s={1} />
      <Rocket x={162} y={34} s={0.8} />
      <Rocket x={170} y={84} s={0.6} />
      <Body />
      {/* sunglasses */}
      <rect x="72" y="72" width="24" height="16" rx="4" fill={INK} />
      <rect x="104" y="72" width="24" height="16" rx="4" fill={INK} />
      <path d="M 96 78 L 104 78 M 72 76 L 66 72 M 128 76 L 134 72" fill="none" stroke={INK} strokeWidth={W} />
      {/* grin */}
      <path d="M 82 98 Q 100 116 118 98 Z" fill={colors.white} stroke={INK} strokeWidth="3" />
      {/* phone raised */}
      <rect x="132" y="116" width="22" height="34" rx="4" fill={colors.highlighter} stroke={INK} strokeWidth="3" />
    </Frame>
  );
}
