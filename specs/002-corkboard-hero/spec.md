# Feature Specification: Corkboard Hero

**Feature Branch**: `s2-hero` (stream s2, wave 1, cut from `mvp`)

**Created**: 2026-12-09

**Status**: Approved by the operator (2026-12-09)

**Input**: User description: "The corkboard page around the evidence: header, intro band, Patience-o-Meter gauge, mascot polaroid, verdict sticky note, event caution tape, how-the-needle-moves note, zones card, outro and footer, on desktop and mobile."

**Sources**: PRD §1 (story, intro copy), §2 (tokens, fonts, accessibility, motion, mascot), §3 (desktop items 1–4 and 6–8, mobile), §4 (zones), §11 (guardrails), §12 (390px and Lighthouse checks). Constitution principles 2, 7, 8 and 9.

**Screens**:
- Desktop: `docs/designs/The Naive Index-project/Main.dc.html`.
- Mobile: `docs/designs/The Naive Index-project/Mobile.dc.html`.
- Mascot poses: `docs/designs/The Naive Index-project/Mascot.dc.html`.
- What is reused as designed: torn-paper title, tape strips, pinned sheets, the gauge's 5 zone arcs and red hub, polaroids, yellow sticky, caution-tape stripes, lined-paper note, manila zones card, sticker links, black footer.
- What changes (PRD wins, principle 9):
  - Playbook copy follows PRD §4. The designs shorten some lines.
  - The mobile top bar is sticky. The design leaves it static.
  - The needle angle and the copy are computed from data, not hard-coded.

## Clarifications

### Session 2026-12-09 (spec review: domain + UI/UX reviewers, hub decisions)

- Q: Which share trigger does 002 render, and which part is 005's? → A: 002 exports `ShareTrigger`: the desktop button plus the mobile pill, both at least 44px with `aria-haspopup="dialog"`. It takes an `onOpen` prop and defaults to copy-link with a polite `role="status"` "Link copied". 005 mounts the sheet and wires `onOpen`, reusing the same status region.
- Q: Contrast traps in the palette? → A: White on cork is about 3.3:1, which fails. Text never sits directly on cork unless it is at least 24px bold, and then it is ink, or paper on an ink chip. Section headings sit on an ink or paper plate. A text shadow never counts toward contrast. Passing pairs: ink on cork (about 5.8:1), white on #1F3DFF (about 7:1), ink on #FF5A1F (about 6.5:1).
- Q: How do we avoid horizontal overflow? → A: The caution tape and rotated elements live in a section wrapper with `overflow-x: clip`, never `overflow: hidden` on body (which would break the sticky bar). The tape is 100% of its wrapper with a negative-margin bleed, never `100vw`. The torn title is real `<h1>` text at `clamp()` size, inside a clip-path or SVG frame at max-width 100%, and it wraps. Add `scroll-padding-top` for the sticky bar.
- Q: Performance with 4 font families and 5 SVG poses? → A: Fonts are self-hosted through `next/font`, latin subset, `display: swap`, preloading only Anton and Inter 400/600; unused weights are dropped. Only the current zone's pose is in the HTML. Each pose is at most 15 KB of plain paths with no filters or rasters. The polaroid has a fixed aspect ratio, and CLS is at most 0.1. The needle angle is computed at build time.
- Q: Gauge and Mascot reuse in share cards (005)? → A: They are authored as plain `<svg>` with `<path>`/`<rect>`, props for color, and no `<style>`, classes, CSS variables, clip-path, filters or blend modes, so Satori can render the same art. Acceptance: 005's renderer imports them unchanged.
- Q: Where does the mobile short intro come from? → A: A `config/site.ts` field, not a truncation of the PRD copy.
- Q: Landmarks and alt text? → A: One `<h1>` (the torn title as real text); a skip link to the evidence; `<header>`, `<main>` and `<footer>`; the caution tape as `role="note"` with decorative stripes `aria-hidden`, never a marquee. The outro photo uses `alt="Islam, the culprit"` when it is the real photo and `alt=""` for the placeholder.
- Wow (accepted): the needle sweeps once on load from BEAR to the index (600 ms ease-out with a tiny wobble) and nothing else on the page moves. With reduced motion, it is drawn at its final angle.

### Session 2026-12-09b (data licensing: human-read signals)

- Q: Footer sources line after the licensing change? → A: "Data: FRED® (St. Louis Fed). SPY, AI trade and HY spread: read by a human from public charts." It's a `config/site.ts` field.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read today's vibe in five seconds (Priority: P1)

A visitor lands on the page and immediately sees the title, when the data was updated, the Patience-o-Meter needle with its big number and zone name, the mascot's mood for that zone, and the next-quarter verdict with its reasoning.

