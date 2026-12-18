import { experiences } from "../data/portfolio";
import BigNum from "./BigNum";

/** Scene 04 — Experience. The camera climbs the mast, one marker per entry. */
export default function Experience() {
  return (
    <section id="experience" aria-labelledby="experience-title">
      <h2 id="experience-title" className="sr-only-text">
        Experience
      </h2>
      {experiences.map((e, i) => (
        <div key={e.period} data-kf={`exp-${i}`} className="station">
          <div className="station__inner">
            <BigNum n="04" />
        <p className="t-label" data-stagger>
              <b>04</b> Experience
              <span style={{ marginLeft: "auto", color: "var(--text-muted)" }}>0{i + 1} / 0{experiences.length}</span>
            </p>

            <p className="t-mono mt-7" style={{ color: "var(--accent)" }} data-stagger>
              {e.period}
            </p>
            <h3 className="t-display mt-3" style={{ fontSize: "clamp(2.1rem, 4.4vw, 3.5rem)" }} data-stagger>
              {e.role}
            </h3>
            <p className="t-serif mt-3" style={{ fontSize: "clamp(1.3rem, 2vw, 1.7rem)", color: "var(--text-secondary)" }} data-stagger>
              {e.company}
            </p>
            <p className="t-body mt-6" style={{ fontSize: "clamp(0.88rem, 0.98vw, 0.97rem)" }} data-stagger>
              {e.description}
            </p>

            {e.attachment && (
              <div className="mt-5" data-stagger>
                <a
                  href={e.attachment.url}
                  className="link-arrow"
                  {...(e.attachment.external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : { download: true })}
                >
                  {e.attachment.label} <span aria-hidden="true">{e.attachment.external ? "↗" : "↓"}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
