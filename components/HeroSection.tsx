/**
 * Hero slot (s2): intro band, the hero row (gauge, mascot polaroid, verdict sticky), "How the needle
 * moves" and the zones card (operator layout decision, amends PRD §3), the caution tape and the share
 * status line. The header and mobile bar live in Header, rendered before <main> (HR-01).
 * Order, desktop and mobile: intro, gauge/verdict, how it moves, zones, tape; evidence and the outro follow.
 */
import { CautionTape } from "@/components/CautionTape";
import { HowItMoves } from "@/components/HowItMoves";
import { IntroBand } from "@/components/IntroBand";
import { PatienceMeter } from "@/components/PatienceMeter";
import { ShareStatus } from "@/components/ShareTrigger";
import { Verdict } from "@/components/Verdict";
import { Zones } from "@/components/Zones";
import { zones } from "@/config/zones";
import { zoneForIndex } from "@/lib/hero";
import type { Latest } from "@/lib/schema";

export function HeroSection({ board }: { board: Latest }) {
  // Fail the build if the board's zone disagrees with its index (never show a mismatched dial and name).
  const expected = zoneForIndex(board.index, zones).id;
  if (expected !== board.zone) {
    throw new Error(`Board zone "${board.zone}" does not match index ${board.index} (expected "${expected}")`);
  }
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <IntroBand />
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,220px)_1fr] lg:grid-cols-[1.8fr_220px_260px]">
        <div className="md:col-span-2 lg:col-span-1">
          <PatienceMeter board={board} />
        </div>
        <Verdict board={board} />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <HowItMoves />
        <Zones current={board.zone} />
      </div>
      <CautionTape events={board.events} asOf={board.asOf} />
      <ShareStatus />
    </div>
  );
}
