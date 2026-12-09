# Contract: ShareSheet and share metadata (s5, consuming the s2 share contract)

Upstream: `specs/002-corkboard-hero/contracts/share-trigger.md`. s5 edits no s2 file.

## `components/ShareSheet.tsx` (`"use client"`, slot already mounted once by `app/page.tsx`)
```ts
export function ShareSheet(props: { board: Latest }): JSX.Element;
```
- Renders `<dialog id="share-sheet" aria-labelledby="share-sheet-title">`, closed at load. No `<img>` is in the DOM before the first open.
- Listens on `window` for `naive:share-open` (`SHARE_OPEN_EVENT` imported from `components/ShareTrigger.tsx`):
  1. remember `document.activeElement` as the invoker;
  2. `dialog.showModal()`;
  3. if `dialog.open` → `event.preventDefault()` (the trigger stops); otherwise do nothing and the trigger copies the link.
- Close paths: Escape (native `cancel`), the Close button (`min-h-11 min-w-11`, visible text from `cards.sheet.close`). On `close`, focus returns to the invoker and the copy state resets.
- Content, top to bottom: title (`h2#share-sheet-title`), three card tiles (thumbnail, card name, Download link), action row (Copy link, Post to X, Post to LinkedIn), in-dialog status line (`role="status" aria-live="polite"`), clipboard fallback field when needed.
- Thumbnails: `next/image`, `unoptimized`, `src="/cards/<file>?v=<date>"`, fixed `width`/`height` from the card spec scaled to the tile, `loading="lazy"`, `alt` from the card spec.
- Download: `<a href="/cards/<file>?v=<date>" download="naive-index-<id>-<YYYY-MM-DD>.png">`.
- Copy link: `navigator.clipboard.writeText(copyUrl)` → status "Link copied"; rejection or no API → status with fallback text, plus `<input readonly value={copyUrl}>` labelled and selected on focus.
- Post to X: `<a target="_blank" rel="noopener noreferrer" href="https://x.com/intent/post?text=<encoded share text>">`.
- Post to LinkedIn: `<a … href="https://www.linkedin.com/sharing/share-offsite/?url=<encoded site.url + /?d=YYYY-MM-DD>">`.
- Layout: a pinned paper sheet (paper token, ink border, red pin only as a pin), sticker buttons (highlighter / paper fills with ink text and border). ≥ 1024px: three tiles in a row. < 640px: single column, `max-height: 100dvh`, internal scroll, `overscroll-behavior: contain`, no horizontal scroll at 390px. Every control ≥ 44px.
- No network beyond loading the three same-origin thumbnails after open; no analytics.

## `app/share-meta.ts`
```ts
export function shareMetadataFor(board: Latest): Metadata;   // pure, unit-tested
export const shareMetadata: Metadata;                         // = shareMetadataFor(board from app/board.ts)
```
Emitted tags (Dec 8 board, site.url = https://the-naive-index.pages.dev):
- `og:image` = `https://the-naive-index.pages.dev/cards/og.png?v=2026-12-08`, `og:image:width` 1200, `og:image:height` 630, `og:image:alt` = OG card alt, `og:image:type` image/png
- `og:title`, `og:description`, `og:url` = site.url, `og:site_name`, `og:type` website
- `twitter:card` = summary_large_image, `twitter:image` (same URL), `twitter:image:alt`, `twitter:title`, `twitter:description`
