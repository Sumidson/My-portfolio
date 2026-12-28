"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { World, Anchor } from "../lib/scene/world";
import { sceneOf } from "../lib/scene/keyframes";
import { experiences, profile, skillCategories } from "../data/portfolio";
import { projects } from "../data/projects";
import CursorGlow from "./CursorGlow";
import Hud from "./Hud";
import ProjectDrawer from "./ProjectDrawer";

type Fx = "pending" | "on" | "off";

interface JourneyContext {
  activeKey: string;
  fx: Fx;
  canFx: boolean;
  toggleFx: () => void;
  openIndex: number | null;
  openProject: (i: number) => void;
  closeProject: () => void;
}

const Ctx = createContext<JourneyContext | null>(null);
export const useJourney = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useJourney must be used inside <Journey>");
  return c;
};

const FX_PREF = "portfolio:fx";
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function detectWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2", { failIfMajorPerformanceCaveat: true }));
  } catch {
    return false;
  }
}

function detectLowPower(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  return (
    coarse ||
    window.innerWidth < 900 ||
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) ||
    (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4) ||
    !!nav.connection?.saveData
  );
}

interface Metric {
  el: HTMLElement;
  inner: HTMLElement | null;
  kids: HTMLElement[];
  key: string;
  center: number;
  h: number;
  y: number;
  o: number;
  /** parallax offset: eased toward the target so wheel steps never show as jitter */
  py: number;
  pyT: number;
  revealed: boolean;
  manual: boolean;
}

