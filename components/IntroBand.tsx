/** Black intro band: the long intro on md+, the short one below, then the four steps. */
import { site } from "@/config/site";

export function IntroBand() {
  return (
    <section aria-label="How this works" className="bg-ink px-5 py-3 text-paper shadow-[4px_4px_0_var(--color-paper)] md:px-8">
      <p className="hidden max-w-[75ch] text-base leading-snug md:block">{site.intro}</p>
      <p className="max-w-[60ch] text-base leading-snug md:hidden">{site.introShort}</p>
      <ol className="mt-2 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(9rem,1fr))] border-t-2 border-highlighter pt-3">
        {site.steps.map((step, i) => (
          <li key={step} className="flex gap-2">
            <span className="font-display text-2xl leading-none text-highlighter">{i + 1}</span>
            <span>
              <span className="block font-display text-lg uppercase leading-none tracking-wide">{step}</span>
              <span className="mt-1 hidden text-sm leading-snug md:block">{site.stepNotes[i]}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
