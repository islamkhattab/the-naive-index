/** Outro slot (I0 placeholder). Owned by 002 (s2-hero): "Who pinned all this?" */
import { site } from "@/config/site";

export function OutroSection() {
  return (
    <section aria-labelledby="outro-title" className="max-w-prose bg-paper p-6">
      <h2 id="outro-title" className="font-display text-2xl">
        {site.outro.heading}
      </h2>
      {site.outro.body.map((p) => (
        <p key={p} className="mt-3">
          {p}
        </p>
      ))}
      <p className="mt-3 italic">{site.outro.signoff}</p>
    </section>
  );
}
