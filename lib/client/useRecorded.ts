"use client";
import { useEffect, useState } from "react";
import type { Recorded } from "./useScan";

/** The recorded sample run, dated, served as a static file so the judge door works with no wallet and no key. */
export function useRecorded(name = "judge") {
  const [r, setR] = useState<Recorded | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { fetch(`/recorded/${name}.json`).then((x) => (x.ok ? x.json() : Promise.reject(new Error(`recorded run ${x.status}`)))).then(setR).catch((e) => setErr(String(e.message))); }, [name]);
  return { recorded: r, error: err };
}
