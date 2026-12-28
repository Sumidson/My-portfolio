"use client";

import { useEffect, useRef } from "react";

interface OutParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  alpha: number;
  sway: number;
  freq: number;
}

interface InParticle {
  tx: number;
  ty: number;
  driftX: number;
  dropH: number;
  size: number;
  alpha: number;
  sway: number;
  startMs: number;
  life: number;
}

interface Seed {
  x: number;
  y: number;
}

const IN_END = 1400; // 0 -> 1400ms: right-to-left reveal + particles falling in
const HOLD_END = 3200; // 1400 -> 3200ms: hold crisp at full opacity
const WIPE_END = 4600; // 3200 -> 4600ms: left-to-right wipe + particles rising out
const CYCLE_END = 5050; // 4600 -> 5050ms: lingering particles finish fading out

const PAD_X = 24;
const PAD_TOP = 110;
const PAD_BOTTOM = 30;
const SOFT = 56;

function sampleSeeds(el: HTMLElement, host: HTMLElement): Seed[] {
  const node = el.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE) return [];
  const text = node.textContent ?? "";
  const hostRect = host.getBoundingClientRect();
  const range = document.createRange();
  const seeds: Seed[] = [];

  for (let i = 0; i < text.length; i++) {
    if (!text[i].trim()) continue;
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const rects = range.getClientRects();
    for (let j = 0; j < rects.length; j++) {
      const r = rects[j];
      if (r.width < 1 || r.height < 1) continue;
      // scattered dust seeds inside each rendered character box
      const count = Math.max(5, Math.min(11, Math.round(r.width * 0.34)));
      for (let k = 0; k < count; k++) {
        seeds.push({
          x: r.left - hostRect.left + Math.random() * r.width,
          y: r.top - hostRect.top + r.height * (0.2 + Math.random() * 0.6),
        });
      }
    }
  }
  seeds.sort((a, b) => a.x - b.x);
  return seeds;
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * Hero role cycler (exact mirror loop):
 * - entrance: particles drift DOWN from above and fade in while the text reveals right -> left
 * - hold: crisp full opacity
 * - exit: text dissolves left -> right while particles drift UP and fade out
 * - loops endlessly, calling `onNext` after each cycle
 */
