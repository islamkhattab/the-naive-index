/** Outro slot (s2): "Who pinned all this?" only. "How the needle moves" and the zones card live in HeroSection (operator layout decision). s6 adds the checklist here and uses `board`. */
import { Outro } from "@/components/Outro";
import type { Latest } from "@/lib/schema";

export function OutroSection({ board: _board }: { board: Latest }) {
  return <Outro />;
}
