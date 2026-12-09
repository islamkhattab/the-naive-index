# Contract: ShareTrigger and ShareStatus (s2 → s5)

The source is spec 002 Clarifications and collisions.md C10. s2 owns `components/ShareTrigger.tsx`. s5 consumes it and does not edit it.

## Exports (`components/ShareTrigger.tsx`, `"use client"`)

```ts
export type ShareTriggerProps = {
  variant: "button" | "pill"; // desktop "Share today's vibe" button | mobile "SHARE" pill
  onOpen?: () => void;        // when given, called instead of the default behavior
};
export function ShareTrigger(props: ShareTriggerProps): JSX.Element;
export function ShareStatus(): JSX.Element; // the single live region, rendered once by s2
export const SHARE_OPEN_EVENT = "naive:share-open";
export const SHARE_STATUS_EVENT = "naive:share-status"; // detail: { message: string }
```

## Behavior
1. It renders a `<button type="button">` with `aria-haspopup="dialog"` and a box of at least 44×44.
   - `button` variant: visible text `site.share.button`.
   - `pill` variant: visible text `site.share.pill`, with `aria-label` = `site.share.pillLabel`.
2. On activation:
   1. If `onOpen` is set, it calls `onOpen()` and stops.
   2. Otherwise it dispatches `new CustomEvent(SHARE_OPEN_EVENT, { cancelable: true })` on `window`. If `dispatchEvent` returns `false`, a listener (s5's `ShareSheet`) has taken over, and it stops.
   3. Otherwise it runs `navigator.clipboard.writeText(site.url)`.
      - On success it dispatches `SHARE_STATUS_EVENT` with `site.share.copied` ("Link copied").
      - On rejection, or when no clipboard API exists, it dispatches `site.share.copyFailed` with the URL filled in.
3. `ShareStatus` renders `<p id="share-status" role="status" aria-live="polite">`. It is visible: a paper chip, ink text, fixed position bottom-center, and it reserves no layout space. It shows the latest message and clears it after 4 s. s5 may dispatch `SHARE_STATUS_EVENT` to reuse it, for example "Image saved".
4. There are no other side effects: no network, no analytics, no navigation.

## s5 wiring (no s2 file edits)
```ts
useEffect(() => {
  const open = (e: Event) => { e.preventDefault(); setOpen(true); };
  window.addEventListener(SHARE_OPEN_EVENT, open);
  return () => window.removeEventListener(SHARE_OPEN_EVENT, open);
}, []);
```

## Tests that pin the contract (s2)
- e2e `hero.spec.ts`:
  - both triggers have `aria-haspopup="dialog"` and are ≥ 44px;
  - a click with no listener copies the link, and `#share-status` reads "Link copied" (with clipboard permission granted);
  - a listener that calls `preventDefault()` suppresses the copy (injected with `page.addInitScript`).
