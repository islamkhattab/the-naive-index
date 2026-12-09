/** The zones card: five rows from config/zones.ts, the current zone marked by text and aria-current. */
import { site } from "@/config/site";
import { zones } from "@/config/zones";
import type { ZoneId } from "@/lib/schema";

export function Zones({ current }: { current: ZoneId }) {
  return (
    <section aria-labelledby="zones-title" className="rotate-1 bg-manila p-5 shadow-[4px_4px_0_var(--color-ink)]">
      <h2 id="zones-title" className="font-marker text-2xl leading-tight">
        {site.zonesCard.heading}
      </h2>
      <ul className="mt-2 flex flex-col gap-2">
        {zones.map((z) => {
          const here = z.id === current;
          return (
            <li key={z.id} aria-current={here ? "true" : undefined} className={here ? "font-bold" : undefined}>
              {z.min}–{z.max} {z.name} · {z.playbook}
              {here ? <span className="ml-2 font-marker font-normal">{site.zonesCard.current}</span> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