**Why this priority**: This is the whole pitch above the fold, and it's what the launch posts link to.

**Independent Test**: Render the page from the Dec 8 fixture and check the hero contents at 1280px and 390px.

**Acceptance Scenarios**:

1. **Given** the Dec 8 fixture, **When** the page loads at 1280px, **Then** the header shows "THE NAIVE INDEX", the tagline, and an "UPDATED 2:00 PM ET · NEXT DROP 4:00 PM" chip, with both times taken from `asOf` and `nextRefresh` and shown in US Eastern time. (check: e2e)
2. **Given** index 45, **When** the gauge renders, **Then** the needle points at 45 on the 0–100 semicircle, the big number reads 45, the zone name reads "47 Tabs Open", the playbook line reads "Small steady buys only." followed by the next event, and the gauge has `role="img"` with the aria-label "Patience-o-Meter: 45 of 100, 47 Tabs Open". (check: e2e)
3. **Given** each zone from 0–19 to 80–100, **When** the page renders with an index in that zone, **Then** the mascot polaroid shows that zone's pose and the "me, today" caption, and the pose is an original drawing (couch, phone; no borrowed characters). (check: screenshot)
4. **Given** the fixture verdict, **When** the sticky note renders, **Then** it shows "Q1 2027 VERDICT · DEC 8", the label "Leaning bull-moderate, not confirmed", the counts per status, and the reason line. (check: e2e)

---

### User Story 2 - Know when to ignore the noise (Priority: P1)

When a Tier-1 event (a Fed decision or CPI) is less than 48 hours away, a caution tape crosses the page warning the visitor not to trade the headline.

**Why this priority**: It's the page's most honest piece of advice, and it explains why some tiles are Pending.

**Independent Test**: Render with a fixture clock inside and outside the 48-hour window.

**Acceptance Scenarios**:

1. **Given** the Dec 8 fixture (Fed on Dec 9, CPI on Dec 10), **When** the page renders, **Then** the caution tape reads "Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline". (check: e2e)
2. **Given** no Tier-1 event within 48 hours, **When** the page renders, **Then** there is no caution tape. (check: e2e)
3. **Given** a 390px viewport, **When** the tape renders, **Then** it may bleed to the edges but is clipped, and the page does not scroll horizontally. (check: e2e)

---

### User Story 3 - Understand the game and who made it (Priority: P2)

A first-time visitor reads the intro band (Post → Receipt → Stamp → Needle), the "How the needle moves" note and the zones card with the current zone marked. At the bottom, they meet the culprit: a photo slot, the author note, and links to LinkedIn, X and the math on GitHub.

**Why this priority**: It turns a meme into a trustworthy experiment, and it carries the launch call to action.

**Independent Test**: Render and check the fixed copy, the link targets from site config, and the disclaimer.

**Acceptance Scenarios**:

1. **Given** any data, **When** the page renders, **Then** the intro band shows the PRD §1 intro copy exactly, followed by the four steps. At 390px it shows the short form. (check: e2e)
2. **Given** index 45, **When** the zones card renders, **Then** it lists all five zones with their PRD §4 ranges and playbook lines, and marks "47 Tabs Open" as current with more than color alone. (check: e2e)
3. **Given** the site config, **When** the outro renders, **Then** it shows the PRD §3 author copy exactly, a photo slot captioned "the culprit", and three sticker links ("LinkedIn ↗", "X ↗", "See the math on GitHub ↗") whose targets come from site config and open in a new tab. There are no tip, donation or affiliate links. (check: e2e)
4. **Given** any view, **When** the footer renders, **Then** it shows "Entertainment and personal journaling. Not financial advice. Data may be delayed.", the data sources line, and the FRED notice "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis." with a link. (check: e2e)

---

### User Story 4 - Works on a phone, for everyone (Priority: P1)

A visitor on a 390px phone gets the mobile layout: a sticky black top bar with the logo and a SHARE pill, then the content in the PRD §3 mobile order. Everything is readable, tappable, and calm for people who prefer reduced motion.

**Why this priority**: Most launch traffic comes from X and LinkedIn on phones. Principle 8 sets the release gates.

**Independent Test**: Playwright at 390px plus a Lighthouse audit of the built page.

**Acceptance Scenarios**:

