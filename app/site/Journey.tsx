"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowUpRight, Plus } from "lucide-react";
import { journey } from "./content";
import Reveal from "./Reveal";

const kindLabel = { work: "Work", research: "Research", study: "Education" } as const;

/** Experience timeline: a line draws itself down the list as you scroll; rows open for detail. */
export default function Journey() {
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 0.7", "end 0.6"] });
  const draw = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });

  return (
    <section id="journey" className="pf-section" aria-labelledby="journey-title">
      <Reveal className="pf-head">
        <p className="pf-eyebrow">Experience</p>
        <h2 id="journey-title">Journey.</h2>
        <p className="pf-lede">Development, marketing, QA and research. Open a row for the detail.</p>
      </Reveal>

      <ol ref={list} className="pf-journey">
        <span className="pf-journey__line" aria-hidden="true">
          <motion.i style={{ scaleY: reduced ? 1 : draw }} />
        </span>
        {journey.map((j, n) => {
          const on = open === n;
          return (
            <li key={j.org} data-open={on ? "true" : undefined}>
              <span className="pf-journey__dot" aria-hidden="true" />
              <button type="button" aria-expanded={on} aria-controls={`jr-${n}`} onClick={() => setOpen(on ? -1 : n)}>
                <span className="pf-journey__when">{j.period}</span>
                <span className="pf-journey__what">
                  <b>{j.role}</b>
                  <em>{j.org}</em>
                </span>
                <span className="pf-journey__kind">{kindLabel[j.kind]}</span>
                <Plus size={17} strokeWidth={1.7} className="pf-journey__plus" aria-hidden="true" />
              </button>
              <div id={`jr-${n}`} className="pf-journey__panel" role="region" aria-label={`${j.role}, ${j.org}`}>
                <div>
                  <ul>
                    {j.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  {j.link && (
                    <a className="pf-link" href={j.link.href} target="_blank" rel="noopener noreferrer">
                      {j.link.label} <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
