"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { heroItems } from "./content";
import { profile } from "../data/portfolio";
import RoleFx, { type Season } from "./RoleFx";
import RoleText from "./RoleText";
import Scramble from "./Scramble";

const roles = [
  "Cloud Computing",
  "Full Stack Development",
  "DevOps",
  "QA & Testing",
];

const SEASONS: { id: Season; label: string; icon: string }[] = [
  { id: "winter", label: "Winter", icon: "❄" },
  { id: "summer", label: "Summer", icon: "☀" },
  { id: "autumn", label: "Autumn", icon: "❦" },
  { id: "spring", label: "Spring", icon: "✿" },
];

/** Home: a cycling role headline over a changing backdrop, the head in the middle following the cursor, statements on the right. */
export default function Hero() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [role, setRole] = useState(0);
  // starts on winter snow; seasons only change manually when clicked
  const [season, setSeason] = useState<Season>("winter");
  const [pills, setPills] = useState([0, 0]);
  const reduced = useReducedMotion();
  const head = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  const cycleSeason = () => {
    const idx = SEASONS.findIndex((s) => s.id === season);
    setSeason(SEASONS[(idx + 1) % SEASONS.length].id);
  };

  useEffect(() => {
    if (paused || reduced) return;
    const id = setInterval(() => setI((n) => (n + 1) % heroItems.length), 6500);
    return () => clearInterval(id);
  }, [paused, reduced]);

  // the head stays anchored in place and turns to face the cursor (fine pointers only)
  useEffect(() => {
    const el = head.current;
    if (!el || reduced || !window.matchMedia("(pointer: fine)").matches) return;
    const box = el.parentElement ?? el;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      el.style.transform = `perspective(800px) rotateY(${(cx * 28).toFixed(2)}deg) rotateX(${(-cy * 22).toFixed(2)}deg)`;
      raf =
        Math.abs(tx - cx) + Math.abs(ty - cy) > 0.0006
          ? requestAnimationFrame(tick)
          : 0;
    };
    const go = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const rect = box.getBoundingClientRect();
      const ox = rect.left + rect.width / 2;
      const oy = rect.top + rect.height * 0.45;
      tx = Math.max(-1, Math.min(1, (e.clientX - ox) / (window.innerWidth * 0.45)));
      ty = Math.max(-1, Math.min(1, (e.clientY - oy) / (window.innerHeight * 0.45)));
      go();
    };
    const leave = () => {
      tx = 0;
      ty = 0;
      go();
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [reduced]);

  // reduced motion: show the still first frame instead of a looping video
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (reduced) v.pause();
    else v.play().catch(() => {});
  }, [reduced]);

  return (
    <div
      className="pf-herowrap"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button, li, video, .pf-roles, .pf-season-bar")) return;
        // let visitors play in the bottom snowbank without switching seasons accidentally
        const rect = e.currentTarget.getBoundingClientRect();
        if (season === "winter" && e.clientY >= rect.bottom - 140) return;
        cycleSeason();
      }}
    >
      <RoleFx season={season} />
      <section id="home" className="pf-hero" aria-labelledby="hero-title">
        <h1 id="hero-title" className="pf-sr">
          {profile.name}: {roles.join(", ")}
        </h1>

        <div className="pf-hero__left">
          <div className="pf-hero__top">
            <RoleText
              roles={roles}
              index={role}
              onNext={() => setRole((n) => (n + 1) % roles.length)}
              reduced={!!reduced}
            />
            <div className="pf-hero__cta">
              <a
                href="#about"
                className="pf-pill"
                aria-label="About me"
                onPointerEnter={() => setPills(([a, b]) => [a + 1, b])}
                onFocus={() => setPills(([a, b]) => [a + 1, b])}
              >
                <Scramble text="About me" play={pills[0]} />
              </a>
              <a
                href="#work"
                className="pf-pill pf-pill--ring"
                aria-label="See my work"
                onPointerEnter={() => setPills(([a, b]) => [a, b + 1])}
                onFocus={() => setPills(([a, b]) => [a, b + 1])}
              >
                <Scramble text="See my work" play={pills[1]} />{" "}
                <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <motion.div
          className="pf-portrait"
          initial={reduced ? false : { opacity: 0, scale: 0.94, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        >
          <div ref={head} className="pf-portrait__img">
            <video
              ref={video}
              className="pf-portrait__video"
              src="/hero-video.mp4"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              aria-label={`${profile.name}, animated portrait`}
            />
          </div>
        </motion.div>

        <ul className="pf-hero__right" onMouseLeave={() => setPaused(false)}>
          {heroItems.map((h, k) => (
            <li
              key={h.title}
              data-on={k === i ? "true" : undefined}
              onMouseEnter={() => {
                setPaused(true);
                setI(k);
              }}
            >
              <button
                type="button"
                onClick={() => setI(k)}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                aria-pressed={k === i}
              >
                {h.title}
              </button>
              <p>{h.body}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="pf-season-bar" role="group" aria-label="Season effects">
        <div className="pf-season-pills">
          {SEASONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="pf-season-btn"
              aria-pressed={season === s.id}
              onClick={() => setSeason(s.id)}
              title={`Switch to ${s.label}`}
            >
              <span aria-hidden="true">{s.icon}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
