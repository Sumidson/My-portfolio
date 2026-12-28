"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { heroItems } from "./content";
import { profile } from "../data/portfolio";
import RoleFx from "./RoleFx";
import Scramble from "./Scramble";

const roles = [
  "Cloud Computing",
  "Full Stack Development",
  "DevOps",
  "QA & Testing",
];

const seasons = ["Spring", "Summer", "Autumn", "Winter"];

/** Home: a cycling role headline over a changing backdrop, the head in the middle following the cursor, statements on the right. */
export default function Hero() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [role, setRole] = useState(0);
  const [out, setOut] = useState(false);
  // bumps every time the active role changes or is hovered; each bump replays the decrypt effect
  const [tick, setTick] = useState(1);
  // null: the backdrop follows the role. 0..3: a season picked by clicking the background.
  const [season, setSeason] = useState<number | null>(null);
  const [pills, setPills] = useState([0, 0]);
  const reduced = useReducedMotion();
  const head = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (paused || reduced) return;
    const id = setInterval(() => setI((n) => (n + 1) % heroItems.length), 6500);
    return () => clearInterval(id);
  }, [paused, reduced]);

  // roles: blur the word out, swap, blur the next one in
  useEffect(() => {
    if (reduced) return;
    let swap = 0;
    const id = setInterval(() => {
      setOut(true);
      swap = window.setTimeout(() => {
        setRole((n) => (n + 1) % roles.length);
        setTick((x) => x + 1);
        setOut(false);
      }, 420);
    }, 3800);
    return () => {
      clearInterval(id);
      clearTimeout(swap);
    };
  }, [reduced]);

  // the head follows the cursor: it travels toward it and turns to face it (fine pointers only)
  useEffect(() => {
    const el = head.current;
    if (!el || reduced || !window.matchMedia("(pointer: fine)").matches) return;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.1;
      cy += (ty - cy) * 0.1;
      el.style.transform = `perspective(900px) translate3d(${(cx * 120).toFixed(1)}px, ${(cy * 70).toFixed(1)}px, 0) rotateY(${(cx * 30).toFixed(2)}deg) rotateX(${(-cy * 30).toFixed(2)}deg)`;
      raf =
        Math.abs(tx - cx) + Math.abs(ty - cy) > 0.0006
          ? requestAnimationFrame(tick)
          : 0;
    };
    const go = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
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

  const cycleSeason = () => setSeason((s) => (s === null ? 0 : s === seasons.length - 1 ? null : s + 1));

  return (
    <div
      className="pf-herowrap"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button, li, video, .pf-roles")) return;
        cycleSeason();
      }}
    >
      <RoleFx mode={season === null ? role : 4 + season} />
      <section id="home" className="pf-hero" aria-labelledby="hero-title">
        <h1 id="hero-title" className="pf-sr">
          {profile.name}: {roles.join(", ")}
        </h1>

        <div className="pf-hero__left">
          <div className="pf-hero__top">
            <p
              className="pf-roles"
              aria-hidden="true"
              onPointerEnter={() => setTick((x) => x + 1)}
            >
              {roles.map((r, k) => (
                <span
                  key={r}
                  className="pf-roles__item"
                  data-on={k === role ? "true" : undefined}
                  data-out={k === role && out ? "true" : undefined}
                >
                  <Scramble text={r} play={k === role ? tick : 0} />
                </span>
              ))}
            </p>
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
      <button type="button" className="pf-season" onClick={cycleSeason} aria-live="polite">
        <span aria-hidden="true">{season === null ? "◐" : ["✿", "☀", "❦", "❄"][season]}</span>
        {season === null ? "Click the background to change the season" : seasons[season]}
      </button>
    </div>
  );
}
