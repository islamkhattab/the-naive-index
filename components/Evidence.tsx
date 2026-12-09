/** Evidence slot (I0 placeholder). Owned by 003 (s3-evidence): legend, signal cards, flip, mobile "Show all". */
import { Stamp } from "@/components/Stamp";
import { site } from "@/config/site";
import { signals } from "@/config/signals.config";
import type { Latest } from "@/lib/schema";

export function Evidence({ board }: { board: Latest }) {
  return (
    <section id="evidence" aria-labelledby="evidence-title" className="flex flex-col gap-4">
      <h2 id="evidence-title" className="self-start bg-ink px-4 py-2 font-display text-3xl text-paper">
        The evidence
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-6">
        {board.signals.map((s) => {
          const cfg = signals.find((c) => c.id === s.id);
          return (
            <li key={s.id}>
              <article className="flex h-full flex-col gap-2 bg-paper p-4">
                <p className="text-xs">{site.parodyLabel.replace("{where}", cfg?.post.where ?? "X")}</p>
                <p className="text-sm">
                  <span className="font-semibold">{cfg?.post.name}</span>: {cfg?.post.text}
                </p>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg uppercase">{cfg?.label}</h3>
                  <Stamp status={s.status} />
                </div>
                <p className="font-mono text-xl">{s.display}</p>
                <p className="text-sm">{s.note}</p>
                <a href={s.source.url ?? undefined} className="mt-auto flex min-h-11 items-center font-mono text-sm underline">
                  {s.source.kind === "human" ? `${site.humanReadLabel} · ${s.asOf ?? "not read yet"}` : `${s.source.name} · as of ${s.asOf ?? "not read yet"}`}
                </a>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
