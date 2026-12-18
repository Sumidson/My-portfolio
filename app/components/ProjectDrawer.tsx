"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { projects } from "../data/projects";
import { useJourney } from "./Journey";

/**
 * "Explore" mode for a project. The camera pushes toward the project's 3D
 * panel while this drawer lists everything that exists in the project data:
 * contribution, stack, screenshots and links.
 */
export default function ProjectDrawer() {
  const { openIndex, closeProject } = useJourney();
  const ref = useRef<HTMLDivElement>(null);
  const open = openIndex !== null;
  const p = open ? projects[openIndex] : null;

  useEffect(() => {
    if (!open) return;
    const node = ref.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeProject();
      if (e.key === "Tab" && node) {
        const f = node.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    node?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    node?.scrollTo({ top: 0 });
    return () => document.removeEventListener("keydown", onKey);
  }, [open, openIndex, closeProject]);

  // contribution = the project's own bullet points, minus any that just repeat the summary
  const contribution = p?.details?.filter((d) => d !== p.description) ?? [];

  return (
    <>
      <div className={`drawer-scrim ${open ? "is-open" : ""}`} onClick={closeProject} aria-hidden="true" />
      <aside
        ref={ref}
        className={`drawer ${open ? "is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={p ? `${p.title} — project details` : "Project details"}
        aria-hidden={!open}
        inert={!open}
      >
        {p && (
          <div className="flex flex-col gap-9 pb-12">
            <div className="flex items-center justify-between">
              <span className="t-label">
                <b>PRJ-0{(openIndex ?? 0) + 1}</b> · {p.year}
              </span>
              <button type="button" className="btn-ghost" onClick={closeProject} data-autofocus>
                Close <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div>
              <p className="t-mono" style={{ color: "var(--text-tertiary)" }}>
                {p.category}
              </p>
              <h3 className="t-display mt-3" style={{ fontSize: "clamp(2.4rem, 6vw, 3.8rem)" }}>
                {p.title}
                <span className="accent-text">.</span>
              </h3>
              <p className="t-body mt-5">{p.description}</p>
            </div>

            {contribution.length > 0 && (
              <div>
                <h4 className="t-label mb-4">My contribution</h4>
                <ul className="flex flex-col gap-3 text-[0.92rem] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {contribution.map((d) => (
                    <li key={d} className="flex gap-3">
                      <span style={{ color: "var(--accent)" }} aria-hidden="true">
                        ▸
                      </span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {p.techStack && (
              <div>
                <h4 className="t-label mb-4">Technologies</h4>
                <ul className="chip-list">
                  {p.techStack.map((t) => (
                    <li key={t} className="chip">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {p.screenshots && p.screenshots.length > 0 && (
              <div>
                <h4 className="t-label mb-4">Screens</h4>
                <ul className="flex gap-3 overflow-x-auto pb-3" style={{ scrollSnapType: "x proximity" }}>
                  {p.screenshots.map((s) => (
                    <li key={s.url} className="shrink-0" style={{ scrollSnapAlign: "start" }}>
                      <figure className="m-0">
                        <div
                          className="relative overflow-hidden"
                          style={{ width: 118, aspectRatio: "9 / 19.5", border: "1px solid var(--line)" }}
                        >
                          <Image src={s.url} alt={`${p.title}: ${s.title}`} fill sizes="118px" className="object-cover" />
                        </div>
                        <figcaption className="t-mono mt-2" style={{ fontSize: 9.5, color: "var(--text-tertiary)", maxWidth: 118 }}>
                          {s.title}
                        </figcaption>
                      </figure>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {p.githubUrl && (
                <a className="btn-ghost" href={p.githubUrl} target="_blank" rel="noopener noreferrer">
                  GitHub ↗
                </a>
              )}
              {p.liveUrl && (
                <a className="btn-ghost" href={p.liveUrl} target="_blank" rel="noopener noreferrer">
                  Live demo ↗
                </a>
              )}
              <Link className="btn-ghost btn-ghost--solid" href={`/projects/${p.slug}`}>
                Full case study →
              </Link>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
