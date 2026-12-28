import * as THREE from "three";
import { COLORS, createLineMaterial, type SharedUniforms } from "./materials";
import { mulberry32 } from "./geometry";

/**
 * "The Constellation" — a live cloud architecture floating around the Stack.
 *
 * It is the real shape of Hostel Desk (Next.js client → Cognito / API Gateway →
 * Lambda → DynamoDB · S3 · SNS, shipped by Amplify) so the hero background is
 * literally a picture of how this developer works. A tilted ring around it is
 * the delivery pipeline (commit → build → test → deploy): DevOps, and the QA
 * step that runs through the experience.
 *
 * Everything is hairline wireframe + additive points, drawn with the same
 * reveal/fog uniforms as the rest of the world.
 */

export type CloudShape = "cube" | "octa" | "icosa" | "tetra" | "cylinder" | "torus" | "cone" | "slab";

export interface CloudNodeDef {
  id: string;
  label: string;
  sub: string;
  shape: CloudShape;
  size: number;
  /** azimuth in degrees (same convention as the camera orbit), radius, height */
  a: number;
  r: number;
  y: number;
}

export const CLOUD_NODES: CloudNodeDef[] = [
  { id: "client", label: "Next.js", sub: "client", shape: "cube", size: 0.7, a: -10, r: 9, y: 11.4 },
  { id: "amplify", label: "Amplify", sub: "host · ci/cd", shape: "tetra", size: 0.75, a: 20, r: 10, y: 5.6 },
  { id: "cognito", label: "Cognito", sub: "auth", shape: "torus", size: 0.62, a: 14, r: 9, y: 14 },
  { id: "apigw", label: "API Gateway", sub: "rest", shape: "octa", size: 0.78, a: 30, r: 9.4, y: 9.8 },
  { id: "lambda", label: "Lambda", sub: "compute", shape: "icosa", size: 1.05, a: 45, r: 9, y: 13 },
  { id: "dynamo", label: "DynamoDB", sub: "data", shape: "cylinder", size: 0.7, a: 59, r: 9.4, y: 7.4 },
  { id: "s3", label: "S3", sub: "storage", shape: "slab", size: 0.68, a: 68, r: 8.6, y: 14.2 },
  { id: "sns", label: "SNS", sub: "notify", shape: "cone", size: 0.7, a: 78, r: 9, y: 10.6 },
];

/** Request flow. Packets travel from → to. */
export const CLOUD_EDGES: { from: string; to: string; dashed?: boolean }[] = [
  { from: "amplify", to: "client" },
  { from: "client", to: "cognito" },
  { from: "client", to: "apigw" },
  { from: "apigw", to: "lambda" },
  { from: "lambda", to: "dynamo" },
  { from: "lambda", to: "s3" },
  { from: "lambda", to: "sns" },
  { from: "sns", to: "client", dashed: true },
];

export const PIPELINE_STEPS = ["COMMIT", "BUILD", "TEST", "DEPLOY"];

export interface CloudAnchor {
  id: string;
  label: string;
  sub: string;
  kind: "service" | "ring";
  /** world position, refreshed every update() */
  world: THREE.Vector3;
}

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt));

function shapeGeometry(shape: CloudShape, s: number): THREE.BufferGeometry {
  switch (shape) {
    case "cube":
      return new THREE.BoxGeometry(s * 1.5, s * 1.5, s * 1.5);
    case "octa":
      return new THREE.OctahedronGeometry(s * 1.2, 0);
    case "icosa":
      return new THREE.IcosahedronGeometry(s * 1.25, 0);
    case "tetra":
      return new THREE.TetrahedronGeometry(s * 1.4, 0);
    case "cylinder":
      return new THREE.CylinderGeometry(s * 0.95, s * 0.95, s * 1.5, 12, 1);
    case "torus":
      return new THREE.TorusGeometry(s * 0.95, s * 0.3, 6, 14);
    case "cone":
      return new THREE.ConeGeometry(s * 1.05, s * 1.7, 8, 1);
    case "slab":
      return new THREE.BoxGeometry(s * 2.1, s * 0.8, s * 1.4);
  }
}

