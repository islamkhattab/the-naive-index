# Feature Specification: Share Cards and Share Sheet

**Feature Branch**: `s5-share` (stream s5, wave 2, cut from `mvp` after wave 1 merges)

**Created**: 2026-12-09

**Status**: Approved by the operator (2026-12-09)

**Input**: User description: "Render the OG link preview, the 'Did this post age well?' card and the Daily receipt card as static PNGs from latest.json, set the link-preview meta tags, and let visitors share today's vibe through a share sheet (download, copy link, post to X, post to LinkedIn)."

**Sources**: PRD §8 (cards, sizes, contents, share sheet, prefilled text), §2 (tokens, fonts), §6 (`lastFlip`), §11 (disclaimer on every card), §12 (OG validates in the X and LinkedIn inspectors). PRD §10 was amended on 2026-12-09 to move these cards into the MVP. Constitution principles 2, 5, 7, 8 and 9.

**Screens**:
- `docs/designs/The Naive Index-project/OG.dc.html` (1200×630).
- `ReceiptCard.dc.html` (1200×675, "Did this post age well?").
- `SquareCard.dc.html` (1080×1080, Daily receipt).
- **Missing screen, the share sheet:** built from the sticker and paper-sheet patterns (principle 9). It is a pinned paper sheet showing the three card thumbnails and four sticker buttons.
- **What changes:**
  - The design's "BUSTED" stamp becomes a status word (principle 9).
  - Every card shows the full disclaimer line, not just "Not financial advice".

## Clarifications

### Session 2026-12-09 (spec review: domain + UI/UX reviewers, hub decisions)

- Q: Which rendering tool, given Satori's limits? → A: `satori` + `@resvg/resvg-js` (exact pins) in `scripts/render-cards.tsx`, not `@vercel/og`. Satori supports flexbox only, takes no Tailwind classes, needs TTF/OTF/WOFF buffers (not WOFF2) and has no glyph fallback. The card JSX lives in `cards/`. Fonts are committed under `assets/fonts/` (no network, FR-009). PNGs contain no timestamps or metadata. The determinism test is a byte-hash of a golden render on the CI Linux runner only.
- Q: OG on a static export with daily images? → A: Use `metadataBase` from `config/site.ts` (the Pages URL until a domain is bought) and add a `?v=<asOf date>` cache-buster to the image URL. Shared page URLs get `?d=YYYY-MM-DD` appended, because platforms cache unfurls for about 7 days.
- Q: Which signal appears on the OG card? → A: One shared, tested `pickFeaturedSignal()`: the `lastFlip` signal, otherwise the largest |score|, with ties broken by weight. It is used by both the OG card and the age-well card.
- Q: What are the sheet's dialog contract and mobile layout? → A:
  - It mounts once in the layout and is wired to 002's `ShareTrigger` `onOpen`.
  - It uses native `<dialog>` with `showModal()`, the background `inert`, and `aria-labelledby`.
  - Escape closes it, and so does a visible Close button of at least 44px. Focus returns to the invoker.
  - On mobile, thumbnails are a single column with `max-height: 100dvh`, internal scroll and `overscroll-behavior: contain`.
  - Thumbnails have alt text, fixed dimensions and lazy loading, and mount only when the sheet opens, so they don't affect Lighthouse.
  - Download is a plain `<a download>` with a dated filename.
- Q: Alt text and text fitting? → A: Each card spec carries alt text (e.g. "Patience-o-Meter 45, 47 Tabs Open, 2 bullish, 3 bearish"), used by the thumbnails and by `og:image:alt` and `twitter:image:alt`. Every dynamic string has a max length with an ellipsis. A snapshot covers a long label and a 12-line receipt.
- Q: PRD prefilled text vs the X `url` parameter? → A: The PRD text is kept exactly, with the domain in the text. No separate `url` parameter is sent, so the link isn't duplicated.
- Q: FRED attribution on the cards? → A: Cards that show FRED values carry the short notice "Data: FRED®, not endorsed by the St. Louis Fed" next to the disclaimer.
- Wow (accepted): the Daily receipt looks like a real thermal receipt: perforated zigzag edges, a barcode drawn from the date and index, and a deterministic "receipt no." derived from `asOf`. Its output is identical for the same board.

### Session 2026-12-09b (data licensing: human-read signals)

- Q: Human-read signals on cards? → A: The Daily receipt lists them with their mark and a "(human-read)" suffix, with no figure. If the featured signal is human-read, the age-well card shows its note and "READ BY A HUMAN · <date>" in place of value and sparkline.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The link preview sells the click (Priority: P1)

