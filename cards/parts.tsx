/**
 * Satori-safe building blocks for the share cards (spec 005, research R2): flexbox, inline styles,
 * colors from config/tokens.ts only, no className. Every container with several children is `display: flex`.
 * Color never carries meaning alone: every stamp prints its word, every mark has an icon and a word.
 */
import type { CSSProperties, ReactNode } from "react";
import { colors, type ColorToken } from "@/config/tokens";
import type { Status } from "@/lib/schema";
import type { PostModel } from "@/cards/model";

export const fontFamily = {
  display: "Anton",
  marker: "Permanent Marker",
  mono: "Space Mono",
  body: "Inter",
} as const;

const stampFill: Record<Status, { bg: string; fg: string; border: "solid" | "dashed" }> = {
  bullish: { bg: colors.bull, fg: colors.white, border: "solid" },
  improving: { bg: colors.improving, fg: colors.ink, border: "solid" },
  pending: { bg: colors.pending, fg: colors.ink, border: "solid" },
  bearish: { bg: colors.bear, fg: colors.ink, border: "solid" },
  neutral: { bg: colors["zone-3"], fg: colors.ink, border: "dashed" },
};

export function CardStamp({ status, word, size = 30, rotate = -8 }: { status: Status; word: string; size?: number; rotate?: number }) {
  const f = stampFill[status];
  return (
    <div
      style={{
        display: "flex",
        fontFamily: fontFamily.display,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: 1,
        color: f.fg,
        background: f.bg,
        border: `${Math.max(3, Math.round(size / 9))}px ${f.border} ${colors.ink}`,
        padding: `${Math.round(size / 12)}px ${Math.round(size / 2.2)}px`,
        transform: `rotate(${rotate}deg)`,
      }}
    >
      {word}
    </div>
  );
}

const markPath: Record<Status, string> = {
  bullish: "M12 3 L22 21 L2 21 Z",
  improving: "M4 20 L18 6 M8 6 L18 6 L18 16",
  pending: "",
  bearish: "M12 21 L22 3 L2 3 Z",
  neutral: "M4 12 L20 12",
};

/** Up triangle, up-right arrow, three dots, down triangle, dash (research R14). */
export function MarkIcon({ status, size = 26 }: { status: Status; size?: number }) {
  const ink = colors.ink;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24">
      {status === "pending" ? (
        <>
          <circle cx="4" cy="12" r="2.6" fill={ink} />
          <circle cx="12" cy="12" r="2.6" fill={ink} />
          <circle cx="20" cy="12" r="2.6" fill={ink} />
        </>
      ) : status === "bullish" || status === "bearish" ? (
        <path d={markPath[status]} fill={ink} />
      ) : (
        <path d={markPath[status]} fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

export function CardSparkline({ values, width, height, stroke = colors.ink }: { values: number[]; width: number; height: number; stroke?: string }) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pad = 4;
  const pts = values
    .map((v, i) => {
      const x = pad + (i * (width - 2 * pad)) / Math.max(1, values.length - 1);
      const y = height - pad - ((v - lo) / span) * (height - 2 * pad);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Pin({ size = 24 }: { size?: number }) {
  return (
    <div
      style={{
        display: "flex",
        width: size,
        height: size,
        borderRadius: size,
        background: colors.pin,
        border: `3px solid ${colors.ink}`,
      }}
    />
  );
}

/** The parody post: red pin, initials avatar, invented name, label, text. No handle exists in the model. */
export function PinnedPost({
  post,
  width,
  textSize = 22,
  rotate = 0,
  children,
}: {
  post: PostModel;
  width: number;
  textSize?: number;
  rotate?: number;
  children?: ReactNode;
}) {
  const style: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    width,
    background: colors.white,
    border: `3px solid ${colors.ink}`,
    borderRadius: 14,
    padding: 20,
    transform: `rotate(${rotate}deg)`,
    boxShadow: `8px 8px 0 ${colors.ink}`,
  };
  return (
    <div style={style}>
      <div style={{ display: "flex", position: "absolute", top: -14, left: width / 2 - 12 }}>
        <Pin />
      </div>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 48,
            height: 48,
            borderRadius: 48,
            background: colors[post.avatar as ColorToken],
            border: `3px solid ${colors.ink}`,
            fontFamily: fontFamily.body,
            fontWeight: 600,
            fontSize: 18,
            color: colors.ink,
          }}
        >
          {post.initials}
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 12 }}>
          <div style={{ display: "flex", fontFamily: fontFamily.body, fontWeight: 600, fontSize: 20, color: colors.ink }}>{post.name}</div>
          <div style={{ display: "flex", fontFamily: fontFamily.body, fontSize: 15, color: colors.ink }}>{post.parodyLabel}</div>
        </div>
      </div>
      <div style={{ display: "flex", marginTop: 14, fontFamily: fontFamily.body, fontWeight: 600, fontSize: textSize, lineHeight: 1.3, color: colors.ink }}>
        {post.text}
      </div>
      {children}
    </div>
  );
}

/** Diagonal caution tape carrying the domain. */
export function CautionStrip({ text, width, rotate = -1.5 }: { text: string; width: number; rotate?: number }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        width,
        padding: "8px 0",
        transform: `rotate(${rotate}deg)`,
        backgroundImage: `repeating-linear-gradient(-45deg, ${colors.highlighter} 0px, ${colors.highlighter} 22px, ${colors.ink} 22px, ${colors.ink} 44px)`,
      }}
    >
      <div
        style={{
          display: "flex",
          background: colors.ink,
          color: colors.highlighter,
          fontFamily: fontFamily.display,
          fontSize: 30,
          letterSpacing: 1,
          padding: "4px 18px",
        }}
      >
        {text}
      </div>
    </div>
  );
}

/** Disclaimer plus the FRED notice, on every card. */
export function FinePrint({ disclaimer, fredNotice, color = colors.ink, size = 15, align = "flex-start" }: { disclaimer: string; fredNotice: string; color?: string; size?: number; align?: "flex-start" | "center" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: align, fontFamily: fontFamily.body, fontSize: size, lineHeight: 1.35, color }}>
      <div style={{ display: "flex" }}>{disclaimer}</div>
      <div style={{ display: "flex" }}>{fredNotice}</div>
    </div>
  );
}