1. **Given** a 390px viewport, **When** the visitor scrolls, **Then** the black top bar with "THE NAIVE INDEX" and SHARE stays pinned to the top. (check: e2e)
2. **Given** viewports of 320, 390 and 768px, **When** the page is measured, **Then** `document.documentElement.scrollWidth <= innerWidth`, and every interactive element is at least 44×44px. (check: e2e)
3. **Given** `prefers-reduced-motion: reduce`, **When** the page renders, **Then** no element animates, and the needle is drawn at its final angle. Without reduced motion, the needle's single load sweep is the page's only animation. Rotations are static, decorative tilts. (check: e2e)
5. **Given** the built page, **When** an automated contrast check (axe) runs, **Then** the stamps, sticker links, chip, playbook line and footer all pass 4.5:1, and no small text sits directly on cork. (check: e2e)
4. **Given** the built page, **When** Lighthouse runs at mobile emulation, **Then** Performance is ≥ 90 and Accessibility is ≥ 95. (check: lighthouse)

### Edge Cases

- **Extreme index values.** At index 0 and index 100 the needle sits exactly at BEAR or BULL. Zone boundaries (19/20, 39/40, …) show the correct zone and pose.
- **Stale or missing data.**
  - A board older than the next scheduled refresh still renders, with the "UPDATED" time the data actually carries. The page never shows the build time as the data time.
  - If `nextRefresh` is in the past, the chip says "NEXT DROP SOON" instead of showing a time that has already passed.
- **Long copy.** Long verdict labels and reasons wrap inside the sticky note without overflowing at 390px.
- **Photo slot.** If no photo is configured, the slot shows a cartoon placeholder. It is never an empty broken image.
- **Share button.** Until the share sheet (005) is merged, the Share buttons copy the page link and confirm with a visible "Link copied" message.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The header MUST show the torn-paper title, the tagline (with "Hopefully they were right." highlighted), the UPDATED/NEXT DROP chip computed from the data in US Eastern time, and a "Share today's vibe" button.
- **FR-002**: The intro band MUST show the PRD §1 intro copy and the four steps: Post → Receipt → Stamp → Needle. Mobile shows the short form.
- **FR-003**: The Patience-o-Meter MUST render a semicircle gauge with the 5 zone arcs in the PRD §2 zone colors, a needle at the index, BEAR and BULL end labels, the big number, the zone name, and the zone's playbook line plus the next event. It is accessible as an image whose label contains the value.
- **FR-004**: The mascot polaroid MUST show one of 5 original zone poses (PRD §4), chosen by the current zone, captioned "me, today".
- **FR-005**: The verdict sticky note MUST show the quarter and date, the label, the counts per status and the reason line, all from the data.
- **FR-006**: A caution tape MUST appear only while a Tier-1 event is within 48 hours, listing those events, and is clipped at the page edges.
- **FR-007**: The "How the needle moves" note and the zones card MUST explain the rules and list the five zones, with the current zone marked by more than color.
- **FR-008**: The outro MUST show the photo slot ("the culprit"), the fixed author copy, and three sticker links whose URLs come from site config. It MUST contain no monetization.
- **FR-009**: The footer MUST show the disclaimer, the sources and the FRED attribution notice on every view.
- **FR-010**: The layout MUST be fluid up to 1200px wide and switch to the PRD §3 mobile order at 390px with a sticky top bar. It MUST meet principle 8: tokens only, contrast ≥ 4.5:1, targets ≥ 44px, no horizontal scroll, reduced motion respected, Lighthouse gates met.

### Key Entities

- **Board** (read-only, from `latest.json`): index, zone, verdict, events, `asOf`, `nextRefresh`.
- **Zone** (config): range, name, playbook line, pose id.
- **Site config**: social links, author copy, photo, domain.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 1280px, the title, chip, gauge with number and zone, mascot and verdict are visible without scrolling on a 1280×800 screen.
- **SC-002**: At 390px, the page has zero horizontal overflow, and 100% of the interactive elements are at least 44px.
- **SC-003**: Lighthouse (mobile) scores Performance ≥ 90 and Accessibility ≥ 95 on the built page.
- **SC-004**: All five zone poses render and are visually distinct, as confirmed by screenshots of the five index values 10, 30, 50, 70 and 90.
- **SC-005**: No text, link target or number in this slice is hard-coded. All of it comes from data or config, except the fixed PRD copy.

## Assumptions

- The page shell, slots, fonts and Tailwind tokens come from I0 (hub-owned). This slice adds its own section components only.
- The evidence section (the stamp legend and the cards) is built by 003, in its slot between the caution tape and the "How the needle moves" note.
- The outro photo is a static asset supplied by the owner. Until it exists, the cartoon placeholder is used.
- The share sheet's behavior belongs to 005. This slice renders both Share buttons with the link-copy fallback.
- Times are formatted in America/New_York with an "ET" suffix, whatever the visitor's timezone.

## Out of Scope

- The signal cards and the stamp legend (003).
- The share sheet and the share images (005).
- Data fetching (004).
- The history chart (v1.1).
- Animated mascot transitions (Later).