When someone pastes the site link on X or LinkedIn, a rich preview appears. It shows the corkboard, today's Patience-o-Meter number and zone, one pinned post with its stamp, the mascot and the domain.

**Why this priority**: The launch is a link post, and the preview is the first impression (an MVP item).

**Independent Test**: Render the OG image from the Dec 8 fixture, check its size and contents, and check the page's meta tags.

**Acceptance Scenarios**:

1. **Given** the Dec 8 fixture, **When** the cards are rendered, **Then** an OG image of 1200×630 exists with the number 45, the zone "47 Tabs Open", the zone strip with its marker, one pinned post with its stamp, the mascot polaroid, the tagline sticky, the domain on caution tape, and the disclaimer. (check: screenshot)
2. **Given** the built page, **When** its head is read, **Then** `og:image` and `twitter:image` are `${site.url}/cards/og.png?v=<asOf date>`. `og:image:width` 1200, `og:image:height` 630, `og:image:alt`, `og:title`, `og:description` and `twitter:card=summary_large_image` are present. (check: unit)
3. **Given** the deployed URL, **When** it is checked in the X and LinkedIn post inspectors, **Then** both show the large preview. (check: manual)

---

### User Story 2 - Share today's vibe (Priority: P1)

A visitor taps "Share today's vibe" (or SHARE on mobile). A share sheet opens with all three cards. The visitor can download any card, copy the link, or open X or LinkedIn with a prefilled post.

**Why this priority**: Sharing is the growth loop of the one-month experiment.

**Independent Test**: Playwright opens the sheet and exercises each action at 1280px and 390px.

**Acceptance Scenarios**:

1. **Given** the page, **When** the Share button is activated, **Then** a dialog opens showing the three card thumbnails, focus moves into the dialog, and Escape or the close control returns focus to the Share button. (check: e2e)
2. **Given** the open sheet, **When** "Download" is chosen for a card, **Then** that card's PNG downloads with a dated filename. (check: e2e)
3. **Given** the open sheet, **When** "Copy link" is chosen, **Then** the site URL is copied and a visible "Link copied" confirmation appears. (check: e2e)
4. **Given** the open sheet, **When** "Post to X" is chosen, **Then** `https://x.com/intent/post?text=…` opens with the PRD text "Today's market vibe: 45 — 47 Tabs Open. 2 bullish, 3 bearish. naiveindex.com", built from the data. **When** "Post to LinkedIn" is chosen, **Then** `https://www.linkedin.com/sharing/share-offsite/?url=…` opens for the site URL with `?d=YYYY-MM-DD` appended, so each day's share gets a fresh unfurl. LinkedIn can't prefill text. (check: e2e)
5. **Given** a 390px viewport, **When** the sheet is open, **Then** it fits without horizontal scroll and every control is at least 44px. (check: e2e)

---

### User Story 3 - "Did this post age well?" (Priority: P2)

The most recent stamp flip becomes a shareable verdict on a parody post. A black card shows the post next to its receipt: the value, what it needed, how it reads now, a sparkline, and a big stamp.

**Why this priority**: It's the most meme-able card, built on the Rumors → Receipts idea.

**Independent Test**: Render from fixtures with and without a `lastFlip`.

**Acceptance Scenarios**:

1. **Given** a board whose `lastFlip` names `yield10` (improving → bearish), **When** the card renders, **Then** it is 1200×675 on black, with "Did this post age well?", the Bond Guy parody post with its "Overheard on X · parody" label and no handle, a receipt showing the value 5.03%, "NEEDED" followed by the signal's config `bullIf` copy (for example "NEEDED UNDER 4.5%"; hub decision on s5 HR-4, config wins over the design's literal), "READS AS BEARISH", the sparkline and "SRC: FRED DGS10", a big BEARISH stamp, the domain and the disclaimer. (check: screenshot)
2. **Given** a board with no `lastFlip`, **When** the card renders, **Then** it uses the scored signal with the largest |score|, with ties broken by weight. (check: unit)

---

### User Story 4 - Today's market, itemized (Priority: P2)

A square receipt card lists every signal as a line item with its mark, the counts, "TOTAL VIBE = <index>", the zone, the cashier "Some Guy on X" and "No refunds. Not financial advice."

**Why this priority**: It's the Instagram and LinkedIn square format, and it shows the whole board in one image.

**Independent Test**: Render from the Dec 8 fixture.

**Acceptance Scenarios**:

