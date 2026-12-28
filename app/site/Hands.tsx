"use client";

import { useEffect, useRef } from "react";
import { useInView, useReducedMotion } from "framer-motion";

const LINES = ["Design is not just what it looks like and feels like.", "Design is how it works."];

/** Closing quote, written out in a handwriting face, above two ASCII hands that reach for each other and react to the cursor. */
export default function Hands() {
  const wrap = useRef<HTMLElement>(null);
  const inView = useInView(wrap, { once: true, amount: 0.25 });
  let w = 0;

  return (
    <section ref={wrap} className="pf-hands" data-in={inView ? "true" : undefined} aria-label="Closing quote">
      <figure className="pf-hands__quote">
        <blockquote>
          <p className="pf-sr">“{LINES.join(" ")}”</p>
          <p aria-hidden="true">
            {LINES.map((line, li) => (
              <span key={li} className="pf-hands__line">
                {li === 0 ? "“" : ""}
                {line.split(" ").map((word) => (
                  <span key={w} className="pf-ink" style={{ ["--i" as string]: w++ }}>
                    {word}
                    {li === LINES.length - 1 && word === line.split(" ").at(-1) ? "”" : " "}
                  </span>
                ))}
              </span>
            ))}
          </p>
        </blockquote>
        <figcaption aria-hidden="true">
          <span className="pf-ink" style={{ ["--i" as string]: w }}>
            — Steve Jobs
          </span>
        </figcaption>
      </figure>
      <HandsCanvas />
    </section>
  );
}

// ------------------------------------------------------------------ the hands
// Everything is simulated for the LEFT hand (palm down, fingers pointing right). The right hand is the same hand, mirrored.
interface Finger {
  bx: number;
  by: number;
  ang: number;
  seg: number[];
  w: number[];
  curl0: number;
}
const FINGERS: Finger[] = [
  { bx: 54, by: -31, ang: -0.06, seg: [42, 31, 23], w: [15, 13, 11], curl0: 0.02 }, // index: reaches
  { bx: 58, by: -10, ang: 0.0, seg: [46, 34, 25], w: [16, 14, 12], curl0: 0.24 },
  { bx: 56, by: 11, ang: 0.07, seg: [41, 30, 22], w: [15, 13, 11], curl0: 0.34 },
  { bx: 50, by: 30, ang: 0.15, seg: [32, 23, 17], w: [12, 11, 9], curl0: 0.44 },
  { bx: 22, by: -34, ang: -0.5, seg: [30, 24], w: [17, 14], curl0: 0.1 }, // thumb
];
const BEND = [0.5, 0.8, 0.7];
const LOW = ".:-_~',`";
const MID = "ocsaznxruvet";
const HIGH = "08QO#MW@Z&%";
const IDX_TIP = 150; // index fingertip, local units

function HandsCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    const mk = document.createElement("canvas");
    const mctx = mk.getContext("2d", { willReadFrequently: true });
    if (!cv || !ctx || !mctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0;
    let H = 0;
    let CW = 7.5;
    let CH = 12;
    let cols = 0;
    let rows = 0;
    let s = 1;
    let pick = new Uint8Array(0);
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
    const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim();

    const resize = () => {
      W = cv.clientWidth;
      H = Math.round(Math.max(270, Math.min(450, W * 0.37)));
      cv.style.height = `${H}px`;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      CW = W < 700 ? 6 : 7.5;
      CH = W < 700 ? 10 : 12;
      cols = Math.ceil(W / CW);
      rows = Math.ceil(H / CH);
      mk.width = cols;
      mk.height = rows;
      pick = new Uint8Array(cols * rows).map(() => Math.random() * 255);
      s = Math.max(0.7, Math.min(1.9, W * 0.0015));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    // per-hand animated state
    const mkHand = () => ({ ox: -330, oy: 0, rot: -0.12, curl: FINGERS.map((f) => f.curl0), off: FINGERS.map(() => 0) });
    const hands = [mkHand(), mkHand()];
    let reach = 0;
    let gapS = 260;
    const cur = { x: 0, y: 0, in: false };
    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      cur.x = e.clientX - r.left;
      cur.y = e.clientY - r.top;
      cur.in = true;
    };
    const onLeave = () => (cur.in = false);
    if (!reduced) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    // forward kinematics in local space: one polyline per finger
    const pose = (hd: ReturnType<typeof mkHand>) =>
      FINGERS.map((f, i) => {
        const pts: [number, number][] = [[f.bx, f.by]];
        let a = f.ang + hd.off[i];
        let x = f.bx;
        let y = f.by;
        f.seg.forEach((len, k) => {
          a += hd.curl[i] * BEND[k] * (k === 0 ? 0.9 : 1.1);
          x += Math.cos(a) * len;
          y += Math.sin(a) * len;
          pts.push([x, y]);
        });
        return pts;
      });

    let t = 0;
    const frame = (dt: number, still: boolean) => {
      t += dt;
      const kk = (r: number) => (still ? 1 : Math.min(1, dt * r));
      const rect = cv.getBoundingClientRect();
      const vh = window.innerHeight;
      const pTarget = still ? 1 : Math.max(0, Math.min(1, (vh - rect.top) / (rect.height * 0.85)));
      reach += (pTarget - reach) * kk(3);
      const e = 1 - Math.pow(1 - reach, 3);

      // the cursor near the gap pulls the hands together
      const cIn = cur.in && !still && cur.y > -80 && cur.y < H + 40;
      const close = cIn ? Math.exp(-Math.pow((cur.x - W / 2) / (W * 0.2), 2)) : 0;
      const gapT = 260 * s + (56 * s - 260 * s) * close;
      gapS += (gapT - gapS) * kk(4);

      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.clearRect(0, 0, cols, rows);
      mctx.globalCompositeOperation = "lighter";
      mctx.lineCap = "round";
      mctx.lineJoin = "round";

      const tips: [number, number][] = [];
      hands.forEach((hd, hi) => {
        const mirror = hi === 1;
        const cxl = mirror ? W - cur.x : cur.x;
        const targetOx = W / 2 - gapS / 2 - IDX_TIP * s;
        hd.ox += (-330 * s + (targetOx + 330 * s) * e - hd.ox) * kk(8);
        const baseY = H * 0.6 + (still ? 0 : Math.sin(t * 0.9 + hi * 2) * 5);
        const yT = baseY + (cIn ? (cur.y - H / 2) * 0.14 : 0);
        hd.oy += (yT - hd.oy) * kk(5);
        const rT = -0.1 + (cIn ? (cur.y / H - 0.5) * 0.3 : 0);
        hd.rot += (rT - hd.rot) * kk(5);

        // cursor in local space (for finger reactions)
        const dx = cxl - hd.ox;
        const dy = cur.y - hd.oy;
        const cs = Math.cos(-hd.rot);
        const sn = Math.sin(-hd.rot);
        const lx = (dx * cs - dy * sn) / s;
        const ly = (dx * sn + dy * cs) / s;
        FINGERS.forEach((f, i) => {
          let offT = 0;
          let curlT = f.curl0 + (still ? 0 : Math.sin(t * 1.2 + i * 1.7 + hi) * 0.045);
          if (cIn && reach > 0.8) {
            const vx = lx - f.bx;
            const vy = ly - f.by;
            const d = Math.hypot(vx, vy);
            if (d < 230 && vx > -30) {
              const w = 1 - d / 230;
              offT = Math.max(-0.6, Math.min(0.6, Math.atan2(vy, vx) - f.ang)) * w;
              curlT = f.curl0 + (0.02 - f.curl0) * w;
            }
          }
          hd.off[i] += (offT - hd.off[i]) * kk(7);
          hd.curl[i] += (curlT - hd.curl[i]) * kk(7);
        });

        // draw into the low-res mask, in local coordinates
        mctx.setTransform(1 / CW, 0, 0, 1 / CH, 0, 0);
        if (mirror) {
          mctx.translate(W, 0);
          mctx.scale(-1, 1);
        }
        mctx.translate(hd.ox, hd.oy);
        mctx.rotate(hd.rot);
        mctx.scale(s, s);
        mctx.strokeStyle = "rgba(255,255,255,0.3)";
        mctx.lineWidth = 50;
        mctx.beginPath();
        mctx.moveTo(-560, 70);
        mctx.lineTo(-40, 8);
        mctx.stroke();
        mctx.fillStyle = "rgba(255,255,255,0.34)";
        mctx.beginPath();
        mctx.ellipse(30, 2, 64, 40, 0, 0, 6.283);
        mctx.fill();
        mctx.strokeStyle = "rgba(255,255,255,0.16)";
        mctx.lineWidth = 8;
        mctx.beginPath();
        mctx.ellipse(30, 2, 44, 24, 0, 0, 6.283);
        mctx.stroke();
        const poses = pose(hd);
        poses.forEach((pts, i) => {
          const f = FINGERS[i];
          for (let k = 0; k < pts.length - 1; k++) {
            mctx.strokeStyle = "rgba(255,255,255,0.4)";
            mctx.lineWidth = f.w[k];
            mctx.beginPath();
            mctx.moveTo(pts[k][0], pts[k][1]);
            mctx.lineTo(pts[k + 1][0], pts[k + 1][1]);
            mctx.stroke();
            mctx.strokeStyle = "rgba(255,255,255,0.2)";
            mctx.lineWidth = f.w[k] * 0.4;
            mctx.stroke();
          }
        });
        // index tip in left-hand space -> world
        const tp = poses[0][poses[0].length - 1];
        const ca = Math.cos(hd.rot);
        const sa = Math.sin(hd.rot);
        const wx = hd.ox + (tp[0] * ca - tp[1] * sa) * s;
        const wy = hd.oy + (tp[0] * sa + tp[1] * ca) * s;
        tips.push([mirror ? W - wx : wx, wy]);
      });

      // mask -> ASCII
      const px = mctx.getImageData(0, 0, cols, rows).data;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = `${Math.round(CH * 0.86)}px ${fam ? fam + "," : ""} ui-monospace, monospace`;
      ctx.textAlign = "center";
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const o = j * cols + i;
          const lum = Math.min(1, (px[o * 4 + 3] / 255) * 1.55);
          if (lum < 0.1) continue;
          if (!still && Math.random() < 0.035) pick[o] = Math.random() * 255;
          const set = lum < 0.3 ? LOW : lum < 0.58 ? MID : HIGH;
          ctx.fillStyle = `rgba(${ink},${Math.min(1, 0.2 + lum * 0.85).toFixed(2)})`;
          ctx.fillText(set[pick[o] % set.length], i * CW + CW / 2, j * CH + CH * 0.82);
        }
      }

      // when the fingertips (almost) touch, a spark jumps between them
      const gap = tips[1][0] - tips[0][0];
      const spark = Math.max(0, Math.min(1, 1 - gap / (110 * s)));
      if (spark > 0.05) {
        const mx = (tips[0][0] + tips[1][0]) / 2;
        const my = (tips[0][1] + tips[1][1]) / 2;
        const set = "*+x·'`.";
        ctx.fillStyle = `rgba(${accent},${Math.min(1, spark * 1.1)})`;
        for (let k = 0; k < 26; k++) {
          const a = Math.random() * 6.283;
          const r = Math.random() * 34 * s * spark;
          ctx.fillText(set[(Math.random() * set.length) | 0], mx + Math.cos(a) * r, my + Math.sin(a) * r);
        }
      }
    };

    if (reduced) {
      frame(0.016, true);
      return () => {
        ro.disconnect();
        mo.disconnect();
      };
    }

    let raf = 0;
    let last = performance.now();
    let visible = false;
    let skip = false;
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting), { rootMargin: "80px" });
    io.observe(cv);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) return;
      skip = !skip; // ~30fps is plenty for characters
      if (skip) return;
      frame(dt * 2, false);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced]);

  return <canvas ref={ref} className="pf-hands__canvas" aria-hidden="true" />;
}
