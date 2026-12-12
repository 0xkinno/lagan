"use client";
import { useEffect, useRef } from "react";

/** Cross-section at the waterline: a spar buoy above a ruled ledger line, three tethered lot crates below,
 *  and the rope rising to become the wick of one candle. Hand drawn, no raster. Parallax max 8 px by layer. */
export function LaganSvg({ className = "" }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const on = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 2, y = (e.clientY / window.innerHeight - 0.5) * 2;
      el.querySelectorAll<SVGGElement>("[data-depth]").forEach((g) => {
        const d = Number(g.dataset.depth); g.style.transform = `translate(${(x * 8 * d).toFixed(2)}px, ${(y * 8 * d).toFixed(2)}px)`;
      });
    };
    window.addEventListener("pointermove", on);
    return () => window.removeEventListener("pointermove", on);
  }, []);
  const crate = (y: number, w: number, label: string, sub: string, k: number) => (
    <g transform={`translate(${300 - w / 2 + k * 6} ${y})`}>
      <path d={`M0 10 L${w} 0 L${w + 24} 14 L24 26 Z`} fill="#f8f7f2" stroke="#111513" strokeWidth=".8" />
      <path d={`M0 10 L24 26 L24 74 L0 58 Z`} fill="#e3e1d8" stroke="#111513" strokeWidth=".8" />
      <path d={`M24 26 L${w + 24} 14 L${w + 24} 62 L24 74 Z`} fill="#f1efe7" stroke="#111513" strokeWidth=".8" />
      <path d={`M24 40 L${w + 24} 28`} stroke="#111513" strokeOpacity=".25" strokeWidth=".6" />
      <text x="32" y="50" fontFamily="var(--font-jb), monospace" fontSize="8.5" fill="#111513" transform={`rotate(-5 32 50)`}>{label}</text>
      <text x="32" y="62" fontFamily="var(--font-jb), monospace" fontSize="7.5" fill="#4a514d" transform={`rotate(-5 32 62)`}>{sub}</text>
    </g>
  );
  return (
    <svg ref={ref} viewBox="0 0 600 560" className={className} role="img" aria-label="A lime spar buoy floats above the waterline while three tethered lot crates hang below it on a rope that rises into a candle wick.">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#c9f542" stopOpacity=".55" /><stop offset="1" stopColor="#c9f542" stopOpacity="0" /></radialGradient>
        <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c3a33" stopOpacity=".10" /><stop offset="1" stopColor="#0c3a33" stopOpacity="0" /></linearGradient>
      </defs>
      <g data-depth="0.3" style={{ transition: "transform .2s ease-out" }}>
        <rect x="0" y="250" width="600" height="310" fill="url(#deep)" />
        {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M-10 ${300 + i * 42} C 120 ${280 + i * 42}, 220 ${330 + i * 42}, 330 ${305 + i * 42} S 520 ${290 + i * 42}, 620 ${312 + i * 42}`} fill="none" stroke="#111513" strokeOpacity=".09" strokeWidth=".8" />)}
      </g>
      <g data-depth="0.6" style={{ transition: "transform .2s ease-out" }}>
        <line x1="0" y1="250" x2="600" y2="250" stroke="#111513" strokeWidth="1.2" />
        {Array.from({ length: 49 }, (_, i) => <line key={i} x1={i * 12.5} y1="250" x2={i * 12.5} y2={i % 4 === 0 ? 260 : 255} stroke="#111513" strokeOpacity=".5" strokeWidth=".7" />)}
        <text x="8" y="244" fontFamily="var(--font-jb), monospace" fontSize="8" fill="#4a514d" letterSpacing="1">31 DEC 23:59</text>
        <text x="520" y="244" fontFamily="var(--font-jb), monospace" fontSize="8" fill="#4a514d" letterSpacing="1">WATERLINE</text>
      </g>
      <g data-depth="1" style={{ transition: "transform .2s ease-out" }}>
        <g className="bob" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <circle cx="300" cy="170" r="92" fill="url(#glow)" />
          <rect x="291" y="96" width="18" height="150" rx="9" fill="#c9f542" stroke="#111513" strokeWidth="1" />
          <rect x="291" y="140" width="18" height="12" fill="#111513" /><rect x="291" y="176" width="18" height="12" fill="#111513" />
          <circle cx="300" cy="90" r="7" fill="#111513" /><line x1="300" y1="83" x2="300" y2="64" stroke="#111513" strokeWidth="1.2" />
          <path d="M300 64 L316 70 L300 76 Z" fill="#b9461a" />
        </g>
        <line x1="300" y1="250" x2="300" y2="318" stroke="#111513" strokeWidth="1" strokeDasharray="3 3" />
        {crate(318, 84, "LOT 0147 · 1.25M BONK", "BASIS $212.40", 0)}
        {crate(388, 92, "LOT 0148 · 9.8M WIF", "BASIS $96.10", 1)}
        {crate(458, 100, "LOT 0151 · 41K PENG", "BASIS $58.75", 2)}
      </g>
      <g data-depth="1.2" style={{ transition: "transform .2s ease-out" }}>
        <path d="M300 250 C 380 230, 420 190, 470 140" fill="none" stroke="#111513" strokeWidth="1" />
        <line x1="470" y1="140" x2="470" y2="104" stroke="#111513" strokeWidth="1.2" />
        <rect x="458" y="104" width="24" height="52" fill="#0c3a33" stroke="#111513" strokeWidth=".8" /><line x1="470" y1="156" x2="470" y2="176" stroke="#111513" strokeWidth="1.2" />
        <text x="440" y="196" fontFamily="var(--font-jb), monospace" fontSize="8" fill="#4a514d">THE WICK</text>
      </g>
    </svg>
  );
}
