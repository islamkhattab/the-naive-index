/** The 1200×630 link-preview card (spec 005 US1). Satori-safe: flexbox, inline styles, token colors. */
import { Gauge } from "@/components/Gauge";
import { poses } from "@/components/mascot/poses";
import { cards } from "@/config/cards";
import { colors } from "@/config/tokens";
import { zones } from "@/config/zones";
import { fill } from "@/lib/hero";
import type { OgModel } from "@/cards/model";
import { CardStamp, CautionStrip, FinePrint, PinnedPost, fontFamily } from "@/cards/parts";

const SPEC = cards.specs[0];

const yarn = [
  "M330 92 Q520 200 760 120",
  "M330 92 Q420 330 520 470",
  "M760 120 Q980 250 1050 360",
];

export function OgCard({ m }: { m: OgModel }) {
  const Pose = poses[m.pose];
  const darkZone = m.zoneColor === "zone-1" || m.zoneColor === "zone-2";
  const stripW = 540;
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: SPEC.width,
        height: SPEC.height,
        overflow: "hidden",
        backgroundColor: colors.cork,
        backgroundImage: `radial-gradient(${colors.manila} 1.5px, transparent 2px)`,
        backgroundSize: "34px 34px",
      }}
    >
      <svg xmlns="http://www.w3.org/2000/svg" width={SPEC.width} height={SPEC.height} viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        {yarn.map((d) => (
          <path key={d} d={d} fill="none" stroke={colors.pin} strokeWidth="3" />
        ))}
      </svg>

      {/* meter sheet */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: 48,
          top: 40,
          width: 620,
          background: colors.paper,
          border: `3px solid ${colors.ink}`,
          padding: "24px 30px 22px",
          transform: "rotate(-2deg)",
          boxShadow: `8px 8px 0 ${colors.ink}`,
        }}
      >
        <div style={{ display: "flex", position: "absolute", top: -14, left: 280, width: 24, height: 24, borderRadius: 24, background: colors.pin, border: `3px solid ${colors.ink}` }} />
        <div style={{ display: "flex", fontFamily: fontFamily.mono, fontWeight: 700, fontSize: 18, letterSpacing: 2, color: colors.ink }}>{m.meterTitle}</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 4 }}>
          <div style={{ display: "flex", fontFamily: fontFamily.display, fontSize: 190, lineHeight: 1, color: colors.ink }}>{String(m.index)}</div>
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 26 }}>
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                fontFamily: fontFamily.marker,
                fontSize: 38,
                lineHeight: 1.1,
                padding: "4px 12px",
                background: colors[m.zoneColor],
                color: darkZone ? colors.white : colors.ink,
                border: `3px solid ${colors.ink}`,
                transform: "rotate(-2deg)",
              }}
            >
              {m.zoneName}
            </div>
            <div style={{ display: "flex", marginTop: 10 }}>
              <Gauge index={m.index} label={m.zoneName} width={240} height={128} />
            </div>
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", width: stripW, height: 36, marginTop: 8 }}>
          {zones.map((z, i) => (
            <div key={z.id} style={{ display: "flex", width: stripW / 5, height: 18, background: colors[z.color], borderTop: `3px solid ${colors.ink}`, borderBottom: `3px solid ${colors.ink}`, borderLeft: i === 0 ? `3px solid ${colors.ink}` : "none", borderRight: `3px solid ${colors.ink}` }} />
          ))}
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="18" viewBox="0 0 22 18" style={{ position: "absolute", top: 20, left: (m.markerPct / 100) * stripW - 11 }}>
            <path d="M11 0 L22 18 L0 18 Z" fill={colors.ink} />
          </svg>
        </div>
      </div>

      {/* featured post with its stamp */}
      <div style={{ display: "flex", position: "absolute", left: 720, top: 36 }}>
        <PinnedPost post={m.post} width={340} textSize={22} rotate={3}>
          <div style={{ display: "flex", position: "absolute", right: -22, bottom: -28 }}>
            <CardStamp status={m.stamp} word={m.stampWord} size={30} rotate={-10} />
          </div>
        </PinnedPost>
      </div>

      {/* mascot polaroid */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "absolute",
          left: 900,
          top: 256,
          width: 200,
          background: colors.white,
          border: `3px solid ${colors.ink}`,
          padding: "10px 10px 6px",
          transform: "rotate(-4deg)",
          boxShadow: `6px 6px 0 ${colors.ink}`,
        }}
      >
        <div style={{ display: "flex", width: 176, height: 176, background: colors.improving }}>
          <Pose />
        </div>
        <div style={{ display: "flex", fontFamily: fontFamily.marker, fontSize: 20, marginTop: 6, color: colors.ink }}>{m.mascotCaption}</div>
      </div>

      {/* tagline sticky */}
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 60,
          top: 392,
          width: 560,
          background: colors.highlighter,
          border: `3px solid ${colors.ink}`,
          padding: "12px 18px",
          transform: "rotate(1.5deg)",
          fontFamily: fontFamily.marker,
          fontSize: 25,
          lineHeight: 1.2,
          color: colors.ink,
        }}
      >
        {m.tagline}
      </div>

      {/* domain on caution tape */}
      <div style={{ display: "flex", position: "absolute", left: -40, top: 512 }}>
        <CautionStrip text={fill(cards.copy.domainStrip, { domain: m.domain.toUpperCase() })} width={1280} />
      </div>

      {/* disclaimer band */}
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 0,
          top: 584,
          width: SPEC.width,
          height: 46,
          background: colors.ink,
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 24px",
        }}
      >
        <FinePrint disclaimer={m.disclaimer} fredNotice={m.fredNotice} color={colors.paper} size={14} />
      </div>
    </div>
  );
}
