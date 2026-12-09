/** Zone 4: focused, hard hat, a "BUY LMT" block on the phone (drawn as paths, no text). */
import { colors } from "@/config/tokens";
import { Body, Couch, Frame, INK, W } from "./base";

export function LimitOrder() {
  return (
    <Frame>
      <Couch />
      <Body />
      {/* hard hat */}
      <path d="M 66 62 Q 66 30 100 30 Q 134 30 134 62 Z" fill={colors["zone-4"]} stroke={INK} strokeWidth={W} />
      <rect x="58" y="60" width="84" height="9" rx="3" fill={colors["zone-4"]} stroke={INK} strokeWidth={W} />
      <path d="M 100 30 L 100 58" fill="none" stroke={INK} strokeWidth="3" />
      {/* focused eyes */}
      <circle cx="88" cy="84" r="4" fill={INK} />
      <circle cx="112" cy="84" r="4" fill={INK} />
      <path d="M 78 76 L 96 79 M 122 76 L 104 79" fill="none" stroke={INK} strokeWidth="3" />
      <path d="M 92 100 L 108 100" fill="none" stroke={INK} strokeWidth="3" />
      {/* phone with BUY LMT */}
      <rect x="112" y="108" width="46" height="46" rx="5" fill={colors.paper} stroke={INK} strokeWidth="3" />
      <rect x="118" y="114" width="34" height="14" rx="2" fill={colors.bull} />
      <path d="M 122 121 L 126 121 M 130 121 L 134 121 M 138 121 L 142 121 M 146 121 L 148 121" fill="none" stroke={colors.white} strokeWidth="3" />
      <path d="M 118 136 L 152 136 M 118 143 L 142 143" fill="none" stroke={INK} strokeWidth="2" />
    </Frame>
  );
}
