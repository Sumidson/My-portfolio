"use client";

import { useId, useState } from "react";
import { useReducedMotion } from "framer-motion";
import type { Flow } from "./content";

const NW = 138;
const NH = 52;

/** Animated architecture / workflow diagram. Hover or focus a node to light its connections. */
export default function Arch({ flow, label }: { flow: Flow; label: string }) {
  const [hot, setHot] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const by = Object.fromEntries(flow.nodes.map((n) => [n.id, n]));

  const path = (a: string, b: string) => {
    const p = by[a];
    const q = by[b];
    if (Math.abs(p.x - q.x) < 8) {
      const dir = q.y > p.y ? 1 : -1;
      return `M ${p.x} ${p.y + (dir * NH) / 2} L ${q.x} ${q.y - (dir * NH) / 2}`;
    }
    const dir = q.x > p.x ? 1 : -1;
    const x1 = p.x + (dir * NW) / 2;
    const x2 = q.x - (dir * NW) / 2;
    const mx = (x1 + x2) / 2;
    return `M ${x1} ${p.y} C ${mx} ${p.y}, ${mx} ${q.y}, ${x2} ${q.y}`;
  };

  return (
    <svg className="pf-arch" viewBox="0 0 780 320" role="img" aria-label={label}>
      {flow.edges.map(([a, b], n) => {
        const on = hot === a || hot === b;
        const id = `${uid}-e${n}`;
        return (
          <g key={id} className="pf-arch__edge" data-on={on ? "true" : undefined}>
            <path id={id} d={path(a, b)} />
            {!reduced && (
              <circle r={on ? 4 : 3}>
                <animateMotion dur={`${on ? 1.3 : 2.6 + (n % 3) * 0.4}s`} begin={`${n * -0.7}s`} repeatCount="indefinite">
                  <mpath href={`#${id}`} />
                </animateMotion>
              </circle>
            )}
          </g>
        );
      })}
      {flow.nodes.map((n) => (
        <g
          key={n.id}
          className="pf-arch__node"
          data-tone={n.tone}
          data-on={hot === n.id ? "true" : undefined}
          transform={`translate(${n.x - NW / 2} ${n.y - NH / 2})`}
          tabIndex={0}
          onMouseEnter={() => setHot(n.id)}
          onMouseLeave={() => setHot(null)}
          onFocus={() => setHot(n.id)}
          onBlur={() => setHot(null)}
        >
          <rect width={NW} height={NH} rx={14} />
          <text x={NW / 2} y={n.sub ? 22 : 31} textAnchor="middle" className="pf-arch__t">
            {n.label}
          </text>
          {n.sub && (
            <text x={NW / 2} y={38} textAnchor="middle" className="pf-arch__s">
              {n.sub}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
