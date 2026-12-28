"use client";

import { useEffect, useState } from "react";
import { nav } from "./content";

/** Short tick marks down the left edge: one per section, the current one stretches out. */
export default function SideTicks() {
  const [active, setActive] = useState<string>("home");

  useEffect(() => {
    const els = nav.map((n) => document.getElementById(n.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.01, 0.5, 1] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <nav className="pf-ticks" aria-label="Sections">
      {nav.map((n) => (
        <a key={n.id} href={`#${n.id}`} aria-label={n.label} aria-current={active === n.id ? "true" : undefined}>
          <span aria-hidden="true">{n.label}</span>
        </a>
      ))}
    </nav>
  );
}
