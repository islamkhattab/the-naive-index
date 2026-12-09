/** Outro slot (s2, edited by s6): "The whole checklist", then "Who pinned all this?". "How the needle moves" and the zones card live in HeroSection (operator layout decision). */
import { Checklist } from "@/components/Checklist";
import { Outro } from "@/components/Outro";
import type { Latest } from "@/lib/schema";

export function OutroSection({ board }: { board: Latest }) {
  return (
    <>
      <Checklist board={board} />
      <Outro />
    </>
  );
}
