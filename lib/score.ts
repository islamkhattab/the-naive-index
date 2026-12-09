/**
 * Scores and the 0–100 index (PRD §6). Owned by 001 (s1-scoring). Pure: no I/O, no clock.
 * I0 stub: s1 replaces these with test-first implementations (specs/001-scoring-engine).
 */
import type { SignalConfig } from "@/lib/schema";

export type Inputs = Record<string, number>;

export function scoreSignal(_config: SignalConfig, _inputs: Inputs): number {
  throw new Error("not implemented: scoreSignal (s1-scoring)");
}

export function indexFromScores(_scores: ReadonlyArray<{ score: number; weightBp: number }>): number {
  throw new Error("not implemented: indexFromScores (s1-scoring)");
}
