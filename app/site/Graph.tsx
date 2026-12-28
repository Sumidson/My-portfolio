"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { stack } from "./content";

interface Node {
  id: string;
  label: string;
  hub: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  ph: number;
  pinned: boolean;
}
interface Edge {
  a: number;
  b: number;
  hub: boolean;
  bend: number;
}

const HUB_LINKS: [string, string][] = [
  ["cloud", "aws"],
  ["cloud", "devops"],
  ["aws", "data"],
  ["aws", "backend"],
  ["backend", "data"],
  ["frontend", "backend"],
  ["devops", "qa"],
  ["frontend", "qa"],
];

/** A live force-directed map of the stack: drag nodes, hover to light up connections, click a tool to select it. */
export default function Graph({ selected, onSelect }: { selected: string | null; onSelect: (name: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const selRef = useRef(selected);
  const pickRef = useRef(onSelect);
  const reduced = useReducedMotion();

  useEffect(() => {
    selRef.current = selected;
    pickRef.current = onSelect;
  }, [selected, onSelect]);

  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    const ctx = cv?.getContext("2d");
    if (!cv || !host || !ctx) return;

    // ---- graph data from the stack groups (a tool listed in two groups becomes one shared node)
    const nodes: Node[] = [];
    const edges: Edge[] = [];
    const index = new Map<string, number>();
    const add = (id: string, label: string, hub: boolean) => {
      if (index.has(id)) return index.get(id)!;
      nodes.push({ id, label, hub, x: 0, y: 0, vx: 0, vy: 0, r: hub ? 8 : 3.6, ph: Math.random() * 6.28, pinned: false });
      index.set(id, nodes.length - 1);
      return nodes.length - 1;
    };
    for (const g of stack) add(`hub:${g.id}`, g.title, true);
    stack.forEach((g, gi) => {
      for (const it of g.items) {
        const li = add(it.name, it.name, false);
        edges.push({ a: gi, b: li, hub: false, bend: (Math.random() - 0.5) * 0.5 });
      }
    });
    for (const [a, b] of HUB_LINKS) edges.push({ a: index.get(`hub:${a}`)!, b: index.get(`hub:${b}`)!, hub: true, bend: 0.18 });
    const nbr: Set<number>[] = nodes.map(() => new Set());
    edges.forEach((e) => {
      nbr[e.a].add(e.b);
      nbr[e.b].add(e.a);
    });

    // ---- sizing
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0;
    let H = 0;
    let seeded = false;
    const seed = () => {
      const R = Math.min(W, H) * 0.3;
      const hubs = stack.length;
      nodes.forEach((n, k) => {
        if (n.hub) {
          const a = (k / hubs) * 6.283 - 1.2;
          n.x = W / 2 + Math.cos(a) * R * (W / H > 1.3 ? 1.5 : 1);
          n.y = H / 2 + Math.sin(a) * R;
        } else {
          n.x = W / 2 + (Math.random() - 0.5) * W * 0.5;
          n.y = H / 2 + (Math.random() - 0.5) * H * 0.5;
        }
      });
      seeded = true;
    };
    const dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.3, ph: Math.random() * 6.28 }));
    const resize = () => {
      const px = W;
      const py = H;
      W = host.clientWidth;
      H = Math.round(Math.max(440, Math.min(700, W * 0.62)));
      cv.style.height = `${H}px`;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!seeded) seed();
      else if (px && py) nodes.forEach((n) => ((n.x *= W / px), (n.y *= H / py)));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // ---- colours follow the theme
    let ink = "255,255,255";
    let accent = "229,169,61";
    const rgb = (hex: string, fb: string) => {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
      if (!m) return fb;
      const n = parseInt(m[1], 16);
      return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
    };
    const readTheme = () => {
      const cs = getComputedStyle(document.documentElement);
      ink = rgb(cs.getPropertyValue("--pf-text"), ink);
      accent = rgb(cs.getPropertyValue("--pf-accent"), accent);
    };
    readTheme();
    const mo = new MutationObserver(readTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-inter").trim() || "system-ui";

    // ---- pointer
    let hover = -1;
    let drag = -1;
    let moved = 0;
    const ptr = { x: -999, y: -999, in: false };
    const at = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const hit = (x: number, y: number) => {
      let best = -1;
      let bd = 1e9;
      nodes.forEach((n, k) => {
        const d = Math.hypot(n.x - x, n.y - y);
        const lim = n.r + (n.hub ? 16 : 11);
        if (d < lim && d < bd) {
          bd = d;
          best = k;
        }
      });
      return best;
    };

    let raf = 0;
    let running = false;
    const wake = () => {
      if (!running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    const onMove = (e: PointerEvent) => {
      const p = at(e);
      ptr.x = p.x;
      ptr.y = p.y;
      ptr.in = true;
      if (drag >= 0) {
        moved += Math.abs(e.movementX) + Math.abs(e.movementY);
        nodes[drag].x = p.x;
        nodes[drag].y = p.y;
        nodes[drag].vx = 0;
        nodes[drag].vy = 0;
      } else {
        hover = hit(p.x, p.y);
        cv.style.cursor = hover >= 0 ? "grab" : "default";
      }
      wake();
    };
    const onDown = (e: PointerEvent) => {
      const p = at(e);
      const k = hit(p.x, p.y);
      if (k < 0) return;
      drag = k;
      moved = 0;
      nodes[k].pinned = true;
      cv.setPointerCapture(e.pointerId);
      cv.style.cursor = "grabbing";
      wake();
    };
    const onUp = () => {
      if (drag < 0) return;
      const n = nodes[drag];
      n.pinned = false;
      if (moved < 5) pickRef.current(n.hub ? null : selRef.current === n.id ? null : n.id);
      drag = -1;
      cv.style.cursor = hover >= 0 ? "grab" : "default";
      wake();
    };
    const onLeave = () => {
      ptr.in = false;
      if (drag < 0) hover = -1;
      wake();
    };
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerdown", onDown);
    cv.addEventListener("pointerup", onUp);
    cv.addEventListener("pointercancel", onUp);
    cv.addEventListener("pointerleave", onLeave);

    // ---- simulation
    let t = 0;
    const step = (calm: boolean) => {
      const cx = W / 2;
      const cy = H / 2;
      let energy = 0;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          const d2 = dx * dx + dy * dy + 40;
          const d = Math.sqrt(d2);
          const k = (a.hub && b.hub ? 9000 : a.hub || b.hub ? 3200 : 1700) / d2;
          dx /= d;
          dy /= d;
          a.vx += dx * k;
          a.vy += dy * k;
          b.vx -= dx * k;
          b.vy -= dy * k;
        }
      }
      for (const e of edges) {
        const a = nodes[e.a];
        const b = nodes[e.b];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const rest = e.hub ? Math.min(W, H) * 0.5 : Math.min(W, H) * 0.19;
        const f = (d - rest) * (e.hub ? 0.0035 : 0.011);
        a.vx += (dx / d) * f;
        a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f;
        b.vy -= (dy / d) * f;
      }
      for (const n of nodes) {
        n.vx += (cx - n.x) * 0.0016 * (n.hub ? 0.5 : 1);
        n.vy += (cy - n.y) * 0.0019 * (n.hub ? 0.5 : 1);
        if (!calm) {
          n.vx += Math.sin(t * 0.55 + n.ph) * 0.028;
          n.vy += Math.cos(t * 0.47 + n.ph * 1.3) * 0.028;
        }
        if (ptr.in && drag < 0) {
          const dx = n.x - ptr.x;
          const dy = n.y - ptr.y;
          const d = Math.hypot(dx, dy);
          if (d < 110 && d > 0.1) {
            const f = ((110 - d) / 110) * 1.1;
            n.vx += (dx / d) * f;
            n.vy += (dy / d) * f;
          }
        }
        if (n.pinned) continue;
        n.vx *= 0.86;
        n.vy *= 0.86;
        n.x = Math.min(W - 24, Math.max(24, n.x + n.vx));
        n.y = Math.min(H - 24, Math.max(24, n.y + n.vy));
        energy += Math.abs(n.vx) + Math.abs(n.vy);
      }
      return energy;
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      for (const d of dust) {
        ctx.fillStyle = `rgba(${ink},${0.1 + 0.25 * (0.5 + 0.5 * Math.sin(t + d.ph))})`;
        ctx.fillRect(d.x * W, d.y * H, d.r, d.r);
      }
      const sel = selRef.current ? (index.get(selRef.current) ?? -1) : -1;
      const focus = drag >= 0 ? drag : hover >= 0 ? hover : sel;
      const lit = new Set<number>();
      if (focus >= 0) {
        lit.add(focus);
        nbr[focus].forEach((k) => lit.add(k));
      }
      // edges
      edges.forEach((e, k) => {
        const a = nodes[e.a];
        const b = nodes[e.b];
        const on = focus >= 0 && (e.a === focus || e.b === focus);
        const mx = (a.x + b.x) / 2 + (b.y - a.y) * e.bend;
        const my = (a.y + b.y) / 2 - (b.x - a.x) * e.bend;
        ctx.lineWidth = on ? 1.5 : 1;
        ctx.strokeStyle = on ? `rgba(${accent},0.8)` : `rgba(${ink},${focus >= 0 ? 0.06 : e.hub ? 0.13 : 0.18})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my, b.x, b.y);
        ctx.stroke();
        if (on) {
          const u = (t * 0.45 + k * 0.173) % 1;
          const px = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x;
          const py = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y;
          ctx.fillStyle = `rgba(${accent},1)`;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, 6.283);
          ctx.fill();
        }
      });
      // nodes + labels
      nodes.forEach((n, k) => {
        const on = lit.has(k);
        const dim = focus >= 0 && !on;
        const isSel = k === sel;
        const r = n.r * (k === focus ? 1.35 : 1) * (1 + 0.06 * Math.sin(t * 1.3 + n.ph));
        if (n.hub) {
          const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, r * 3.4);
          g.addColorStop(0, `rgba(${ink},${dim ? 0.05 : 0.2})`);
          g.addColorStop(1, `rgba(${ink},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(n.x, n.y, r * 3.4, 0, 6.283);
          ctx.fill();
        }
        ctx.fillStyle = isSel || (k === focus && !n.hub) ? `rgba(${accent},1)` : `rgba(${ink},${dim ? 0.2 : n.hub ? 0.92 : 0.7})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, 6.283);
        ctx.fill();
        ctx.font = `${n.hub ? 600 : 400} ${n.hub ? 14 : 12.5}px ${fam}, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = isSel ? `rgba(${accent},1)` : `rgba(${ink},${dim ? 0.18 : n.hub ? 0.9 : on ? 0.95 : 0.55})`;
        ctx.fillText(n.label, n.x, n.y + r + 15);
      });
    };

    let last = performance.now();
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) wake();
    });
    io.observe(host);
    function loop(now: number) {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) {
        running = false;
        return;
      }
      t += dt;
      const calm = !!reduced;
      const energy = step(calm);
      draw();
      // reduced motion: stop once settled and nothing is happening
      if (calm && energy < 0.05 && drag < 0 && hover < 0) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(loop);
    }

    // settle the layout first so nothing flies in from random positions
    for (let k = 0; k < 260; k++) step(true);
    draw();
    wake();

    return () => {
      cancelAnimationFrame(raf);
      running = false;
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("pointerdown", onDown);
      cv.removeEventListener("pointerup", onUp);
      cv.removeEventListener("pointercancel", onUp);
      cv.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced]);

  return (
    <figure className="pf-graph">
      <canvas ref={ref} role="img" aria-label="Interactive map of my skills. Drag the nodes, or use the grid above." />
      <figcaption className="pf-sr">
        <ul>
          {stack.map((g) => (
            <li key={g.id}>
              {g.title}: {g.items.map((i) => i.name).join(", ")}
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
