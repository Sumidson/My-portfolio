import * as THREE from "three";
import { PLATE_SIZE, PLATE_THICK } from "./keyframes";

/** Accumulates line segments (+ per-vertex "hot" amount) into one geometry. */
export class LineBuilder {
  private pos: number[] = [];
  private hot: number[] = [];

  seg(a: [number, number, number], b: [number, number, number], hot = 0) {
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    this.hot.push(hot, hot);
    return this;
  }

  /** closed polyline on the XZ plane */
  circle(r: number, y = 0, n = 64, hot = 0, cx = 0, cz = 0) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      this.seg(
        [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r],
        [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r],
        hot,
      );
    }
    return this;
  }

  /** dashed circle on the XZ plane */
  dashedCircle(r: number, y = 0, dashes = 48, fill = 0.55, hot = 0) {
    for (let i = 0; i < dashes; i++) {
      const a0 = (i / dashes) * Math.PI * 2;
      const a1 = a0 + (Math.PI * 2 / dashes) * fill;
      this.seg(
        [Math.cos(a0) * r, y, Math.sin(a0) * r],
        [Math.cos(a1) * r, y, Math.sin(a1) * r],
        hot,
      );
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("aHot", new THREE.Float32BufferAttribute(this.hot, 1));
    return g;
  }
}

/** EdgesGeometry has no aHot attribute — add one so it can use the line shader. */
export function edgesWithHot(source: THREE.BufferGeometry, hot = 0) {
  const g = new THREE.EdgesGeometry(source, 20);
  const n = g.getAttribute("position").count;
  g.setAttribute("aHot", new THREE.Float32BufferAttribute(new Array(n).fill(hot), 1));
  return g;
}

/** Deterministic PRNG so layout is identical on every load. */
export function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where a category's tech nodes sit on its plate (local XZ). */
export function nodeLayout(count: number, plate: number): [number, number][] {
  const rnd = mulberry32(900 + plate * 17);
  const out: [number, number][] = [];
  const outerN = count <= 6 ? count : Math.ceil(count / 2);
  const innerN = count - outerN;
  const off = plate * 0.55;
  for (let i = 0; i < outerN; i++) {
    const a = off + (i / outerN) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
    const r = 3.35 + (rnd() - 0.5) * 0.35;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i < innerN; i++) {
    const a = off + Math.PI / outerN + (i / innerN) * Math.PI * 2 + (rnd() - 0.5) * 0.15;
    const r = 1.75 + (rnd() - 0.5) * 0.3;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Line work for one plate: border, grid, corner brackets, rings, spokes to nodes. */
export function buildPlateLines(nodes: [number, number][]) {
  const b = new LineBuilder();
  const h = PLATE_SIZE / 2;
  const t = PLATE_THICK / 2;
  const top = t + 0.004;

  // slab silhouette
  const c: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (let i = 0; i < 4; i++) {
    const a = c[i];
    const n = c[(i + 1) % 4];
    b.seg([a[0], top, a[1]], [n[0], top, n[1]], 0.15);
    b.seg([a[0], -t, a[1]], [n[0], -t, n[1]], 0);
    b.seg([a[0], top, a[1]], [a[0], -t, a[1]], 0);
  }

  // top grid
  const div = 9;
  for (let i = 1; i < div; i++) {
    const p = -h + (PLATE_SIZE * i) / div;
    b.seg([p, top, -h], [p, top, h], 0);
    b.seg([-h, top, p], [h, top, p], 0);
  }

  // faint underside grid — the hero camera looks up at these
  for (let i = 1; i < div; i += 2) {
    const p = -h + (PLATE_SIZE * i) / div;
    b.seg([p, -t - 0.004, -h], [p, -t - 0.004, h], 0);
    b.seg([-h, -t - 0.004, p], [h, -t - 0.004, p], 0);
  }

  // corner brackets, set just outside the slab
  const o = h + 0.28;
  const L = 0.95;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    b.seg([sx * o, top, sz * o], [sx * (o - L), top, sz * o], 1);
    b.seg([sx * o, top, sz * o], [sx * o, top, sz * (o - L)], 1);
  }

  // concentric rings + cardinal ticks
  b.circle(1.1, top, 48, 1);
  b.dashedCircle(2.55, top, 64, 0.5, 0.4);
  b.circle(3.9, top, 96, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    b.seg(
      [Math.cos(a) * 3.9, top, Math.sin(a) * 3.9],
      [Math.cos(a) * 4.35, top, Math.sin(a) * 4.35],
      1,
    );
  }

  // spokes to each tech node
  for (const [x, z] of nodes) {
    const l = Math.hypot(x, z) || 1;
    b.seg([(x / l) * 1.1, top, (z / l) * 1.1], [x, top, z], 1);
    // tiny crosshair under each node
    b.seg([x - 0.16, top, z], [x + 0.16, top, z], 1);
    b.seg([x, top, z - 0.16], [x, top, z + 0.16], 1);
  }

  return b.build();
}

/** Ruler ticks up the mast: long every 5 units, short every unit. */
export function buildMastLines(height: number) {
  const b = new LineBuilder();
  b.seg([0, -0.5, 0], [0, height, 0], 0.35);
  for (let y = 1; y < height; y++) {
    const major = y % 5 === 0;
    const len = major ? 0.55 : 0.22;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      b.seg([dx * 0.13, y, dz * 0.13], [dx * (0.13 + len), y, dz * (0.13 + len)], major ? 1 : 0);
    }
  }
  return b.build();
}

