"use client";

import { useState } from "react";
import { cases, stack } from "./content";
import Reveal from "./Reveal";

const usedIn = (match: string[]) =>
  cases.filter((c) => {
    const hay = [...c.stack, ...c.tags].join(" ").toLowerCase();
    return match.some((m) => hay.includes(m));
  });

/** Skills grouped by layer. Pick a technology to see which featured projects use it. */
export default function Stack() {
  const [gid, setGid] = useState(stack[0].id);
  const [pick, setPick] = useState<string | null>(null);
  const group = stack.find((g) => g.id === gid) ?? stack[0];
  const item = group.items.find((i) => i.name === pick) ?? null;
  const projects = item ? usedIn(item.match) : [];

  return (
    <section id="stack" className="pf-section" aria-labelledby="stack-title">
      <Reveal className="pf-head">
        <p className="pf-eyebrow">Toolbox</p>
        <h2 id="stack-title">My stack.</h2>
        <p className="pf-lede">Pick a layer, then a technology, to see where it shows up in my work.</p>
      </Reveal>

      <Reveal className="pf-stack">
        <div className="pf-stack__tabs" role="tablist" aria-label="Stack layers" aria-orientation="vertical">
          {stack.map((g) => (
            <button
              key={g.id}
              role="tab"
              type="button"
              aria-selected={gid === g.id}
              aria-controls="pf-stack-panel"
              onClick={() => {
                setGid(g.id);
                setPick(null);
              }}
            >
              <span>{g.title}</span>
              <small>{g.items.length}</small>
            </button>
          ))}
        </div>

        <div id="pf-stack-panel" className="pf-stack__panel" role="tabpanel">
          <p className="pf-stack__blurb">{group.blurb}</p>
          <ul className="pf-chips pf-chips--lg">
            {group.items.map((i) => (
              <li key={i.name}>
                <button type="button" aria-pressed={pick === i.name} onClick={() => setPick(pick === i.name ? null : i.name)}>
                  {i.name}
                </button>
              </li>
            ))}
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
              <span>Select a technology.</span>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
