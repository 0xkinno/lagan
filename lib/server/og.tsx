import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };
/** One shared card: a headline and up to three figures read from FACTS or the recorded run. Plain, no hype. */
export function card(title: string, figures: [string, string][], note: string) {
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", background: "#edece6", color: "#111513", padding: 64, fontFamily: "serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 36 }}><span>Lagan</span><span style={{ width: 14, height: 14, borderRadius: 14, background: "#c9f542", display: "flex" }} /></div>
        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.05, maxWidth: 1000 }}>{title}</div>
        <div style={{ display: "flex", gap: 48 }}>
          {figures.map(([k, v]) => (
            <div key={k} style={{ display: "flex", flexDirection: "column" }}><span style={{ fontSize: 56, fontFamily: "monospace" }}>{v}</span><span style={{ fontSize: 24, color: "#4a514d" }}>{k}</span></div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "#4a514d" }}>{note}</div>
      </div>
    ),
    ogSize,
  );
}