/** Ground: concentric rings + radial lines, receding into fog. */
export function buildFloor() {
  const b = new LineBuilder();
  const y = -0.32;
  for (let r = 7; r <= 80; r += r < 24 ? 3 : 6) b.circle(r, y, 128, 0);
  b.dashedCircle(13, y, 120, 0.6, 1);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    b.seg([Math.cos(a) * 7, y, Math.sin(a) * 7], [Math.cos(a) * 80, y, Math.sin(a) * 80], i % 4 === 0 ? 0.4 : 0);
  }
  return b.build();
}

/** Experience marker: two rings + ticks around the mast. */
export function buildExpRing(y: number) {
  const b = new LineBuilder();
  b.circle(1.35, y, 72, 1);
  b.circle(2.1, y, 96, 0);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const long = i % 3 === 0;
    b.seg(
      [Math.cos(a) * 2.1, y, Math.sin(a) * 2.1],
      [Math.cos(a) * (2.1 + (long ? 0.35 : 0.16)), y, Math.sin(a) * (2.1 + (long ? 0.35 : 0.16))],
      long ? 0.7 : 0,
    );
  }
  // vertical leader up and down the mast
  b.seg([0, y - 1.4, 0], [0, y + 1.4, 0], 1);
  return b.build();
}

/** Track under the projects + spokes from the mast to each panel. */
export function buildProjectTrack(radius: number, y: number, angles: number[]) {
  const b = new LineBuilder();
  b.circle(radius, y - 3.1, 128, 0.25);
  b.dashedCircle(radius + 1.6, y - 3.1, 96, 0.5, 0);
  b.circle(radius - 2.2, y - 3.1, 96, 0);
  for (const deg of angles) {
    const a = (deg * Math.PI) / 180;
    b.seg([0, y, 0], [Math.sin(a) * radius, y, Math.cos(a) * radius], 0.6);
    b.seg(
      [Math.sin(a) * radius, y - 3.1, Math.cos(a) * radius],
      [Math.sin(a) * radius, y - 2.4, Math.cos(a) * radius],
      1,
    );
  }
  return b.build();
}

/** Beacon crown: concentric rings that expand when ignited. */
export function buildBeaconRing(radius: number, y: number, hot = 1) {
  const b = new LineBuilder();
  b.circle(radius, y, 96, hot);
  return b.build();
}

/** Panel border + amber corner brackets. */
export function buildPanelFrame(w: number, h: number) {
  const b = new LineBuilder();
  const x = w / 2 + 0.12;
  const y = h / 2 + 0.12;
  b.seg([-x, -y, 0], [x, -y, 0], 0.1)
    .seg([x, -y, 0], [x, y, 0], 0.1)
    .seg([x, y, 0], [-x, y, 0], 0.1)
    .seg([-x, y, 0], [-x, -y, 0], 0.1);
  const L = 0.7;
  const ox = x + 0.22;
  const oy = y + 0.22;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    b.seg([sx * ox, sy * oy, 0], [sx * (ox - L), sy * oy, 0], 1);
    b.seg([sx * ox, sy * oy, 0], [sx * ox, sy * (oy - L), 0], 1);
  }
  return b.build();
}
