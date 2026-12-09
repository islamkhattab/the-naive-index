/** Zone 2: wide eyes, coffee mug, phone glowing. */
import { colors } from "@/config/tokens";
import { Body, Couch, Eye, Frame, INK } from "./base";

export function Doomscrolling() {
  return (
    <Frame>
      <Couch />
      <Body />
      <Eye cx={88} cy={80} r={6} />
      <Eye cx={112} cy={80} r={6} />
      <path d="M 90 100 Q 100 96 110 100" fill="none" stroke={INK} strokeWidth="3" />
      {/* coffee mug, left */}
      <rect x="36" y="124" width="26" height="24" rx="3" fill={colors.paper} stroke={INK} strokeWidth="3" />
      <path d="M 62 130 Q 74 130 74 138 Q 74 146 62 146" fill="none" stroke={INK} strokeWidth="3" />
      <path d="M 44 112 Q 40 104 46 98 M 54 112 Q 50 104 56 98" fill="none" stroke={INK} strokeWidth="2" />
      {/* glowing phone, right */}
      <rect x="116" y="112" width="30" height="44" rx="5" fill={colors.highlighter} stroke={INK} strokeWidth="3" />
      <path d="M 122 122 L 140 122 M 122 130 L 140 130 M 122 138 L 134 138" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M 112 108 L 106 100 M 150 108 L 158 100 M 154 134 L 164 134" fill="none" stroke={INK} strokeWidth="3" />
    </Frame>
  );
}
