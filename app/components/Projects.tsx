"use client";

import Link from "next/link";
import { projects } from "../data/projects";
import { useJourney } from "./Journey";
import BigNum from "./BigNum";

/**
 * Scene 05 — Featured Projects. Each project is a panel floating on a ring
 * above the tower; the camera orbits to it as you scroll. Click the panel (or
 * the button) to push in and inspect it.
 */
export default function Projects() {
  const { openProject } = useJourney();

  return (
    <section id="projects" aria-labelledby="projects-title">
      <h2 id="projects-title" className="sr-only-text">
        Featured Projects
      </h2>
      {projects.map((p, i) => (
        <div key={p.slug} data-kf={`proj-${i}`} className="station">
          <div className="station__inner">
            <BigNum n="05" />
        <p className="t-label" data-stagger>
              <b>05</b> Featured projects
              <span style={{ marginLeft: "auto", color: "var(--text-muted)" }}>0{i + 1} / 0{projects.length}</span>
            </p>

            <p className="t-mono mt-7" style={{ color: "var(--text-tertiary)" }} data-stagger>
              {p.year} · {p.category}
            </p>
            <h3 className="t-display mt-3" style={{ fontSize: "clamp(2.6rem, 6vw, 5.2rem)" }} data-stagger>
              {p.title}
              <span className="accent-text">.</span>
            </h3>
            <p className="t-body proj-desc mt-5" style={{ fontSize: "clamp(0.88rem, 0.98vw, 0.97rem)" }} data-stagger>
              {p.description}
            </p>

            <ul className="chip-list chip-list--proj mt-6" data-stagger>
              {(p.techStack ?? p.tags).slice(0, 8).map((t) => (
                <li key={t} className="chip">
                  {t}
                </li>
              ))}
            </ul>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3" data-stagger>
              <button type="button" className="btn-ghost btn-ghost--solid" onClick={() => openProject(i)}>
                Explore project <span aria-hidden="true">＋</span>
              </button>
              {p.githubUrl && (
                <a className="link-arrow" href={p.githubUrl} target="_blank" rel="noopener noreferrer">
                  GitHub <span aria-hidden="true">↗</span>
                </a>
              )}
              {p.liveUrl && (
                <a className="link-arrow" href={p.liveUrl} target="_blank" rel="noopener noreferrer">
                  Live demo <span aria-hidden="true">↗</span>
                </a>
              )}
              <Link className="link-arrow" href={`/projects/${p.slug}`}>
                Case study <span aria-hidden="true">→</span>
              </Link>
            </div>
            <p className="fx-hint t-mono mt-5" style={{ fontSize: 10, color: "var(--text-tertiary)" }} aria-hidden="true">
              Hover the panel to tilt it · click to inspect
            </p>
          </div>
        </div>
      ))}
    </section>
  );
}
