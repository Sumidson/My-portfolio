import * as THREE from "three";
import {
  BEACON_Y,
  EXP_Y,
  MAST_H,
  PANEL_ANGLES,
  PANEL_H,
  PANEL_W,
  PLATE_COUNT,
  PLATE_SIZE,
  PLATE_THICK,
  POSES,
  PROJ_R,
  PROJ_Y,
  focusPose,
  indexOfKey,
  panelPos,
  plateY,
  sceneOf,
  type Pose,
} from "./keyframes";
import {
  COLORS,
  createDustMaterial,
  createGlowMaterial,
  createLineMaterial,
  createNodeMaterial,
  createPanelMaterial,
  createShared,
} from "./materials";
import { buildCity } from "./city";
import { buildCloud } from "./cloud";
import {
  LineBuilder,
  buildBeaconRing,
  buildExpRing,
  buildMastLines,
  buildPanelFrame,
  buildPlateLines,
  buildProjectTrack,
  mulberry32,
  nodeLayout,
} from "./geometry";

export interface WorldConfig {
  canvas: HTMLCanvasElement;
  labelRoot: HTMLElement;
  lowPower: boolean;
  reducedMotion: boolean;
  categories: { tag: string; title: string; items: string[] }[];
  projects: { title: string; year: string; image: string }[];
  experiences: { period: string }[];
  availability: string;
  /** shared with the page so GSAP can tween reveal / ignite from outside */
  state?: { reveal: number; ignite: number };
  events: {
    onActive?: (key: string) => void;
    onProjectClick?: (index: number) => void;
    onTelemetry?: (t: { x: number; y: number; z: number; scroll: number; fps: number }) => void;
    onContextLost?: () => void;
  };
}

export interface Anchor {
  y: number;
  key: string;
}

interface WorldLabel {
  el: HTMLElement;
  pos: THREE.Vector3;
  when: (key: string) => number;
  cur: number;
  target: number;
  shown: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt));

const POSE_FIELDS: (keyof Pose)[] = ["a", "r", "y", "lx", "ly", "lz", "sx", "sy", "my"];
const mixPose = (p: Pose, q: Pose, t: number): Pose => {
  const o = {} as Pose;
  for (const k of POSE_FIELDS) o[k] = p[k] + (q[k] - p[k]) * t;
  return o;
};

