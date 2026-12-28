"use client";

import { useState } from "react";
import { cases, stack } from "./content";
import { brandColor, icons } from "./icons";
import Graph from "./Graph";
import Reveal from "./Reveal";

const usedIn = (match: string[]) =>
  cases.filter((c) => {
    const hay = [...c.stack, ...c.tags].join(" ").toLowerCase();
    return match.some((m) => hay.includes(m));
  });

// every tool once, in stack order (DynamoDB is listed under two layers)
const tools = (() => {
  const seen = new Set<string>();
  return stack.flatMap((g) => g.items.filter((i) => !seen.has(i.name) && seen.add(i.name)));
})();

/** A grid of tool marks, plus a live map of how they connect. Both drive the same selection. */
export default function Stack() {
  const [pick, setPick] = useState<string | null>(null);
  const item = tools.find((i) => i.name === pick) ?? null;
  const projects = item ? usedIn(item.match) : [];

  return (
    <section id="stack" className="pf-section" aria-labelledby="stack-title">
      <Reveal className="pf-head">
        <p className="pf-eyebrow">Toolbox</p>
        <h2 id="stack-title">My stack.</h2>
        <p className="pf-lede">The tools I reach for. Pick one, or drag the map below.</p>
      </Reveal>

      <Reveal>
        <ul className="pf-tools">
          {tools.map((i) => {
            const g = icons[i.name];
            return (
              <li key={i.name}>
                <button
                  type="button"
                  aria-pressed={pick === i.name}
                  aria-label={i.name}
                  style={{ "--tool": brandColor[i.name] ?? "var(--pf-text)" } as React.CSSProperties}
                  onClick={() => setPick(pick === i.name ? null : i.name)}
                >
                  {g ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true" fill={g.line ? "none" : "currentColor"} stroke={g.line ? "currentColor" : "none"} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d={g.d} />
                    </svg>
                  ) : (
                    <span className="pf-tools__fallback">{i.name.slice(0, 2)}</span>
                  )}
                  <span className="pf-tools__name">{i.name}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="pf-stack__used" role="status" aria-live="polite">
          {item ? (
            projects.length ? (
              <>
                <span>{item.name} is used in</span>
                <ul>
                  {projects.map((p) => (
                    <li key={p.slug}>
                      <a href="#work">{p.title.split(".")[0]}</a>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <span>{item.name} isn’t in a featured project yet.</span>
            )
          ) : (
            <span>Select a tool to see where it ships.</span>
          )}
        </div>

        <Graph selected={pick} onSelect={setPick} />
      </Reveal>
    </section>
  );
}
