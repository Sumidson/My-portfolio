"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, GalleryHorizontal, LayoutGrid, Rows3, Sparkles, X } from "lucide-react";
import { cases, filters, type Case } from "./content";
import Arch from "./Arch";
import Reveal from "./Reveal";

type View = "showcase" | "grid" | "deck";
const views: { id: View; label: string; Icon: typeof Rows3 }[] = [
  { id: "showcase", label: "Showcase", Icon: Rows3 },
  { id: "grid", label: "Grid", Icon: LayoutGrid },
  { id: "deck", label: "Deck", Icon: GalleryHorizontal },
];

const linkLabel = (url: string) => (url.includes("github.com") ? "GitHub" : "Live demo");

/* ----------------------------------------------------------- preview visual */
function SunaiArt() {
  return (
    <div className="pf-art" aria-hidden="true">
      <div className="pf-art__wave">
        {Array.from({ length: 44 }, (_, n) => (
          <i key={n} style={{ height: `${(18 + Math.abs(Math.sin(n * 0.55) * 52 + Math.cos(n * 1.3) * 22)).toFixed(1)}%`, animationDelay: `${(n % 9) * -0.2}s` }} />
        ))}
      </div>
      <div className="pf-art__chips">
        <span>Text</span>
        <span>Image</span>
        <span>PDF</span>
        <b>→ Audio</b>
      </div>
    </div>
  );
}

