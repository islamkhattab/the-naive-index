/** ZoneId → pose art. The art never depends on the zone's description text (data-model.md). */
import type { ZoneId } from "@/lib/schema";
import { Doomscrolling } from "./Doomscrolling";
import { LimitOrder } from "./LimitOrder";
import { PhoneFaceDown } from "./PhoneFaceDown";
import { PostingRockets } from "./PostingRockets";
import { TabsOpen } from "./TabsOpen";

export const poses: Record<ZoneId, () => React.JSX.Element> = {
  "phone-face-down": PhoneFaceDown,
  doomscrolling: Doomscrolling,
  "tabs-open": TabsOpen,
  "limit-order": LimitOrder,
  "posting-rockets": PostingRockets,
};
