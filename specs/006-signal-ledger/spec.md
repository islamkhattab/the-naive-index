# Feature Specification: Signal ledger and evidence order

**Feature Branch**: `s6-ledger` (stream s6, wave 2)

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "Evidence ordered by weight by default with a toggle to group by trend; a new 'The whole checklist' receipt above the outro listing every signal with its weight, value and stamp, ending in 'The math at a glance'; 'How the needle moves' links to it." (operator request, 2026-12-09)

**Sources**: PRD §3 (layout), §5 (signals and weights), §6 (math, status, verdict). Constitution principles 2, 3, 8 and 9. This spec reuses existing board patterns: the evidence cards and stamps (spec 003), the lined-paper and manila notes (spec 002), and the receipt motif. It needs no new design screen. PRD wins over designs.

## Clarifications

### Session 2026-12-09 (hub defaults, from the operator's request)

- Q: Which rows does the checklist list? → A: The 9 scored signals plus the `jobs` context tile, which shows "context only" in place of a weight. The event tiles (`fomc`, `cpiDate`) are calendar dates, not signals, so they are left out.
- Q: Where does each row's one-line summary come from? → A: A new short `summary` copy field per signal in config, at most 80 characters. Adding it is a hub request on the signal config schema.
- Q: What is the order inside "By weight" when weights tie? → A: Config order, so the result is stable and predictable.
- Q: Does the toggle survive a reload? → A: No. Each visit starts on "By weight". Nothing is stored (constitution principle 5: no cookies).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read the evidence by importance (Priority: P1)

A visitor scrolls to "The evidence" and sees the heaviest signals first, so the cards that move the needle most are read first. One tap switches to grouping by trend (Bullish, Improving, Pending, Bearish, Neutral) when they want to see the stamps together.

**Why this priority**: The evidence board is the core of the page. Ordering by weight answers "what matters most" without reading every card.

**Independent Test**: Load the Dec 8 fixture page. Check the default card order, toggle to "By trend" and back, and check card state and order each time.

**Acceptance Scenarios**:

1. **Given** the page loads, **When** the visitor reaches the evidence, **Then** "By weight" is selected (pressed), and cards run from the highest weight to the lowest. Ties follow config order. Weight-0 tiles (`jobs` and the event tiles) come last. (check: e2e)
2. **Given** "By weight" is selected, **When** the visitor activates "By trend" by click, Enter or Space, **Then** the cards regroup under the status headers in the order Bullish, Improving, Pending, Bearish, Neutral (the spec 003 behaviour), "By trend" shows as pressed and "By weight" shows as not pressed. (check: e2e)
3. **Given** a card is flipped to its back, **When** the visitor switches the order, **Then** that card is still flipped, keyboard focus stays on the toggle, and no other card changes state. (check: e2e)
4. **Given** a 390px screen, **When** the page loads, **Then** the first 4 cards shown are the 4 heaviest, and "Show all signals" reveals the rest. In "By trend" the existing spec 003 mobile behaviour applies. (check: e2e)
5. **Given** the toggle, **Then** each option is a real button with `aria-pressed`, is at least 44×44px, is reachable by keyboard with a visible focus ring, and carries its meaning in its words, not in colour. (check: e2e)

---

### User Story 2 - See the whole checklist on one receipt (Priority: P1)

Just above "Who pinned all this?", a long receipt strip pinned to the cork lists every signal: its name, what it watches in one line, its weight, its current value with the as-of date, and its stamp. A total line reads 100%. The visitor sees the whole method at a glance without flipping any card.

**Why this priority**: The operator asked for this explicitly. It turns the board into one readable table and shows that the weights add up.

**Independent Test**: Render the page from the Dec 8 fixture. Read the receipt rows and compare them with config and with the board data.

**Acceptance Scenarios**:

1. **Given** the Dec 8 board, **When** the checklist renders, **Then** it shows the 10 rows (9 scored signals and `jobs`) sorted by weight, highest first. Each row shows the label, its one-line summary, its weight in percent ("context only" for `jobs`), its value with "as of <date>" (or "not read yet" for a never-read signal), and its stamp word. (check: unit)
2. **Given** the checklist, **Then** a total row shows 100%. Every weight shown comes from the signal config, so the table can't drift from the math. If the scored weights don't sum to 100%, the build fails. (check: unit)
3. **Given** a stale signal, **Then** its row is marked stale with the word "stale", in the same treatment as its card, and not by colour alone. (check: unit)
4. **Given** a 390px screen, **Then** each row stacks into a two-line receipt line (label and stamp on one line, value and weight on the next) and nothing scrolls horizontally. (check: e2e)
5. **Given** the page, **Then** the section sits after the evidence and directly before "Who pinned all this?", and it has a heading that a screen reader announces. (check: e2e)

---

### User Story 3 - The math at a glance, one click from the gauge (Priority: P2)

