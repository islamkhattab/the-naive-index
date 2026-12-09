/** The pinned gauge sheet: label, dial, BEAR/BULL, big number, zone chip and playbook line. */
import { Gauge } from "@/components/Gauge";
import styles from "@/components/Gauge.module.css";
import { site } from "@/config/site";
import { zones } from "@/config/zones";
import { fill, formatEt, nextEvent, playbookLine, zoneById } from "@/lib/hero";
import type { Latest } from "@/lib/schema";

export function PatienceMeter({ board }: { board: Latest }) {
  const zone = zoneById(board.zone, zones);
  const label = fill(site.gauge.label, { index: board.index, zone: zone.name });
  const chipText = zone.color === "zone-1" ? "text-white" : "text-ink";
  const chipBg = {
    "zone-1": "bg-zone-1",
    "zone-2": "bg-zone-2",
    "zone-3": "bg-zone-3",
    "zone-4": "bg-zone-4",
    "zone-5": "bg-zone-5",
  }[zone.color];
  return (
    <section aria-labelledby="meter-title" className="relative rotate-[0.8deg] bg-paper p-4 shadow-[4px_4px_0_var(--color-ink)] sm:p-5">
      <span aria-hidden="true" className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-ink bg-pin" />
      <h2 id="meter-title" className="font-display text-lg uppercase tracking-wide md:text-xl">
        {site.meterName}
        <span className="md:hidden"> · {formatEt(board.asOf, "chip")} ET</span>
      </h2>
      <div className="mx-auto mt-1 w-full max-w-[300px] lg:max-w-[240px] [&>svg]:h-auto [&>svg]:w-full">
        <Gauge index={board.index} label={label} width={300} height={160} needleClassName={styles.needle} />
      </div>
      <div className="mx-auto flex w-full max-w-[300px] lg:max-w-[240px] justify-between font-display text-sm tracking-wider">
        <span>{site.gauge.bear}</span>
        <span>{site.gauge.bull}</span>
      </div>
      <p className="mt-1 text-center font-display text-6xl leading-none">{board.index}</p>
      <p className="mt-1 text-center">
        <span className={`inline-block border-2 border-ink px-3 py-1 font-marker text-xl ${chipBg} ${chipText}`}>
          {zone.name}
        </span>
      </p>
      <p className="mx-auto mt-2 max-w-[34ch] text-center text-base font-semibold leading-snug">
        {playbookLine(zone, nextEvent(board.events, board.asOf), site)}
      </p>
    </section>
  );
}
