# Feature Specification: Evidence Board

**Feature Branch**: `s3-evidence` (stream s3, wave 1, cut from `mvp`)

**Created**: 2026-12-09

**Status**: Approved by the operator (2026-12-09)

**Input**: User description: "The evidence: stamp legend with counts and a grid of signal cards, each a pinned parody post plus its receipt, flipping in place to 'why it matters', with Neutral and stale states and a mobile 'Show all signals'."

**Sources**: PRD §1 (Post/Receipt/Stamp), §2 (stamp colors, accessibility, motion), §3 (item 5 "The evidence", signal card anatomy, mobile), §5 (signal copy fields), §6 (statuses), §7 (licensing: HY spread), §11 (parody and stale rules), §12 (flip by keyboard with `aria-expanded`). Constitution principles 2, 7, 8 and 9.

**Screens**:
- Desktop: the "The evidence" section of `docs/designs/The Naive Index-project/Main.dc.html`.
- Mobile: the evidence section of `Mobile.dc.html`.
- What is reused as designed: the H2 with a text shadow, the legend chips, the pinned white post card (avatar initials, persona color), the receipt with a dashed top edge, the stamp tilted −6°, ▲ BULLISH IF / ▼ BEARISH IF, the black flip button, and the yellow back.
- Missing screens, built from existing patterns (principle 9):
  - **Neutral stamp:** the stamp pattern in grey.
  - **Stale receipt:** the receipt pattern greyed out, with a "stale" note.
  - **Event tile:** a receipt with the event date.
- What changes:
  - No @handle is rendered.
  - Signal ids and the set of signals follow PRD §5, which includes `hySpread`.
  - Mobile flip buttons work. They have no handler in the design.

## Clarifications

### Session 2026-12-09 (spec review: domain + UI/UX reviewers, hub decisions)

- Q: What is the accessible flip pattern? → A: Each card has one persistent `<button aria-expanded aria-controls=backId>` whose accessible name doesn't change (its visible text may switch to "Flip back to receipt"). The inactive face is `inert`. The back is a region labelled by the signal label. There is no `aria-live` and no focus move. The default transition is a crossfade or scale (a 3D rotate is optional); with reduced motion it is an instant swap.
- Q: Neutral has no grey token (principle 8). → A: Neutral uses the `#E2D9C3` gauge-zone token with ink text and a dashed 2px ink border. Stale uses the card-level `#E2D9C3` treatment plus the strip. Neither uses opacity.
- Q: Event tiles have no designed post. → A: Config gets parody posts for `fomc` and `cpiDate` (e.g. "Calendar Bro", "Dot Plot Diva"), plus a countdown line next to the date.
- Q: Mobile's first 4 cards hide the Bearish group. → A: Each status group gets an `<h3>` subheading ("Bearish · 3"), so the grouping tells the story even when cards are hidden. React keys are stable signal ids.
- Q: 44px for inline source links? → A: The source link is a block-level row with `min-height: 44px` ("FRED DGS10 ↗", with the as-of time as plain text next to it). Stamps are `<span>`, not buttons. The flip buttons are at least 44px and share the focus ring defined in I0's tokens, which is checked against both the paper face and the yellow face.
- Q: Text on cork? → A: The "The evidence" H2 sits on an ink or paper plate (white on cork is about 3.3:1, which fails).
- Wow (accepted): each receipt's sparkline draws the bullish line across it as a dashed ink threshold, using `spark` plus the config threshold, so the distance to "BULLISH IF" is readable without color.

### Session 2026-12-09b (data licensing: human-read signals)

- Q: How does a human-read receipt look? → A: The same paper receipt. "READ BY A HUMAN · Dec 8" replaces the source row, and the note becomes the value line. The "chart ↗" link is the 44px source row. "Good until Dec 15" sits in the small print. It has no sparkline (the threshold wow skips these cards). The card back shows the config reading guide ("Bullish if…").

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Rumor next to receipt (Priority: P1)

A visitor scrolls to "The evidence" and sees, for every signal, the parody post that started the rumor next to its receipt: what the data says now, the stamp, and the lines between bullish and bearish, with a link to the source and the as-of date.

**Why this priority**: Rumors → Receipts is the product's core metaphor.

**Independent Test**: Render from the Dec 8 fixture and check every card's post and receipt fields against the config and the data.

