/** Footer slot (I0 placeholder). Owned by 002 (s2-hero). Disclaimer and FRED notice appear on every view. */
import { site } from "@/config/site";

export function Footer() {
  return (
    <footer className="bg-ink px-4 py-8 text-paper sm:px-6">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2 text-sm">
        <p className="font-semibold">{site.disclaimer}</p>
        <p>{site.sources}</p>
        <p>
          <a href={site.fredUrl} className="inline-flex min-h-11 items-center underline">
            {site.fredNotice}
          </a>
        </p>
      </div>
    </footer>
  );
}
