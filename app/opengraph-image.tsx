import { ImageResponse } from "next/og";

import { APP_TAGLINE, APP_TITLE } from "@/lib/config";

export const alt = APP_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#191613";
const CARD = "#221e1a";
const FG = "#f6f1e7";
const MUTED = "#a39d94";
const BRAND = "#f0772e";

/** Link-preview card for every page that doesn't define its own. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: BG,
          backgroundImage: `radial-gradient(circle at 85% 110%, ${BRAND}55, transparent 45%), radial-gradient(#ffffff14 1px, transparent 1px)`,
          backgroundSize: "100% 100%, 28px 28px",
          padding: 72,
          color: FG,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <svg width="72" height="72" viewBox="0 0 32 32">
              <rect width="32" height="32" rx="8" fill="#2a2520" />
              <path d="M9 23V9h11M9 16h6" stroke={FG} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M22.5 17.5l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z" fill={BRAND} />
            </svg>
            <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1 }}>Forgely</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontSize: 26, color: BRAND, letterSpacing: 4, textTransform: "uppercase" }}>AI Website Builder</div>
            <div style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2, maxWidth: 760 }}>{APP_TAGLINE}</div>
            <div style={{ fontSize: 28, color: MUTED, maxWidth: 700 }}>Real React apps from a prompt, built live in your browser, with any AI model.</div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 300,
            alignSelf: "center",
            borderRadius: 20,
            border: "2px solid #3a342e",
            background: CARD,
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", gap: 8, padding: "14px 16px", borderBottom: "2px solid #3a342e" }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ width: 12, height: 12, borderRadius: 6, background: "#6b635a" }} />
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 20 }}>
            <div style={{ height: 18, width: "70%", borderRadius: 6, background: FG }} />
            <div style={{ height: 12, width: "90%", borderRadius: 6, background: "#4a433c" }} />
            <div style={{ height: 12, width: "60%", borderRadius: 6, background: "#4a433c" }} />
            <div style={{ height: 36, width: 120, borderRadius: 18, background: BRAND, marginTop: 8 }} />
            <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{ flex: 1, height: 70, borderRadius: 10, background: "#2f2a25" }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
