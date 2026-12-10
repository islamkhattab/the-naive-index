/** Sticky black bar below md: logo and SHARE pill (PRD §3 mobile). Rendered by Header, before <main>. */
import { ShareTrigger } from "@/components/ShareTrigger";
import { site } from "@/config/site";

export function MobileTopBar() {
  return (
    <div data-testid="mobile-top-bar" className="sticky top-0 z-40 flex items-center justify-between bg-ink px-4 py-1.5 md:hidden">
      <span aria-hidden="true" className="font-display text-xl uppercase tracking-wide text-paper">
        {site.name}
      </span>
      <ShareTrigger variant="pill" />
    </div>
  );
}
