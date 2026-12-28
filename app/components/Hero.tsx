"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ArrowDown } from "lucide-react";
import { profile } from "../data/portfolio";

/** Scene 01 — Introduction. */
export default function Hero() {
  const nameRef = useRef<HTMLHeadingElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);

  // the camera is scroll-driven, so scrolling *is* the cinematic move:
  // one long eased flight down the tower to the work (user input cancels it)
  const explore = () => {
    const target = document.getElementById("projects");
    if (!target) return;
    gsap.registerPlugin(ScrollToPlugin);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const y = target.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.1;
    // the page uses CSS smooth scrolling; it must be off while GSAP drives every frame
    const html = document.documentElement;
    html.style.scrollBehavior = "auto";
    const restore = () => (html.style.scrollBehavior = "");
    gsap.to(window, {
      scrollTo: { y, autoKill: true },
      duration: reduced ? 0.01 : Math.min(5.5, Math.max(2.8, y / 1900)),
      ease: "power3.inOut",
      overwrite: true,
      onComplete: restore,
      onInterrupt: restore,
    });
  };

  // magnetic pull toward the cursor (fine pointers only)
  useEffect(() => {
    const btn = ctaRef.current;
    if (!btn || !window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const xTo = gsap.quickTo(btn, "x", { duration: 0.5, ease: "power3.out" });
    const yTo = gsap.quickTo(btn, "y", { duration: 0.5, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const near = Math.hypot(dx, dy) < 110;
      xTo(near ? dx * 0.22 : 0);
      yTo(near ? dy * 0.3 : 0);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  // mask-reveal the name when the journey fires its intro (after the loader)
  useEffect(() => {
    const words = nameRef.current?.querySelectorAll<HTMLElement>(".word");
    if (!words?.length) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.set(words, { yPercent: 115 });
    const play = () =>
      gsap.to(words, {
        yPercent: 0,
        duration: reduced ? 0.01 : 1.5,
        stagger: reduced ? 0 : 0.14,
        ease: "power4.out",
        overwrite: true,
      });
    const onIntro = () => play();
    window.addEventListener("journey:intro", onIntro, { once: true });
    const safety = setTimeout(play, 9000); // never leave the name hidden
    return () => {
      window.removeEventListener("journey:intro", onIntro);
      clearTimeout(safety);
    };
  }, []);

  return (
    <section id="home" data-kf="hero" className="station" aria-label="Introduction">
      <div className="station__inner station__inner--wide" style={{ maxWidth: "62rem" }}>
        <p className="t-label" data-stagger>
          <b>01</b> Introduction
        </p>

        <h1 ref={nameRef} className="hero-name t-display" aria-label={profile.name}>
          <span className="line" aria-hidden="true">
            <span className="word">{profile.firstName}</span>
          </span>
          <span className="line" aria-hidden="true">
            <span className="word t-serif" style={{ color: "var(--accent)", fontWeight: 400, letterSpacing: "-0.02em" }}>
              S Henry
            </span>
          </span>
        </h1>

        <ul className="pillars" data-stagger aria-label="Disciplines">
          {profile.pillars.map((p, i) => (
            <li key={p}>
              <small aria-hidden="true">0{i + 1}</small>
              {p}
            </li>
          ))}
        </ul>

        <p className="t-body mt-5 max-w-[30rem]" data-stagger>
          {profile.intro}
        </p>

        <div data-stagger className="mt-1 flex flex-wrap items-center">
          <button ref={ctaRef} type="button" className="explore" onClick={explore}>
            Explore my work
            <ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <span className="explore-hint" aria-hidden="true">
            or hover the architecture →
          </span>
        </div>

        <ul
          className="t-mono mt-9 flex flex-wrap gap-x-8 gap-y-2 list-none p-0"
          style={{ color: "var(--text-tertiary)", fontSize: 10.5 }}
          data-stagger
        >
          <li>Based in {profile.based}</li>
          <li>{profile.education}</li>
          <li>{profile.availability}</li>
        </ul>
      </div>

      <figure className="hero-portrait" data-stagger>
        <div className="hero-portrait__frame">
          <Image
            src={profile.heroPhoto}
            alt={`${profile.name} standing on a walkway with a city skyline behind him`}
            fill
            priority
            sizes="(max-width: 1023px) 96px, 240px"
            className="object-cover"
          />
          <span className="hero-portrait__tone" aria-hidden="true" />
        </div>
        <i className="hero-portrait__c hero-portrait__c--tl" aria-hidden="true" />
        <i className="hero-portrait__c hero-portrait__c--br" aria-hidden="true" />
        <figcaption className="t-mono">
          <b>{profile.firstName}</b>
          <span>Full stack</span>
        </figcaption>
      </figure>

      <div className="scroll-cue t-mono" style={{ color: "var(--text-tertiary)" }} aria-hidden="true">
        <i />
        <span>Scroll to explore</span>
      </div>
    </section>
  );
}
