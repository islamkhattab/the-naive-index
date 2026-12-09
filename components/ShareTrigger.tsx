"use client";
/** ShareTrigger and ShareStatus: the contract s5 consumes (specs/002-corkboard-hero/contracts/share-trigger.md). */
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { fill } from "@/lib/hero";

export const SHARE_OPEN_EVENT = "naive:share-open";
export const SHARE_STATUS_EVENT = "naive:share-status";

/** Detail on the open event: the button that was activated, so the sheet can return focus to it (HR-6). */
export type ShareOpenDetail = { trigger: HTMLElement | null };

export type ShareTriggerProps = {
  variant: "button" | "pill";
  onOpen?: () => void;
};

function say(message: string) {
  window.dispatchEvent(new CustomEvent(SHARE_STATUS_EVENT, { detail: { message } }));
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(site.url);
    say(site.share.copied);
  } catch (error) {
    console.error("Share: could not copy the link", error);
    say(fill(site.share.copyFailed, { url: site.url }));
  }
}

async function activate(trigger: HTMLElement | null, onOpen?: () => void) {
  try {
    if (onOpen) return onOpen();
    const free = window.dispatchEvent(new CustomEvent<ShareOpenDetail>(SHARE_OPEN_EVENT, { cancelable: true, detail: { trigger } }));
    // false: a listener handled it (s5 sheet). None is registered yet, so the clipboard path runs.
    if (!free) return;
  } catch (error) {
    console.error("Share: opening the share sheet failed, copying the link instead", error);
  }
  await copyLink();
}

export function ShareTrigger({ variant, onOpen }: ShareTriggerProps) {
  const isPill = variant === "pill";
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={isPill ? site.share.pillLabel : undefined}
      onClick={(e) => void activate(e.currentTarget, onOpen)}
      className={
        isPill
          ? "inline-flex min-h-11 min-w-11 items-center justify-center border-2 border-ink bg-bear px-4 font-display text-lg tracking-wider text-ink"
          : "inline-flex min-h-11 items-center justify-center border-[3px] border-ink bg-bear px-5 font-display text-xl tracking-wide text-ink shadow-[3px_3px_0_var(--color-ink)]"
      }
    >
      {isPill ? site.share.pill : site.share.button}
    </button>
  );
}

export function ShareStatus() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const on = (e: Event) => {
      setMessage((e as CustomEvent<{ message: string }>).detail.message);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(""), 4000);
    };
    window.addEventListener(SHARE_STATUS_EVENT, on);
    return () => {
      window.removeEventListener(SHARE_STATUS_EVENT, on);
      clearTimeout(timer);
    };
  }, []);
  return (
    <p
      id="share-status"
      role="status"
      aria-live="polite"
      className={
        message
          ? "fixed bottom-4 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 border-2 border-ink bg-paper px-4 py-2 text-center font-semibold text-ink"
          : "sr-only"
      }
    >
      {message}
    </p>
  );
}
