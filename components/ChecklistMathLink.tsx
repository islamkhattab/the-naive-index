"use client";

/** "Read the full math": jumps to the math heading, focuses it, and never animates (spec 006 research R8). */
import { site } from "@/config/site";

export function ChecklistMathLink() {
  return (
    <a
      href="#math-title"
      data-testid="read-full-math"
      className="mt-1 inline-flex min-h-11 items-center font-display text-lg underline underline-offset-4"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // let the browser open a new tab or window
        const target = document.getElementById("math-title");
        if (!target) return; // fall back to the plain hash
        e.preventDefault();
        target.scrollIntoView({ block: "start", behavior: "instant" });
        target.focus({ preventScroll: true });
        history.replaceState(null, "", "#math-title");
      }}
    >
      {site.ledger.readFullMath}
    </a>
  );
}
