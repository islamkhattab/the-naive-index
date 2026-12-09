/** Needle → mood (PRD §4). Hub-owned. Playbook copy follows the PRD, not the design's short form. */
import type { ZoneConfig } from "@/lib/schema";

export const zones = [
  { id: "phone-face-down", min: 0, max: 19, name: "Phone Face-Down", pose: "Asleep, phone face-down, Zzz", playbook: "Ladder armed. Sleep.", color: "zone-1" },
  { id: "doomscrolling", min: 20, max: 39, name: "Doomscrolling", pose: "Wide eyes, coffee, phone glowing", playbook: "Hold. Cash is a position.", color: "zone-2" },
  { id: "tabs-open", min: 40, max: 59, name: "47 Tabs Open", pose: "Confused, question marks, tabs stacked", playbook: "Small steady buys only.", color: "zone-3" },
  { id: "limit-order", min: 60, max: 79, name: "Typing a Limit Order", pose: "Focused, hard hat, “BUY LMT” on phone", playbook: "Restart buys. Trim anything >18%.", color: "zone-4" },
  { id: "posting-rockets", min: 80, max: 100, name: "Posting Rockets", pose: "Sunglasses, grin, rockets", playbook: "If you're posting rockets, take profits.", color: "zone-5" },
] satisfies ZoneConfig[];