export default function Journey({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const bootRef = useRef<HTMLDivElement>(null);
  const bootBarRef = useRef<HTMLElement>(null);
  const bootPctRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const coordsRef = useRef<HTMLSpanElement>(null);

  const worldRef = useRef<World | null>(null);
  const anchorsRef = useRef<Anchor[]>([]);
  const scrollRef = useRef(0);
  const fxState = useRef({ reveal: 0, ignite: 0 });
  // resolves once the 3D world has painted (true) or failed (false)
  const [ready] = useState(() => {
    let resolve!: (v: boolean) => void;
    const promise = new Promise<boolean>((r) => (resolve = r));
    return { promise, resolve };
  });
  const readyRef = useRef(ready);
  const wantTextures = useRef(false);
  const introDone = useRef(false);
  const revealHero = useRef<() => void>(() => {});
  const lastTrigger = useRef<HTMLElement | null>(null);

  const [fx, setFx] = useState<Fx>("pending");
  const [canFx, setCanFx] = useState(false);
  const [activeKey, setActiveKey] = useState("hero");
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  /* ------------------------------------------------------------------
     Scroll system — works with or without WebGL.
     One ScrollTrigger drives: camera (via world.setScroll), station
     fading/parallax, nav state, progress bar and lazy asset loading.
     ------------------------------------------------------------------ */
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const fx = fxState.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stations = Array.from(document.querySelectorAll<HTMLElement>("[data-kf]"));
    let metrics: Metric[] = [];
    let current = "hero";

    const build = () => {
      metrics = stations.map((el) => {
        const kids = Array.from(el.querySelectorAll<HTMLElement>("[data-stagger]"));
        const key = el.dataset.kf!;
        return {
          el,
          inner: el.querySelector<HTMLElement>(".station__inner"),
          kids,
          key,
          center: 0,
          h: 0,
          y: 0,
          o: -1,
          py: 0,
          pyT: 0,
          revealed: false,
          manual: key === "hero",
        };
      });
      metrics.forEach((m) => gsap.set(m.kids, { y: reduced ? 0 : 26 }));
    };

    const measure = () => {
      const vh = window.innerHeight;
      const max = ScrollTrigger.maxScroll(window);
      const sy = window.scrollY;
      for (const m of metrics) {
        const r = m.el.getBoundingClientRect();
        m.h = r.height;
        m.center = r.top + sy + r.height / 2;
        m.y = Math.min(max, Math.max(0, m.center - vh / 2));
      }
      if (metrics[0]) metrics[0].y = 0;
      const anchors = metrics.map((m) => ({ y: m.y, key: m.key }));
      anchorsRef.current = anchors;
      worldRef.current?.setAnchors(anchors);
    };

    const revealStation = (m: Metric) => {
      if (m.revealed) return;
      m.revealed = true;
      gsap.to(m.kids, {
        opacity: 1,
        y: 0,
        duration: reduced ? 0.01 : 1.1,
        stagger: reduced ? 0 : 0.09,
        ease: "power3.out",
        overwrite: "auto",
      });
    };
    revealHero.current = () => {
      window.dispatchEvent(new Event("journey:intro"));
      const hero = metrics.find((m) => m.manual);
      if (hero) revealStation(hero);
    };

    const update = (s: number) => {
      scrollRef.current = s;
      worldRef.current?.setScroll(s);
      const vh = window.innerHeight;
      const vc = s + vh / 2;
      let best = current;
      let bd = Infinity;
      for (const m of metrics) {
        const slack = Math.max(0, m.h / 2 - vh * 0.28);
        const d = Math.max(0, Math.abs(vc - m.center) - slack) / (vh * 0.55);
        const o = 1 - smoothstep(0.32, 1, d);
        if (Math.abs(o - m.o) > 0.004) {
          m.o = o;
          m.el.style.opacity = o.toFixed(3);
        }
        if (!reduced) m.pyT = Math.max(-60, Math.min(60, (m.center - vc) * 0.06));
        if (!m.revealed && !m.manual && o > 0.14) revealStation(m);
        const ad = Math.abs(m.y - s);
        if (ad < bd) {
          bd = ad;
          best = m.key;
        }
      }
      if (best !== current) {
        current = best;
        setActiveKey(best);
      }
      const max = ScrollTrigger.maxScroll(window) || 1;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${Math.min(1, s / max).toFixed(4)})`;
    };

    build();
    measure();

    // eases each station's parallax toward its target on the shared GSAP ticker
    const easeParallax = (_time: number, deltaMs: number) => {
      const k = 1 - Math.exp(-9 * Math.min(0.05, deltaMs / 1000));
      for (const m of metrics) {
        if (!m.inner) continue;
        const d = m.pyT - m.py;
        if (Math.abs(d) < 0.02) continue;
        m.py += d * k;
        m.inner.style.transform = `translate3d(0,${m.py.toFixed(2)}px,0)`;
      }
    };
    if (!reduced) gsap.ticker.add(easeParallax);

    const master = ScrollTrigger.create({
      start: 0,
      end: () => ScrollTrigger.maxScroll(window),
      onUpdate: (self) => update(self.scroll()),
      onRefresh: () => {
        measure();
        update(window.scrollY);
      },
    });

    // heavy assets only when the visitor is heading toward them
    const tex = ScrollTrigger.create({
      trigger: "#skills",
      start: "top bottom",
      once: true,
      onEnter: () => {
        wantTextures.current = true;
        worldRef.current?.loadProjectTextures();
      },
    });

    // closing animation: the beacon ignites as the contact scene arrives
    const ignite = ScrollTrigger.create({
      trigger: '[data-kf="contact-a"]',
      start: "top 62%",
      onEnter: () => gsap.to(fxState.current, { ignite: 1, duration: 2.6, ease: "power2.out", overwrite: true }),
      onLeaveBack: () => gsap.to(fxState.current, { ignite: 0, duration: 1.4, ease: "power2.inOut", overwrite: true }),
    });

    // content height changes (fonts, images) → keep anchors honest
    let rt: ReturnType<typeof setTimeout>;
    const ro = new ResizeObserver(() => {
      clearTimeout(rt);
      rt = setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    const stage = document.querySelector(".stage");
    if (stage) ro.observe(stage);
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);

    update(window.scrollY);

    return () => {
      clearTimeout(rt);
      gsap.ticker.remove(easeParallax);
      ro.disconnect();
      window.removeEventListener("load", onLoad);
      master.kill();
      tex.kill();
      ignite.kill();
      gsap.killTweensOf(fx);
    };
  }, []);

  /* ------------------------------------------------------------------
     Boot: decide 3D vs. fallback, show the loader, play the intro.
     ------------------------------------------------------------------ */
  useEffect(() => {
    const html = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const webgl = detectWebGL();
    const pref = localStorage.getItem(FX_PREF);
    // capability detection needs the browser, so it can only run after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanFx(webgl);
    html.classList.add("booting");
    if (!location.hash) window.scrollTo(0, 0);
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";

    const prog = { v: 0 };
    const paint = () => {
      if (bootBarRef.current) bootBarRef.current.style.transform = `scaleX(${prog.v})`;
      if (bootPctRef.current) bootPctRef.current.textContent = String(Math.round(prog.v * 100)).padStart(3, "0");
    };
    const tl = gsap.to(prog, { v: 0.4, duration: 0.9, ease: "power2.out", onUpdate: paint });

    const wantFx = webgl && pref !== "off";
    setFx(wantFx ? "on" : "off");

    let dead = false;
    const t0 = performance.now();
    const safety = setTimeout(() => finish(false), 8000);

    const finish = async (ok: boolean) => {
      if (dead || introDone.current) return;
      introDone.current = true;
      clearTimeout(safety);
      tl.kill();
      await new Promise((r) => setTimeout(r, Math.max(0, 550 - (performance.now() - t0))));
      if (dead) return;
      gsap.to(prog, { v: 1, duration: 0.45, ease: "power2.out", onUpdate: paint });
      await new Promise((r) => setTimeout(r, 260));
      if (dead) return;
      html.classList.remove("booting");
      gsap.to(bootRef.current, {
        opacity: 0,
        duration: 0.9,
        ease: "power2.inOut",
        onComplete: () => {
          if (bootRef.current) bootRef.current.style.display = "none";
        },
      });
      if (ok && !reduced) {
        gsap.to(fxState.current, { reveal: 1, duration: 3.4, ease: "power2.inOut", delay: 0.15 });
      } else {
        fxState.current.reveal = 1;
      }
      setTimeout(() => revealHero.current(), ok && !reduced ? 650 : 0);
    };

    if (wantFx) {
      readyRef.current.promise.then((ok) => finish(ok));
    } else {
      finish(false);
    }

    return () => {
      dead = true;
      clearTimeout(safety);
      tl.kill();
      html.classList.remove("booting");
      html.removeAttribute("data-fx");
    };
  }, []);

  /* ------------------------------------------------------------------
     World lifecycle — created lazily (dynamic import), disposed on toggle.
     ------------------------------------------------------------------ */
  useEffect(() => {
    if (fx !== "on") {
      if (fx === "off") document.documentElement.dataset.fx = "off";
      return;
    }
    const host = hostRef.current;
    const labelRoot = labelRef.current;
    if (!host || !labelRoot) return;

    let cancelled = false;
    let world: World | null = null;
    let canvas: HTMLCanvasElement | null = null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      try {
        const { createWorld } = await import("../lib/scene/world");
        if (cancelled) return;
        canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        host.appendChild(canvas);
        world = createWorld({
          canvas,
          labelRoot,
          lowPower: detectLowPower(),
          reducedMotion: reduced,
          categories: skillCategories,
          projects: projects.map((p) => ({ title: p.title, year: p.year, image: p.image })),
          experiences: experiences.map((e) => ({ period: e.period })),
          availability: "Available for freelance",
          state: fxState.current,
          events: {
            onProjectClick: (i) => {
              lastTrigger.current = document.activeElement as HTMLElement | null;
              setOpenIndex(i);
            },
            onTelemetry: (t) => {
              if (coordsRef.current) {
                const f = (n: number) => (n < 0 ? "−" : "+") + Math.abs(n).toFixed(1).padStart(4, "0");
                coordsRef.current.textContent = `X ${f(t.x)}  Y ${f(t.y)}  Z ${f(t.z)}`;
              }
            },
            onContextLost: () => {
              setFx("off");
              readyRef.current.resolve(false);
            },
          },
        });
        worldRef.current = world;
        world.setAnchors(anchorsRef.current);
        world.setScroll(scrollRef.current);
        world.start();
        if (wantTextures.current) world.loadProjectTextures();
        // first frames rendered → safe to reveal
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (cancelled) return;
            host.classList.add("is-live");
            document.documentElement.dataset.fx = "on";
            readyRef.current.resolve(true);
          }),
        );
      } catch (err) {
        console.warn("[portfolio] 3D unavailable, using 2D fallback", err);
        if (!cancelled) {
          canvas?.remove();
          setFx("off");
          readyRef.current.resolve(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      host.classList.remove("is-live");
      worldRef.current = null;
      world?.dispose();
      canvas?.remove();
    };
  }, [fx]);

  /* ------------------------------------------------------------------
     Project "explore" mode: camera pushes into the panel, page scroll locks.
     ------------------------------------------------------------------ */
  useEffect(() => {
    worldRef.current?.setFocus(openIndex);
    const html = document.documentElement;
    if (openIndex !== null) {
      html.style.overflow = "hidden";
      return () => {
        html.style.overflow = "";
      };
    }
  }, [openIndex, fx]);

  const openProject = useCallback((i: number) => {
    lastTrigger.current = document.activeElement as HTMLElement | null;
    setOpenIndex(i);
  }, []);
  const closeProject = useCallback(() => {
    setOpenIndex(null);
    requestAnimationFrame(() => lastTrigger.current?.focus?.());
  }, []);

  const toggleFx = useCallback(() => {
    setFx((cur) => {
      const next: Fx = cur === "on" ? "off" : "on";
      try {
        localStorage.setItem(FX_PREF, next === "on" ? "on" : "off");
      } catch {
        /* storage unavailable — fine */
      }
      return next;
    });
  }, []);

  const value = useMemo<JourneyContext>(
    () => ({ activeKey, fx, canFx, toggleFx, openIndex, openProject, closeProject }),
    [activeKey, fx, canFx, toggleFx, openIndex, openProject, closeProject],
  );

  const sceneKey = sceneOf(activeKey);

  return (
    <Ctx.Provider value={value}>
      <div className="fx-fallback" aria-hidden="true" />
      <div ref={hostRef} className="world" aria-hidden="true" />
      <div ref={labelRef} className="label-root" aria-hidden="true" />
      <div className="veil" aria-hidden="true" />
      <CursorGlow />
      <div ref={progressRef} className="progress-line" aria-hidden="true" />

      <div className="stage" inert={openIndex !== null}>
        {children}
      </div>

      <Hud scene={sceneKey} coordsRef={coordsRef} />
      <ProjectDrawer />

      <div ref={bootRef} className="boot" role="status" aria-live="polite" aria-label="Loading portfolio">
        <span>{profile.name} — Portfolio</span>
        <div className="boot__center">Initialising environment</div>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.9rem" }}>
            <span>Loading</span>
            <span ref={bootPctRef}>000</span>
          </div>
          <div className="boot__bar">
            <i ref={bootBarRef} />
          </div>
        </div>
      </div>
    </Ctx.Provider>
  );
}
