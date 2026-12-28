"use client";

import Image from "next/image";
import { circles } from "./content";
import Reveal from "./Reveal";

/** "Worked and published with": round badges that slowly drift. */
export default function Circles() {
  return (
    <Reveal className="pf-circles">
      <p className="pf-eyebrow">Worked and published with</p>
      <ul className="pf-circles__row">
        {circles.map((c, n) => (
          <li key={c.name} className="pf-circle" style={{ animationDelay: `${n * -1.1}s` }} title={c.name}>
            {"img" in c ? (
              <Image src={c.img} alt={c.name} fill sizes="96px" style={{ objectFit: "cover" }} />
            ) : (
              <span>{c.name}</span>
            )}
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
