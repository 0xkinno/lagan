"use client";
import { useEffect, useState } from "react";

/** Live countdown to 31 December 23:59 in the visitor's local time. Renders a stable placeholder on the server. */
export function Countdown() {
  const [t, setT] = useState<string>("");
  useEffect(() => {
    const tick = () => {
      const y = new Date().getFullYear();
      const end = new Date(y, 11, 31, 23, 59, 0).getTime();
      const ms = Math.max(0, end - Date.now());
      const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
      setT(`${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`);
    };
    tick(); const id = setInterval(tick, 1000); return () => clearInterval(id);
  }, []);
  return <span className="mono" suppressHydrationWarning>{t || "..."}</span>;
}
