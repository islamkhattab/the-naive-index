/** Per-signal status, first match wins (PRD §6). Owned by 001. Pure: the clock is passed in. I0 stub. */
import type { Status } from "@/lib/schema";

export function statusFor(_args: unknown, _now: Date): Status {
  throw new Error("not implemented: statusFor (s1-scoring)");
}
