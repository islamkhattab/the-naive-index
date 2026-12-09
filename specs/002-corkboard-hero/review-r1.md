# s2 review round 1 findings (raw, before fp-filter)

Branch s2-hero at e4be20c. Diff: `git diff mvp...s2-hero`. Hub pre-triage notes follow each item in [brackets].

## Code reviewer
- CR1 important: components/Gauge.tsx:38-45 + PatienceMeter.tsx:27-29. The SVG has fixed width=300 height=160 and no CSS sizing. The wrapper is max-w-[240px] at lg, so the dial overflows by 60px at ≥1024, and at 320px it is clipped. Fix: `[&>svg]:h-auto [&>svg]:w-full` on the wrapper (keep the attributes for Satori), screenshot at 320/1024.
- CR2 nit: ShareTrigger.tsx:7-8 exports event-name constants from a "use client" module. A server importer gets a client reference. Move them to lib/share-events.ts.
- CR3 nit: ShareTrigger.tsx:10-13 `onOpen` function prop on a client entry (Next warning 71007). Rename to `onOpenAction` or document client-only use in contracts/share-trigger.md.
- CR4 nit: ShareTrigger.tsx:36 aria-haspopup="dialog" is false until s5. Note it in the contract.
- CR5 nit: hard-coded copy and tuning: PatienceMeter.tsx:25 " · " and " ET", IntroBand.tsx:6 aria-label "How this works", RefreshChip.tsx:13 60_000 ms, ShareTrigger.tsx:57 4000 ms. Move to config/site.ts. The CSS durations may stay with a comment.
- CR6 nit: PatienceMeter.tsx:12-19 hand-written zone color → class map, with a zone-1 text special case. Move to a typed map next to the zones/tokens, and add a test that every zone color is mapped.

## Silent-failure hunter
- SF1 important: the hero shows no staleness. The index and counts include stale signals, and PatienceMeter/Verdict never mark it. [check spec 002 for a stale requirement]
- SF2 important: RefreshChip shows only a time, never a date, and "NEXT DROP SOON" forever after nextRefresh, so a dead cron looks healthy. Fix: show the date when asOf is not today (ET). After nextRefresh + N hours (config), show "data delayed since {date}".
- SF3 important: board.zone is trusted and never checked against board.index (zoneForIndex is unused). Fix: HeroSection throws when zoneForIndex(index).id !== zone.
- SF4 important: overrides are not shown. An overridden signal keeps its FRED source and link. [s1/s3 + hub, NOT s2: handled by the hub separately]
- SF5 important: ShareTrigger.tsx:23-28 bare catch with no log. The fallback URL sits in a 4 s toast that can't be selected. Fix: console.error, and a persistent selectable field for the link.
- SF6 important: ShareTrigger.tsx:19-22,38: `void activate(onOpen)` drops rejections. A listener that preventDefaults and then fails leaves a dead button. Fix: try/catch and fall back to the clipboard path.
- SF7 nit: tests/unit/hero/satori.test.ts only checks PNG size > 1 KB.
- SF8 nit: lib/hero.ts:9-11 needleAngle clamps silently and passes NaN. Throw on non-finite or out-of-range input.
- SF9 nit: lib/hero.ts:100-104 eventWhen treats any non-"date" value as datetime. Make it an exhaustive switch.
- SF10 nit: the frozen fixture board can ship as live. [s4 scope, not s2]

## Test analyzer
- TA1 important: pose distinctness is never asserted (US1.3, SC-004). Add a pairwise-different test for the 5 poses' markup, and check that poses[id] renders that zone's art.
- TA2 important: no e2e test for "no caution tape" (US2.2). The 48h+1s exclusion and past-event exclusion are also untested.
- TA3 important: the Lighthouse gate has no automated test, and the CLS check misses font swaps. [the hub runs Lighthouse; ignore the CI part]
- TA4 important: the needle at index 0 and 100 is not asserted in the rendered gauge (rotate(0)/rotate(180), BEAR on the left).
- TA5 important: no HeroSection render with events [] or a Tier-2-only event.
- TA6 important: the reduced-motion test passes on static markup. The "one sweep" test passes with zero animations. It should assert exactly one animation when motion is allowed.
- TA7 important: the mobile section order (PRD §3) is not asserted. The sticky bar may cover #evidence (scroll-padding).
- TA8 nit: zone playbook and intro copy are asserted against config, not the literal PRD text.
- TA9 nit: no test for an old asOf with a different clock, or for DST date edges.
- TA10 nit: the photo branch is untested. The share test locator is ambiguous on mobile (two triggers).

## Type design
- TD1 important: zones aren't tied to the ZoneId set or the 0..100 contiguity at the type level. Fix: a Record<ZoneId,…> shape or a contiguity unit test. [ZoneConfig in lib/schema.ts is hub; a test-only fix is fine for s2]
- TD2 important: ZoneConfig.pose is free text, misleadingly named. [schema rename is hub; defer]
- TD3 nit: gauge range contract undocumented; width/height independent of the viewBox.
- TD4 nit: the zone color enum is duplicated (schema and tokens). [hub]
- TD5 nit: ChipCopy/EventTimeCopy duplicate site's shape. The quarter regex is duplicated.
- TD6 nit: etParts typed Record<string,string>, so parts may be undefined. Document the nextEvent >= rule.

## Comment analyzer (s2 files only; s1 and schema items go to the hub)
- CA1: components/mascot/base.tsx:23 says the head is at cy 82, but the code has 80.
- CA2: ShareTrigger.tsx:21-22 "a share sheet took over" describes a handoff that doesn't exist yet.
- CA3: Stamp.tsx:2 "(later) the verdict" is stale. The verdict already uses Stamp. [s3 file on mvp; trivial, the s2 fixer may fix it]
- CA8: HeroSection.tsx:16 "throws at build" also throws at render, and the result is unused.

## Hub triage after fp-filter
- To the fixer: CR1, SF3 (moved into s2: the HeroSection check), SF5, SF6, TA1, TA2, TA4, TA5, TA6, TA7, TD1, CA1, CA2, CA3, CA8.
- Hub on mvp (2d029e4): CA4, CA5, CA7 comments. SF4 and SF10 went to DEFERRED.md with gates. SF1/SF2 went to DEFERRED.md (freshness marker).
- Rejected: SF7, SF8, SF9, CR2–CR6, TA8–TA10, TD3, TD5, TD6. TD2 and TD4 (hub schema tidy-ups) are left for later.
- TA3: the hub runs Lighthouse Performance during the local preview.
