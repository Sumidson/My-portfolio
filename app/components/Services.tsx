import Link from "next/link";
import { services } from "../data/services";
import BigNum from "./BigNum";

/**
 * "What I do" — part of the About scene. Every service still links to its
 * existing /services/[slug] page.
 */
export default function Services() {
  return (
    <section id="services" data-kf="services" className="station station--short" aria-labelledby="services-title">
      <div className="station__inner station__inner--wide">
        <BigNum n="02" />
        <p className="t-label" data-stagger>
          <b>02</b> What I do
        </p>
        <h2 id="services-title" className="t-display mt-6" style={{ fontSize: "clamp(2rem, 4.2vw, 3.3rem)" }} data-stagger>
          Services<span className="accent-text">.</span>
        </h2>

        <ul className="mt-8 list-none p-0" data-stagger>
          {services.map((s) => (
            <li key={s.slug}>
              <Link href={`/services/${s.slug}`} className="svc">
                <span className="t-mono" style={{ color: "var(--text-tertiary)", fontSize: 10.5 }}>
                  {s.num}
                </span>
                <span>
                  <span className="svc__t block">{s.title}</span>
                  <span className="t-mono mt-1.5 block" style={{ color: "var(--text-tertiary)", fontSize: 10 }}>
                    {s.tools.slice(0, 4).join(" · ")}
                    {s.tools.length > 4 ? ` · +${s.tools.length - 4}` : ""}
                  </span>
                </span>
                <span aria-hidden="true" style={{ color: "var(--accent)" }}>
                  ↗
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