1. **Given** the Dec 8 fixture, **When** the card renders, **Then** it is 1080×1080 on yellow, with "Today's market, itemized", one line per signal marked ▲ BULL / ↗ IMPROVING / … PENDING / ▼ BEAR (or NEUTRAL), the counts, "TOTAL VIBE 45", "47 Tabs Open", the cashier line, the date and time in ET, the domain and the disclaimer. (check: screenshot)

### Edge Cases

- **Many signals.** The Daily receipt still fits 12 line items at 1080×1080. Longer labels are truncated with an ellipsis, never overflowing the card.
- **Never-read signals (hub note, 2026-12-09).** A signal whose score is `null` (never read) is never the featured signal. The Daily receipt lists it as "not read yet".
- **Stale board.** If the board is stale, the cards show the board's `asOf` date and time, never the render time.
- **Fonts.** Card fonts (Anton, Permanent Marker, Space Mono, Inter) are embedded at render time, so the PNGs look the same on every machine.
- **No clipboard.** If clipboard access is denied, "Copy link" shows the URL in a selectable field instead.
- **Prefilled text.** The text uses the live index, zone and counts. It never contains an @handle.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST render three static PNGs from `latest.json` at build or pipeline time, using the PRD §2 tokens and fonts:
  - the OG image (1200×630);
  - "Did this post age well?" (1200×675);
  - the Daily receipt (1080×1080).
  The cards use dedicated flexbox layouts, reuse 002's plain-SVG Gauge and Mascot, use vendored TTF fonts, and draw status marks as inline SVG icons rather than glyphs. Each PNG is at most 300 KB.
- **FR-002**: Every card MUST include the disclaimer "Entertainment and personal journaling. Not financial advice. Data may be delayed." (shortened only where PRD §8 specifies "No refunds. Not financial advice.") and the domain.
- **FR-003**: The OG image MUST show the corkboard, the meter sheet (number, zone, strip with its marker), the featured signal's pinned post (with its "Overheard on … · parody" label) and its stamp, the mascot polaroid, the tagline sticky and the domain on caution tape. The featured signal is chosen by the same tested selector as FR-004.
- **FR-004**: The "Did this post age well?" card MUST feature the `lastFlip` signal, or the fallback signal when there is no flip: its parody post, its receipt (value, needed, reads-as, sparkline, source) and a status-word stamp.
- **FR-005**: The Daily receipt MUST list every signal as a line item with its status mark, the counts, the TOTAL VIBE index, the zone, the cashier line and the date and time in ET.
- **FR-006**: The page MUST expose Open Graph and Twitter meta tags whose image is the absolute URL of the OG PNG.
- **FR-007**: The Share buttons (desktop and mobile) MUST open an accessible dialog: focus moves inside it, Escape closes it, focus returns afterwards, and it is labelled. The dialog shows the three cards.
- **FR-008**: The share sheet MUST offer Download per card, Copy link (with a fallback), Post to X (intent with the prefilled text from PRD §8) and Post to LinkedIn (share URL).
- **FR-009**: Card rendering MUST be deterministic for the same board (identical inputs produce identical PNGs) and MUST NOT need network access, so the pipeline (004) can call it.
- **FR-010**: Card rendering for all three cards MUST complete in under 20 seconds, within the pipeline's 2-minute budget.

### Key Entities

- **Board** (read-only): index, zone, verdict counts, signals, `lastFlip`, `asOf`.
- **Card spec**: card id, size, filename, alt text.
- **Share text**: the template from PRD §8, filled with the index, zone and counts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The X and LinkedIn inspectors both show the large preview for the production URL before launch.
- **SC-002**: All three PNGs have exactly the specified dimensions, and 100% of them contain the disclaimer and the domain (a visual check plus a test on the rendered text input).
- **SC-003**: A visitor can download a card, copy the link, or open a prefilled X post in at most 2 taps from the Share button.
- **SC-004**: Rendering the three cards takes under 20 seconds, and the same board produces the same output files.
- **SC-005**: The share sheet passes keyboard-only use: open, move between actions, close and return focus.

## Assumptions

- **Rendering tool.** Cards are rendered with Satori / `@vercel/og` as static PNGs into the static export (constitution, Technology & Constraints).
- **Domain.** The domain comes from site config. Until a domain is bought, the Pages URL is used.
- **Reused art.** The mascot and gauge art are reused from 002's SVG components so the cards match the page.
- **Mobile sharing.** The native share API is deferred (see `DEFERRED.md`).
- **Pipeline integration.** The pipeline (004) calls the render step after writing `latest.json`. Until 004 lands, the cards render at build time from the fixture or the committed data.

## Out of Scope

- History chart images (v1.1).
- Per-signal share pages.
- Analytics on share clicks, beyond Cloudflare Web Analytics page views.
