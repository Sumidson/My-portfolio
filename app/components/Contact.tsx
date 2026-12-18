"use client";

import { useState } from "react";
import { profile, socials } from "../data/portfolio";
import BigNum from "./BigNum";

type Status = { kind: "idle" | "sending" | "sent" | "error"; message?: string };

/**
 * Scene 06 — Contact. Two stops: the call to action while the beacon ignites,
 * then the form + direct links. Behaviour is unchanged from the previous
 * portfolio (Web3Forms submission, same links).
 */
export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ kind: "sending" });
    const accessKey = process.env.NEXT_PUBLIC_WEB3FORMS_KEY || "YOUR_ACCESS_KEY_HERE";
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: accessKey, name: form.name, email: form.email, message: form.message }),
      });
      const result = await response.json();
      if (result.success) {
        setStatus({ kind: "sent", message: "Message sent — I'll get back to you soon." });
        setForm({ name: "", email: "", message: "" });
        setTimeout(() => setStatus({ kind: "idle" }), 6000);
      } else {
        setStatus({ kind: "error", message: "Submission failed: " + (result.message || "Please check your access key.") });
      }
    } catch {
      setStatus({ kind: "error", message: "An error occurred. Please check your internet connection." });
    }
  };

  const field = "block t-mono mb-1";
  const sending = status.kind === "sending";

  return (
    <section id="contact" aria-labelledby="contact-title">
      {/* stop A — the closing statement; the beacon ignites here */}
      <div data-kf="contact-a" className="station" style={{ alignItems: "flex-end" }}>
        <div className="station__inner" style={{ maxWidth: "52rem" }}>
          <BigNum n="06" />
        <p className="t-label" data-stagger>
            <b>06</b> Contact
          </p>
          <h2 id="contact-title" className="t-display mt-6" style={{ fontSize: "clamp(3rem, 8.4vw, 7.6rem)" }} data-stagger>
            Let&apos;s work
            <br />
            <span className="t-serif accent-text" style={{ letterSpacing: "-0.02em" }}>
              together
            </span>
            <span style={{ color: "var(--text-primary)" }}>.</span>
          </h2>
          <p className="t-body mt-6 max-w-[28rem]" data-stagger>
            {profile.availability}.
          </p>
        </div>
      </div>

      {/* stop B — ways to reach me */}
      <div data-kf="contact-b" className="station station--scrim" style={{ alignItems: "flex-end" }}>
        <div className="station__inner" style={{ maxWidth: "70rem" }}>
          <div className="grid gap-12 md:grid-cols-[1.1fr_1fr] md:gap-20">
            <form onSubmit={handleSubmit} className="flex flex-col gap-7" data-stagger>
              <div>
                <label htmlFor="name" className={field} style={{ color: "var(--text-tertiary)", fontSize: 10 }}>
                  Name
                </label>
                <input id="name" name="name" type="text" placeholder="Your name" autoComplete="name" value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })} className="form-input" required />
              </div>
              <div>
                <label htmlFor="email" className={field} style={{ color: "var(--text-tertiary)", fontSize: 10 }}>
                  Email
                </label>
                <input id="email" name="email" type="email" placeholder="your@email.com" autoComplete="email" value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })} className="form-input" required />
              </div>
              <div>
                <label htmlFor="message" className={field} style={{ color: "var(--text-tertiary)", fontSize: 10 }}>
                  Message
                </label>
                <textarea id="message" name="message" rows={3} placeholder="Tell me about your project..." value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })} className="form-input resize-none" required />
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <button type="submit" disabled={sending} className="btn-ghost btn-ghost--solid disabled:opacity-60">
                  {sending ? "Sending…" : status.kind === "sent" ? "Sent ✓" : "Send message"}
                  {!sending && status.kind !== "sent" && <span aria-hidden="true">→</span>}
                </button>
                <p
                  role="status"
                  aria-live="polite"
                  className="t-mono m-0"
                  style={{ fontSize: 10.5, color: status.kind === "error" ? "#ff8a7a" : "var(--accent)" }}
                >
                  {status.message}
                </p>
              </div>
            </form>

            <div className="flex flex-col gap-7" data-stagger>
              <div>
                <p className="t-mono mb-2" style={{ color: "var(--text-tertiary)", fontSize: 10 }}>
                  Email
                </p>
                <a href={`mailto:${profile.email}`} className="t-display block break-all transition-colors hover:text-[var(--accent)]"
                  style={{ fontSize: "clamp(1.15rem, 2.1vw, 1.7rem)", fontWeight: 400 }}>
                  {profile.email}
                </a>
                <a href={profile.phoneHref} className="t-mono mt-2 inline-block transition-colors hover:text-[var(--accent)]" style={{ color: "var(--text-secondary)" }}>
                  {profile.phone}
                </a>
                <p className="t-mono mt-2" style={{ color: "var(--text-tertiary)", fontSize: 10.5 }}>
                  {profile.location}
                </p>
              </div>

              <ul className="m-0 list-none p-0">
                {socials.map((s) => (
                  <li key={s.name}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" className="svc" style={{ gridTemplateColumns: "1fr auto", padding: "0.85rem 0" }}>
                      <span className="svc__t" style={{ fontSize: "1.05rem" }}>
                        {s.name}
                      </span>
                      <span aria-hidden="true" style={{ color: "var(--accent)" }}>
                        ↗
                      </span>
                    </a>
                  </li>
                ))}
              </ul>

              <a href={profile.resume} download className="link-arrow self-start">
                Download resume <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
