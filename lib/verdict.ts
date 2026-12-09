/** Next-quarter verdict, first match wins (PRD §6). Owned by 001. Pure. I0 stub. */
import type { Counts } from "@/lib/schema";

export function verdictFor(_args: { index: number; counts: Counts; trend20d: number | null }): string {
  throw new Error("not implemented: verdictFor (s1-scoring)");
}
