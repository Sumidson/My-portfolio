"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { heroItems } from "./content";
import { profile } from "../data/portfolio";

/** Home: portrait in the middle, one short statement on each side. The three statements rotate. */
export default function Hero() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const portrait = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (paused || reduced) return;
    const id = setInterval(() => setI((n) => (n + 1) % heroItems.length), 6500);
    return () => clearInterval(id);
  }, [paused, reduced]);

  // the head follows the cursor: rotateY(x) rotateX(-y), up to 15deg each way (fine pointers only)
  useEffect(() => {
    const el = portrait.current;
    if (!el || reduced || !window.matchMedia("(pointer: fine)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = (e.clientX / window.innerWidth - 0.5) * 30;
        const y = (e.clientY / window.innerHeight - 0.5) * 30;
        el.style.setProperty("--ry", `${x.toFixed(2)}deg`);
        el.style.setProperty("--rx", `${(-y).toFixed(2)}deg`);
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, [reduced]);

  // reduced motion: show the still poster instead of a looping video
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (reduced) v.pause();
    else v.play().catch(() => {});
  }, [reduced]);

  return (
    <section id="home" className="pf-hero" aria-labelledby="hero-title">
      <h1 id="hero-title" className="pf-sr">
        {profile.name}: Cloud Computing, Full Stack Development and DevOps
      </h1>

      <div className="pf-hero__left">
        <a href="#about" className="pf-pill">
          About me
        </a>
        <a href="#work" className="pf-pill pf-pill--ring">
          See my work <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
        </a>
      </div>

      <motion.div
        ref={portrait}
        className="pf-portrait"
        initial={reduced ? false : { opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className="pf-portrait__ring" aria-hidden="true" />
        <div className="pf-portrait__img">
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
        <span className="pf-portrait__tag" aria-hidden="true">
          {profile.firstName}
        </span>
      </motion.div>

      <ul className="pf-hero__right" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        {heroItems.map((h, n) => (
          <li key={h.title} data-on={n === i ? "true" : undefined}>
            <button type="button" onClick={() => setI(n)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} aria-pressed={n === i}>
              {h.title}
            </button>
            <p>{h.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
