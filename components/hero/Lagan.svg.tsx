"use client";
import { useEffect, useRef } from "react";

/** The harbour at the waterline. A spar buoy and two small buoys ride above a ruled waterline while lot crates hang
 *  on ropes beneath them. A candle chart rises behind, over a compass ring. Hand drawn, no raster, no numbers.
 *  Parallax is capped at 10 px per layer and is off for reduced motion. */
export function LaganSvg({ className = "" }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const on = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 2, y = (e.clientY / window.innerHeight - 0.5) * 2;
      el.querySelectorAll<SVGGElement>("[data-depth]").forEach((g) => {
        const d = Number(g.dataset.depth); g.style.transform = `translate(${(x * 10 * d).toFixed(1)}px, ${(y * 8 * d).toFixed(1)}px)`;
      });
    };
    window.addEventListener("pointermove", on);
    return () => window.removeEventListener("pointermove", on);
  }, []);
  const ink = "#111513";
  const candles: [number, number, number, number, "up" | "down"][] = [
    [0, 150, 205, 175, "down"], [1, 140, 200, 158, "up"], [2, 120, 190, 128, "up"], [3, 110, 175, 150, "down"], [4, 125, 190, 168, "down"],
    [5, 150, 215, 190, "down"], [6, 160, 220, 172, "up"], [7, 135, 205, 142, "up"], [8, 100, 170, 108, "up"], [9, 90, 160, 138, "down"],
    [10, 115, 185, 150, "down"], [11, 100, 175, 112, "up"], [12, 80, 150, 88, "up"],
  ];
  const crate = (x: number, y: number, s: number, tag: string) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 10 L70 0 L92 14 L22 26 Z" fill="#faf9f4" stroke={ink} strokeWidth="1" />
      <path d="M0 10 L22 26 L22 66 L0 50 Z" fill="#dedbd0" stroke={ink} strokeWidth="1" />
      <path d="M22 26 L92 14 L92 54 L22 66 Z" fill="#efede4" stroke={ink} strokeWidth="1" />
      <path d="M22 40 L92 28" stroke={ink} strokeOpacity=".22" strokeWidth=".8" />
      <text x="30" y="55" fontFamily="var(--font-jb), monospace" fontSize="8" fill={ink} transform="rotate(-9 30 55)">{tag}</text>
    </g>
  );
  const buoy = (x: number, y: number, s: number, cls: string) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={cls} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        <circle cx="0" cy="40" r="95" fill="url(#glow)" />
        <rect x="-10" y="-60" width="20" height="170" rx="10" fill="#c9f542" stroke={ink} strokeWidth="1.2" />
        <rect x="-10" y="-14" width="20" height="13" fill={ink} /><rect x="-10" y="26" width="20" height="13" fill={ink} />
        <circle cx="0" cy="-68" r="8" fill={ink} /><line x1="0" y1="-76" x2="0" y2="-98" stroke={ink} strokeWidth="1.4" />
        <path d="M0 -98 L20 -90 L0 -82 Z" fill="#b9461a" />
      </g>
    </g>
  );
  return (
    <svg ref={ref} viewBox="0 0 900 640" preserveAspectRatio="xMaxYMid slice" className={className} role="img" aria-label="A lime spar buoy and two smaller buoys float above a waterline. Lot crates hang beneath them on ropes. A candle chart rises behind over a compass ring.">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#c9f542" stopOpacity=".5" /><stop offset="1" stopColor="#c9f542" stopOpacity="0" /></radialGradient>
        <radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#6b57f5" stopOpacity=".18" /><stop offset="1" stopColor="#6b57f5" stopOpacity="0" /></radialGradient>
        <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c3a33" stopOpacity=".16" /><stop offset="1" stopColor="#0c3a33" stopOpacity=".02" /></linearGradient>
      </defs>
      <g data-depth="0.2" style={{ transition: "transform .25s ease-out" }}>
        <circle cx="560" cy="230" r="230" fill="url(#sun)" />
        {[200, 150, 100].map((r) => <circle key={r} cx="560" cy="230" r={r} fill="none" stroke={ink} strokeOpacity=".09" strokeDasharray="2 6" />)}
        {Array.from({ length: 36 }, (_, i) => { const a = (i * 10 * Math.PI) / 180, r1 = 200, r2 = i % 3 === 0 ? 212 : 206; return <line key={i} x1={(560 + r1 * Math.cos(a)).toFixed(2)} y1={(230 + r1 * Math.sin(a)).toFixed(2)} x2={(560 + r2 * Math.cos(a)).toFixed(2)} y2={(230 + r2 * Math.sin(a)).toFixed(2)} stroke={ink} strokeOpacity=".28" strokeWidth=".8" />; })}
      </g>
      <g data-depth="0.5" style={{ transition: "transform .25s ease-out" }} className="drift">
        <line x1="330" y1="270" x2="860" y2="270" stroke={ink} strokeOpacity=".1" />
        {candles.map(([i, hi, lo, mid, dir]) => { const x = 360 + i * 38; return (
          <g key={i}><line x1={x} y1={hi} x2={x} y2={lo} stroke={ink} strokeWidth="1" strokeOpacity=".6" />
            <rect x={x - 8} y={dir === "up" ? hi + 12 : mid - 14} width="16" height={dir === "up" ? mid - hi - 4 : lo - mid + 4} rx="2" fill={dir === "up" ? "#c9f542" : "#0c3a33"} stroke={ink} strokeWidth="1" strokeOpacity=".7" /></g>); })}
      </g>
      <g data-depth="0.7" style={{ transition: "transform .25s ease-out" }}>
        <rect x="0" y="300" width="900" height="340" fill="url(#deep)" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M-10 ${320 + i * 40} C 140 ${300 + i * 40}, 260 ${350 + i * 40}, 380 ${325 + i * 40} S 650 ${305 + i * 40}, 920 ${330 + i * 40}`} fill="none" stroke={ink} strokeOpacity={0.13 - i * 0.012} strokeWidth="1" />)}
        <line x1="0" y1="300" x2="900" y2="300" stroke={ink} strokeWidth="1.4" />
        {Array.from({ length: 73 }, (_, i) => <line key={i} x1={i * 12.5} y1="300" x2={i * 12.5} y2={i % 4 === 0 ? 311 : 305} stroke={ink} strokeOpacity=".5" strokeWidth=".8" />)}
        <text x="690" y="294" fontFamily="var(--font-jb), monospace" fontSize="9" fill="#4a514d" letterSpacing="1.5">WATERLINE</text>
      </g>
      <g data-depth="1.1" style={{ transition: "transform .25s ease-out" }}>
        <line x1="600" y1="300" x2="600" y2="372" stroke={ink} strokeWidth="1.2" strokeDasharray="3 3" />
        <line x1="428" y1="300" x2="428" y2="380" stroke={ink} strokeWidth="1" strokeDasharray="3 3" />
        <line x1="790" y1="300" x2="790" y2="350" stroke={ink} strokeWidth="1" strokeDasharray="3 3" />
        {crate(556, 372, 1, "LOT 01")}
        {crate(578, 440, 1.05, "LOT 02")}
        {crate(560, 512, 1.1, "LOT 03")}
        {crate(392, 380, 0.72, "LOT 04")}
        {crate(762, 350, 0.6, "LOT 05")}
        {buoy(600, 200, 1, "bob")}
        {buoy(428, 245, 0.55, "bob2")}
        {buoy(790, 258, 0.45, "bob3")}
      </g>
      <g data-depth="1.4" style={{ transition: "transform .25s ease-out" }}>
        {[[330, 560, 4], [370, 600, 3], [690, 590, 5], [720, 540, 3], [850, 600, 4], [470, 610, 3]].map(([x, y, r], i) => <circle key={i} className="rise" style={{ animationDelay: `${-i * 1.1}s` }} cx={x} cy={y} r={r} fill="none" stroke={ink} strokeOpacity=".4" />)}
      </g>
    </svg>
  );
}
