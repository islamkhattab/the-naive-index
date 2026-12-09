/**
 * Hub-owned page shell with named slots (docs/factory/collisions.md C6).
 * Streams fill their own slot components and never edit this file:
 *   002 hero → Header, HeroSection, OutroSection, Footer · 003 evidence → Evidence · 005 share → ShareSheet
 */
import { board } from "@/app/board";
import { Evidence } from "@/components/Evidence";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { HeroSection } from "@/components/HeroSection";
import { OutroSection } from "@/components/OutroSection";
import { ShareSheet } from "@/components/ShareSheet";

export default function Page() {
  return (
    <>
      <Header board={board} />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-10 overflow-x-clip px-4 py-8 sm:px-6">
        <HeroSection board={board} />
        <Evidence board={board} />
        <OutroSection board={board} />
      </main>
      <Footer />
      <ShareSheet board={board} />
    </>
  );
}
