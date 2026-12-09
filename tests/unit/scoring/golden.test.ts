/**
 * Placeholders for 001 (s1-scoring). s1 turns each todo into a failing test first, then implements lib/.
 * The Dec 8 golden test is permanent (constitution principle 4).
 */
import { describe, it } from "vitest";

describe("scoring engine (001)", () => {
  it.todo("reproduces data/latest.json byte for byte from the Dec 8 readings fixture");
  it.todo("scores every band edge as its config states (inclusive/exclusive)");
  it.todo("status: first match wins (Pending, Bullish, Bearish, Improving, Neutral)");
  it.todo("verdict: first match wins; a null trend20d never confirms");
  it.todo("index rounds half up with integer basis points (+0.10 → 53, −0.10 → 48)");
  it.todo("staleness: daily > 2 US trading days; monthly by release calendar");
  it.todo("human-read signals: score as entered, stale after 7 days");
});
