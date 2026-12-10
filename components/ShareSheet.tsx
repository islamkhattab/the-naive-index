"use client";
/**
 * The share sheet (spec 005 US2, contracts/share-sheet.md): a native <dialog> opened by the s2 trigger's
 * `naive:share-open` event. Pinned paper sheet, three card thumbnails, sticker buttons. showModal() makes the rest
 * of the page inert and gives Escape, focus containment and focus return for free; we restore focus explicitly too.
 * Thumbnails mount on first open so nothing loads before the click. Copy comes from config/cards.ts.
 */
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { shareModel } from "@/cards/model";
import { SHARE_OPEN_EVENT, type ShareOpenDetail } from "@/components/ShareTrigger";
import { cards } from "@/config/cards";
import { fill } from "@/lib/hero";
import type { Latest } from "@/lib/schema";

const sticker =
  "inline-flex min-h-11 min-w-11 items-center justify-center border-[3px] border-ink px-4 font-display text-lg tracking-wide text-ink shadow-[3px_3px_0_var(--color-ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none motion-reduce:transition-none";

const tilt = ["-rotate-1", "rotate-1", "-rotate-[0.5deg]"] as const;
const THUMB_W = 360;

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled])";

/** Keep Tab inside the dialog: wrap from the last control to the first and back (SC-005). */
function trapTab(e: React.KeyboardEvent<HTMLDialogElement>) {
  if (e.key !== "Tab") return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  } else if (e.shiftKey && (active === first || active === e.currentTarget)) {
    e.preventDefault();
    last.focus();
  }
}

type CopyState = "idle" | "copied" | "fallback";

export function ShareSheet({ board }: { board: Latest }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const invoker = useRef<HTMLElement | null>(null);
  const [opened, setOpened] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const model = shareModel(board);
  const s = cards.sheet;

  useEffect(() => {
    const onOpen = (event: Event) => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      invoker.current = (event as CustomEvent<ShareOpenDetail | undefined>).detail?.trigger ?? null;
      try {
        dialog.showModal();
      } catch (error) {
        // Already open is fine; anything else leaves the dialog closed and the trigger copies the link.
        if (!dialog.open) console.error("Share: could not open the share sheet", error);
      }
      if (dialog.open) {
        setOpened(true);
        event.preventDefault();
      }
    };
    window.addEventListener(SHARE_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(SHARE_OPEN_EVENT, onOpen);
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(model.copyUrl);
      setCopyState("copied");
    } catch (error) {
      console.error("Share: could not copy the link", error);
      setCopyState("fallback");
    }
  }

  const status = copyState === "copied" ? s.copied : copyState === "fallback" ? s.copyFallbackLabel : "";

  return (
    <dialog
      ref={dialogRef}
      id="share-sheet"
      aria-labelledby="share-sheet-title"
      onClose={() => {
        setCopyState("idle");
        invoker.current?.focus();
      }}
      onKeyDown={trapTab}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
      className="m-auto max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-5xl overflow-y-auto overscroll-contain border-[3px] border-ink bg-paper p-0 text-ink shadow-[8px_8px_0_var(--color-ink)] backdrop:bg-ink/70 sm:w-[calc(100vw-3rem)]"
    >
      <div className="relative flex flex-col gap-5 px-4 pb-6 pt-8 sm:px-8">
        <span aria-hidden="true" className="absolute left-1/2 top-[-12px] size-6 -translate-x-1/2 rounded-full border-[3px] border-ink bg-pin" />
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="share-sheet-title" className="font-display text-3xl tracking-wide sm:text-4xl">
              {s.title}
            </h2>
            <p className="font-marker text-lg">{s.intro}</p>
          </div>
          <button type="button" onClick={() => dialogRef.current?.close()} className={`${sticker} bg-paper`}>
            {s.close}
          </button>
        </div>

        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {model.cards.map((card, i) => (
            <li key={card.id} className="flex flex-col gap-3">
              <div className={`border-[3px] border-ink bg-white p-2 shadow-[5px_5px_0_var(--color-ink)] ${tilt[i % tilt.length]}`}>
                {opened ? (
                  <Image
                    src={card.href}
                    alt={card.alt}
                    width={THUMB_W}
                    height={Math.round((THUMB_W * card.height) / card.width)}
                    unoptimized
                    loading="lazy"
                    className="h-auto w-full"
                  />
                ) : (
                  <div style={{ aspectRatio: `${card.width} / ${card.height}` }} className="w-full bg-zone-3" />
                )}
              </div>
              <p className="font-marker text-lg leading-tight">{card.name}</p>
              <a
                href={card.href}
                download={card.downloadName}
                aria-label={fill(s.downloadLabel, { name: card.name })}
                className={`${sticker} self-start bg-highlighter`}
              >
                {s.download}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap gap-3 border-t-[3px] border-dashed border-ink pt-5">
          <button type="button" onClick={() => void copyLink()} className={`${sticker} bg-highlighter`}>
            {s.copyLink}
          </button>
          <a href={model.xHref} target="_blank" rel="noopener noreferrer" className={`${sticker} bg-bear`}>
            {s.postX}
          </a>
          <a href={model.linkedInHref} target="_blank" rel="noopener noreferrer" className={`${sticker} bg-improving`}>
            {s.postLinkedIn}
          </a>
        </div>

        <p role="status" aria-live="polite" className="min-h-6 font-mono text-base font-bold">
          {status}
        </p>
        {copyState === "fallback" ? (
          <label className="flex flex-col gap-1 font-mono text-sm">
            {s.copyFallbackLabel}
            <input
              readOnly
              value={model.copyUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-11 w-full border-[3px] border-ink bg-white px-3 font-mono text-base"
            />
          </label>
        ) : null}
      </div>
    </dialog>
  );
}
