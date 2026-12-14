"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Step = { path: (r: { wallet: string; mint: string }) => string; title: string; text: string };
const STEPS: Step[] = [
  { path: () => "/", title: "The 31 December problem", text: "Tax apps cannot price long-tail tokens, so a real loss turns into a guess. Lagan prices them from CoinGecko Wallet Trades." },
  { path: () => "/judge", title: "A real wallet, priced at every block", text: "Three figures: realized in 2026, marked loss, and what an exit quote pays today. Each one shows its source and time." },
  { path: (r) => `/w/${r.wallet}/token/${r.mint}?judge=1`, title: "Every number has a trail", text: "Open a position and a lot. The trade, the valuation leg and the pool candle are all there to recompute." },
  { path: (r) => `/w/${r.wallet}/review?judge=1`, title: "Only the person can answer", text: "Who sent these tokens? Each answer changes the Form 8949 lines at once. A model never answers for you." },
  { path: (r) => `/w/${r.wallet}/harvest?judge=1`, title: "One transaction, checked before you sign", text: "The lot is named in the memo, the sale is simulated, and the account is closed. Lagan never holds your keys." },
  { path: () => "/break", title: "Break it and watch a check turn red", text: "Flip a fault and the guard refuses. This is how we know the checks are real." },
  { path: () => "/proof", title: "Numbers we committed to before we ran them", text: "The questions were written first. Every miss is listed by trade id, and the mainnet harvests are on the chain." },
];

function Inner() {
  const sp = useSearchParams(); const router = useRouter(); const pathname = usePathname();
  const on = sp.get("tour") === "1"; const render = sp.get("render") === "1";
  const step = Math.min(STEPS.length - 1, Math.max(0, Number(sp.get("step") ?? 0) || 0));
  const [more, setMore] = useState(false);
  const [rec, setRec] = useState<{ wallet: string; mint: string } | null>(null);
  useEffect(() => { if (!on) return; fetch("/recorded/judge.json").then((r) => r.json()).then((j) => setRec({ wallet: j.wallet, mint: Object.keys(j.quotes)[0] ?? Object.keys(j.tokens)[0] })).catch(() => setRec({ wallet: "", mint: "" })); }, [on]);
  const go = useCallback((n: number) => {
    if (!rec) return; const i = Math.min(STEPS.length - 1, Math.max(0, n));
    const target = STEPS[i].path(rec); const u = new URL(target, window.location.origin);
    u.searchParams.set("tour", "1"); u.searchParams.set("step", String(i)); if (render) u.searchParams.set("render", "1");
    router.push(u.pathname + u.search);
  }, [rec, render, router]);
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(step + 1); } else if (e.key === "ArrowLeft") go(step - 1); else if (e.key === "Escape") router.push(pathname); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [on, step, go, router, pathname]);
  useEffect(() => { document.documentElement.toggleAttribute("data-render", on && render); return () => document.documentElement.removeAttribute("data-render"); }, [on, render]);
  useEffect(() => { if (!on) return; document.body.style.paddingBottom = "9rem"; return () => { document.body.style.paddingBottom = ""; }; }, [on]);
  if (!on) return null;
  const s = STEPS[step];
  return (
    <div role="region" aria-label="Guided tour" className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-brine px-4 py-3 text-sheet shadow-2xl sm:gap-4 sm:px-6 sm:py-4">
        <div className="min-w-0 flex-1">
          <p className="mono text-xs uppercase tracking-widest text-buoy">Step {step + 1} of {STEPS.length}</p>
          <p className="mt-1 font-semibold">{s.title}</p>
          <p className={`mt-1 text-sm opacity-90 ${more ? "" : "hidden sm:block"}`}>{s.text}</p>
          <button type="button" className="mt-1 text-xs underline sm:hidden" onClick={() => setMore(!more)}>{more ? "Less" : "Read more"}</button>
        </div>
        {!render && (
          <div className="flex items-center gap-2">
            <button className="btn btn-ghost !bg-transparent !text-sheet" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Previous step">Back</button>
            <button className="btn btn-buoy" onClick={() => (step === STEPS.length - 1 ? router.push("/") : go(step + 1))}>{step === STEPS.length - 1 ? "Finish" : "Next"}</button>
          </div>
        )}
        <div className="flex basis-full gap-1.5" aria-hidden>{STEPS.map((_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-buoy" : "bg-white/20"}`} />)}</div>
      </div>
    </div>
  );
}
export function Tour() { return <Suspense fallback={null}><Inner /></Suspense>; }
