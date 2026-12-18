import Image from "next/image";
import { aboutHeading, aboutText, profile, stats } from "../data/portfolio";
import BigNum from "./BigNum";

/** Scene 02 — About. */
export default function About() {
  return (
    <section id="about" data-kf="about" className="station" aria-labelledby="about-title">
      <div className="station__inner station__inner--wide">
        <BigNum n="02" />
        <p className="t-label" data-stagger>
          <b>02</b> About me
        </p>

        <h2
          id="about-title"
          className="t-display mt-6"
          style={{ fontSize: "clamp(2rem, 4.2vw, 3.5rem)" }}
          data-stagger
        >
          {aboutHeading.before} <span className="t-serif accent-text">{aboutHeading.accent}</span> {aboutHeading.after}
          <span className="accent-text">.</span>
        </h2>

        <div className="mt-8 flex flex-col gap-7 sm:flex-row" data-stagger>
          <figure className="relative m-0 w-32 shrink-0 sm:w-36">
            <div className="relative aspect-[3/4] w-full overflow-hidden" style={{ border: "1px solid var(--line)" }}>
              <Image
                src={profile.photo}
                alt={profile.name}
                fill
                sizes="144px"
                className="object-cover"
                style={{ objectPosition: "42% 22%", filter: "contrast(1.04) saturate(0.92)" }}
              />
            </div>
            <i aria-hidden="true" className="absolute -left-1.5 -top-1.5 h-3 w-3 border-l border-t" style={{ borderColor: "var(--accent)" }} />
            <i aria-hidden="true" className="absolute -bottom-1.5 -right-1.5 h-3 w-3 border-b border-r" style={{ borderColor: "var(--accent)" }} />
            <figcaption className="t-mono mt-3" style={{ fontSize: 9.5, color: "var(--text-tertiary)" }}>
              {profile.location}
            </figcaption>
          </figure>
          <p className="t-body" style={{ fontSize: "clamp(0.9rem, 1vw, 0.98rem)" }}>
            {aboutText}
          </p>
        </div>

        <dl className="mt-9 grid grid-cols-3 gap-4 border-t pt-6" style={{ borderColor: "var(--line)" }} data-stagger>
          {stats.map((s) => (
            <div key={s.label}>
              <dd className="t-display m-0" style={{ fontSize: "clamp(1.7rem, 3vw, 2.4rem)" }}>
                {s.value.replace("+", "")}
                <span className="accent-text">+</span>
              </dd>
              <dt className="t-mono mt-1" style={{ fontSize: 9.5, color: "var(--text-tertiary)" }}>
                {s.label}
              </dt>
            </div>
          ))}
        </dl>

        <div className="mt-6" data-stagger>
          <a href={profile.resume} download className="link-arrow">
            Download my resume <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>
    </section>
  );
}
