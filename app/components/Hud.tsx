"use client";

import { useEffect, useRef, type RefObject } from "react";
import { profile, scenes, skillCategories } from "../data/portfolio";
import { useJourney } from "./Journey";

const GLYPHS = "▮▯/\\<>_-+=01";

/** Text that decodes itself whenever its value changes. */
function Scramble({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      first.current = false;
      el.textContent = text;
      return;
    }
    let frame = 0;
    let raf = 0;
    const total = 16;
    const step = () => {
      frame++;
      const fixed = Math.floor((frame / total) * text.length);
      el.textContent = text
        .split("")
        .map((ch, i) => (ch === " " || i < fixed ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
        .join("");
      if (frame < total) raf = requestAnimationFrame(step);
      else el.textContent = text;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text]);
  return <span ref={ref}>{text}</span>;
}

const tickerItems = [
  profile.name,
  profile.headline,
  profile.headlineAlt,
  profile.availability,
  ...skillCategories.flatMap((c) => c.items.slice(0, 3)),
];

function Ticker() {
  const group = (
    <div className="ticker__group">
      {tickerItems.map((t, i) => (
        <span key={i}>
          <i>◆</i>&nbsp;&nbsp;{t}
        </span>
      ))}
    </div>
  );
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker__track">
        {group}
        {group}
      </div>
    </div>
  );
}

/**
 * Minimal interface chrome: scene index + live camera coordinates (bottom-left),
 * a scene rail (right edge, doubles as navigation) and the effects toggle.
 */
export default function Hud({
  scene,
  coordsRef,
}: {
  scene: string;
  coordsRef: RefObject<HTMLSpanElement | null>;
}) {
  const { fx, canFx, toggleFx } = useJourney();
  const idx = Math.max(0, scenes.findIndex((s) => s.key === scene));
  const cur = scenes[idx];

  return (
    <>
      <Ticker />
      <div className="hud hud--bl" aria-hidden="true">
        <span className="hud__scene">
          Scene <b>{cur.n}</b> / 06 — <Scramble text={cur.label} />
        </span>
        <span ref={coordsRef} className="hud__coords">
          {fx === "on" ? "X +00.0  Y +00.0  Z +00.0" : "2D mode"}
        </span>
      </div>

      <nav className="rail" aria-label="Scenes">
        {scenes.map((s, i) => (
          <a key={s.key} href={`#${s.target}`} aria-current={i === idx ? "true" : undefined} aria-label={`${s.n} ${s.label}`}>
            <span className="rail__label">{s.label}</span>
            <span>{s.n}</span>
            <i />
          </a>
        ))}
      </nav>

      {canFx && (
        <div className="hud hud--br">
          <button
            type="button"
            className="fx-toggle"
            onClick={toggleFx}
            aria-pressed={fx === "on"}
            title="Turn the 3D environment on or off"
          >
            <span className="fx-toggle__long">3D environment · </span>
            <b>{fx === "on" ? "On" : "Off"}</b>
          </button>
        </div>
      )}
    </>
  );
}
