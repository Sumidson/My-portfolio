import Image from "next/image";
import { ArrowUpRight, Download } from "lucide-react";
import { about, contact } from "./content";
import { profile } from "../data/portfolio";
import Reveal from "./Reveal";

export default function About() {
  return (
    <section id="about" className="pf-section" aria-labelledby="about-title">
      <Reveal className="pf-head">
        <p className="pf-eyebrow">About me</p>
        <h2 id="about-title" className="pf-about__h">
          {about.heading}
        </h2>
      </Reveal>
      <Reveal className="pf-about">
        <figure className="pf-about__photo">
          <Image src={about.photo} alt={`${profile.name} on a walkway with a city skyline behind`} fill sizes="(max-width: 800px) 90vw, 420px" style={{ objectFit: "cover", objectPosition: "30% 100%", transform: "scale(1.5)", transformOrigin: "30% 100%" }} />
        </figure>
        <div className="pf-about__copy">
          {about.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <dl className="pf-facts">
            <div>
              <dt>Based in</dt>
              <dd>{profile.location}</dd>
            </div>
            <div>
              <dt>Education</dt>
              <dd>{profile.education}</dd>
            </div>
            <div>
              <dt>Availability</dt>
              <dd>Freelance, worldwide</dd>
            </div>
          </dl>
          <div className="pf-row">
            <a className="pf-btn" href={contact.resume} download>
              Resume <Download size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
            <a className="pf-btn pf-btn--ghost" href="#contact">
              Say hello <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
