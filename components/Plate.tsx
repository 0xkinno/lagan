"use client";
import { motion, useReducedMotion } from "framer-motion";

export function Plate({ children, className = "", as = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "section" | "article" }) {
  const reduce = useReducedMotion();
  const M = motion[as];
  return (
    <M
      whileHover={reduce ? undefined : { y: -2 }}
      onPointerMove={(e: React.PointerEvent<HTMLElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--gx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--gy", `${e.clientY - r.top}px`);
      }}
      className={`plate ${className}`}
    >
      <span aria-hidden className="plate-glow" />
      <i aria-hidden className="tick tl" /><i aria-hidden className="tick tr" /><i aria-hidden className="tick bl" /><i aria-hidden className="tick br" />
      {children}
    </M>
  );
}
