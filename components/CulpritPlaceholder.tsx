/** Cartoon stand-in for the author's photo until public/culprit.jpg exists (HR-07). Decorative. */
import { colors } from "@/config/tokens";

export function CulpritPlaceholder() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">
      <rect x="0" y="0" width="200" height="200" fill={colors["zone-3"]} />
      <path d="M 30 200 Q 30 140 100 140 Q 170 140 170 200 Z" fill={colors.bull} stroke={colors.ink} strokeWidth="5" />
      <circle cx="100" cy="92" r="46" fill={colors.paper} stroke={colors.ink} strokeWidth="5" />
      <path d="M 60 78 Q 70 46 100 52 Q 130 46 140 78 Q 120 62 100 66 Q 80 62 60 78 Z" fill={colors.ink} />
      <circle cx="84" cy="96" r="5" fill={colors.ink} />
      <circle cx="116" cy="96" r="5" fill={colors.ink} />
      <path d="M 82 114 Q 100 128 118 114" fill="none" stroke={colors.ink} strokeWidth="4" />
      <circle cx="100" cy="30" r="9" fill={colors.pin} stroke={colors.ink} strokeWidth="3" />
    </svg>
  );
}
