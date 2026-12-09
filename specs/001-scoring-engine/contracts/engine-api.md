# Contract: engine API (`lib/`)

Consumers: `scripts/build-data.ts` (001 fixture mode, 004 live mode), `scripts/schedule.ts` (004
uses the calendar helpers), 003 (`bullRegion` for the sparkline threshold). All functions are pure:
no I/O, the clock is a parameter, config is a parameter (never imported inside `lib/`, except
types from `@/lib/schema`). Dates are `YYYY-MM-DD` (America/New_York); instants are ISO strings.

## `lib/calendar.ts`
```ts
nyDate(at: string): string                                    // "2026-12-08"
isTradingDay(date: string, holidays: readonly string[]): boolean
tradingDaysBetween(from: string, to: string, holidays: readonly string[]): number // trading days in (from, to]
shiftTradingDays(date: string, n: number, holidays: readonly string[]): string    // n < 0 goes back
isWithinEventWindow(eventAt: string, now: string, hours: number): boolean        // 0 ≤ at − now ≤ hours
isStaleDaily(asOf: string, now: string, holidays: readonly string[], maxDays: number): boolean
isStaleMonthly(asOf: string, releases: readonly string[], now: string, holidays: readonly string[], maxDays: number): boolean
isStaleHuman(readAt: string, now: string, ttlDays: number): boolean
addDays(at: string, days: number): string                    // ISO instant + whole days
nextQuarter(now: string): string                              // "2027Q1"
formatEventDate(at: string, showTime: boolean): string        // "Dec 9" | "Dec 10, 8:30am"
formatDateList(dates: readonly string[]): string              // "Dec 9 and 10"
monthName(date: string, offsetMonths: number): string         // "November"
```
The I0 stub signature `isWithinEventWindow(eventAt, now: Date, hours = 48)` changes to string
`now` and a required `hours` (no default: the window lives in config).

## `lib/score.ts` (escalate)
```ts
type Inputs = Record<string, number>
scoreSignal(config: SignalConfig, inputs: Inputs): -2 | -1 | 0 | 1 | 2   // bands | rules only; throws otherwise
bullRegion(config: SignalConfig): ReadonlyArray<{ min?: number; minInclusive?: boolean; max?: number; maxInclusive?: boolean }>
distanceToBull(config: SignalConfig, value: number): number             // 0 inside the region
indexFromScores(items: ReadonlyArray<{ score: number; weightBp: number }>): number // R1
zoneFor(index: number, zones: readonly ZoneConfig[]): ZoneConfig
checkSignalsConfig(signals: readonly SignalConfig[]): string[]           // [] = valid (FR-008)
```

## `lib/status.ts` (escalate)
```ts
pendingEvents(affectedBy: readonly EventId[], events: readonly CalendarEvent[], now: string, hours: number): CalendarEvent[]
isImproving(args: { config: SignalConfig; score: number; score20d: number | null; value: number | null; value20d: number | null; trend?: "toward" | "flat" | "away" }): boolean // trend: human-read only
statusFor(args: { score: number | null; pending: boolean; improving: boolean }): Status   // first match
```
`CalendarEvent = { id: EventId; at: string; tier: 1 | 2 }`.

## `lib/verdict.ts` (escalate)
```ts
countStatuses(statuses: readonly Status[]): Counts
verdictFor(args: { index: number; counts: Counts; trend20d: number | null }, cfg: ScoringConfig["verdict"]): string
reasonFor(args: { windowEvents: readonly CalendarEvent[]; pendingCount: number }, cfg: ScoringConfig): string
```
The I0 stub `verdictFor(args)` gains the config parameter.

## `lib/history.ts`
```ts
delta1d(history: History, index: number, now: string, holidays: readonly string[]): number | null
trend20d(history: History, index: number, now: string, holidays: readonly string[], lookback: number): number | null
lastFlip(history: History, today: ReadonlyArray<{ id: SignalId; kind: string; status: Status }>, now: string): Latest["lastFlip"]
toHistoryEntry(board: Latest): HistoryEntry
```

## `lib/board.ts`
```ts
type EngineConfig = { signals; zones; holidays: HolidaysConfig; events: EventsConfig; overrides: OverridesConfig; scoring: ScoringConfig; humanTtlDays: number }
buildBoard(input: BoardInput, history: History, cfg: EngineConfig): Latest
activeOverrides(overrides: OverridesConfig, now: string): OverridesConfig
calendarEvents(events: EventsConfig, releases: BoardInput["releases"], scoring: ScoringConfig): CalendarEvent[]
```
`buildBoard` output key order equals the `Latest` schema order and signals follow config order, so
`JSON.stringify` is stable (SC-005).