**Acceptance Scenarios**:

1. **Given** the Dec 8 fixture, **When** the evidence section renders, **Then** there is one card per signal in the data, grouped by status in the order Bullish, Improving, Pending, Bearish, Neutral. (check: e2e)
2. **Given** any card, **When** the post renders, **Then** it shows the cartoon-initials avatar, the parody name, "Overheard on X · parody" or "Overheard on Facebook · parody", and the rumor text. No @handle and no photo appear. (check: e2e)
3. **Given** any receipt, **When** it renders, **Then** it shows the label, the stamp word on its status color, the big value and note, "▲ BULLISH IF …" and "▼ BEARISH IF …", the source name linked to its URL, and "as of <date>". (check: e2e)
4. **Given** a human-read signal (`spy`, `aiTrade`, `hySpread`), **When** its receipt renders, **Then** it shows a "READ BY A HUMAN · <date>" label, the owner's note, a 44px "chart ↗" link and the expiry date, and it shows no value, sparkline or copied figure. An expired reading uses the stale treatment. (check: e2e)

---

### User Story 2 - Flip for "why it matters" (Priority: P1)

A visitor taps "↻ Flip: why it matters" on any card. That card alone turns to its yellow back, which shows the label and weight, why it matters, what to watch for and the source. "↻ Flip back to receipt" returns it. Keyboard and screen-reader users get the same experience.

**Why this priority**: The flip is the only explainer on the page (PRD §3), and it is a PRD §12 acceptance check.

**Independent Test**: Use Playwright to click and press keys on two cards and confirm that only the target card changes and `aria-expanded` updates.

**Acceptance Scenarios**:

