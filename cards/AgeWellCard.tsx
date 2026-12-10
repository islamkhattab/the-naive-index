/** The 1200×675 "Did this post age well?" card (spec 005 US3). Satori-safe. */
import { cards } from "@/config/cards";
import { colors } from "@/config/tokens";
import type { AgeWellModel } from "@/cards/model";
import { CardSparkline, CardStamp, FinePrint, PinnedPost, fontFamily } from "@/cards/parts";

const SPEC = cards.specs[1];

function Row({ left, right }: { left: string; right: string }) {
  if (right.length > 16) {
    return (
      <div style={{ display: "flex", flexDirection: "column", fontFamily: fontFamily.mono, fontSize: 19, color: colors.ink, marginTop: 6 }}>
        <div style={{ display: "flex" }}>{left}</div>
        <div style={{ display: "flex", fontWeight: 700, borderBottom: `3px dotted ${colors.ink}`, paddingBottom: 2 }}>{right}</div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "flex-end", fontFamily: fontFamily.mono, fontSize: 19, color: colors.ink, marginTop: 4 }}>
      <div style={{ display: "flex" }}>{left}</div>
      <div style={{ display: "flex", flexGrow: 1, borderBottom: `3px dotted ${colors.ink}`, marginLeft: 8, marginRight: 8, height: 14 }} />
      <div style={{ display: "flex", fontWeight: 700 }}>{right}</div>
    </div>
  );
}

export function AgeWellCard({ m }: { m: AgeWellModel }) {
  const r = m.reading;
  return (
    <div style={{ display: "flex", position: "relative", width: SPEC.width, height: SPEC.height, overflow: "hidden", background: colors.ink }}>
      <div style={{ display: "flex", position: "absolute", left: 56, top: 38, fontFamily: fontFamily.display, fontSize: 60, lineHeight: 1, letterSpacing: 1, color: colors.paper }}>
        {m.title.toUpperCase()}
      </div>

      <div style={{ display: "flex", position: "absolute", left: 56, top: 150 }}>
        <PinnedPost post={m.post} width={530} textSize={32} rotate={-2} />
      </div>

      {/* receipt */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: 690,
          top: 56,
          width: 450,
          background: colors.paper,
          border: `3px solid ${colors.ink}`,
          padding: "26px 30px 34px",
          transform: "rotate(2.5deg)",
          boxShadow: `10px 10px 0 ${colors.highlighter}`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", fontFamily: fontFamily.mono, fontWeight: 700, fontSize: 22, letterSpacing: 3, color: colors.ink }}>{m.receiptTitle}</div>
        <div style={{ display: "flex", justifyContent: "center", fontFamily: fontFamily.mono, fontSize: 15, marginTop: 4, marginBottom: 14, color: colors.ink }}>{m.timestamp}</div>
        <div style={{ display: "flex", borderTop: `3px dashed ${colors.ink}`, paddingTop: 12, fontFamily: fontFamily.mono, fontSize: 18, color: colors.ink }}>
          {m.label.toUpperCase()}
        </div>
        {r.kind === "value" ? (
          <div style={{ display: "flex", fontFamily: fontFamily.mono, fontWeight: 700, fontSize: 66, lineHeight: 1.1, margin: "4px 0 8px", color: colors.ink }}>{r.display}</div>
        ) : (
          <div style={{ display: "flex", fontFamily: fontFamily.mono, fontWeight: 700, fontSize: 24, lineHeight: 1.25, margin: "8px 0", color: colors.ink }}>{r.note}</div>
        )}
        <Row left={cards.copy.needed} right={m.needed} />
        <Row left={cards.copy.readsAs} right={m.readsAs} />
        {r.kind === "value" && r.spark ? (
          <div style={{ display: "flex", marginTop: 14 }}>
            <CardSparkline values={r.spark} width={388} height={54} />
          </div>
        ) : null}
        {r.kind === "human" ? (
          <div style={{ display: "flex", marginTop: 12, fontFamily: fontFamily.mono, fontSize: 16, color: colors.ink }}>{r.readLine}</div>
        ) : null}
        {m.staleLine ? (
          <div style={{ display: "flex", marginTop: 10, fontFamily: fontFamily.mono, fontWeight: 700, fontSize: 16, color: colors.ink }}>{m.staleLine}</div>
        ) : null}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 12, borderTop: `3px dashed ${colors.ink}`, paddingTop: 10, fontFamily: fontFamily.mono, fontSize: 16, color: colors.ink }}>
          <div style={{ display: "flex" }}>{m.source}</div>
          {m.asOfLine ? <div style={{ display: "flex" }}>{m.asOfLine}</div> : null}
        </div>
      </div>

      <div style={{ display: "flex", position: "absolute", left: 360, top: 400 }}>
        <CardStamp status={m.stamp} word={m.stampWord} size={72} rotate={-14} />
      </div>

      {/* footer */}
      <div style={{ display: "flex", position: "absolute", left: 56, top: 560, alignItems: "center" }}>
        <div style={{ display: "flex", fontFamily: fontFamily.display, fontSize: 26, background: colors.highlighter, color: colors.ink, padding: "4px 14px" }}>{m.domain.toUpperCase()}</div>
      </div>
      <div style={{ display: "flex", position: "absolute", left: 56, top: 612, width: 1088 }}>
        <FinePrint disclaimer={m.disclaimer} fredNotice={m.fredNotice} color={colors.paper} size={14} />
      </div>
    </div>
  );
}
