/** "How the needle moves": a lined-paper note. All ink text. */
import { ChecklistMathLink } from "@/components/ChecklistMathLink";
import { site } from "@/config/site";

export function HowItMoves() {
  return (
    <section
      aria-labelledby="how-title"
      className="-rotate-1 bg-paper p-5 shadow-[4px_4px_0_var(--color-ink)] [background-image:repeating-linear-gradient(to_bottom,transparent_0_27px,var(--color-improving)_27px_28px)]"
    >
      <h2 id="how-title" className="font-marker text-2xl leading-tight">
        {site.howItMoves.heading}
      </h2>
      <ol className="mt-2 list-decimal pl-6 text-base leading-[28px] marker:font-display">
        {site.howItMoves.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <ChecklistMathLink />
    </section>
  );
}
