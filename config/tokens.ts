/**
 * PRD §2 colors as literal values, for art that can't use CSS variables (Satori renders the
 * Gauge, Mascot and share cards; collisions.md C9). Hub-owned.
 * Locked to app/globals.css by tests/unit/contract/tokens.test.ts: change both together.
 */
export const colors = {
  cork: "#b07a45",
  paper: "#fbf8f0",
  ink: "#111111",
  highlighter: "#ffe94a",
  pin: "#d7261e",
  manila: "#e8c98a",
  bull: "#1f3dff",
  improving: "#9fd3f0",
  pending: "#ffe94a",
  bear: "#ff5a1f",
  white: "#ffffff",
  "zone-1": "#2b2f8f",
  "zone-2": "#6c7bff",
  "zone-3": "#e2d9c3",
  "zone-4": "#ffb020",
  "zone-5": "#ff5a1f",
} as const;

export type ColorToken = keyof typeof colors;
