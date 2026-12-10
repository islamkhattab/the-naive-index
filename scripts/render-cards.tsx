/**
 * `npm run cards [-- --in <latest.json>] [-- --out <dir>]` (contracts/render-cards-cli.md).
 * Reads the board, renders three PNGs with satori + resvg, writes them with a manifest. No network, no clock.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { loadFonts, renderCards } from "@/cards/render";
import { cards } from "@/config/cards";
import { signals } from "@/config/signals.config";
import { NO_FEATURED_MESSAGE, pickFeaturedSignal } from "@/lib/featured";
import { Latest } from "@/lib/schema";

const USAGE = "Usage: npm run cards [-- --in <latest.json>] [-- --out <dir>]";

function parseCli(argv: string[]): { in: string; out: string } | null {
  try {
    const { values } = parseArgs({
      args: argv,
      strict: true,
      allowPositionals: false,
      options: { in: { type: "string" }, out: { type: "string" } },
    });
    return { in: values.in ?? "data/latest.json", out: values.out ?? path.join("public", cards.dir) };
  } catch (error) {
    console.error(`render-cards: ${(error as Error).message}\n${USAGE}`);
    return null;
  }
}

const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");

type Manifest = { boardSha256: string; inputsSha256: string; files: Record<string, string> };

/** Files whose content decides how the cards look: copy, config, fonts and the card sources. */
const INPUT_FILES = ["config/cards.ts", "config/site.ts", "config/signals.config.ts"];
const INPUT_DIRS: [dir: string, ext: RegExp][] = [
  ["assets/fonts", /\.(ttf|otf|woff2?)$/],
  ["cards", /\.tsx?$/],
];

export function inputsHash(root: string = process.cwd()): string {
  const files = [...INPUT_FILES];
  for (const [dir, ext] of INPUT_DIRS) {
    for (const name of readdirSync(path.join(root, dir)).sort()) if (ext.test(name)) files.push(`${dir}/${name}`);
  }
  const h = createHash("sha256");
  for (const f of files) h.update(`${f}\0`).update(readFileSync(path.join(root, f))).update("\0");
  return h.digest("hex");
}

function upToDate(out: string, boardSha: string, inputsSha: string): boolean {
  const mf = path.join(out, "manifest.json");
  if (!existsSync(mf)) return false;
  try {
    const m = JSON.parse(readFileSync(mf, "utf8")) as Manifest;
    if (m.boardSha256 !== boardSha || m.inputsSha256 !== inputsSha) return false;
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
  const cli = parseCli(process.argv.slice(2));
  if (!cli) return 1;
  const input = path.resolve(cli.in);
  const out = path.resolve(cli.out);
  const rawText = readFileSync(input, "utf8");
  const parsed = Latest.safeParse(JSON.parse(rawText));
  if (!parsed.success) {
    console.error(`render-cards: ${input} does not match the Latest schema\n${parsed.error.message}`);
    return 1;
  }
  const board = parsed.data;
  if (!pickFeaturedSignal(board, signals)) {
    console.error(`render-cards: ${NO_FEATURED_MESSAGE}`);
    return 1;
  }
  const boardSha = sha(rawText);
  const inputsSha = inputsHash();
  if (upToDate(out, boardSha, inputsSha)) {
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
  writeAtomic(path.join(out, "manifest.json"), `${JSON.stringify({ boardSha256: boardSha, inputsSha256: inputsSha, files } satisfies Manifest, null, 2)}\n`);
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
