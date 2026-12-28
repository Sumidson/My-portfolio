"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Ambient backdrops that cross-fade: 0 clouds, 1 rain, 2 stars, 3 scan grid (one per role),
 * then the seasons: 4 spring petals, 5 summer fireflies + sun, 6 autumn leaves, 7 winter snow.
 */
export default function RoleFx({ mode }: { mode: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const reduced = useReducedMotion();
  const redraw = useRef<(() => void) | null>(null);

  useEffect(() => {
    modeRef.current = mode;
    redraw.current?.();
  }, [mode]);

  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    const ctx = cv?.getContext("2d");
    if (!cv || !host || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = 0;
    let H = 0;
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

    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    type Blob = { x: number; y: number; r: number; v: number };
    type Drop = { x: number; y: number; l: number; v: number };
    type Star = { x: number; y: number; r: number; v: number; ph: number; hot: boolean };
    let blobs: Blob[] = [];
    let drops: Drop[] = [];
    let stars: Star[] = [];
    const bugs: { x: number; y: number }[] = [];
    type Flake = { x: number; y: number; r: number; v: number; ph: number; rot: number; spin: number; c: number };
    let petals: Flake[] = [];
    let flies: Flake[] = [];
    let leaves: Flake[] = [];
    let snow: Flake[] = [];
    const LEAF = ["201,92,42", "229,169,61", "168,62,32", "212,130,48"];
    const mkFlake = (r0: number, r1: number, v0: number, v1: number): Flake => ({ x: rnd(0, W), y: rnd(-H * 0.2, H), r: rnd(r0, r1), v: rnd(v0, v1), ph: rnd(0, 6.28), rot: rnd(0, 6.28), spin: rnd(-1.4, 1.4), c: (Math.random() * 4) | 0 });

    const build = () => {
      blobs = Array.from({ length: 9 }, () => ({ x: rnd(0, W), y: rnd(H * 0.05, H * 0.75), r: rnd(140, 300), v: rnd(5, 14) }));
      drops = Array.from({ length: Math.round(W / 14) }, () => ({ x: rnd(0, W), y: rnd(0, H), l: rnd(10, 26), v: rnd(520, 900) }));
      stars = Array.from({ length: Math.round(W / 9) }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.5, 1.7), v: rnd(3, 11), ph: rnd(0, 6.28), hot: Math.random() < 0.08 }));
      petals = Array.from({ length: Math.round(W / 24) }, () => mkFlake(4, 8, 28, 60));
      flies = Array.from({ length: Math.round(W / 22) }, () => mkFlake(1.2, 3, 6, 18));
      leaves = Array.from({ length: Math.round(W / 34) }, () => mkFlake(7, 13, 36, 80));
      snow = Array.from({ length: Math.round(W / 10) }, () => mkFlake(1, 3.4, 30, 90));
      bugs.length = 0;
      for (let i = 0; i < 9; i++) bugs.push({ x: Math.round(rnd(1, W / 38 - 1)) * 38, y: Math.round(rnd(2, H / 38 - 1)) * 38 });
    };

    const resize = () => {
      W = host.clientWidth;
      H = host.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const alpha = [0, 0, 0, 0, 0, 0, 0, 0];
    const wash = ["", "", "", "", "255,170,190", "255,190,80", "220,110,40", "150,190,255"];
    let t = 0;

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, W, H);
      for (let m = 0; m < 8; m++) {
        const goal = m === modeRef.current ? 1 : 0;
        alpha[m] += (goal - alpha[m]) * Math.min(1, dt * 2.4);
        const A = alpha[m];
        if (A < 0.01) continue;
        if (m >= 4) {
          const g = ctx.createRadialGradient(W * (m === 5 ? 0.8 : 0.5), m === 5 ? H * 0.05 : -H * 0.1, 0, W * (m === 5 ? 0.8 : 0.5), m === 5 ? H * 0.05 : -H * 0.1, H * (m === 5 ? 0.9 : 1.1));
          g.addColorStop(0, `rgba(${wash[m]},${(m === 5 ? 0.2 : 0.11) * A})`);
          g.addColorStop(1, `rgba(${wash[m]},0)`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }

        if (m === 0) {
          for (const b of blobs) {
            b.x += b.v * dt;
            if (b.x - b.r > W) b.x = -b.r;
            const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
            g.addColorStop(0, `rgba(${ink},${0.085 * A})`);
            g.addColorStop(1, `rgba(${ink},0)`);
            ctx.fillStyle = g;
            ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
          }
        } else if (m === 1) {
          ctx.lineWidth = 1;
          ctx.strokeStyle = `rgba(${ink},${0.3 * A})`;
          ctx.beginPath();
          for (const d of drops) {
            d.y += d.v * dt;
            d.x += d.v * 0.1 * dt;
            if (d.y > H) {
              d.y = -d.l;
              d.x = rnd(-40, W);
            }
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x + d.l * 0.1, d.y + d.l);
          }
          ctx.stroke();
        } else if (m === 2) {
          for (const s of stars) {
            s.y -= s.v * dt;
            if (s.y < -4) {
              s.y = H + 4;
              s.x = rnd(0, W);
            }
            const tw = 0.45 + 0.55 * Math.sin(t * 1.6 + s.ph);
            ctx.fillStyle = `rgba(${s.hot ? accent : ink},${(s.hot ? 0.9 : 0.7) * tw * A})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r * (s.hot ? 1.5 : 1), 0, 6.283);
            ctx.fill();
          }
        } else if (m === 4 || m === 6) {
          // spring petals / autumn leaves: tumble down with a sway
          for (const f of m === 4 ? petals : leaves) {
            f.y += f.v * dt;
            f.x += Math.sin(t * 0.9 + f.ph) * 22 * dt + (m === 6 ? 14 * dt : 6 * dt);
            f.rot += f.spin * dt;
            if (f.y > H + 20) {
              f.y = -20;
              f.x = rnd(-20, W);
            }
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot);
            ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 1.3 + f.ph)));
            ctx.fillStyle = m === 4 ? `rgba(${f.c % 2 ? "255,183,204" : "255,214,224"},${0.85 * A})` : `rgba(${LEAF[f.c]},${0.9 * A})`;
            ctx.beginPath();
            if (m === 4) ctx.ellipse(0, 0, f.r, f.r * 0.55, 0, 0, 6.283);
            else {
              ctx.moveTo(0, -f.r);
              ctx.quadraticCurveTo(f.r * 0.9, -f.r * 0.2, 0, f.r);
              ctx.quadraticCurveTo(-f.r * 0.9, -f.r * 0.2, 0, -f.r);
            }
            ctx.fill();
            ctx.restore();
          }
        } else if (m === 5) {
          // summer: warm fireflies drifting in the heat
          for (const f of flies) {
            f.x += Math.sin(t * 0.5 + f.ph) * 18 * dt;
            f.y -= f.v * dt * 0.6;
            if (f.y < -6) {
              f.y = H + 6;
              f.x = rnd(0, W);
            }
            const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.1 + f.ph));
            const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 5);
            g.addColorStop(0, `rgba(255,214,110,${0.95 * tw * A})`);
            g.addColorStop(1, "rgba(255,190,70,0)");
            ctx.fillStyle = g;
            ctx.fillRect(f.x - f.r * 5, f.y - f.r * 5, f.r * 10, f.r * 10);
          }
        } else if (m === 7) {
          // winter: snow
          ctx.fillStyle = `rgba(${ink === "255,255,255" || ink.startsWith("24") ? "245,248,255" : "110,140,190"},${0.85 * A})`;
          for (const f of snow) {
            f.y += f.v * dt;
            f.x += Math.sin(t * 0.8 + f.ph) * 16 * dt;
            if (f.y > H + 4) {
              f.y = -4;
              f.x = rnd(0, W);
            }
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, 6.283);
            ctx.fill();
          }
        } else {
          const sy = ((t * 0.28) % 1.25) * H - H * 0.1;
          for (let x = 19; x < W; x += 38) {
            for (let y = 19; y < H; y += 38) {
              const d = sy - y;
              const lit = d > 0 ? Math.exp(-d / 150) : Math.exp(-(d * d) / 900);
              ctx.fillStyle = `rgba(${ink},${(0.07 + 0.5 * lit) * A})`;
              ctx.fillRect(x - 1, y - 1, 2, 2);
            }
          }
          const g = ctx.createLinearGradient(0, sy - 60, 0, sy + 2);
          g.addColorStop(0, `rgba(${ink},0)`);
          g.addColorStop(1, `rgba(${ink},${0.1 * A})`);
          ctx.fillStyle = g;
          ctx.fillRect(0, sy - 60, W, 62);
          ctx.fillStyle = `rgba(${ink},${0.35 * A})`;
          ctx.fillRect(0, sy, W, 1);
          ctx.strokeStyle = `rgba(${accent},${0.85 * A})`;
          for (const b of bugs) {
            const d = sy - b.y;
            if (d > 0 && d < 260) {
              ctx.globalAlpha = Math.exp(-d / 110) * A;
              ctx.strokeRect(b.x - 7, b.y - 7, 14, 14);
              ctx.globalAlpha = 1;
            }
          }
        }
      }
    };

    if (reduced) {
      redraw.current = () => {
        alpha.fill(0);
        alpha[modeRef.current] = 1;
        draw(0);
      };
      redraw.current();
      return () => {
        redraw.current = null;
        mo.disconnect();
        ro.disconnect();
      };
    }

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) return;
      t += dt;
      draw(dt);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      mo.disconnect();
      ro.disconnect();
    };
  }, [reduced]);

  return <canvas ref={ref} className="pf-hero__fx" aria-hidden="true" />;
}
