/** Zone 1: asleep, phone face-down, Zzz drawn as paths. */
import { colors } from "@/config/tokens";
import { Body, Couch, Frame, INK, W } from "./base";

export function PhoneFaceDown() {
  return (
    <Frame>
      <Couch />
      <Body />
      {/* closed eyes */}
      <path d="M 82 82 Q 88 90 94 82" fill="none" stroke={INK} strokeWidth={W} />
      <path d="M 106 82 Q 112 90 118 82" fill="none" stroke={INK} strokeWidth={W} />
      <path d="M 94 98 Q 100 102 106 98" fill="none" stroke={INK} strokeWidth="3" />
      {/* phone face-down on the lap */}
      <rect x="116" y="128" width="40" height="22" rx="4" fill={INK} stroke={INK} strokeWidth="2" />
      <circle cx="124" cy="134" r="3" fill={colors["zone-3"]} />
      {/* Zzz */}
      <path d="M 132 40 L 148 40 L 132 54 L 148 54" fill="none" stroke={INK} strokeWidth={W} />
      <path d="M 154 18 L 166 18 L 154 29 L 166 29" fill="none" stroke={INK} strokeWidth="3" />
    </Frame>
  );
}
