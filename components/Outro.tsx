/** "Who pinned all this?": photo polaroid (or cartoon placeholder), author copy, sticker links. */
import Image from "next/image";
import { CulpritPlaceholder } from "@/components/CulpritPlaceholder";
import { site } from "@/config/site";

const STICKERS = [
  { key: "linkedin", cls: "bg-bull text-white" },
  { key: "x", cls: "bg-ink text-paper" },
  { key: "github", cls: "bg-highlighter text-ink" },
] as const;

export function Outro() {
  const links = STICKERS.filter((s) => site.links[s.key]);
  return (
    <section aria-labelledby="outro-title" className="grid items-start gap-6 md:grid-cols-[220px_1fr]">
      <figure className="w-[104px] rotate-2 bg-white p-2 shadow-[4px_4px_0_var(--color-ink)] md:w-[220px] md:p-3 md:pb-2">
        <div className="aspect-square w-full overflow-hidden">
          {site.outro.photo ? (
            <Image
              src={site.outro.photo}
              alt={site.outro.photoAlt}
              width={400}
              height={400}
              unoptimized
              className="h-full w-full object-cover"
            />
          ) : (
            <CulpritPlaceholder />
          )}
        </div>
        <figcaption className="mt-1 text-center font-marker text-base md:text-lg">{site.outro.photoCaption}</figcaption>
      </figure>
      <div className="-rotate-[0.6deg] bg-paper p-5 shadow-[4px_4px_0_var(--color-ink)]">
        <h2 id="outro-title" className="font-display text-2xl uppercase tracking-wide">
          {site.outro.heading}
        </h2>
        {site.outro.body.map((p) => (
          <p key={p} className="mt-3 max-w-[65ch]">
            {p}
          </p>
        ))}
        <p className="mt-3 font-marker text-lg">{site.outro.signoff}</p>
        {links.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-3">
            {links.map((s) => (
              <li key={s.key}>
                <a
                  href={site.links[s.key] as string}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex min-h-11 items-center border-[3px] border-ink px-4 font-display tracking-wide ${s.cls}`}
                >
                  {site.stickers[s.key]}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
