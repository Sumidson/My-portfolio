"use client";

import { useState } from "react";
import { ArrowUpRight, Download, Mail } from "lucide-react";
import { contact } from "./content";
import Reveal from "./Reveal";

type Status = { kind: "idle" | "sending" | "sent" | "error"; message?: string };

/** Final section. Same Web3Forms submission as the previous portfolio. */
export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ kind: "sending" });
    const accessKey = process.env.NEXT_PUBLIC_WEB3FORMS_KEY || "YOUR_ACCESS_KEY_HERE";
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: accessKey, ...form }),
      });
      const out = await res.json();
      if (out.success) {
        setStatus({ kind: "sent", message: "Message sent. I’ll get back to you soon." });
        setForm({ name: "", email: "", message: "" });
      } else {
        setStatus({ kind: "error", message: "Couldn’t send: " + (out.message || "please try again.") });
      }
    } catch {
      setStatus({ kind: "error", message: "Couldn’t send. Check your connection and try again." });
    }
  };
  const sending = status.kind === "sending";

  return (
    <section id="contact" className="pf-section pf-contact" aria-labelledby="contact-title">
      <Reveal className="pf-head">
        <p className="pf-eyebrow">{contact.availability}</p>
        <h2 id="contact-title" className="pf-contact__h">
          Let’s build something <span>together.</span>
        </h2>
        <a className="pf-mail" href={`mailto:${contact.email}`}>
          <Mail size={20} strokeWidth={1.6} aria-hidden="true" /> {contact.email}
        </a>
      </Reveal>

      <Reveal className="pf-contact__grid">
        <form onSubmit={submit} className="pf-form">
          <label>
            <span>Name</span>
            <input name="name" autoComplete="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label>
            <span>Email</span>
            <input name="email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label>
            <span>Message</span>
            <textarea name="message" rows={4} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </label>
          <div className="pf-row">
            <button className="pf-btn" type="submit" disabled={sending}>
              {sending ? "Sending…" : "Send message"} <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <p role="status" aria-live="polite" data-kind={status.kind}>
              {status.message}
            </p>
          </div>
        </form>

        <div className="pf-reach">
          <ul>
            {contact.links.map((l) => (
              <li key={l.name}>
                <a href={l.href} target="_blank" rel="noopener noreferrer">
                  <span>{l.name}</span>
                  <ArrowUpRight size={17} strokeWidth={1.6} aria-hidden="true" />
                </a>
              </li>
            ))}
            <li>
              <a href={contact.resume} download>
                <span>Download resume</span>
                <Download size={17} strokeWidth={1.6} aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>
      </Reveal>
    </section>
  );
}
