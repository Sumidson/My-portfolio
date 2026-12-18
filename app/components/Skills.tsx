import { skillCategories } from "../data/portfolio";
import BigNum from "./BigNum";

/**
 * Scene 03 — Technical Arsenal. Each category is one stop on the tower: the
 * camera orbits to its plate while the matching tech nodes light up in 3D.
 * (In 2D mode these stations are simply a clean list.)
 */
export default function Skills() {
  return (
    <section id="skills" aria-labelledby="skills-title">
      <h2 id="skills-title" className="sr-only-text">
        Technical Arsenal
      </h2>
      {skillCategories.map((c, i) => (
        <div key={c.id} data-kf={`skill-${i}`} className="station station--short">
          <div className="station__inner">
            <BigNum n="03" />
        <p className="t-label" data-stagger>
              <b>03</b> Technical arsenal
              <span style={{ marginLeft: "auto", color: "var(--text-muted)" }}>0{i + 1} / 0{skillCategories.length}</span>
            </p>
            <h3 className="t-display mt-6" style={{ fontSize: "clamp(2.1rem, 4.6vw, 3.8rem)" }} data-stagger>
              {c.title}
              <span className="accent-text">.</span>
            </h3>
            <ul className="chip-list mt-8" data-stagger>
              {c.items.map((item) => (
                <li key={item} className="chip">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </section>
  );
}