export default function RoleText({
  roles,
  index,
  onNext,
  reduced,
}: {
  roles: string[];
  index: number;
  onNext: () => void;
  reduced: boolean;
}) {
  const hostRef = useRef<HTMLParagraphElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const itemRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const nextRef = useRef(onNext);

  useEffect(() => {
    nextRef.current = onNext;
  }, [onNext]);

  useEffect(() => {
    const host = hostRef.current;
    const cv = canvasRef.current;
    const active = itemRefs.current[index];
    if (!host || !cv || !active) return;

    const resetMask = () => {
      active.style.opacity = "";
      active.style.filter = "";
      active.style.transform = "";
      active.style.maskImage = "";
      active.style.webkitMaskImage = "";
    };

    if (reduced) {
      resetMask();
      return;
    }

    const ctx = cv.getContext("2d");
    if (!ctx) return;

    let W = 0;
    let H = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      W = Math.max(1, host.offsetWidth);
      H = Math.max(1, host.offsetHeight);
      const cw = W + PAD_X * 2;
      const ch = H + PAD_TOP + PAD_BOTTOM;
      cv.style.width = `${cw}px`;
      cv.style.height = `${ch}px`;
      cv.width = Math.round(cw * dpr);
      cv.height = Math.round(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const getColor = () => getComputedStyle(host).color || "#f3f2ef";
    let color = getColor();

    let seeds = sampleSeeds(active, host);
    let minX = seeds.length ? seeds[0].x : 0;
    let maxX = seeds.length ? seeds[seeds.length - 1].x + 8 : W;
    let span = Math.max(1, maxX - minX);

    // pre-compute incoming particles arriving right -> left from above
    const inParticles: InParticle[] = seeds.map((s) => {
      const progress = (maxX - s.x) / span; // 0 (right) -> 1 (left)
      const arriveMs = 340 + progress * (IN_END - 380);
      const life = 460 + Math.random() * 340;
      return {
        tx: s.x,
        ty: s.y,
        driftX: (Math.random() - 0.65) * 28,
        dropH: 40 + Math.random() * 58,
        size: 1.0 + Math.random() * 2.1,
        alpha: 0.55 + Math.random() * 0.45,
        sway: Math.random() * Math.PI * 2,
        startMs: arriveMs - life,
        life,
      };
    });

    const outParticles: OutParticle[] = [];
    let seedCursor = 0;
    let exiting = false;
    let elapsed = 0;
    let last = performance.now();
    let raf = 0;

    // initial frame: hidden on the right-to-left entrance mask
    const startFront = maxX + SOFT * 1.15;
    const initMask = `linear-gradient(90deg, transparent ${Math.round(startFront - SOFT)}px, #000 ${Math.round(startFront)}px)`;
    active.style.opacity = "0.85";
    active.style.filter = "blur(3px)";
    active.style.maskImage = initMask;
    active.style.webkitMaskImage = initMask;

    const spawnOut = (x: number, y: number) => {
      outParticles.push({
        x,
        y,
        vx: (Math.random() - 0.35) * 26,
        vy: -(34 + Math.random() * 68),
        size: 1.0 + Math.random() * 2.1,
        age: 0,
        life: 0.65 + Math.random() * 0.65,
        alpha: 0.55 + Math.random() * 0.45,
        sway: Math.random() * Math.PI * 2,
        freq: 2.2 + Math.random() * 2.6,
      });
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      elapsed += dt * 1000;

      ctx.clearRect(0, 0, W + PAD_X * 2, H + PAD_TOP + PAD_BOTTOM);

      if (elapsed < IN_END) {
        // opposite entrance: sweep right -> left while particles descend & fade in onto the letters
        const t = elapsed / IN_END;
        const e = easeInOut(t);
        const front = maxX + SOFT * 1.15 - e * (span + SOFT * 1.65);
        const mask = `linear-gradient(90deg, transparent ${Math.round(front - SOFT)}px, #000 ${Math.round(front)}px)`;
        active.style.maskImage = mask;
        active.style.webkitMaskImage = mask;
        active.style.opacity = (0.85 + e * 0.15).toFixed(3);
        active.style.filter = `blur(${((1 - e) * 2.5).toFixed(2)}px)`;

        ctx.fillStyle = color;
        for (let i = 0; i < inParticles.length; i++) {
          const p = inParticles[i];
          const u = (elapsed - p.startMs) / p.life;
          if (u <= 0 || u >= 1) continue;
          const ease = 1 - Math.pow(1 - u, 3);
          const x = p.tx + p.driftX * (1 - ease) + Math.sin(u * Math.PI * 2 + p.sway) * 9 * (1 - ease);
          const y = p.ty - p.dropH * (1 - ease);
          const fadeIn = Math.min(1, u * 1.7);
          const fadeOut = 1 - Math.max(0, (u - 0.8) / 0.2);
          const a = p.alpha * fadeIn * fadeOut;
          const r = p.size * (0.55 + ease * 0.45);
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(x + PAD_X, y + PAD_TOP, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (elapsed < HOLD_END) {
        active.style.opacity = "1";
        active.style.filter = "blur(0px)";
        active.style.maskImage = "none";
        active.style.webkitMaskImage = "none";
      } else if (elapsed < WIPE_END) {
        if (!exiting) {
          exiting = true;
          color = getColor();
          resize();
          seeds = sampleSeeds(active, host);
          minX = seeds.length ? seeds[0].x : 0;
          maxX = seeds.length ? seeds[seeds.length - 1].x + 8 : W;
          span = Math.max(1, maxX - minX);
          seedCursor = 0;
        }
        // exit: sweep left -> right while particles drift upward & fade out
        const t = (elapsed - HOLD_END) / (WIPE_END - HOLD_END);
        const e = easeInOut(t);
        const front = minX - SOFT * 0.4 + e * (span + SOFT * 1.45);
        const mask = `linear-gradient(90deg, transparent ${Math.round(front - SOFT)}px, #000 ${Math.round(front)}px)`;
        active.style.maskImage = mask;
        active.style.webkitMaskImage = mask;
        active.style.opacity = (1 - Math.pow(e, 3) * 0.15).toFixed(3);
        active.style.filter = `blur(${(e * 2.2).toFixed(2)}px)`;

        const emitX = front - SOFT * 0.35;
        while (seedCursor < seeds.length && seeds[seedCursor].x <= emitX) {
          const s = seeds[seedCursor++];
          spawnOut(s.x, s.y);
        }
      } else {
        active.style.opacity = "0";
        active.style.maskImage = "linear-gradient(90deg, transparent 100%, transparent 100%)";
        active.style.webkitMaskImage = "linear-gradient(90deg, transparent 100%, transparent 100%)";
        while (seedCursor < seeds.length) {
          const s = seeds[seedCursor++];
          spawnOut(s.x, s.y);
        }
      }

      // update & render outgoing upward-fading particles
      if (outParticles.length) {
        ctx.fillStyle = color;
        for (let i = outParticles.length - 1; i >= 0; i--) {
          const p = outParticles[i];
          p.age += dt;
          if (p.age >= p.life) {
            outParticles.splice(i, 1);
            continue;
          }
          const k = p.age / p.life;
          p.x += (p.vx + Math.sin(p.age * p.freq + p.sway) * 14) * dt;
          p.y += p.vy * dt;
          p.vy *= 0.985;
          p.vx *= 0.98;
          const a = p.alpha * Math.pow(1 - k, 1.6);
          const r = p.size * (1 - k * 0.45);
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(p.x + PAD_X, p.y + PAD_TOP, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (elapsed >= CYCLE_END && outParticles.length === 0) {
        nextRef.current();
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, W + PAD_X * 2, H + PAD_TOP + PAD_BOTTOM);
      resetMask();
    };
  }, [index, reduced, roles]);

  return (
    <p ref={hostRef} className="pf-roles" aria-hidden="true">
      {roles.map((r, k) => (
        <span
          key={r}
          ref={(el) => {
            itemRefs.current[k] = el;
          }}
          className="pf-roles__item"
          data-on={k === index ? "true" : undefined}
        >
          {r}
        </span>
      ))}
      <canvas ref={canvasRef} className="pf-roles__fx" aria-hidden="true" />
    </p>
  );
}
