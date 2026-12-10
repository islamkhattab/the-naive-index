/** The 1080×1080 Daily receipt card, a yellow thermal receipt (spec 005 US4). Satori-safe. */
import { poses } from "@/components/mascot/poses";
import { cards } from "@/config/cards";
import { colors } from "@/config/tokens";
import { fill } from "@/lib/hero";
import type { ReceiptModel } from "@/cards/model";
import { FinePrint, MarkIcon, fontFamily } from "@/cards/parts";

const SPEC = cards.specs[2];
const W = 520;

function Zigzag({ top }: { top: boolean }) {
  const teeth = 26;
  const step = W / teeth;
  const pts: string[] = [`0,${top ? 14 : 0}`];
  for (let i = 0; i < teeth; i++) {
    const x = i * step;
    pts.push(`${(x + step / 2).toFixed(1)},${top ? 0 : 14}`, `${(x + step).toFixed(1)},${top ? 14 : 0}`);
  }
  pts.push(`${W},${top ? 14 : 0}`);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={14} viewBox={`0 0 ${W} 14`} style={{ position: "absolute", left: 0, top: top ? -13 : undefined, bottom: top ? undefined : -13 }}>
      <polygon points={pts.join(" ")} fill={colors.paper} />
    </svg>
  );
}

function Barcode({ bars }: { bars: number[] }) {
  let x = 0;
  const rects: { x: number; w: number }[] = [];
  bars.forEach((b, i) => {
    const w = b * 2;
    if (i % 2 === 0) rects.push({ x, w });
    x += w;
  });
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={x} height={54} viewBox={`0 0 ${x} 54`}>
      {rects.map((r) => (
        <rect key={r.x} x={r.x} y={0} width={r.w} height={54} fill={colors.ink} />
      ))}
    </svg>
  );
}

const rule = (style: "dashed" | "solid" = "dashed") => `3px ${style} ${colors.ink}`;

export function ReceiptCard({ m }: { m: ReceiptModel }) {
  const Pose = poses[m.pose];
  const c = m.counts;
  return (
    <div style={{ display: "flex", position: "relative", width: SPEC.width, height: SPEC.height, overflow: "hidden", background: colors.highlighter }}>
      <div style={{ display: "flex", position: "absolute", left: 60, top: 56, width: 420, fontFamily: fontFamily.display, fontSize: 90, lineHeight: 0.95, color: colors.ink }}>
        {m.title.toUpperCase()}
      </div>
      <div style={{ display: "flex", position: "absolute", left: 64, top: 360, width: 380, fontFamily: fontFamily.marker, fontSize: 30, lineHeight: 1.25, color: colors.ink, transform: "rotate(-3deg)" }}>
        {m.tagline}
      </div>
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 60,
          top: 590,
          width: 340,
          height: 340,
          borderRadius: 340,
          background: colors.paper,
          border: `5px solid ${colors.ink}`,
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", width: 330, height: 330 }}>
          <Pose />
        </div>
      </div>

      {/* receipt */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: 500,
          top: 52,
          width: W,
          height: 976,
          background: colors.paper,
          padding: "34px 32px 26px",
          transform: "rotate(1.5deg)",
          boxShadow: `12px 12px 0 ${colors.ink}`,
          fontFamily: fontFamily.mono,
          color: colors.ink,
        }}
      >
        <Zigzag top />
        <Zigzag top={false} />
        <div style={{ display: "flex", justifyContent: "center", fontWeight: 700, fontSize: 25, letterSpacing: 3 }}>{m.heading}</div>
        <div style={{ display: "flex", justifyContent: "center", fontSize: 16, marginTop: 6 }}>{m.timestamp}</div>
        <div style={{ display: "flex", justifyContent: "center", fontSize: 16 }}>{m.cashier}</div>
        <div style={{ display: "flex", justifyContent: "center", fontSize: 14, marginBottom: 12 }}>{m.receiptNo}</div>

        <div style={{ display: "flex", flexDirection: "column", borderTop: rule(), paddingTop: 10 }}>
          {m.lines.map((l, i) => (
            <div key={`${l.label}-${i}`} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 34, fontSize: 18 }}>
              <div style={{ display: "flex", alignItems: "center", flexShrink: 1, overflow: "hidden", whiteSpace: "nowrap" }}>
                <div style={{ display: "flex", flexShrink: 1, overflow: "hidden", whiteSpace: "nowrap" }}>{l.label.toUpperCase()}</div>
                {l.suffix ? <div style={{ display: "flex", fontSize: 13, marginLeft: 8, flexShrink: 0 }}>{l.suffix}</div> : null}
              </div>
              {l.word ? (
                <div style={{ display: "flex", alignItems: "center", fontWeight: 700, flexShrink: 0, marginLeft: 8 }}>
                  <MarkIcon status={l.mark} size={22} />
                  <div style={{ display: "flex", marginLeft: 6 }}>{l.word}</div>
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <div style={{ display: "flex", flexDirection: "column", borderTop: rule(), marginTop: 10, paddingTop: 10, fontSize: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div style={{ display: "flex" }}>{fill(cards.copy.countsLeft, { bullish: c.bullish, improving: c.improving })}</div>
            <div style={{ display: "flex" }}>{fill(cards.copy.countsRight, { pending: c.pending, bearish: c.bearish })}</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", borderTop: rule("solid"), marginTop: 10, paddingTop: 8 }}>
          <div style={{ display: "flex", fontWeight: 700, fontSize: 28 }}>{m.totalLabel}</div>
          <div style={{ display: "flex", fontFamily: fontFamily.display, fontSize: 96, lineHeight: 1 }}>{String(m.total)}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", fontFamily: fontFamily.marker, fontSize: 32, background: "transparent" }}>
          <div style={{ display: "flex", background: colors["zone-3"], padding: "0 10px" }}>{m.zoneName}</div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
          <Barcode bars={m.barcode} />
        </div>
        <div style={{ display: "flex", justifyContent: "center", fontWeight: 700, fontSize: 17, marginTop: 8 }}>{m.noRefunds}</div>
        <div style={{ display: "flex", justifyContent: "center", fontSize: 17 }}>{m.domain.toUpperCase()}</div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 8, textAlign: "center" }}>
          <FinePrint disclaimer={m.disclaimer} fredNotice={m.fredNotice} size={12} align="center" />
        </div>
      </div>
    </div>
  );
}
