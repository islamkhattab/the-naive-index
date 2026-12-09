/**
 * Header (s2): the sticky mobile bar plus the banner <header> with the torn-paper title, tagline,
 * ET chip and Share button. Rendered before <main> so the bar sticks for the whole page (HR-01).
 */
import { MobileTopBar } from "@/components/MobileTopBar";
import { RefreshChip } from "@/components/RefreshChip";
import { ShareTrigger } from "@/components/ShareTrigger";
import { site } from "@/config/site";
import type { Latest } from "@/lib/schema";

function Tagline() {
  const i = site.tagline.indexOf(site.taglineHighlight);
  if (i < 0) return <>{site.tagline}</>;
  return (
    <>
      {site.tagline.slice(0, i)}
      <span className="bg-highlighter px-1">{site.taglineHighlight}</span>
      {site.tagline.slice(i + site.taglineHighlight.length)}
    </>
  );
}

export function Header({ board }: { board: Latest }) {
  return (
    <>
      <MobileTopBar />
      <header className="mx-auto w-full max-w-[1200px] overflow-x-clip px-4 pt-6 sm:px-6 md:pt-5">
        <div className="relative -rotate-1 bg-paper px-5 py-4 shadow-[4px_4px_0_var(--color-ink)] [clip-path:polygon(0_3%,4%_0,12%_4%,22%_0,34%_3%,47%_0,60%_4%,73%_0,86%_3%,100%_0,100%_97%,92%_100%,80%_96%,66%_100%,52%_97%,38%_100%,24%_96%,10%_100%,0_97%)] md:px-8 md:py-5">
          <span aria-hidden="true" className="absolute -top-1 left-1/2 hidden h-4 w-24 -translate-x-1/2 rotate-2 bg-highlighter md:block" />
          <h1 className="sr-only font-display text-[clamp(2.25rem,5vw,4.25rem)] uppercase leading-none tracking-tight md:not-sr-only md:block">
            {site.name}
          </h1>
          <p className="mt-2 max-w-[60ch] text-base font-semibold leading-snug md:text-lg">
            <Tagline />
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <RefreshChip asOf={board.asOf} nextRefresh={board.nextRefresh} />
            <div className="hidden md:block">
              <ShareTrigger variant="button" />
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
