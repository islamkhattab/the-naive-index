/**
 * `npm run cards [-- --in <latest.json>] [-- --out <dir>]` (contracts/render-cards-cli.md).
 * Reads the board, renders three PNGs with satori + resvg, writes them with a manifest. No network, no clock.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadFonts, renderCards } from "@/cards/render";
import { cards } from "@/config/cards";
import { signals } from "@/config/signals.config";
import { pickFeaturedSignal } from "@/lib/featured";
import { Latest } from "@/lib/schema";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");

type Manifest = { boardSha256: string; files: Record<string, string> };

function upToDate(out: string, boardSha: string): boolean {
  const mf = path.join(out, "manifest.json");
  if (!existsSync(mf)) return false;
  try {
    const m = JSON.parse(readFileSync(mf, "utf8")) as Manifest;
    if (m.boardSha256 !== boardSha) return false;
    return cards.specs.every((s) => {
      const f = path.join(out, s.file);
      return existsSync(f) && sha(readFileSync(f)) === m.files[s.id];
    });
  } catch {
    return false;
  }
}

function writeAtomic(file: string, data: Buffer | string) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, file);
}

export async function main(): Promise<number> {
  const started = performance.now();
  const input = path.resolve(arg("in", "data/latest.json"));
  const out = path.resolve(arg("out", path.join("public", cards.dir)));
  const rawText = readFileSync(input, "utf8");
  const parsed = Latest.safeParse(JSON.parse(rawText));
  if (!parsed.success) {
    console.error(`render-cards: ${input} does not match the Latest schema\n${parsed.error.message}`);
    return 1;
  }
  const board = parsed.data;
  if (!pickFeaturedSignal(board, signals)) {
    console.error("render-cards: No featured signal: every scored signal is unread");
    return 1;
  }
  const boardSha = sha(rawText);
  if (upToDate(out, boardSha)) {
    console.log("cards up to date");
    return 0;
  }
  const rendered = await renderCards(board, loadFonts());
  const tooBig = rendered.filter((r) => r.png.length > cards.maxBytes);
  if (tooBig.length > 0) {
    for (const r of tooBig) console.error(`render-cards: ${r.file} is ${r.png.length} B, over the ${cards.maxBytes} B budget`);
    return 1;
  }
  mkdirSync(out, { recursive: true });
  const files: Record<string, string> = {};
  for (const r of rendered) {
    writeAtomic(path.join(out, r.file), r.png);
    files[r.id] = sha(r.png);
    console.log(`${r.file} ${r.width}x${r.height} ${r.png.length}B ${files[r.id].slice(0, 12)}`);
  }
  writeAtomic(path.join(out, "manifest.json"), `${JSON.stringify({ boardSha256: boardSha, files } satisfies Manifest, null, 2)}\n`);
  console.log(`rendered ${rendered.length} cards in ${((performance.now() - started) / 1000).toFixed(1)}s`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}
