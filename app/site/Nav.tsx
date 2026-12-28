"use client";

import { useEffect, useState } from "react";
import { Briefcase, FlaskConical, House, Layers, Moon, Route, Sun, User } from "lucide-react";
import { nav } from "./content";
import { useTheme } from "./theme";

const icons = { home: House, flask: FlaskConical, briefcase: Briefcase, route: Route, layers: Layers, user: User };

/** Floating pill navigation + theme toggle. Active item follows the section in view. */
export default function Nav() {
  const [active, setActive] = useState<string>("home");
  const { theme, toggle } = useTheme();

  useEffect(() => {
    const els = nav.map((n) => document.getElementById(n.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.01, 0.5, 1] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <header className="pf-top">
      <nav className="pf-nav" aria-label="Primary">
        <ul>
          {nav.map((n) => {
            const Icon = icons[n.icon];
            return (
              <li key={n.id}>
                <a href={`#${n.id}`} aria-current={active === n.id ? "true" : undefined} className="pf-nav__link">
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                  <span>{n.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      <a href="#contact" className="pf-cta">
        <span className="pf-cta__dots" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="pf-cta__label">Get in touch</span>
      </a>
      <button type="button" className="pf-theme" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
        {theme === "dark" ? <Sun size={17} strokeWidth={1.7} /> : <Moon size={17} strokeWidth={1.7} />}
      </button>
    </header>
  );
}