The receipt ends with "The math at a glance", four short lines covering scoring, the index, the verdict and staleness. "How the needle moves", near the gauge, stays the plain-words version and gains a "Read the full math" link that jumps to this footer.

**Why this priority**: It gives curious readers the precise rules without cluttering the hero.

**Independent Test**: Click "Read the full math" at both widths. Check the scroll target, focus and the four lines of copy.

**Acceptance Scenarios**:

1. **Given** the checklist footer, **Then** it shows four lines, in this order:
   - each signal scores −2…+2 from its band table;
   - the index is the weighted average mapped to 0–100, with never-read signals left out and the rest rescaled;
   - the verdict is the first matching row of the rule table;
   - data older than 2 US trading days goes grey and stale.
   All four lines come from config copy. (check: unit)
2. **Given** "How the needle moves", **When** the visitor activates "Read the full math", **Then** the page moves to "The math at a glance", focus lands on its heading, and at 390px the heading is not hidden under the sticky top bar. (check: e2e)
3. **Given** reduced motion is preferred, **When** the link is used, **Then** the jump is instant, with no smooth scrolling. (check: e2e)

### Edge Cases

- A never-read signal: its row shows "not read yet", its stamp is Neutral with the word visible, and its weight still appears. A note on the total row says never-read signals are left out of the index and the rest are rescaled, which matches the math footer.
- An active override (allowed only once the override badge ships, see DEFERRED): out of scope here. The row shows the board value like any other.
- Long labels or summaries at 320px wrap inside the receipt and never widen the page.
- In "By weight", the mobile "Show all signals" control behaves exactly as in spec 003: it reveals and moves focus, then hides.
- With JavaScript unavailable, the static page shows "By weight" order, and the toggle buttons are not shown as working controls.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The evidence board MUST offer a two-option order toggle ("By weight" and "By trend"), with "By weight" selected on every page load and no preference stored.
- **FR-002**: "By weight" MUST order cards by weight, highest first, then by config order, with weight-0 tiles last. "By trend" MUST keep the spec 003 grouping by status.
- **FR-003**: Switching the order MUST NOT change any card's flipped state, nor the mobile expanded state, and keyboard focus MUST stay on the toggle.
- **FR-004**: The page MUST show a "The whole checklist" section directly before the outro ("Who pinned all this?") and after the evidence.
- **FR-005**: The checklist MUST list the 9 scored signals and the `jobs` context row, sorted by weight. Each row MUST show the label, a one-line summary, the weight (or "context only"), the value with its as-of date (or "not read yet"), the stamp word and a stale marker when stale.
- **FR-006**: The checklist MUST show a total row of 100%, with weights derived from the signal config. The build MUST fail if the scored weights don't sum to 100%.
- **FR-007**: The checklist MUST end with "The math at a glance": four lines covering scoring, the index (with the never-read rule), the verdict and staleness, matching PRD §6 and the engine.
- **FR-008**: "How the needle moves" MUST link to "The math at a glance". The link moves focus to its heading, and the sticky mobile bar must not cover that heading.
- **FR-009**: All new copy (toggle labels, section and footer headings, the four math lines, the per-signal summaries, "context only" and the total label) MUST live in config. Colours MUST come from theme tokens, and red only for pins and yarn.
- **FR-010**: At 320, 390 and 1280px nothing MUST scroll horizontally. Every new control MUST be at least 44px and keyboard operable. Reduced motion MUST be respected.

### Key Entities

- **Order mode**: "weight" or "trend". It lives only in the page while it is open.
- **Checklist row**: label, summary, weight (or context only), value display, as-of, stamp and stale. It is derived from the signal config and the board. It is not stored.
- **Math footer copy**: four lines of config copy.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On first view of the evidence, the 3 heaviest signals are the first 3 cards, at both widths.
- **SC-002**: A visitor can find any signal's weight and current stamp in the checklist without flipping a card, in one scroll.
- **SC-003**: The checklist's weights always total 100%, and a config change that breaks this fails the build. That gives 0 drifting numbers.
- **SC-004**: Lighthouse Accessibility stays ≥ 95 and Performance ≥ 90 on mobile after the change, with no horizontal scroll at 320, 390 or 1280.
- **SC-005**: From the gauge area, the full math is one activation away.

## Assumptions

- The stamp, the stale treatment and the receipt motif reuse existing components and tokens. No designer pass is needed (operator, 2026-12-09).
- The `summary` field is added to the signal config by a hub request. Its copy is written by the hub from each signal's existing `why` and `watchFor`, and the operator reviews it.
- The PRD gains this section in §3 and both features in §10's MVP list. The operator approved this in chat on 2026-12-09.
- s6 touches spec 003's evidence component (the order toggle) and spec 002's HowItMoves (the link). Both specs are merged, so s6 owns these edits in wave 2, and the collision table records it.
- Out of scope: storing the preference, filtering, other sort keys, the override badge (DEFERRED), and showing the full verdict rule table (the footer states the rule in one line).