/** Soft additive sprites: service cores, packets and pipeline markers. */
function createPointMaterial(shared: SharedUniforms, pixelRatio: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color("#8fdcff") },
      uHot: { value: new THREE.Color(COLORS.amber) },
      uPR: { value: pixelRatio },
      uOpacity: { value: 1 },
      uReveal: shared.uReveal,
      uTopY: shared.uTopY,
      uFog: shared.uFog,
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aHot;
      uniform float uPR;
      varying float vHot;
      varying float vY;
      varying float vDist;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vY = wp.y;
        vHot = aHot;
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        gl_PointSize = clamp(aSize * uPR * (26.0 / vDist), 1.5, 72.0 * uPR);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uHot;
      uniform float uOpacity;
      uniform float uReveal;
      uniform float uTopY;
      uniform float uFog;
      varying float vHot;
      varying float vY;
      varying float vDist;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = pow(1.0 - d, 3.0);
        float halo = pow(1.0 - d, 1.6) * 0.35;
        float front = uReveal * (uTopY + 6.0) - 3.0;
        float vis = 1.0 - smoothstep(front - 2.5, front, vY);
        float fog = exp(-pow(uFog * vDist, 2.0));
        vec3 c = mix(uColor, uHot, vHot);
        float a = (core + halo) * vis * fog * uOpacity;
        gl_FragColor = vec4(mix(c, vec3(1.0), core * 0.55), a);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function buildCloud(
  shared: SharedUniforms,
  opts: { lowPower: boolean; pixelRatio: number },
) {
  const { lowPower, pixelRatio } = opts;
  const group = new THREE.Group();
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(d: T) => {
    owned.push(d);
    return d;
  };
  const rnd = mulberry32(2026);

  const pointMat = own(createPointMaterial(shared, pixelRatio));
  const cyan = new THREE.Color(COLORS.cyan);
  const lineMat = (opacity: number) => {
    const m = own(createLineMaterial(shared, opacity));
    m.uniforms.uColor.value.copy(cyan);
    return m;
  };

  /* ---------- service nodes ---------- */
  const n = CLOUD_NODES.length;
  const index = new Map(CLOUD_NODES.map((d, i) => [d.id, i]));
  const local = CLOUD_NODES.map((d) => {
    const a = rad(d.a);
    return new THREE.Vector3(Math.sin(a) * d.r, d.y, Math.cos(a) * d.r);
  });

  const wires: { obj: THREE.LineSegments; mat: THREE.ShaderMaterial; spin: number; phase: number }[] = [];
  CLOUD_NODES.forEach((d, i) => {
    const edges = own(new THREE.EdgesGeometry(own(shapeGeometry(d.shape, d.size)), 12));
    const mat = lineMat(1);
    const obj = new THREE.LineSegments(edges, mat);
    obj.position.copy(local[i]);
    const spin = (rnd() > 0.5 ? 1 : -1) * (0.25 + rnd() * 0.25);
    wires.push({ obj, mat, spin, phase: rnd() * 6.28 });
    group.add(obj);
  });

  // glowing cores
  const corePos = new Float32Array(n * 3);
  const coreSize = new Float32Array(n);
  const coreHot = new Float32Array(n);
  local.forEach((p, i) => p.toArray(corePos, i * 3));
  const coreGeo = own(new THREE.BufferGeometry());
  coreGeo.setAttribute("position", new THREE.BufferAttribute(corePos, 3));
  coreGeo.setAttribute("aSize", new THREE.BufferAttribute(coreSize, 1));
  coreGeo.setAttribute("aHot", new THREE.BufferAttribute(coreHot, 1));
  const cores = new THREE.Points(coreGeo, pointMat);
  cores.frustumCulled = false;
  group.add(cores);

  /* ---------- request edges ---------- */
  const SEG = lowPower ? 20 : 36;
  const curves = CLOUD_EDGES.map((e) => {
    const p = local[index.get(e.from)!];
    const q = local[index.get(e.to)!];
    const mid = p.clone().add(q).multiplyScalar(0.5);
    // bow outward from the mast so arcs never cut through the tower
    const out = new THREE.Vector3(mid.x, 0, mid.z).normalize().multiplyScalar(2.6);
    const ctrl = mid.add(out).add(new THREE.Vector3(0, 1.4, 0));
    return new THREE.QuadraticBezierCurve3(p, ctrl, q);
  });
  const edgeMats: THREE.ShaderMaterial[] = [];
  curves.forEach((c, k) => {
    const pts = c.getPoints(SEG);
    const arr: number[] = [];
    for (let i = 0; i < SEG; i++) {
      if (CLOUD_EDGES[k].dashed && i % 2) continue;
      arr.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
    }
    const g = own(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    const m = lineMat(0.6);
    edgeMats.push(m);
    const l = new THREE.LineSegments(g, m);
    l.frustumCulled = false;
    group.add(l);
  });

  /* ---------- packets (+ short comet trails) ---------- */
  const TRAIL = lowPower ? 2 : 4;
  const PER_EDGE = 2;
  const packets: { edge: number; off: number; speed: number }[] = [];
  CLOUD_EDGES.forEach((_, k) => {
    for (let j = 0; j < PER_EDGE; j++) {
      packets.push({ edge: k, off: j / PER_EDGE + rnd() * 0.12, speed: 0.16 + rnd() * 0.06 });
    }
  });
  const pCount = packets.length * (1 + TRAIL);
  const pPos = new Float32Array(pCount * 3);
  const pSize = new Float32Array(pCount);
  const pHot = new Float32Array(pCount).fill(1);
  packets.forEach((_, i) => {
    for (let t = 0; t <= TRAIL; t++) pSize[i * (1 + TRAIL) + t] = t === 0 ? 13 : 10 - t * (7 / (TRAIL + 1));
  });
  const pGeo = own(new THREE.BufferGeometry());
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute("aHot", new THREE.BufferAttribute(pHot, 1));
  const packetPoints = new THREE.Points(pGeo, pointMat);
  packetPoints.frustumCulled = false;
  group.add(packetPoints);

  /* ---------- delivery pipeline ring ---------- */
  const ring = new THREE.Group();
  ring.position.set(0, 11.6, 0);
  ring.rotation.set(0.38, 0, 0.14);
  const RING_R = 11.4;
  const ringSegs = 160;
  const rarr: number[] = [];
  for (let i = 0; i < ringSegs; i++) {
    if (i % 4 === 3) continue; // dashed
    const a0 = (i / ringSegs) * Math.PI * 2;
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
    rarr.push(Math.cos(a0) * RING_R, 0, Math.sin(a0) * RING_R, Math.cos(a1) * RING_R, 0, Math.sin(a1) * RING_R);
  }
  const rg = own(new THREE.BufferGeometry());
  rg.setAttribute("position", new THREE.Float32BufferAttribute(rarr, 3));
  const ringMat = lineMat(0.45);
  const ringLine = new THREE.LineSegments(rg, ringMat);
  ringLine.frustumCulled = false;
  ring.add(ringLine);

  const stepAngles = PIPELINE_STEPS.map((_, i) => (i / PIPELINE_STEPS.length) * Math.PI * 2 + 0.4);
  const markerGeo = own(new THREE.EdgesGeometry(own(new THREE.OctahedronGeometry(0.34, 0))));
  const markerMat = lineMat(0.9);
  const markerLocal = stepAngles.map((a) => new THREE.Vector3(Math.cos(a) * RING_R, 0, Math.sin(a) * RING_R));
  markerLocal.forEach((p) => {
    const m = new THREE.LineSegments(markerGeo, markerMat);
    m.position.copy(p);
    ring.add(m);
  });
  const rPos = new Float32Array(markerLocal.length * 3);
  const rSize = new Float32Array(markerLocal.length).fill(14);
  const rHot = new Float32Array(markerLocal.length).fill(0);
  markerLocal.forEach((p, i) => p.toArray(rPos, i * 3));
  const rmGeo = own(new THREE.BufferGeometry());
  rmGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
  rmGeo.setAttribute("aSize", new THREE.BufferAttribute(rSize, 1));
  rmGeo.setAttribute("aHot", new THREE.BufferAttribute(rHot, 1));
  const rm = new THREE.Points(rmGeo, pointMat);
  rm.frustumCulled = false;
  ring.add(rm);

  // two packets orbiting the pipeline (build artefacts on their way to production)
  const RP = 2;
  const rpPos = new Float32Array(RP * (1 + TRAIL) * 3);
  const rpSize = new Float32Array(RP * (1 + TRAIL));
  const rpHot = new Float32Array(RP * (1 + TRAIL)).fill(1);
  for (let i = 0; i < RP; i++)
    for (let t = 0; t <= TRAIL; t++) rpSize[i * (1 + TRAIL) + t] = t === 0 ? 13 : 10 - t * (7 / (TRAIL + 1));
  const rpGeo = own(new THREE.BufferGeometry());
  rpGeo.setAttribute("position", new THREE.BufferAttribute(rpPos, 3));
  rpGeo.setAttribute("aSize", new THREE.BufferAttribute(rpSize, 1));
  rpGeo.setAttribute("aHot", new THREE.BufferAttribute(rpHot, 1));
  const rp = new THREE.Points(rpGeo, pointMat);
  rp.frustumCulled = false;
  ring.add(rp);
  group.add(ring);

  /* ---------- label anchors (positions refreshed in update) ---------- */
  const anchors: CloudAnchor[] = [
    ...CLOUD_NODES.map((d) => ({
      id: d.id,
      label: d.label,
      sub: d.sub,
      kind: "service" as const,
      world: new THREE.Vector3(),
    })),
    ...PIPELINE_STEPS.map((s, i) => ({
      id: `step-${i}`,
      label: s,
      sub: i === 2 ? "qa" : "",
      kind: "ring" as const,
      world: new THREE.Vector3(),
    })),
  ];

  /* ---------- per-frame ---------- */
  const hover = new Float32Array(n);
  const tmp = new THREE.Vector3();
  const burst = new Float32Array(n); // click pulses
  let presenceNow = 0;

  const update = (dt: number, time: number, presence: number, hovered: number | null, motion: boolean) => {
    presenceNow = presence;
    group.visible = presence > 0.01;
    if (!group.visible) return;

    group.rotation.y = motion ? Math.sin(time * 0.11) * 0.1 : 0;
    group.position.y = motion ? Math.sin(time * 0.35) * 0.18 : 0;
    ring.rotation.y = motion ? time * 0.03 : 0.3;
    group.updateMatrixWorld(true);

    pointMat.uniforms.uOpacity.value = presence;

    /* nodes */
    for (let i = 0; i < n; i++) {
      hover[i] = damp(hover[i], hovered === i ? 1 : 0, 9, dt);
      burst[i] = damp(burst[i], 0, 2.2, dt);
      const w = wires[i];
      w.obj.rotation.y = motion ? time * w.spin + w.phase : w.phase;
      w.obj.rotation.x = motion ? Math.sin(time * 0.4 + w.phase) * 0.25 : 0;
      w.obj.scale.setScalar(1 + hover[i] * 0.38 + burst[i] * 0.3);
      w.mat.uniforms.uOpacity.value = 1.0 * presence;
      w.mat.uniforms.uActive.value = Math.max(hover[i], burst[i]);

      coreSize[i] =
        (CLOUD_NODES[i].size * 20 + (motion ? Math.sin(time * 1.6 + w.phase) * 1.4 : 0)) *
        (1 + hover[i] * 0.7 + burst[i] * 0.8);
      coreHot[i] = Math.max(hover[i], burst[i]);
      wires[i].obj.getWorldPosition(anchors[i].world);
    }
    (coreGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (coreGeo.attributes.aHot as THREE.BufferAttribute).needsUpdate = true;

    /* edges: light the ones touching the hovered / clicked node */
    CLOUD_EDGES.forEach((e, k) => {
      const a = index.get(e.from)!;
      const b = index.get(e.to)!;
      const hot = Math.max(hover[a], hover[b], burst[a], burst[b]);
      const m = edgeMats[k];
      m.uniforms.uActive.value = hot;
      m.uniforms.uOpacity.value = (0.6 + hot * 0.4) * presence;
    });

    /* packets */
    const stride = 1 + TRAIL;
    packets.forEach((p, i) => {
      const e = CLOUD_EDGES[p.edge];
      const a = index.get(e.from)!;
      const b = index.get(e.to)!;
      const boost = 1 + Math.max(hover[a], hover[b], burst[a], burst[b]) * 1.6;
      const base = motion ? time * p.speed * boost : 0.5;
      for (let t = 0; t <= TRAIL; t++) {
        const u = (((base + p.off - t * 0.018) % 1) + 1) % 1;
        curves[p.edge].getPoint(u, tmp);
        tmp.toArray(pPos, (i * stride + t) * 3);
      }
    });
    (pGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    /* pipeline ring */
    ringMat.uniforms.uOpacity.value = 0.45 * presence;
    markerMat.uniforms.uOpacity.value = 0.9 * presence;
    for (let i = 0; i < RP; i++) {
      const base = motion ? time * 0.07 : 0.3;
      for (let t = 0; t <= TRAIL; t++) {
        const ang = (base + i / RP - t * 0.006) * Math.PI * 2;
        tmp.set(Math.cos(ang) * RING_R, 0, Math.sin(ang) * RING_R);
        tmp.toArray(rpPos, (i * stride + t) * 3);
      }
    }
    (rpGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    ring.updateMatrixWorld(true);
    markerLocal.forEach((p, i) => anchors[n + i].world.copy(p).applyMatrix4(ring.matrixWorld));
  };

  return {
    group,
    anchors,
    nodeCount: n,
    update,
    /** a click on a service sends a wave of requests through its connections */
    pulse: (i: number) => {
      burst[clamp(i, 0, n - 1)] = 1;
    },
    get presence() {
      return presenceNow;
    },
    setPixelRatio: (pr: number) => {
      pointMat.uniforms.uPR.value = pr;
    },
    dispose: () => owned.forEach((d) => d.dispose()),
  };
}

export type Cloud = ReturnType<typeof buildCloud>;
