/** Zone 3: confused, question marks, tabs stacked. */
import { colors } from "@/config/tokens";
import { Body, Couch, Eye, Frame, INK, W } from "./base";

export function TabsOpen() {
  return (
    <Frame>
      <Couch />
      {/* stacked browser tabs */}
      <rect x="128" y="104" width="52" height="34" rx="3" fill={colors["zone-3"]} stroke={INK} strokeWidth="3" />
      <rect x="120" y="112" width="52" height="34" rx="3" fill={colors.improving} stroke={INK} strokeWidth="3" />
      <rect x="112" y="120" width="52" height="34" rx="3" fill={colors.paper} stroke={INK} strokeWidth="3" />
      <path d="M 112 130 L 164 130" fill="none" stroke={INK} strokeWidth="2" />
      <circle cx="120" cy="125" r="2" fill={INK} />
      <Body />
      <Eye cx={88} cy={82} r={5} />
      <Eye cx={112} cy={80} r={5} />
      <path d="M 78 68 L 96 72 M 106 66 L 124 62" fill="none" stroke={INK} strokeWidth={W} />
      <path d="M 88 102 Q 94 96 100 102 Q 106 108 112 102" fill="none" stroke={INK} strokeWidth="3" />
      {/* question marks */}
      <path d="M 40 52 Q 40 36 54 36 Q 68 36 68 48 Q 68 56 58 60 L 58 68" fill="none" stroke={INK} strokeWidth={W} />
      <circle cx="58" cy="78" r="3" fill={INK} />
      <path d="M 150 40 Q 150 28 160 28 Q 170 28 170 37 Q 170 43 163 46 L 163 52" fill="none" stroke={INK} strokeWidth="3" />
      <circle cx="163" cy="59" r="2.5" fill={INK} />
    </Frame>
  );
}
