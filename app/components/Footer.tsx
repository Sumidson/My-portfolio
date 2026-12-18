"use client";

import { profile } from "../data/portfolio";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer
      className="t-mono relative z-10 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center"
      style={{ padding: "1.6rem var(--pad-x) 4.6rem", color: "var(--text-tertiary)", fontSize: 10.5, pointerEvents: "auto" }}
    >
      <p className="m-0">
        © {year} {profile.name}
      </p>
      <p className="m-0">Built with Next.js · Three.js · GSAP</p>
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="t-mono transition-colors hover:text-[var(--accent)]"
        style={{ fontSize: 10.5 }}
      >
        Back to top ↑
      </button>
    </footer>
  );
}
