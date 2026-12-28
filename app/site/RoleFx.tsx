"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

export type Season = "winter" | "summer" | "autumn" | "spring";

interface Props {
  season: Season;
}

const SEASON_IDX: Record<Season, number> = {
  winter: 0,
  summer: 1,
  autumn: 2,
  spring: 3,
};

const TARGET_RADII = [36, 26, 18]; // base, torso, head
const LEAF_COLORS = ["201,92,42", "229,169,61", "168,62,32", "212,130,48"];
const PETAL_COLORS = ["255,183,204", "255,214,224", "255,160,192", "255,232,238"];

/**
 * Interactive seasonal hero backdrop & foreground:
 * - Winter: falling snow, accumulating 1D heightfield snowbank, hover plowing,
 *   and direct click/drag snowball rolling to build a snowman (no button needed).
 * - Summer: warm glowing sun with rotating rays in the top-right corner + fireflies.
 *   Snowbank & snowman melt realistically (leaning, flattening, dripping water,
 *   sinking hat/carrot/scarf/arms, shimmering puddles & soft steam wisps).
 * - Autumn: low amber sun in the top-right corner, tumbling leaves & interactive leaf pile.
 * - Spring: soft rose-gold glow in the top-right corner, drifting petals & interactive scatter.
 */
export default function RoleFx({ season }: Props) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const seasonRef = useRef<Season>(season);
  const prevSeasonRef = useRef<Season>(season);
  const redrawRef = useRef<(() => void) | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    seasonRef.current = season;
    redrawRef.current?.();
  }, [season]);

  useEffect(() => {
    const cv = cvRef.current;
    const host = cv?.parentElement;
    const ctx = cv?.getContext("2d");
    if (!cv || !host || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = 0;
    let H = 0;
    let isDark = true;

    const readTheme = () => {
      isDark = document.documentElement.dataset.theme !== "light";
    };
    readTheme();
    const mo = new MutationObserver(readTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

    // ---- heightfield snowbank (one column every COL px) ----
    const COL = 8;
    let cols = 1;
    let snowH = new Float32Array(1);
    const snowMax = 88;
    let puddleAlpha = 0;
    let snowPeakBeforeMelt = 0;

    // ---- ground scatter for autumn / spring ----
    type GroundBit = { x: number; yOff: number; vx: number; vy: number; r: number; rot: number; vr: number; c: number };
    let groundLeaves: GroundBit[] = [];
    let groundPetals: GroundBit[] = [];

    // ---- sky particles ----
    type Flake = { x: number; y: number; r: number; v: number; ph: number; rot: number; spin: number; c: number; d: number };
    let snow: Flake[] = [];
    let petals: Flake[] = [];
    let flies: Flake[] = [];
    let leaves: Flake[] = [];

    // ---- snow puffs, meltwater drips, and warm evaporation steam wisps ----
    type Puff = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number };
    type Drip = { x: number; y: number; vy: number; r: number; age: number; life: number };
    type Steam = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; ph: number };
    const puffs: Puff[] = [];
    const drips: Drip[] = [];
    const steams: Steam[] = [];

    // ---- snowman state (click/drag on snow to roll directly) ----
    const sm = {
      x: 0,
      balls: 0, // 0..3 placed
      radii: [0, 0, 0],
      melt: 1, // 1 = intact, 0 = fully melted
      puddle: 0, // 0..1 expanding puddle underneath snowman
      lean: 0, // sideways tilt as it melts
      leanDir: 1,
      bounce: 0,
      rolling: false,
      rx: 0,
      ry: 0,
      rr: 10,
      rollAngle: 0,
      lastX: 0,
      dragging: false,
      speckles: Array.from({ length: 14 }, () => ({ a: rnd(0, Math.PI * 2), d: rnd(0.22, 0.78), r: rnd(0.06, 0.12) })),
    };

    const resetSnowman = () => {
      sm.balls = 0;
      sm.radii = [0, 0, 0];
      sm.melt = 1;
      sm.puddle = 0;
      sm.lean = 0;
      sm.leanDir = Math.random() > 0.5 ? 1 : -1;
      sm.bounce = 0;
      sm.rolling = false;
      sm.dragging = false;
    };

    const initSnowbank = (withBase: boolean) => {
      cols = Math.max(20, Math.ceil(W / COL) + 1);
      snowH = new Float32Array(cols);
      if (withBase) {
        for (let i = 0; i < cols; i++) {
          const u = i / (cols - 1);
          const wave =
            Math.sin(u * Math.PI * 2.4 + 0.5) * 6 +
            Math.sin(u * Math.PI * 5.2 + 1.9) * 3 +
            Math.pow(Math.abs(u - 0.5) * 2, 2.2) * 14;
          snowH[i] = 24 + wave;
        }
      }
    };

    const mkFlake = (r0: number, r1: number, v0: number, v1: number): Flake => ({
      x: rnd(0, W),
      y: rnd(-H * 0.2, H),
      r: rnd(r0, r1),
      v: rnd(v0, v1),
      ph: rnd(0, Math.PI * 2),
      rot: rnd(0, Math.PI * 2),
      spin: rnd(-1.4, 1.4),
      c: (Math.random() * 4) | 0,
      d: rnd(0.65, 1.2),
    });

    const buildParticles = () => {
      snow = Array.from({ length: Math.min(180, Math.round(W / 8)) }, () => mkFlake(1.2, 3.8, 28, 86));
      petals = Array.from({ length: Math.min(70, Math.round(W / 20)) }, () => mkFlake(4, 8.5, 28, 60));
      flies = Array.from({ length: Math.min(60, Math.round(W / 22)) }, () => mkFlake(1.4, 3.2, 6, 18));
      leaves = Array.from({ length: Math.min(55, Math.round(W / 26)) }, () => mkFlake(7, 13.5, 36, 78));
      groundLeaves = Array.from({ length: Math.min(75, Math.round(W / 18)) }, () => ({
        x: rnd(10, Math.max(20, W - 10)),
        yOff: rnd(2, 24),
        vx: 0,
        vy: 0,
        r: rnd(6, 11.5),
        rot: rnd(0, Math.PI * 2),
        vr: 0,
        c: (Math.random() * 4) | 0,
      }));
      groundPetals = Array.from({ length: Math.min(65, Math.round(W / 20)) }, () => ({
        x: rnd(10, Math.max(20, W - 10)),
        yOff: rnd(2, 18),
        vx: 0,
        vy: 0,
        r: rnd(3.5, 6.5),
        rot: rnd(0, Math.PI * 2),
        vr: 0,
        c: (Math.random() * 4) | 0,
      }));
    };

    const resize = () => {
      const prevW = W;
      W = Math.max(1, host.clientWidth);
      H = Math.max(1, host.clientHeight);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (prevW === 0) {
        initSnowbank(seasonRef.current === "winter");
        sm.x = W * 0.74;
      } else {
        const old = snowH;
        const nextCols = Math.max(20, Math.ceil(W / COL) + 1);
        const next = new Float32Array(nextCols);
        for (let i = 0; i < nextCols; i++) {
          const src = Math.min(old.length - 1, Math.round((i / (nextCols - 1)) * (old.length - 1)));
          next[i] = old[src] || 0;
        }
        cols = nextCols;
        snowH = next;
        sm.x = clamp((sm.x / prevW) * W, 60, W - 60);
      }
      buildParticles();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const snowAt = (x: number) => {
      const f = clamp(x / COL, 0, cols - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(cols - 1, i0 + 1);
      const frac = f - i0;
      return snowH[i0] * (1 - frac) + snowH[i1] * frac;
    };

    const spawnPuff = (x: number, y: number, n: number, power = 1) => {
      for (let i = 0; i < n; i++) {
        if (puffs.length > 260) puffs.shift();
        puffs.push({
          x: x + rnd(-8, 8),
          y: y + rnd(-4, 4),
          vx: rnd(-75, 75) * power,
          vy: -rnd(35, 130) * power,
          r: rnd(1.8, 4.6),
          age: 0,
          life: rnd(0.45, 0.9),
        });
      }
    };

    const spawnDrip = (x: number, y: number, r = 2.1) => {
      if (drips.length > 70) drips.shift();
      drips.push({
        x,
        y,
        vy: rnd(20, 55),
        r: rnd(r * 0.75, r * 1.15),
        age: 0,
        life: rnd(0.45, 0.95),
      });
    };

    const spawnSteam = (x: number, y: number) => {
      if (steams.length > 50) steams.shift();
      steams.push({
        x: x + rnd(-18, 18),
        y,
        vx: rnd(-8, 8),
        vy: -rnd(14, 30),
        r: rnd(8, 20),
        age: 0,
        life: rnd(1.4, 2.5),
        ph: rnd(0, Math.PI * 2),
      });
    };

    // carve snow gently (keeping a thin floor) and displace sideways
    const disturbSnow = (x: number, y: number, strength: number, radiusPx: number) => {
      const crest = H - snowAt(x);
      if (y < crest - 26 || y > H + 10) return false;
      const minFloor = 7;
      const rad = Math.max(2, Math.round(radiusPx / COL));
      const ci = Math.round(clamp(x / COL, 0, cols - 1));
      let moved = 0;

      for (let d = -rad; d <= rad; d++) {
        const idx = ci + d;
        if (idx < 0 || idx >= cols) continue;
        const fall = Math.cos((d / (rad + 0.5)) * (Math.PI / 2));
        const take = Math.max(0, (snowH[idx] - minFloor) * Math.min(0.65, strength * fall));
        if (take > 0.05) {
          snowH[idx] -= take;
          moved += take;
          const edge = idx + (d <= 0 ? -rad : rad);
          if (edge >= 0 && edge < cols) {
            snowH[edge] = Math.min(snowMax, snowH[edge] + take * 0.42);
          }
        }
      }
      if (moved > 0.4) {
        spawnPuff(x, Math.min(H - 6, crest + 4), Math.min(14, Math.ceil(moved * 0.55 + 2)), strength > 0.35 ? 1.15 : 0.72);
        return true;
      }
      return false;
    };

    const rustleGround = (x: number, y: number, list: GroundBit[], power = 1) => {
      for (const b of list) {
        const by = H - b.yOff;
        const dx = b.x - x;
        const dy = by - y;
        const dist = Math.hypot(dx, dy);
        if (dist < 62 && Math.abs(b.vy) < 8) {
          const push = (1 - dist / 62) * power;
          b.vx += (dx >= 0 ? 1 : -1) * rnd(35, 95) * push;
          b.vy = -rnd(55, 130) * push;
          b.vr = rnd(-6, 6);
        }
      }
    };

    const toLocal = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      return {
        x: e.clientX - r.left,
        y: e.clientY - r.top,
        inside: e.clientY >= r.top && e.clientY <= r.bottom && e.clientX >= r.left && e.clientX <= r.right,
      };
    };

    const placeRolledBall = () => {
      if (!sm.rolling) return;
      const stage = sm.balls;
      if (stage >= 3) {
        sm.rolling = false;
        return;
      }
      if (stage === 0) {
        sm.x = clamp(sm.rx, 64, W - 64);
        sm.leanDir = Math.random() > 0.5 ? 1 : -1;
      }
      sm.radii[stage] = sm.rr;
      sm.balls = stage + 1;
      sm.melt = 1;
      sm.puddle = 0;
      sm.lean = 0;
      sm.bounce = 1;
      sm.rolling = false;
      sm.dragging = false;
      const baseTop = H - snowAt(sm.x) + 6;
      const cy =
        stage === 0
          ? baseTop - sm.rr * 0.72
          : stage === 1
            ? baseTop - sm.radii[0] * 1.48 - sm.rr * 0.78
            : baseTop - sm.radii[0] * 1.48 - sm.radii[1] * 1.5 - sm.rr * 0.78;
      spawnPuff(sm.x, cy + sm.rr * 0.4, 15, 1.05);
    };

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest?.("a, button, input, textarea, .pf-season-bar")) return;
      const p = toLocal(e);
      if (!p.inside) return;

      if (seasonRef.current === "winter") {
        const nearSnow = p.y >= H - Math.max(115, snowAt(p.x) + 52);
        if (nearSnow && sm.balls < 3) {
          // clicking directly on snow rolls a snowball to build the snowman!
          e.preventDefault();
          sm.dragging = true;
          if (!sm.rolling) {
            sm.rolling = true;
            sm.rx = clamp(p.x, 36, W - 36);
            sm.rr = Math.max(11, TARGET_RADII[sm.balls] * 0.44);
            sm.rollAngle = 0;
          } else {
            sm.rx = clamp(p.x, 36, W - 36);
            sm.rr = Math.min(TARGET_RADII[sm.balls], sm.rr + 6);
            sm.rollAngle += 0.8;
          }
          sm.ry = H - snowAt(sm.rx) - sm.rr * 0.72;
          sm.lastX = p.x;
          disturbSnow(p.x, H - snowAt(p.x), 0.16, sm.rr * 1.15);
          spawnPuff(p.x, sm.ry + sm.rr * 0.65, 6, 0.7);
          if (sm.rr >= TARGET_RADII[sm.balls] - 0.5) {
            placeRolledBall();
          }
          return;
        }
        // playful bounce if tapping finished snowman
        if (sm.balls >= 3 && Math.abs(p.x - sm.x) < 55 && p.y >= H - 180) {
          sm.bounce = 0.85;
          spawnPuff(sm.x, H - snowAt(sm.x) - 55, 10, 0.8);
          return;
        }
        disturbSnow(p.x, p.y, 0.45, 52);
      } else if (seasonRef.current === "autumn") {
        rustleGround(p.x, p.y, groundLeaves, 1.5);
      } else if (seasonRef.current === "spring") {
        rustleGround(p.x, p.y, groundPetals, 1.3);
      }
    };

    const onMove = (e: PointerEvent) => {
      const p = toLocal(e);
      if (!p.inside) return;

      if (seasonRef.current === "winter") {
        if (sm.dragging && sm.rolling && sm.balls < 3) {
          const dx = p.x - sm.lastX;
          sm.rx = clamp(p.x, 36, W - 36);
          const dist = Math.abs(dx);
          sm.rr = Math.min(TARGET_RADII[sm.balls], sm.rr + dist * 0.16);
          sm.rollAngle += dx / Math.max(8, sm.rr);
          sm.ry = H - snowAt(sm.rx) - sm.rr * 0.72;
          if (dist > 1.5) {
            disturbSnow(sm.rx, H - snowAt(sm.rx), 0.12, sm.rr * 1.05);
            if (Math.random() < 0.7) spawnPuff(sm.rx, H - snowAt(sm.rx), 2, 0.55);
          }
          sm.lastX = p.x;
          if (sm.rr >= TARGET_RADII[sm.balls] - 0.4) {
            placeRolledBall();
          }
          return;
        }
        // gentle hover plowing across the snowbank
        disturbSnow(p.x, p.y, 0.12, 34);
      } else if (seasonRef.current === "autumn") {
        rustleGround(p.x, p.y, groundLeaves, 0.85);
      } else if (seasonRef.current === "spring") {
        rustleGround(p.x, p.y, groundPetals, 0.8);
      }
    };

    const onUp = () => {
      if (sm.dragging && sm.rolling) {
        sm.dragging = false;
        const target = TARGET_RADII[sm.balls];
        if (sm.rr >= target * 0.58) {
          sm.rr = Math.min(target, Math.max(sm.rr, target * 0.86));
          placeRolledBall();
        }
      }
    };

    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);

    // ---- rendering helpers ----
    const alpha = [0, 0, 0, 0];
    alpha[SEASON_IDX[seasonRef.current]] = 1;
    let t = 0;

    // volume-conserving melting snowball: widens gently while flattening
    const drawShadedBall = (x: number, y: number, r: number, spin = 0, sx = 1, sy = 1) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, Math.max(0.06, sy));
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.08, 0, 0, r * 1.05);
      if (isDark) {
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.65, "#e6ecf3");
        g.addColorStop(1, "#a7b4c6");
      } else {
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.68, "#eef3f8");
        g.addColorStop(1, "#becbd9");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      if (spin !== 0) {
        ctx.save();
        ctx.rotate(spin);
        ctx.fillStyle = isDark ? "rgba(148,163,184,0.34)" : "rgba(148,163,184,0.44)";
        for (const sp of sm.speckles) {
          ctx.beginPath();
          ctx.arc(Math.cos(sp.a) * sp.d * r, Math.sin(sp.a) * sp.d * r, sp.r * r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    };

    const drawSnowman = () => {
      if (sm.balls === 0 && sm.puddle <= 0.02) return;
      const m = sm.melt; // 1 = intact, 0 = melted
      const groundY = H - Math.max(4, snowAt(sm.x)) + 6;
      const r0 = sm.radii[0] || TARGET_RADII[0];
      const r1 = sm.radii[1] || TARGET_RADII[1];
      const r2 = sm.radii[2] || TARGET_RADII[2];

      // expanding glossy puddle beneath the melting snowman
      if (sm.puddle > 0.02) {
        const prx = r0 * (1.1 + (1 - m) * 1.45) * Math.min(1, sm.puddle * 1.25);
        const pry = (7 + (1 - m) * 6) * Math.min(1, sm.puddle * 1.2);
        ctx.save();
        const pg = ctx.createRadialGradient(sm.x - prx * 0.2, groundY - 2, 2, sm.x, groundY, prx);
        pg.addColorStop(0, `rgba(${isDark ? "205,230,255" : "125,180,245"},${0.48 * sm.puddle})`);
        pg.addColorStop(0.55, `rgba(${isDark ? "147,197,253" : "59,130,246"},${0.28 * sm.puddle})`);
        pg.addColorStop(1, "rgba(147,197,253,0)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(sm.x, groundY - 1, prx, pry, 0, 0, Math.PI * 2);
        ctx.fill();
        // animated shimmer highlight on puddle
        const shine = 0.2 + 0.16 * Math.sin(t * 3.1);
        ctx.strokeStyle = `rgba(255,255,255,${shine * sm.puddle})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(sm.x + prx * 0.14, groundY - 2, prx * 0.45, pry * 0.32, 0, 0.2, Math.PI * 0.85);
        ctx.stroke();
        ctx.restore();
      }

      if (sm.balls === 0 || m <= 0.02) return;

      const meltAmt = 1 - m; // 0 -> 1
      const pop = 1 + Math.sin(sm.bounce * Math.PI) * 0.1;

      // base ball flattens slowest, head melts & tips faster
      const m0 = clamp(m * 1.15, 0, 1);
      const m1 = clamp((m - 0.08) / 0.92, 0, 1);
      const m2 = clamp((m - 0.16) / 0.84, 0, 1);

      const sx0 = 1 + (1 - m0) * 0.55;
      const sy0 = Math.max(0.12, Math.pow(m0, 0.9));
      const sx1 = 1 + (1 - m1) * 0.42;
      const sy1 = Math.max(0.1, Math.pow(m1, 1.05));
      const sx2 = 1 + (1 - m2) * 0.3;
      const sy2 = Math.max(0.1, Math.pow(m2, 1.15));

      const y0 = groundY - r0 * 0.72 * sy0;
      const lean1 = sm.leanDir * meltAmt * 0.26;
      const lean2 = sm.leanDir * meltAmt * 0.52;
      const x1 = sm.x + Math.sin(lean1) * (r0 * 0.55 + r1 * 0.45) * meltAmt;
      const y1 = y0 - (r0 * 0.7 * sy0 + r1 * 0.72 * sy1);
      const x2 = x1 + Math.sin(lean2) * (r1 * 0.55 + r2 * 0.42) * meltAmt;
      const y2 = y1 - (r1 * 0.7 * sy1 + r2 * 0.72 * sy2);

      ctx.save();
      ctx.globalAlpha = clamp(m * 1.5, 0, 1);
      ctx.translate(sm.x, groundY);
      ctx.scale(pop, 1);
      ctx.translate(-sm.x, -groundY);

      // soft base shadow
      ctx.fillStyle = isDark ? "rgba(15,23,42,0.34)" : "rgba(71,85,105,0.2)";
      ctx.beginPath();
      ctx.ellipse(sm.x, groundY - 1, r0 * sx0 * 1.04, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // base ball
      drawShadedBall(sm.x, y0, r0, 0, sx0, sy0);

      // torso + drooping twig arms
      if (sm.balls >= 2 && m1 > 0.02) {
        const droop = meltAmt * 0.7;
        ctx.save();
        ctx.strokeStyle = "#6b4423";
        ctx.lineWidth = Math.max(1.8, 2.8 * (0.4 + 0.6 * m1));
        ctx.lineCap = "round";
        ctx.beginPath();
        // left twig arm droops as it melts
        ctx.moveTo(x1 - r1 * 0.8 * sx1, y1 - 2 * sy1);
        ctx.lineTo(x1 - r1 * 1.9, y1 + r1 * (-0.7 + droop * 1.45) * sy1 + droop * 12);
        // right twig arm
        ctx.moveTo(x1 + r1 * 0.8 * sx1, y1 - 2 * sy1);
        ctx.lineTo(x1 + r1 * 1.9, y1 + r1 * (-0.8 + droop * 1.5) * sy1 + droop * 14);
        ctx.stroke();
        ctx.restore();

        drawShadedBall(x1, y1, r1, 0, sx1, sy1);

        // coal buttons sink slowly with torso
        ctx.fillStyle = "#1f2937";
        for (const by of [-0.32, 0.14, 0.52]) {
          ctx.beginPath();
          ctx.arc(x1 + sm.leanDir * meltAmt * 2, y1 + by * r1 * sy1, 2.4 * (0.55 + 0.45 * m1), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // head + scarf + face + sliding top hat
      if (sm.balls >= 3) {
        // scarf pools gently down onto ground
        const scarfY = Math.min(groundY - 4, y2 + r2 * 0.7 * sy2 + meltAmt * 6);
        ctx.save();
        ctx.strokeStyle = "#e05252";
        ctx.lineWidth = Math.max(3, 8 * (0.55 + 0.45 * m));
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x2 - r2 * (0.85 + meltAmt * 0.5), scarfY);
        ctx.quadraticCurveTo(x2, scarfY + r2 * 0.28 * sy2, x2 + r2 * (0.9 + meltAmt * 0.7), scarfY);
        ctx.stroke();
        // dangling tail flops sideways onto puddle
        ctx.lineWidth = Math.max(2.5, 6.2 * (0.55 + 0.45 * m));
        ctx.beginPath();
        ctx.moveTo(x2 + r2 * 0.48, scarfY + 1);
        ctx.lineTo(
          x2 + r2 * (0.68 + meltAmt * 1.1) + Math.sin(t * 2.1) * 2.2 * m,
          Math.min(groundY - 2, scarfY + r2 * 0.9 * sy2 + meltAmt * 4),
        );
        ctx.stroke();
        ctx.restore();

        if (m2 > 0.02) {
          drawShadedBall(x2, y2, r2, 0, sx2, sy2);

          // coal eyes
          ctx.fillStyle = "#111827";
          const eyeY = y2 - r2 * 0.16 * sy2;
          ctx.beginPath();
          ctx.arc(x2 - r2 * 0.34, eyeY, 2.2 * (0.6 + 0.4 * m2), 0, Math.PI * 2);
          ctx.arc(x2 + r2 * 0.34, eyeY, 2.2 * (0.6 + 0.4 * m2), 0, Math.PI * 2);
          ctx.fill();

          // carrot nose tips downward into slush
          ctx.save();
          ctx.translate(x2, y2 + r2 * 0.06 * sy2);
          ctx.rotate(meltAmt * 0.65 * sm.leanDir);
          ctx.fillStyle = "#f97316";
          ctx.beginPath();
          ctx.moveTo(0, -r2 * 0.08 * sy2);
          ctx.lineTo(r2 * 0.88, r2 * 0.12 * sy2);
          ctx.lineTo(0, r2 * 0.18 * sy2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // coal smile
          ctx.fillStyle = "#1f2937";
          for (const a of [-0.45, -0.22, 0, 0.22, 0.45]) {
            ctx.beginPath();
            ctx.arc(
              x2 + Math.sin(a) * r2 * 0.44,
              y2 + (0.28 + Math.cos(a) * 0.15) * r2 * sy2,
              1.4 * (0.6 + 0.4 * m2),
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        }

        // top hat slides & tilts down as head shrinks, resting gently on the puddle
        const hatY = Math.min(groundY - 3, y2 - r2 * 0.78 * sy2 + meltAmt * 5);
        const hatX = x2 + sm.leanDir * meltAmt * r2 * 0.45;
        ctx.save();
        ctx.translate(hatX, hatY);
        ctx.rotate(-0.08 + sm.leanDir * meltAmt * 0.72);
        ctx.fillStyle = "#18181b";
        ctx.fillRect(-r2 * 0.92, -3, r2 * 1.84, 5);
        ctx.fillRect(-r2 * 0.58, -r2 * 1.05, r2 * 1.16, r2 * 1.05);
        ctx.fillStyle = "#e05252";
        ctx.fillRect(-r2 * 0.58, -r2 * 0.28, r2 * 1.16, r2 * 0.18);
        ctx.restore();
      }
      ctx.restore();
    };

    const drawSnowbank = () => {
      let maxH = 0;
      for (let i = 0; i < cols; i++) if (snowH[i] > maxH) maxH = snowH[i];

      if (maxH > 0.6) {
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(0, H - snowH[0]);
        for (let i = 1; i < cols - 1; i++) {
          const xc = (i * COL + (i + 1) * COL) * 0.5;
          const yc = H - (snowH[i] + snowH[i + 1]) * 0.5;
          ctx.quadraticCurveTo(i * COL, H - snowH[i], xc, yc);
        }
        ctx.lineTo(W, H - snowH[cols - 1]);
        ctx.lineTo(W, H);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, H - maxH, 0, H);
        if (isDark) {
          grad.addColorStop(0, "rgba(248,250,252,0.96)");
          grad.addColorStop(0.28, "rgba(220,228,238,0.95)");
          grad.addColorStop(1, "rgba(155,168,186,0.94)");
        } else {
          grad.addColorStop(0, "rgba(255,255,255,0.98)");
          grad.addColorStop(0.35, "rgba(228,235,244,0.96)");
          grad.addColorStop(1, "rgba(182,196,214,0.95)");
        }
        ctx.fillStyle = grad;
        ctx.fill();

        // glossy wet sheen on crest while melting
        const melting = seasonRef.current !== "winter";
        ctx.beginPath();
        ctx.moveTo(0, H - snowH[0]);
        for (let i = 1; i < cols - 1; i++) {
          const xc = (i * COL + (i + 1) * COL) * 0.5;
          const yc = H - (snowH[i] + snowH[i + 1]) * 0.5;
          ctx.quadraticCurveTo(i * COL, H - snowH[i], xc, yc);
        }
        ctx.lineTo(W, H - snowH[cols - 1]);
        ctx.strokeStyle = melting
          ? `rgba(186,230,253,${0.65 + 0.25 * Math.sin(t * 4)})`
          : isDark
            ? "rgba(255,255,255,0.72)"
            : "rgba(148,163,184,0.45)";
        ctx.lineWidth = melting ? 2.8 : 2;
        ctx.stroke();
      }

      // shimmering bottom meltwater puddle band
      if (puddleAlpha > 0.02) {
        const pg = ctx.createLinearGradient(0, H - 24, 0, H);
        pg.addColorStop(0, "rgba(147,197,253,0)");
        pg.addColorStop(0.55, `rgba(${isDark ? "147,197,253" : "59,130,246"},${(0.18 * puddleAlpha).toFixed(3)})`);
        pg.addColorStop(1, `rgba(${isDark ? "186,230,253" : "59,130,246"},${(0.32 * puddleAlpha).toFixed(3)})`);
        ctx.fillStyle = pg;
        ctx.fillRect(0, H - 24, W, 24);

        // soft sunlit ripples moving along puddle
        ctx.strokeStyle = `rgba(255,255,255,${(0.24 * puddleAlpha).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 4; i++) {
          const rx = ((t * 18 + i * W * 0.28) % (W + 140)) - 70;
          const ry = H - 5 - (i % 2) * 5;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + 46 + Math.sin(t * 2 + i) * 14, ry);
          ctx.stroke();
        }
      }
    };

    const drawCornerSun = (A: number, color: string, core: string, rays: boolean, sizeScale = 1) => {
      if (A < 0.01) return;
      const sx = W * 0.88;
      const sy = H * 0.14 - (1 - A) * 70;
      const R = Math.min(W, H) * 0.075 * sizeScale;

      ctx.save();
      const wash = ctx.createRadialGradient(sx, sy, R * 0.3, sx, sy, Math.max(W, H) * 0.72);
      wash.addColorStop(0, `rgba(${color},${(isDark ? 0.36 : 0.28) * A})`);
      wash.addColorStop(0.34, `rgba(${color},${(isDark ? 0.15 : 0.12) * A})`);
      wash.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, W, H);

      if (rays) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(t * 0.09);
        for (let i = 0; i < 12; i++) {
          ctx.rotate((Math.PI * 2) / 12);
          const rg = ctx.createLinearGradient(R * 0.9, 0, R * 3.15, 0);
          rg.addColorStop(0, `rgba(${core},${0.24 * A})`);
          rg.addColorStop(1, `rgba(${core},0)`);
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(R * 0.9, -R * 0.14);
          ctx.lineTo(R * 3.15, -R * 0.35);
          ctx.lineTo(R * 3.15, R * 0.35);
          ctx.lineTo(R * 0.9, R * 0.14);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      const orb = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 1.48);
      orb.addColorStop(0, `rgba(255,252,232,${0.98 * A})`);
      orb.addColorStop(0.42, `rgba(${core},${0.92 * A})`);
      orb.addColorStop(0.72, `rgba(${color},${0.36 * A})`);
      orb.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(sx, sy, R * 1.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawLeafShape = (r: number) => {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.9, -r * 0.2, 0, r);
      ctx.quadraticCurveTo(-r * 0.9, -r * 0.2, 0, -r);
    };

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, W, H);
      const cur = seasonRef.current;

      // when returning to winter from another season, reset a melted snowman so visitors can build fresh
      if (cur === "winter" && prevSeasonRef.current !== "winter") {
        if (sm.melt <= 0.05) resetSnowman();
      }
      if (cur !== "winter" && prevSeasonRef.current === "winter") {
        snowPeakBeforeMelt = 0;
        for (let i = 0; i < cols; i++) if (snowH[i] > snowPeakBeforeMelt) snowPeakBeforeMelt = snowH[i];
      }
      prevSeasonRef.current = cur;

      const activeIdx = SEASON_IDX[cur];
      for (let i = 0; i < 4; i++) {
        const goal = i === activeIdx ? 1 : 0;
        alpha[i] += (goal - alpha[i]) * Math.min(1, dt * 2.2);
      }

      const [aWin, aSum, aAut, aSpr] = alpha;

      // ---- sky glow & sun / moon in the right corner ----
      if (aWin > 0.01) {
        const g = ctx.createRadialGradient(W * 0.5, -H * 0.1, 0, W * 0.5, -H * 0.1, H * 1.05);
        g.addColorStop(0, `rgba(148,197,255,${(isDark ? 0.13 : 0.16) * aWin})`);
        g.addColorStop(1, "rgba(148,197,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        drawCornerSun(aWin * 0.65, "180,210,255", "235,244,255", false, 0.72);
      }
      if (aSum > 0.01) drawCornerSun(aSum, "255,176,58", "255,228,120", true, 1.15);
      if (aAut > 0.01) drawCornerSun(aAut * 0.9, "224,112,42", "255,186,98", false, 0.95);
      if (aSpr > 0.01) drawCornerSun(aSpr * 0.8, "255,182,202", "255,235,242", false, 0.85);

      // ---- snowbank & snowman melting physics ----
      if (cur === "winter") {
        puddleAlpha = Math.max(0, puddleAlpha - dt * 0.65);
        if (sm.balls > 0) {
          sm.melt = Math.min(1, sm.melt + dt * 0.5);
          sm.puddle = Math.max(0, sm.puddle - dt * 0.5);
        }
      } else {
        // melt smoothly with non-uniform organic waves + drips + faint warm steam
        const heat = cur === "summer" ? 1 : cur === "spring" ? 0.62 : 0.45;
        const meltSpeed = 12 * heat;
        let remaining = 0;
        for (let i = 0; i < cols; i++) {
          if (snowH[i] > 0) {
            const wave = 0.72 + Math.sin(i * 0.35 + t * 2.2) * 0.28;
            snowH[i] = Math.max(0, snowH[i] - meltSpeed * dt * wave);
            remaining += snowH[i];
          }
        }
        const avgH = remaining / cols;
        if (avgH > 1.2) {
          puddleAlpha = Math.min(1, puddleAlpha + dt * (0.9 * heat));
          if (Math.random() < 0.26 * heat) {
            const rx = rnd(0, W);
            spawnSteam(rx, H - snowAt(rx) - 2);
          }
        } else {
          // evaporate the puddle gently after snow is gone
          puddleAlpha = Math.max(0, puddleAlpha - dt * 0.16 * heat);
          if (puddleAlpha > 0.18 && Math.random() < 0.14 * heat) {
            spawnSteam(rnd(0, W), H - 8);
          }
        }

        // snowman melting collapse + drips + expanding puddle
        if (sm.balls > 0 && sm.melt > 0) {
          sm.melt = Math.max(0, sm.melt - dt * (0.14 + 0.16 * heat));
          sm.puddle = Math.min(1, sm.puddle + dt * 0.55);
          // spawn glistening meltwater drips off sides of shrinking snowman
          if (sm.melt > 0.12 && Math.random() < 0.55 * heat) {
            const r = (sm.radii[Math.min(sm.balls - 1, Math.floor(Math.random() * sm.balls))] || 24);
            const groundY = H - Math.max(4, snowAt(sm.x)) + 6;
            const dy = groundY - r * rnd(0.8, 2.6) * sm.melt;
            spawnDrip(sm.x + rnd(-r * 0.9, r * 0.9), dy, 2.2);
          }
          if (Math.random() < 0.18 * heat) {
            spawnSteam(sm.x, H - snowAt(sm.x) - 10);
          }
        } else if (sm.puddle > 0 && sm.melt <= 0) {
          // evaporate snowman puddle after collapse
          sm.puddle = Math.max(0, sm.puddle - dt * 0.15 * heat);
          if (sm.puddle <= 0.01) {
            resetSnowman();
          }
        }
      }

      // diffuse snow columns for smooth fluffy curves
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < cols - 1; i++) {
          const avg = (snowH[i - 1] + snowH[i + 1]) * 0.5;
          snowH[i] += (avg - snowH[i]) * 0.035;
        }
      }

      if (sm.bounce > 0) sm.bounce = Math.max(0, sm.bounce - dt * 3.2);

      // ---- sky particles ----
      if (aWin > 0.01) {
        const flakeCol = isDark ? "245,249,255" : "100,130,175";
        for (const f of snow) {
          f.y += f.v * dt;
          f.x += Math.sin(t * 0.9 + f.ph) * 18 * dt;
          if (f.x < -10) f.x = W + 10;
          if (f.x > W + 10) f.x = -10;
          const crest = H - snowAt(f.x);
          if (f.y >= crest) {
            if (cur === "winter") {
              const ci = Math.round(clamp(f.x / COL, 0, cols - 1));
              const add = f.r * 0.24;
              snowH[ci] = Math.min(snowMax, snowH[ci] + add);
              if (ci > 0) snowH[ci - 1] = Math.min(snowMax, snowH[ci - 1] + add * 0.45);
              if (ci < cols - 1) snowH[ci + 1] = Math.min(snowMax, snowH[ci + 1] + add * 0.45);
            }
            f.y = rnd(-24, -4);
            f.x = rnd(0, W);
          }
          ctx.fillStyle = `rgba(${flakeCol},${(isDark ? 0.88 : 0.72) * aWin * Math.min(1, f.d)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (aSum > 0.01) {
        for (const f of flies) {
          f.x += Math.sin(t * 0.55 + f.ph) * 20 * dt;
          f.y -= f.v * dt * 0.65;
          if (f.y < -12) {
            f.y = H + 12;
            f.x = rnd(0, W);
          }
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.2 + f.ph));
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 5.2);
          g.addColorStop(0, `rgba(255,222,120,${0.95 * tw * aSum})`);
          g.addColorStop(1, "rgba(255,190,70,0)");
          ctx.fillStyle = g;
          ctx.fillRect(f.x - f.r * 5.2, f.y - f.r * 5.2, f.r * 10.4, f.r * 10.4);
        }
      }

      if (aAut > 0.01) {
        for (const f of leaves) {
          f.y += f.v * dt;
          f.x += Math.sin(t * 0.85 + f.ph) * 28 * dt + 16 * dt;
          f.rot += f.spin * dt;
          if (f.y > H + 24) {
            f.y = -20;
            f.x = rnd(-20, W);
          }
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 1.3 + f.ph)));
          ctx.fillStyle = `rgba(${LEAF_COLORS[f.c]},${0.92 * aAut})`;
          drawLeafShape(f.r);
          ctx.fill();
          ctx.restore();
        }
        for (const b of groundLeaves) {
          b.x += b.vx * dt;
          b.yOff -= b.vy * dt;
          if (b.yOff > 26) b.vy += 320 * dt;
          else {
            b.yOff = Math.max(4, b.yOff);
            if (b.vy > 0) b.vy = 0;
            b.vx *= 0.86;
            b.vr *= 0.86;
          }
          b.rot += b.vr * dt;
          if (b.x < -12) b.x = W + 12;
          if (b.x > W + 12) b.x = -12;
          ctx.save();
          ctx.translate(b.x, H - b.yOff);
          ctx.rotate(b.rot);
          ctx.fillStyle = `rgba(${LEAF_COLORS[b.c]},${0.84 * aAut})`;
          drawLeafShape(b.r);
          ctx.fill();
          ctx.restore();
        }
      }

      if (aSpr > 0.01) {
        for (const f of petals) {
          f.y += f.v * dt;
          f.x += Math.sin(t * 0.95 + f.ph) * 24 * dt + 8 * dt;
          f.rot += f.spin * dt;
          if (f.y > H + 20) {
            f.y = -18;
            f.x = rnd(-20, W);
          }
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 1.4 + f.ph)));
          ctx.fillStyle = `rgba(${PETAL_COLORS[f.c]},${0.88 * aSpr})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, f.r, f.r * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        for (const b of groundPetals) {
          b.x += b.vx * dt;
          b.yOff -= b.vy * dt;
          if (b.yOff > 22) b.vy += 280 * dt;
          else {
            b.yOff = Math.max(3, b.yOff);
            if (b.vy > 0) b.vy = 0;
            b.vx *= 0.86;
            b.vr *= 0.86;
          }
          b.rot += b.vr * dt;
          if (b.x < -10) b.x = W + 10;
          if (b.x > W + 10) b.x = -10;
          ctx.save();
          ctx.translate(b.x, H - b.yOff);
          ctx.rotate(b.rot);
          ctx.fillStyle = `rgba(${PETAL_COLORS[b.c]},${0.75 * aSpr})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, b.r, b.r * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // ---- snowbank, snowman & rolling ball ----
      drawSnowbank();
      drawSnowman();

      if (sm.rolling && cur === "winter") {
        drawShadedBall(sm.rx, sm.ry, sm.rr, sm.rollAngle, 1, 1);
      }

      // ---- meltwater drips ----
      for (let i = drips.length - 1; i >= 0; i--) {
        const d = drips[i];
        d.age += dt;
        d.vy += 320 * dt;
        d.y += d.vy * dt;
        if (d.age >= d.life || d.y >= H - 2) {
          drips.splice(i, 1);
          continue;
        }
        const a = (1 - d.age / d.life) * 0.78;
        ctx.fillStyle = isDark ? `rgba(191,219,254,${a})` : `rgba(59,130,246,${a})`;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r * 0.7, d.r * 1.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // ---- warm rising steam / mist wisps ----
      for (let i = steams.length - 1; i >= 0; i--) {
        const s = steams[i];
        s.age += dt;
        if (s.age >= s.life) {
          steams.splice(i, 1);
          continue;
        }
        const k = s.age / s.life;
        s.x += (s.vx + Math.sin(s.age * 2.5 + s.ph) * 10) * dt;
        s.y += s.vy * dt;
        const a = Math.sin(k * Math.PI) * (isDark ? 0.14 : 0.18);
        const r = s.r * (0.8 + k * 0.9);
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // ---- snow puffs ----
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        if (p.age >= p.life) {
          puffs.splice(i, 1);
          continue;
        }
        const k = p.age / p.life;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 290 * dt;
        p.vx *= 0.96;
        ctx.fillStyle = isDark ? `rgba(248,250,252,${(1 - k) * 0.85})` : `rgba(148,163,184,${(1 - k) * 0.7})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 - k * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (reduced) {
      redrawRef.current = () => {
        alpha.fill(0);
        alpha[SEASON_IDX[seasonRef.current]] = 1;
        initSnowbank(seasonRef.current === "winter");
        draw(0);
      };
      redrawRef.current();
      return () => {
        redrawRef.current = null;
        window.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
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
      redrawRef.current = null;
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      io.disconnect();
      mo.disconnect();
      ro.disconnect();
    };
  }, [reduced]);

  return <canvas ref={cvRef} className="pf-hero__fx" aria-hidden="true" />;
}