/** The project's real screenshot (or generated art); tilts toward the pointer. */
function Visual({ c, priority, onOpen }: { c: Case; priority?: boolean; onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const move = (e: React.PointerEvent) => {
    if (reduced || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty("--rx", `${(-y * 5).toFixed(2)}deg`);
    ref.current.style.setProperty("--ry", `${(x * 6).toFixed(2)}deg`);
    ref.current.style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
    ref.current.style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
  };
  const leave = () => {
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };
  return (
    <button ref={ref} type="button" className="pf-visual" onClick={onOpen} onPointerMove={move} onPointerLeave={leave} aria-label={`Open ${c.title.split(".")[0]} details`}>
      {c.image ? (
        <Image src={c.image} alt={`${c.title.split(".")[0]} interface`} fill priority={priority} sizes="(max-width: 900px) 100vw, 1100px" style={{ objectFit: "cover", objectPosition: "top" }} />
      ) : (
        <SunaiArt />
      )}
      <span className="pf-visual__sheen" aria-hidden="true" />
      <span className="pf-visual__open" aria-hidden="true">
        Preview <ArrowUpRight size={14} strokeWidth={1.9} />
      </span>
    </button>
  );
}

function Tags({ c }: { c: Case }) {
  return (
    <ul className="pf-tags">
      {c.filters.map((f) => (
        <li key={f}>#{f}</li>
      ))}
    </ul>
  );
}

/* ----------------------------------------------------------- views */
function Showcase({ items, open }: { items: Case[]; open: (c: Case) => void }) {
  return (
    <div className="pf-cases">
      {items.map((c, n) => (
        <Reveal key={c.slug} className="pf-case">
          <header>
            <h3>{c.title}</h3>
            <Tags c={c} />
            <p className="pf-prompt">
              <Sparkles size={14} strokeWidth={1.8} aria-hidden="true" /> {c.prompt}
            </p>
          </header>
          <Visual c={c} priority={n === 0} onOpen={() => open(c)} />
          <div className="pf-case__meta">
            <div>
              <p className="pf-kicker">{c.kicker}</p>
              <dl>
                <div>
                  <dt>Type</dt>
                  <dd>{c.type}</dd>
                </div>
                {c.year && (
                  <div>
                    <dt>Year</dt>
                    <dd>{c.year}</dd>
                  </div>
                )}
              </dl>
              <p className="pf-case__sum">{c.summary}</p>
              <button type="button" className="pf-btn" onClick={() => open(c)}>
                Learn more <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
            <ol className="pf-points">
              {c.highlights.map((h, i) => (
                <li key={h.title}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <h4>{h.title}</h4>
                  <p>{h.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

function Grid({ items, open }: { items: Case[]; open: (c: Case) => void }) {
  return (
    <div className="pf-grid">
      {items.map((c) => (
        <Reveal key={c.slug} className="pf-card">
          <Visual c={c} onOpen={() => open(c)} />
          <h3>{c.title.split(".")[0]}</h3>
          <Tags c={c} />
          <p>{c.summary}</p>
          <button type="button" className="pf-link" onClick={() => open(c)}>
            Learn more <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </Reveal>
      ))}
    </div>
  );
}

function Deck({ items, open }: { items: Case[]; open: (c: Case) => void }) {
  const [at, setAt] = useState(0);
  const n = items.length;
  const i = Math.min(at, n - 1);
  const go = (d: number) => setAt((v) => (Math.min(v, n - 1) + d + n) % n);

  return (
    <div
      className="pf-deck"
      role="group"
      aria-roledescription="carousel"
      aria-label="Projects deck"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      <div className="pf-deck__stage">
        {items.map((c, k) => {
          const d = (k - i + n) % n;
          return (
            <motion.article
              key={c.slug}
              className="pf-deck__card"
              aria-hidden={d !== 0}
              animate={{ x: d * 34, y: d * 12, scale: 1 - d * 0.04, opacity: d > 3 ? 0 : 1 - d * 0.2, zIndex: n - d }}
              transition={{ type: "spring", stiffness: 240, damping: 30 }}
              drag={d === 0 ? "x" : false}
              dragSnapToOrigin
              dragElastic={0.5}
              onDragEnd={(_, info) => {
                if (info.offset.x < -90) go(1);
                else if (info.offset.x > 90) go(-1);
              }}
              style={{ pointerEvents: d === 0 ? "auto" : "none" }}
            >
              <Visual c={c} onOpen={() => open(c)} />
              <div className="pf-deck__info">
                <div>
                  <h3>{c.title.split(".")[0]}</h3>
                  <p>{c.summary}</p>
                </div>
                <button type="button" className="pf-btn" onClick={() => open(c)} tabIndex={d === 0 ? 0 : -1}>
                  Learn more <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>
      <div className="pf-deck__ctl">
        <button type="button" className="pf-icon" onClick={() => go(-1)} aria-label="Previous project">
          <ArrowLeft size={16} strokeWidth={1.8} />
        </button>
        <span aria-live="polite">
          {i + 1} / {n}
        </span>
        <button type="button" className="pf-icon" onClick={() => go(1)} aria-label="Next project">
          <ArrowRight size={16} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- detail panel */
function Detail({ c, onClose }: { c: Case; onClose: () => void }) {
  const [tab, setTab] = useState<"overview" | "arch">("overview");
  const closeRef = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const name = c.title.split(".")[0];

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panel.current) return;
      const f = Array.from(panel.current.querySelectorAll<HTMLElement>("button, a[href], [tabindex='0']")).filter((el) => !el.hasAttribute("disabled"));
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
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = before;
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <motion.div className="pf-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={onClose}>
      <motion.div
        ref={panel}
        className="pf-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pf-sheet-title"
        initial={{ y: 40, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 30, opacity: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="pf-sheet__top">
          <div>
            <p className="pf-kicker">{c.kicker}</p>
            <h3 id="pf-sheet-title">{name}</h3>
          </div>
          <button ref={closeRef} type="button" className="pf-icon" onClick={onClose} aria-label="Close">
            <X size={17} strokeWidth={1.8} />
          </button>
        </header>

        <div className="pf-tabs" role="tablist" aria-label={`${name} sections`}>
          {(["overview", "arch"] as const).map((t) => (
            <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>
              {t === "overview" ? "Overview" : "Architecture"}
            </button>
          ))}
        </div>

        <div className="pf-sheet__body" role="tabpanel">
          {tab === "overview" ? (
            <>
              <div className="pf-sheet__ps">
                <section>
                  <h4>The problem</h4>
                  <p>{c.problem}</p>
                </section>
                <section>
                  <h4>The solution</h4>
                  <p>{c.solution}</p>
                </section>
              </div>
              <section>
                <h4>Key features</h4>
                <ul className="pf-bullets">
                  {c.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </section>
              {c.stack.length > 0 && (
                <section>
                  <h4>Technologies</h4>
                  <ul className="pf-chips">
                    {c.stack.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </section>
              )}
              {c.roadmap && (
                <section>
                  <h4>{c.roadmap.title}</h4>
                  <p>{c.roadmap.description}</p>
                  <ul className="pf-bullets">
                    {c.roadmap.items.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <section>
              <h4>How it fits together</h4>
              <p className="pf-hint">Hover or focus a node to follow its connections.</p>
              <Arch flow={c.flow} label={`${name} architecture diagram`} />
            </section>
          )}
        </div>

        <footer className="pf-sheet__foot">
          {c.github && (
            <a className="pf-btn" href={c.github} target="_blank" rel="noopener noreferrer">
              {linkLabel(c.github)} <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
          )}
          {c.live && (
            <a className="pf-btn pf-btn--ghost" href={c.live} target="_blank" rel="noopener noreferrer">
              {linkLabel(c.live)} <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
          )}
          {!c.github && !c.live && <span className="pf-hint">Source and live links aren’t public yet.</span>}
        </footer>
      </motion.div>
    </motion.div>
  );
}

/* ----------------------------------------------------------- section */
export default function Works() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [view, setView] = useState<View>("showcase");
  const [openSlug, setOpenSlug] = useState<string | null>(null);

  const items = filter === "All" ? cases : cases.filter((c) => c.filters.includes(filter));
  const count = (f: (typeof filters)[number]) => (f === "All" ? cases.length : cases.filter((c) => c.filters.includes(f)).length);
  const opened = cases.find((c) => c.slug === openSlug) ?? null;
  const close = useCallback(() => setOpenSlug(null), []);

  return (
    <section id="work" className="pf-section" aria-labelledby="work-title">
      <Reveal className="pf-head">
        <p className="pf-eyebrow">Selected projects</p>
        <h2 id="work-title">Works.</h2>
      </Reveal>

      <div className="pf-toolbar">
        <div className="pf-filters" role="group" aria-label="Filter projects">
          {filters.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f} <sup>{count(f)}</sup>
            </button>
          ))}
        </div>
        <div className="pf-views" role="group" aria-label="Change layout">
          {views.map(({ id, label, Icon }) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
              <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="pf-count" role="status" aria-live="polite">
        Showing {items.length} of {cases.length} projects
      </p>

      {view === "showcase" && <Showcase items={items} open={(c) => setOpenSlug(c.slug)} />}
      {view === "grid" && <Grid items={items} open={(c) => setOpenSlug(c.slug)} />}
      {view === "deck" && <Deck key={filter} items={items} open={(c) => setOpenSlug(c.slug)} />}

      <AnimatePresence>{opened && <Detail key={opened.slug} c={opened} onClose={close} />}</AnimatePresence>
    </section>
  );
}