1. **Given** two cards showing receipts, **When** the visitor activates the flip button on card A, **Then** card A shows its back and card B is unchanged. (check: e2e)
2. **Given** keyboard focus on a card's flip button, **When** Enter or Space is pressed, **Then** the card flips, the same persistent button's `aria-expanded` toggles between false and true, focus stays on that button, the inactive face is `inert` (it can't be tabbed into or read), and nothing is announced through `aria-live`. (check: e2e)
3. **Given** a flipped card, **When** "↻ Flip back to receipt" is activated, **Then** the receipt returns in place. (check: e2e)
4. **Given** `prefers-reduced-motion: reduce`, **When** a card flips, **Then** the content swaps instantly with no flip animation. (check: e2e)

---

### User Story 3 - Honest states (Priority: P2)

A visitor can tell at a glance when a reading is stale, when a signal is Neutral, when a tile is only context (jobs) or an upcoming event (Fed decision, CPI date), and what each stamp means for stocks.

**Why this priority**: Principle 2, receipts not vibes. A stale number must never look fresh.

**Independent Test**: Render fixture variants that contain stale, Neutral, context and event signals.

**Acceptance Scenarios**:

1. **Given** a signal marked stale, **When** its receipt renders, **Then** the receipt switches from paper to the `#E2D9C3` treatment with a dashed border and a "STALE · last updated <date>" strip (text plus icon), still showing the value and the source, keeps contrast at 4.5:1 or better, and uses no opacity. (check: screenshot)
2. **Given** a Neutral signal, **When** its stamp renders, **Then** it reads "NEUTRAL" on the `#E2D9C3` zone token with ink text and a dashed 2px ink border. (check: e2e)
3. **Given** the jobs signal, **When** it renders, **Then** it is labeled as context (weight "context") rather than given a percentage weight. **Given** an event tile, **Then** it shows the event date and its status. (check: e2e)
4. **Given** the evidence section, **When** it renders, **Then** the stamp legend comes first, showing BULLISH, IMPROVING, PENDING and BEARISH with today's count for each, followed by "= what it means for stocks". Every stamp carries its word, so color never carries meaning alone. (check: e2e)

---

### User Story 4 - Mobile evidence (Priority: P2)

On a 390px phone, the cards stack in a single column with the same flip behavior. Only the first 4 show until the visitor taps "Show all signals".

**Why this priority**: Phones are the launch audience, and the full grid is long.

**Independent Test**: Playwright at 390px.

**Acceptance Scenarios**:

1. **Given** a 390px viewport, **When** the evidence renders, **Then** the cards are a single column, 4 are shown, and a "Show all <n> signals ↓" button is at least 44px tall. (check: e2e)
2. **Given** the visitor activates "Show all", **When** the list expands, **Then** every card shows, focus moves to the first newly shown card (an `<article tabindex="-1">` with a heading), a `role="status"` message says "Showing all <n> signals", the control becomes "Show fewer" without losing focus, and nothing scrolls horizontally. (check: e2e)

### Edge Cases

- A signal in the data has no config entry. It is not rendered, and the build fails loudly. Config and data must agree.
- Very long rumor text, or a long value note, wraps inside the card at 270px wide without overflowing.
- The card grid uses `repeat(auto-fill, minmax(270px, 1fr))`. With an odd number of cards, the last row may be partly empty.
- Card tilts of ±2.5° come from a deterministic per-card value, so screenshots are stable between runs.
- When every card is stale (the pipeline is down), the section shows a single note above the grid: "Data delayed: showing the last known receipts".

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The evidence section MUST render one signal card per signal in the board, grouped by status in the order Bullish, Improving, Pending, Bearish, Neutral, in a responsive grid of cards at least 270px wide.
- **FR-002**: Each card's post MUST show cartoon initials with the persona color, the parody name, "Overheard on <X|Facebook> · parody" and the rumor text from config. It MUST NOT show an @handle, a real name or a photo.
- **FR-003**: Each receipt front MUST show the label, the stamp (word plus color), the value, the note, the BULLISH IF and BEARISH IF lines, the source link and the as-of date.
- **FR-004**: Each card MUST flip in place to a back showing the label · weight, "Why it matters", "Watch for", the source, and a flip-back control. Only the activated card changes.
- **FR-005**: Flipping MUST work by pointer and keyboard and expose `aria-expanded` on the control. Without reduced motion it may animate; with reduced motion it MUST NOT.
- **FR-006**: Stale signals MUST render with the `#E2D9C3` stale treatment and a "STALE · last updated <date>" strip, without opacity. Neutral MUST render as a "NEUTRAL" stamp on `#E2D9C3` with a dashed border. The two treatments stack.
- **FR-007**: Context (jobs) and event tiles (`fomc`, `cpiDate`) MUST render with their own labeling instead of a percentage weight: jobs shows "CONTEXT ONLY"; an event tile shows its date and a countdown ("in 1 day, 4 h"), plus a parody post from config (for example "Calendar Bro").
- **FR-008**: A stamp legend with today's count per status MUST come before the grid, followed by "= what it means for stocks".
- **FR-009**: At 390px, the cards MUST be a single column showing the first 4, with a "Show all signals" control that reveals the rest and moves focus to the first newly shown card.
- **FR-010**: Human-read signals MUST render the human-read receipt (label, note, chart link, read date, expiry) with no value or sparkline (licensing, PRD §5 and §7). Every interactive element MUST be at least 44px, and colors MUST come from the theme tokens.

### Key Entities

- **Scored signal** (read-only, from `latest.json`): id, value, display, note, score, status, `stale`, `asOf`, `spark`.
- **Signal definition** (config): label, post (name, initials, where, text), avatar color, `bullIf`, `bearIf`, `why`, `watchFor`, weight or kind, source (name, URL).
- **Status**: Bullish, Improving, Pending, Bearish, Neutral, each with its word and token colors (PRD §2).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the cards render every receipt field, a working source link and an as-of date (an automated check over all cards).
- **SC-002**: Flipping any one card changes exactly one card's content in 100% of the tested pairs, by click and by keyboard.
- **SC-003**: Zero rendered posts contain "@" or a real-person name. A guard test over the config and the rendered DOM enforces this.
- **SC-004**: At 390px, zero horizontal overflow and 100% of the controls at least 44px.
- **SC-005**: A visitor can identify each card's status without color, because every stamp shows its word.

## Assumptions

- Avatar colors come from the design's persona palette, mapped per signal in config.
- The sparkline is a small hand-drawn SVG (no chart library) showing the `spark` values. It appears on every receipt that has spark data, which excludes human-read signals.
- The page slot and the section heading position belong to I0's page shell (hub-owned).
- Weight is shown as a percentage, for example "WEIGHT 10%".

## Out of Scope

- Hero, gauge, verdict and outro (002).
- Computing statuses or staleness (001).
- Share images (005).
- The override badge (v1.1).
