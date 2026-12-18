"use client";

import { useEffect, useState } from "react";
import { profile } from "../data/portfolio";
import { useJourney } from "./Journey";

const navLinks = [
  { label: "About", href: "#about", id: "about" },
  { label: "Services", href: "#services", id: "services" },
  { label: "Skills", href: "#skills", id: "skills" },
  { label: "Experience", href: "#experience", id: "experience" },
  { label: "Work", href: "#projects", id: "projects" },
  { label: "Contact", href: "#contact", id: "contact" },
];

const sectionOf = (key: string) => {
  if (key === "hero") return "home";
  if (key.startsWith("skill")) return "skills";
  if (key.startsWith("exp")) return "experience";
  if (key.startsWith("proj")) return "projects";
  if (key.startsWith("contact")) return "contact";
  return key; // about, services
};

export default function Navbar() {
  const { activeKey } = useJourney();
  const [open, setOpen] = useState(false);
  const active = sectionOf(activeKey);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const linkCls = (id: string) =>
    `t-mono relative transition-colors duration-500 ${
      active === id ? "text-[var(--accent)]" : "text-[var(--text-secondary)] hover:text-white"
    }`;

  return (
    <header className="nav-scrim fixed left-0 right-0 top-0 z-50">
      <nav
        className="flex items-center justify-between"
        style={{ padding: "clamp(1rem, 2.2vw, 1.6rem) var(--pad-x)" }}
        aria-label="Primary"
      >
        <a
          href="#home"
          className="t-display"
          style={{ fontSize: "1.3rem", fontWeight: 500, letterSpacing: "-0.03em" }}
          aria-label={`${profile.name} — back to top`}
        >
          {profile.firstName}
          <span className="accent-text">.</span>
        </a>

        <ul className="m-0 hidden list-none items-center gap-8 p-0 lg:flex">
          {navLinks.map((l) => (
            <li key={l.id}>
              <a href={l.href} className={linkCls(l.id)} aria-current={active === l.id ? "true" : undefined}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          <a href={profile.resume} download className="btn-ghost nav-resume">
            Resume <span aria-hidden="true">↓</span>
          </a>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="btn-ghost nav-menu-btn"
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </nav>

      <div
        id="mobile-menu"
        className="fixed inset-0 -z-10 flex flex-col justify-center gap-1 lg:hidden"
        style={{
          background: "rgba(10,13,20,0.97)",
          padding: "0 var(--pad-x)",
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
          visibility: open ? "visible" : "hidden",
          transition: "opacity .6s var(--ease-out-expo), visibility 0s " + (open ? "0s" : ".6s"),
        }}
        inert={!open}
      >
        {navLinks.map((l, i) => (
          <a
            key={l.id}
            href={l.href}
            onClick={() => setOpen(false)}
            className="t-display"
            style={{
              fontSize: "clamp(2.2rem, 9vw, 3.4rem)",
              color: active === l.id ? "var(--accent)" : "var(--text-primary)",
              transform: open ? "none" : "translateY(24px)",
              opacity: open ? 1 : 0,
              transition: `transform .8s var(--ease-out-expo) ${i * 60}ms, opacity .8s ${i * 60}ms`,
            }}
          >
            <span className="t-mono mr-4 align-middle" style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
              0{i + 1}
            </span>
            {l.label}
          </a>
        ))}
        <a href={profile.resume} download onClick={() => setOpen(false)} className="btn-ghost btn-ghost--solid mt-8 self-start">
          Download resume ↓
        </a>
      </div>
    </header>
  );
}