export function createWorld(cfg: WorldConfig) {
  const { canvas, labelRoot, lowPower, reducedMotion } = cfg;

  /* ---------- renderer / scene / camera ---------- */
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !lowPower,
    alpha: false,
    powerPreference: "high-performance",
  });
  const maxPR = lowPower ? 1.25 : 2;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, maxPR);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(COLORS.fog, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(COLORS.fog, 0.0095);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 520);

  const shared = createShared();
  const root = new THREE.Group();
  scene.add(root);

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(d: T) => {
    disposables.push(d);
    return d;
  };

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0x9aa8cc, 0x131a2a, 1.6));
  const key = new THREE.DirectionalLight(0xdfe7ff, 1.4);
  key.position.set(14, 32, 18);
  scene.add(key);
  const beaconLight = new THREE.PointLight(0xe5a93d, 0, 0, 2);
  beaconLight.position.set(0, BEACON_Y - 2, 0);
  scene.add(beaconLight);

  /* ---------- floor ---------- */
  const city = buildCity(shared, { lowPower, pixelRatio });
  disposables.push(city);
  root.add(city.group);
  const pylonMat = track(createLineMaterial(shared, 0.5));
  root.add(new THREE.LineSegments(city.pylonGeo, pylonMat));

  /* ---------- plates (one per skill category) ---------- */
  const slabGeo = track(new THREE.BoxGeometry(PLATE_SIZE, PLATE_THICK, PLATE_SIZE));
  const slabMat = track(
    new THREE.MeshStandardMaterial({
      color: COLORS.slab,
      roughness: 0.55,
      metalness: 0.25,
      // keeps undersides a dark navy instead of pure black (the hero looks up at them)
      emissive: "#0f192e",
      emissiveIntensity: 1,
    }),
  );
  const plateMats: THREE.ShaderMaterial[] = [];
  const nodePos: number[] = [];
  const nodeCat: number[] = [];
  const nodeSeed: number[] = [];
  const nodeWorld: THREE.Vector3[][] = [];
  const rndSeed = mulberry32(77);

  for (let i = 0; i < PLATE_COUNT; i++) {
    const g = new THREE.Group();
    g.position.y = plateY(i);
    root.add(g);
    g.add(new THREE.Mesh(slabGeo, slabMat));

    const layout = nodeLayout(cfg.categories[i].items.length, i);
    const lm = track(createLineMaterial(shared, 0.9));
    plateMats.push(lm);
    g.add(new THREE.LineSegments(track(buildPlateLines(layout)), lm));

    nodeWorld[i] = layout.map(([x, z]) => {
      const p = new THREE.Vector3(x, plateY(i) + PLATE_THICK / 2 + 0.02, z);
      nodePos.push(p.x, p.y, p.z);
      nodeCat.push(i);
      nodeSeed.push(rndSeed());
      return p;
    });
  }

  const nodeGeo = track(new THREE.BufferGeometry());
  nodeGeo.setAttribute("position", new THREE.Float32BufferAttribute(nodePos, 3));
  nodeGeo.setAttribute("aCat", new THREE.Float32BufferAttribute(nodeCat, 1));
  nodeGeo.setAttribute("aSeed", new THREE.Float32BufferAttribute(nodeSeed, 1));
  const nodeMat = track(createNodeMaterial(shared, pixelRatio));
  const nodes = new THREE.Points(nodeGeo, nodeMat);
  nodes.frustumCulled = false;
  root.add(nodes);

  /* ---------- mast ---------- */
  const mastMat = track(
    new THREE.MeshStandardMaterial({ color: "#222c40", roughness: 0.4, metalness: 0.6 }),
  );
  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, MAST_H, 10)), mastMat);
  mast.position.y = MAST_H / 2 - 0.5;
  root.add(mast);
  const mastLineMat = track(createLineMaterial(shared, 0.55));
  root.add(new THREE.LineSegments(track(buildMastLines(MAST_H - 1)), mastLineMat));

  /* ---------- experience rings ---------- */
  const expMats: THREE.ShaderMaterial[] = [];
  const nodeSolidMat = track(new THREE.MeshBasicMaterial({ color: COLORS.amber }));
  const octa = track(new THREE.OctahedronGeometry(0.2, 0));
  for (const tip of city.pylonTips) {
    const o = new THREE.Mesh(octa, nodeSolidMat);
    o.position.copy(tip);
    o.scale.setScalar(0.9);
    root.add(o);
  }
  EXP_Y.forEach((y) => {
    const m = track(createLineMaterial(shared, 0.5));
    expMats.push(m);
    root.add(new THREE.LineSegments(track(buildExpRing(y)), m));
    const o = new THREE.Mesh(octa, nodeSolidMat);
    o.position.set(0, y, 0);
    root.add(o);
  });

  /* ---------- project gallery ---------- */
  const trackMat = track(createLineMaterial(shared, 0.45));
  root.add(new THREE.LineSegments(track(buildProjectTrack(PROJ_R, PROJ_Y, PANEL_ANGLES)), trackMat));

  const panelGeo = track(new THREE.PlaneGeometry(PANEL_W, PANEL_H));
  const frameGeo = track(buildPanelFrame(PANEL_W, PANEL_H));
  const frameMats: THREE.ShaderMaterial[] = [];
  interface Panel {
    pivot: THREE.Group;
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    reveal: number;
    hover: number;
    presence: number;
    has: number;
    tiltX: number;
    tiltY: number;
  }
  const panels: Panel[] = cfg.projects.map((_, i) => {
    const outer = new THREE.Group();
    const [x, y, z] = panelPos(i);
    outer.position.set(x, y, z);
    outer.rotation.y = (PANEL_ANGLES[i] * Math.PI) / 180;
    const pivot = new THREE.Group();
    outer.add(pivot);
    const mat = track(createPanelMaterial(PANEL_W / PANEL_H));
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.userData.index = i;
    pivot.add(mesh);
    const fm = track(createLineMaterial(shared, 0.7));
    frameMats.push(fm);
    pivot.add(new THREE.LineSegments(frameGeo, fm));
    root.add(outer);
    return { pivot, mesh, mat, reveal: 0, hover: 0, presence: 0, has: 0, tiltX: 0, tiltY: 0 };
  });

  /* ---------- beacon ---------- */
  const beaconGeo = track(new THREE.BufferGeometry());
  beaconGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, BEACON_Y, 0], 3));
  const glowMat = track(createGlowMaterial(shared, pixelRatio));
  const glow = new THREE.Points(beaconGeo, glowMat);
  glow.frustumCulled = false;
  root.add(glow);

  const beaconCore = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.42, 0)), nodeSolidMat);
  beaconCore.position.set(0, BEACON_Y, 0);
  root.add(beaconCore);
  const beaconStatic = track(createLineMaterial(shared, 0.7));
  root.add(new THREE.LineSegments(track(buildBeaconRing(1.6, BEACON_Y, 1)), beaconStatic));
  root.add(
    new THREE.LineSegments(
      track(new LineBuilder().seg([0, MAST_H - 0.5, 0], [0, BEACON_Y, 0], 1).build()),
      beaconStatic,
    ),
  );
  const pulseGeo = track(buildBeaconRing(1, BEACON_Y, 1));
  const pulses = [0, 1, 2].map(() => {
    const m = track(createLineMaterial(shared, 0));
    const l = new THREE.LineSegments(pulseGeo, m);
    l.position.y = 0;
    root.add(l);
    return { line: l, mat: m };
  });

  /* ---------- atmosphere: orbit rings, dust ---------- */
  const orbitMat = track(createLineMaterial(shared, 0.22));
  const orbitGroup = new THREE.Group();
  [
    { r: 17, y: 9, tilt: 0.12 },
    { r: 25, y: 19, tilt: -0.1 },
    { r: 33, y: 29, tilt: 0.08 },
  ].forEach(({ r, y, tilt }, i) => {
    const b = new LineBuilder().dashedCircle(r, 0, 160 + i * 24, 0.35, i === 1 ? 0.5 : 0);
    const l = new THREE.LineSegments(track(b.build()), orbitMat);
    l.position.y = y;
    l.rotation.x = tilt;
    orbitGroup.add(l);
  });
  root.add(orbitGroup);

  const dustN = lowPower ? 450 : 900;
  const dp = new Float32Array(dustN * 3);
  const ds = new Float32Array(dustN);
  const dr = mulberry32(5150);
  for (let i = 0; i < dustN; i++) {
    const a = dr() * Math.PI * 2;
    const r = 3 + Math.pow(dr(), 0.6) * 58;
    dp[i * 3] = Math.sin(a) * r;
    dp[i * 3 + 1] = -3 + dr() * 50;
    dp[i * 3 + 2] = Math.cos(a) * r;
    ds[i] = dr();
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(ds, 1));
  const dustMat = track(createDustMaterial(shared, pixelRatio));
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  root.add(dust);

  /* ---------- the constellation (cloud architecture) ---------- */
  const cloud = buildCloud(shared, { lowPower, pixelRatio });
  disposables.push(cloud);
  root.add(cloud.group);
  let cloudPresence = 0;
  let cloudHover: number | null = null;

  /* ---------- floating technical labels ---------- */
  const labels: WorldLabel[] = [];
  const addLabel = (
    text: string,
    sub: string,
    pos: THREE.Vector3,
    when: (key: string) => number,
    kind: "tech" | "tag" | "cloud" = "tag",
  ) => {
    const el = document.createElement("div");
    el.className = `wlabel wlabel--${kind}`;
    el.setAttribute("aria-hidden", "true");
    const dot = document.createElement("i");
    const t = document.createElement("span");
    t.textContent = text;
    el.append(dot, t);
    if (sub) {
      const s = document.createElement("em");
      s.textContent = sub;
      el.append(s);
    }
    el.style.visibility = "hidden";
    labelRoot.appendChild(el);
    labels.push({ el, pos, when, cur: 0, target: 0, shown: false });
  };
  const ambient = (k: string) => (["hero", "about"].includes(sceneOf(k)) || sceneOf(k) === "contact" ? 1 : 0);

  cfg.categories.forEach((c, i) => {
    // plate tag on its front-right corner
    const half = PLATE_SIZE / 2 + 0.7;
    addLabel(
      `L0${i + 1} · ${c.tag}`,
      `y ${plateY(i).toFixed(1)}`,
      new THREE.Vector3(half, plateY(i) + 0.1, half),
      (k) => (sceneOf(k) === "skill" ? (k === `skill-${i}` ? 0.9 : 0) : sceneOf(k) === "hero" ? 0.4 : ambient(k) * 0.85),
    );
    // tech labels for this category
    c.items.forEach((item, j) => {
      const p = nodeWorld[i][j].clone();
      p.y += 0.25;
      addLabel(item, "", p, (k) => (k === `skill-${i}` ? 1 : 0), "tech");
    });
  });
  [10, 20, 30].forEach((h) =>
    addLabel(`+${h}.0`, "", new THREE.Vector3(0.95, h, 0), (k) => (sceneOf(k) === "hero" || sceneOf(k) === "exp" || sceneOf(k) === "proj" ? 0.6 : 0)),
  );
  addLabel("ORIGIN", "0.0 · 0.0 · 0.0", new THREE.Vector3(5.8, -0.3, 0), (k) => (sceneOf(k) === "hero" ? 0.8 : 0));
  cfg.experiences.forEach((e, i) =>
    addLabel(
      `EXP-0${i + 1}`,
      e.period,
      new THREE.Vector3(2.5, EXP_Y[i], 0),
      (k) => (sceneOf(k) === "exp" ? (k === `exp-${i}` ? 1 : 0.28) : 0),
    ),
  );
  cfg.projects.forEach((p, i) => {
    const [x, y, z] = panelPos(i);
    addLabel(
      `PRJ-0${i + 1}`,
      p.year,
      new THREE.Vector3(x, y + PANEL_H / 2 + 0.55, z),
      (k) => (sceneOf(k) === "proj" ? (k === `proj-${i}` ? 1 : 0.3) : 0),
    );
  });
  addLabel(
    "SIGNAL · OPEN",
    cfg.availability,
    new THREE.Vector3(1.6, BEACON_Y + 0.8, 0),
    (k) => (sceneOf(k) === "contact" ? 1 : 0),
  );

  // service + pipeline labels follow their 3D anchors; presence/hover are set per frame
  const cloudLabels = cloud.anchors.map((a) => {
    addLabel(a.label, a.sub, a.world, () => 0, "cloud");
    const l = labels[labels.length - 1];
    if (a.kind === "ring") l.el.classList.add("wlabel--ring");
    return l;
  });

  /* ---------- state ---------- */
  // labels need their initial targets, not just changes
  for (const l of labels) l.target = l.when("hero");
  const state = cfg.state ?? { reveal: 0, ignite: 0 };
  let anchors: Anchor[] = [];
  let scrollY = 0;
  let activeKey = "hero";
  let focusIndex: number | null = null;
  let lastFocus = 0;
  let focusMix = 0;
  let W = 1;
  let H = 1;
  let lastW = 0;
  let lastH = 0;

  const pose: Pose = { ...POSES.hero };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, ndc: new THREE.Vector2(), over: false, fine: false };

  /* ---------- sizing ---------- */
  const applySize = (force = false) => {
    const w = Math.max(1, Math.floor(window.innerWidth));
    const h = Math.max(1, Math.floor(window.innerHeight));
    // ignore mobile URL-bar height jitter
    if (!force && w === lastW && Math.abs(h - lastH) < 150) return;
    lastW = w;
    lastH = h;
    W = w;
    H = h;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    nodeMat.uniforms.uPR.value = pixelRatio;
    dustMat.uniforms.uPR.value = pixelRatio;
    glowMat.uniforms.uPR.value = pixelRatio;
    city.setPixelRatio(pixelRatio);
    cloud.setPixelRatio(pixelRatio);
  };

  /* ---------- pose sampling ---------- */
  const adapt = (p: Pose): Pose => {
    const asp = W / H;
    if (asp >= 0.85 && W < 1200) {
      // narrow desktop / landscape tablet: pull back and push the scene right of the text column
      const f = 1.15;
      return { ...p, r: p.r * f, y: p.ly + (p.y - p.ly) * f, sx: p.sx === 0 ? 0 : p.sx + 0.1 };
    }
    if (asp >= 1.25) return p;
    if (asp < 0.85) {
      const f = clamp(1 + (0.85 - asp) * 1.15, 1, 1.75);
      // keep the camera above the skyline when pulled far back
      const y = Math.max(p.ly + (p.y - p.ly) * f, p.r * f > 40 ? 12 : -1e9);
      return { ...p, r: p.r * f, y, sx: 0, sy: p.sy + 0.17 + p.my };
    }
    return { ...p, sx: p.sx * 0.5, sy: p.sy + 0.06 };
  };

  const sampleBase = (s: number): Pose => {
    const A = anchors;
    const get = (k: string) => POSES[k] ?? POSES.hero;
    if (!A.length) return POSES.hero;
    if (s <= A[0].y) return get(A[0].key);
    if (s >= A[A.length - 1].y) return get(A[A.length - 1].key);
    let i = 0;
    while (i < A.length - 2 && s > A[i + 1].y) i++;
    const span = Math.max(1, A[i + 1].y - A[i].y);
    const u = (s - A[i].y) / span;
    // hold near each station so the camera "parks" while content is read
    const t = smoother(clamp((u - 0.16) / 0.68, 0, 1));
    return mixPose(get(A[i].key), get(A[i + 1].key), t);
  };

  const nearestKey = (s: number) => {
    let best = activeKey;
    let bd = Infinity;
    for (const a of anchors) {
      const d = Math.abs(a.y - s);
      if (d < bd) {
        bd = d;
        best = a.key;
      }
    }
    return best;
  };

  const setActive = (k: string) => {
    if (k === activeKey) return;
    activeKey = k;
    for (const l of labels) l.target = l.when(k);
    cfg.events.onActive?.(k);
  };

  /* ---------- project textures (lazy) ---------- */
  let texturesRequested = false;
  const loadProjectTextures = async () => {
    if (texturesRequested) return;
    texturesRequested = true;
    const maxW = lowPower ? 1024 : 1600;
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    await Promise.all(
      cfg.projects.map(async (p, i) => {
        try {
          const img = new Image();
          img.decoding = "async";
          img.src = p.image;
          await img.decode();
          const sc = Math.min(1, maxW / img.naturalWidth);
          const c = document.createElement("canvas");
          c.width = Math.round(img.naturalWidth * sc);
          c.height = Math.round(img.naturalHeight * sc);
          c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
          const tex = track(new THREE.CanvasTexture(c));
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = aniso;
          panels[i].mat.uniforms.uMap.value = tex;
          panels[i].mat.uniforms.uTexAspect.value = c.width / c.height;
          panels[i].has = 1;
        } catch {
          /* panel just stays as a dark slate */
        }
      }),
    );
  };

  /* ---------- interaction ---------- */
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundPoint = new THREE.Vector3();
  let hovered: number | null = null;

  const onPointerMove = (e: PointerEvent) => {
    pointer.fine = e.pointerType === "mouse";
    if (!pointer.fine) return;
    pointer.tx = (e.clientX / W) * 2 - 1;
    pointer.ty = -((e.clientY / H) * 2 - 1);
    pointer.ndc.set(pointer.tx, pointer.ty);
    pointer.over = e.target === canvas;
  };
  const onCanvasClick = () => {
    if (hovered !== null) cfg.events.onProjectClick?.(hovered);
    else if (cloudHover !== null) cloud.pulse(cloudHover);
  };
  const onLeave = () => {
    pointer.over = false;
    pointer.tx = 0;
    pointer.ty = 0;
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onCanvasClick);
  const onLost = (e: Event) => {
    e.preventDefault();
    cfg.events.onContextLost?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const onResize = () => applySize();
  window.addEventListener("resize", onResize);
  applySize(true);

  /* ---------- frame loop ---------- */
  let raf = 0;
  let last = performance.now();
  let frames = 0;
  let accDt = 0;
  let fps = 60;
  let slowWindows = 0;
  let tele = 0;
  let running = false;
  const tmpV = new THREE.Vector3();
  const lookV = new THREE.Vector3();
  const panelMeshes = panels.map((p) => p.mesh);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden) return;

    if (!reducedMotion) shared.uTime.value += dt;
    const live = !reducedMotion;
    const rate = live ? 3.4 : 60;

    /* adaptive resolution: if we can't hold ~40fps, shed pixels */
    frames++;
    accDt += dt;
    if (frames >= 120) {
      fps = frames / accDt;
      // a canvas resize is itself a visible hitch, so only shed pixels after
      // two consecutive slow windows (not one scroll burst or a tab switch)
      slowWindows = fps < 32 ? slowWindows + 1 : 0;
      if (slowWindows >= 2 && pixelRatio > 0.8) {
        pixelRatio = Math.max(0.8, pixelRatio - 0.25);
        slowWindows = 0;
        applySize(true);
      }
      frames = 0;
      accDt = 0;
    }

    /* reveal / ignite */
    shared.uReveal.value = state.reveal;
    const ignite = state.ignite;

    /* camera pose */
    setActive(nearestKey(scrollY));
    let target = adapt(sampleBase(scrollY));
    if (focusIndex !== null) lastFocus = focusIndex;
    focusMix = damp(focusMix, focusIndex !== null ? 1 : 0, 3.2, dt);
    if (focusMix > 0.002) {
      // while fading out of focus we keep blending toward the last focused pose
      target = mixPose(target, adapt(focusPose(lastFocus)), smoother(clamp(focusMix, 0, 1)));
    }
    for (const k of POSE_FIELDS) pose[k] = damp(pose[k], target[k], rate, dt);

    pointer.x = damp(pointer.x, live && pointer.fine ? pointer.tx : 0, 4, dt);
    pointer.y = damp(pointer.y, live && pointer.fine ? pointer.ty : 0, 4, dt);

    const a = (pose.a * Math.PI) / 180;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    camera.position.set(
      sinA * pose.r + cosA * pointer.x * 0.9,
      pose.y + pointer.y * 0.55,
      cosA * pose.r - sinA * pointer.x * 0.9,
    );
    lookV.set(pose.lx + cosA * pointer.x * 0.35, pose.ly + pointer.y * 0.2, pose.lz - sinA * pointer.x * 0.35);
    camera.lookAt(lookV);
    if (Math.abs(pose.sx) > 1e-4 || Math.abs(pose.sy) > 1e-4) {
      camera.setViewOffset(W, H, -pose.sx * W, pose.sy * H, W, H);
    } else {
      camera.clearViewOffset();
    }
    // refresh the view matrix now: labels + hover project with it *before* render(),
    // so without this they trail the 3D scene by a frame while the camera moves
    camera.updateMatrixWorld();

    /* plates: active one glows amber, siblings recede while in the arsenal */
    const inSkill = sceneOf(activeKey) === "skill";
    const activePlate = inSkill ? indexOfKey(activeKey) : -1;
    for (let i = 0; i < PLATE_COUNT; i++) {
      const u = plateMats[i].uniforms;
      u.uActive.value = damp(u.uActive.value, i === activePlate ? 1 : 0, 4, dt);
      u.uOpacity.value = damp(u.uOpacity.value, inSkill ? (i === activePlate ? 0.95 : 0.34) : 0.9, 4, dt);
    }
    nodeMat.uniforms.uFocus.value = damp(nodeMat.uniforms.uFocus.value, inSkill ? 1 : 0, 3, dt);
    if (inSkill) {
      const cur = nodeMat.uniforms.uActiveCat.value as number;
      nodeMat.uniforms.uActiveCat.value = damp(cur, activePlate, 5, dt);
    }

    /* experience rings */
    const inExp = sceneOf(activeKey) === "exp";
    const activeExp = inExp ? indexOfKey(activeKey) : -1;
    expMats.forEach((m, i) => {
      m.uniforms.uActive.value = damp(m.uniforms.uActive.value, i === activeExp ? 1 : 0, 4, dt);
    });

    /* project panels: hover + reveal + gentle tilt */
    const inProj = sceneOf(activeKey) === "proj";
    const hideGallery = sceneOf(activeKey) === "contact";
    trackMat.uniforms.uOpacity.value = damp(trackMat.uniforms.uOpacity.value, hideGallery ? 0 : 0.45, 4, dt);
    const activeProj = inProj ? indexOfKey(activeKey) : -1;
    let hit: number | null = null;
    if ((inProj || focusIndex !== null) && pointer.over && pointer.fine) {
      raycaster.setFromCamera(pointer.ndc, camera);
      const h = raycaster.intersectObjects(panelMeshes, false)[0];
      if (h) hit = h.object.userData.index as number;
      panels.forEach((p, i) => {
        if (i === hit && h) {
          p.tiltY = (h.uv!.x - 0.5) * 0.16;
          p.tiltX = -(h.uv!.y - 0.5) * 0.1;
        }
      });
    }
    if (hit !== hovered) {
      hovered = hit;
      canvas.style.cursor = hit !== null ? "pointer" : "";
    }
    panels.forEach((p, i) => {
      const isActive = i === activeProj || i === focusIndex;
      p.reveal = damp(p.reveal, isActive ? 1 : 0, 3.2, dt);
      p.hover = damp(p.hover, i === hovered ? 1 : 0, 6, dt);
      p.presence = damp(
        p.presence,
        hideGallery ? 0 : inProj || focusIndex !== null ? (isActive ? 1 : 0.55) : 0.5,
        3,
        dt,
      );
      p.pivot.parent!.visible = p.presence > 0.015;
      if (i !== hovered) {
        p.tiltX = damp(p.tiltX, 0, 4, dt);
        p.tiltY = damp(p.tiltY, 0, 4, dt);
      }
      p.pivot.rotation.x = damp(p.pivot.rotation.x, p.tiltX, 8, dt);
      p.pivot.rotation.y = damp(p.pivot.rotation.y, p.tiltY, 8, dt);
      p.pivot.position.z = damp(p.pivot.position.z, i === hovered ? 0.35 : isActive ? 0.15 : 0, 5, dt);
      const u = p.mat.uniforms;
      u.uReveal.value = p.reveal;
      u.uHover.value = p.hover;
      u.uPresence.value = p.presence * smoother(clamp((state.reveal - 0.55) / 0.4, 0, 1));
      u.uHasMap.value = damp(u.uHasMap.value, p.has, 4, dt);
      u.uTime.value = shared.uTime.value;
      frameMats[i].uniforms.uOpacity.value = damp(frameMats[i].uniforms.uOpacity.value, hideGallery ? 0 : 0.7, 4, dt);
      frameMats[i].uniforms.uActive.value = damp(
        frameMats[i].uniforms.uActive.value,
        isActive ? 1 : 0,
        4,
        dt,
      );
    });

    /* beacon */
    glowMat.uniforms.uIgnite.value = damp(glowMat.uniforms.uIgnite.value, ignite, 6, dt);
    const ig = glowMat.uniforms.uIgnite.value as number;
    beaconLight.intensity = 30 + ig * 1100;
    // shockwave: the whole city lights up window by window as it passes
    city.uniforms.uWave.value = ig < 0.003 ? 0 : (1 - Math.pow(1 - ig, 2.2)) * 205;
    beaconCore.scale.setScalar(1 + ig * 0.7);
    beaconCore.rotation.y = shared.uTime.value * 0.5;
    pulses.forEach((p, i) => {
      const ph = ((shared.uTime.value * 0.22 + i / 3) % 1 + 1) % 1;
      const s = 1.2 + ph * 9;
      p.line.scale.set(s, 1, s);
      p.mat.uniforms.uOpacity.value = (1 - ph) * (1 - ph) * ig * 0.85;
    });

    if (live) {
      orbitGroup.rotation.y += dt * 0.012;
    }

    /* constellation: fades in on the opening scenes, answers the cursor */
    const sc = sceneOf(activeKey);
    const wantCloud = (sc === "hero" ? 1 : sc === "about" ? 0.55 : 0) * (focusIndex === null ? 1 : 0);
    cloudPresence = damp(cloudPresence, wantCloud * smoother(clamp((state.reveal - 0.35) / 0.5, 0, 1)), 2.6, dt);
    let nearest: number | null = null;
    if (cloudPresence > 0.3 && pointer.over && pointer.fine && live) {
      const px = (pointer.tx * 0.5 + 0.5) * W;
      const py = (-pointer.ty * 0.5 + 0.5) * H;
      let bd = 40 * 40;
      for (let i = 0; i < cloud.nodeCount; i++) {
        tmpV.copy(cloud.anchors[i].world).project(camera);
        if (tmpV.z > 1 || tmpV.z < -1) continue;
        const dx = (tmpV.x * 0.5 + 0.5) * W - px;
        const dy = (-tmpV.y * 0.5 + 0.5) * H - py;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          nearest = i;
        }
      }
    }
    cloudHover = nearest;
    if (cloudHover !== null) canvas.style.cursor = "pointer";
    else if (hovered === null && canvas.style.cursor) canvas.style.cursor = "";
    cloud.update(dt, shared.uTime.value, cloudPresence, cloudHover, live);
    cloudLabels.forEach((l, i) => {
      const hot = i === cloudHover;
      const ring = i >= cloud.nodeCount;
      // on tall/narrow screens the pipeline labels would crowd the copy
      l.target = cloudPresence * (ring ? (W / H < 0.85 ? 0 : 0.6) : hot ? 1 : 0.9);
      if (l.el.classList.contains("is-hot") !== hot) l.el.classList.toggle("is-hot", hot);
    });

    /* labels */
    const labelKRate = 1 - Math.exp(-6 * dt);
    const labelGate = smoother(clamp((state.reveal - 0.5) / 0.45, 0, 1));
    for (const l of labels) {
      l.cur += (l.target * labelGate - l.cur) * labelKRate;
      if (l.cur < 0.02) {
        if (l.shown) {
          l.el.style.visibility = "hidden";
          l.shown = false;
        }
        continue;
      }
      tmpV.copy(l.pos).project(camera);
      if (tmpV.z > 1 || tmpV.z < -1 || Math.abs(tmpV.x) > 1.15 || Math.abs(tmpV.y) > 1.15) {
        if (l.shown) {
          l.el.style.visibility = "hidden";
          l.shown = false;
        }
        continue;
      }
      if (!l.shown) {
        l.el.style.visibility = "visible";
        l.shown = true;
      }
      l.el.style.opacity = l.cur.toFixed(3);
      l.el.style.transform = `translate3d(${((tmpV.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-tmpV.y * 0.5 + 0.5) * H).toFixed(1)}px,0)`;
    }

    city.sky.position.copy(camera.position);
    city.starMat.uniforms.uTime.value = shared.uTime.value;
    shared.uScanY.value = ((shared.uTime.value * 3.4) % 78) - 8;

    // cursor = a light on the ground: nearby windows switch on
    let groundHit = false;
    if (pointer.over && pointer.fine && live) {
      raycaster.setFromCamera(pointer.ndc, camera);
      if (raycaster.ray.intersectPlane(groundPlane, groundPoint) && groundPoint.length() < 140) {
        city.uniforms.uPointer.value.lerp(groundPoint, 1 - Math.exp(-8 * dt));
        groundHit = true;
      }
    }
    city.uniforms.uPointerOn.value = damp(city.uniforms.uPointerOn.value, groundHit ? 1 : 0, 4, dt);

    renderer.render(scene, camera);

    tele++;
    if (tele % 6 === 0) {
      cfg.events.onTelemetry?.({
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        scroll: scrollY,
        fps,
      });
    }
  };

  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const dispose = () => {
    running = false;
    cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onPointerMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("resize", onResize);
    canvas.removeEventListener("click", onCanvasClick);
    canvas.removeEventListener("webglcontextlost", onLost);
    labels.forEach((l) => l.el.remove());
    disposables.forEach((d) => d.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  };

  return {
    state,
    start,
    dispose,
    loadProjectTextures,
    resize: () => applySize(true),
    setAnchors: (a: Anchor[]) => {
      anchors = [...a].sort((p, q) => p.y - q.y);
    },
    setScroll: (y: number) => {
      scrollY = y;
    },
    setFocus: (i: number | null) => {
      focusIndex = i;
    },
    get pixelRatio() {
      return pixelRatio;
    },
  };
}

export type World = ReturnType<typeof createWorld>;
