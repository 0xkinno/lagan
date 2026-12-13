"use client";
import { useCallback, useEffect, useState } from "react";
import type { Answers } from "../ledger/transfers";

export type Declared = { wallet: string; sig: string; list?: string[]; nonce?: string; issuedAt?: string };
export type Store = { answers: Answers; declared: Declared[]; nonce: string; issuedAt: string; sig?: string; savedAt?: string };
const empty = (): Store => ({ answers: {}, declared: [], nonce: "", issuedAt: "" });
const key = (w: string) => `lagan:answers:${w}`;

export function readStore(wallet: string): Store {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(key(wallet)) ?? "{}") }; } catch { return empty(); }
}
export function writeStore(wallet: string, s: Store) {
  try { localStorage.setItem(key(wallet), JSON.stringify(s)); window.dispatchEvent(new Event("lagan-answers")); } catch { /* storage full or blocked */ }
}

/** The person's answers for one primary wallet. Shared by every view through localStorage. Only the person writes here. */
export function useAnswers(wallet: string) {
  const [store, setStore] = useState<Store>(empty);
  useEffect(() => {
    const load = () => setStore(readStore(wallet));
    load();
    window.addEventListener("lagan-answers", load);
    return () => window.removeEventListener("lagan-answers", load);
  }, [wallet]);
  const update = useCallback((fn: (s: Store) => Store) => { const next = fn(readStore(wallet)); next.sig = undefined; writeStore(wallet, next); }, [wallet]);
  const setAnswer = useCallback((k: string, v: string | null) => update((s) => { const a = { ...s.answers }; if (v === null) delete a[k]; else a[k] = v as Answers[string]; return { ...s, answers: a }; }), [update]);
  const setMany = useCallback((ks: string[], v: string) => update((s) => ({ ...s, answers: { ...s.answers, ...Object.fromEntries(ks.map((k) => [k, v as Answers[string]])) } })), [update]);
  return { ...store, setAnswer, setMany, update, replace: (s: Store) => writeStore(wallet, s) };
}
