/** Trading days, staleness and the 48h event window. Owned by 001. Pure: the clock is passed in. I0 stub. */

export function tradingDaysBetween(_from: string, _to: string, _holidays: readonly string[]): number {
  throw new Error("not implemented: tradingDaysBetween (s1-scoring)");
}

export function isWithinEventWindow(_eventAt: string, _now: Date, _hours = 48): boolean {
  throw new Error("not implemented: isWithinEventWindow (s1-scoring)");
}
