import * as THREE from "three";
import { LineBuilder, mulberry32 } from "./geometry";
import {
  CITY,
  createBuildingMaterial,
  createCityUniforms,
  createFloorMaterial,
  createPacketMaterial,
  createSkyMaterial,
  createStarMaterial,
  type SharedUniforms,
} from "./materials";
import { MAST_H } from "./keyframes";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface BuildOpts {
  lowPower: boolean;
  pixelRatio: number;
}

/**
 * Everything that makes the world feel inhabited: a bowl-shaped skyline of
 * lit towers, server-rack rings around the plaza, pylons, roads, the dusk sky
 * and the data packets running through it all.
 */
export function buildCity(shared: SharedUniforms, { lowPower, pixelRatio }: BuildOpts) {
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(d: T) => {
    disposables.push(d);
    return d;
  };
  const uniforms = createCityUniforms();
  const rnd = mulberry32(31337);

  /* ---------- buildings + racks (single instanced draw) ---------- */
  type Item = { x: number; z: number; w: number; h: number; d: number; seed: number; rot: number };
  const items: Item[] = [];
  const { CELL, R0, R1 } = CITY;
  const n = Math.ceil(R1 / CELL);

  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = i * CELL;
      const z = j * CELL;
      const r = Math.hypot(x, z);
      if (r < R0 || r > R1) continue;
      if (rnd() < 0.07) continue; // a few empty lots
      if (lowPower && rnd() < 0.4) continue;
      const t = smooth(R0, R1, r);
      const base = 3 + t * 32;
      const k = rnd();
      let h = base * (0.28 + 0.72 * k * k) + rnd() * 2.2;
      if (rnd() > 0.955) h *= 1.7 + rnd() * 0.8; // occasional tower
      h = Math.min(h, 78);
      const w = CELL * (0.56 + rnd() * 0.3);
      const d = CELL * (0.56 + rnd() * 0.3);
      items.push({ x, z, w, h, d, seed: rnd() * 100, rot: 0 });
    }
  }

  // server-rack rings hugging the plaza edge (the camera flies above these)
  [34.5, 37.2, 39.9].forEach((r, ring) => {
    const len = 3.6;
    const gap = 1.3;
    const count = Math.floor((Math.PI * 2 * r) / (len + gap));
    for (let i = 0; i < count; i++) {
      if (rnd() < 0.12) continue;
      const th = (i / count) * Math.PI * 2;
      items.push({
        x: Math.cos(th) * r,
        z: Math.sin(th) * r,
        w: len,
        d: 1.15,
        h: 0.7 + rnd() * (ring === 0 ? 1.4 : 1.9),
        seed: rnd() * 100,
        rot: th + Math.PI / 2,
      });
    }
  });

  const N = items.length;
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const geo = keep(new THREE.InstancedBufferGeometry());
  geo.index = box.index;
  geo.setAttribute("position", box.getAttribute("position"));
  geo.setAttribute("normal", box.getAttribute("normal"));
  geo.setAttribute("uv", box.getAttribute("uv"));
  const off = new Float32Array(N * 3);
  const size = new Float32Array(N * 4);
  const rot = new Float32Array(N);
  items.forEach((it, i) => {
    off.set([it.x, 0, it.z], i * 3);
    size.set([it.w, it.h, it.d, it.seed], i * 4);
    rot[i] = it.rot;
  });
  geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(off, 3));
  geo.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 4));
  geo.setAttribute("aRot", new THREE.InstancedBufferAttribute(rot, 1));
  geo.instanceCount = N;

  const buildingMat = keep(createBuildingMaterial(shared, uniforms));
  const buildings = new THREE.Mesh(geo, buildingMat);
  buildings.frustumCulled = false;
  group.add(buildings);

  /* ---------- floor ---------- */
  const floorGeo = keep(new THREE.PlaneGeometry(700, 700));
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = keep(createFloorMaterial(shared, uniforms));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.02;
  group.add(floor);

  /* ---------- pylons around the plaza ---------- */
  const pylonLines = new LineBuilder();
  const tips: THREE.Vector3[] = [];
  const PYLONS = 10;
  for (let i = 0; i < PYLONS; i++) {
    const a = (i / PYLONS) * Math.PI * 2 + 0.2;
    const r = 27;
    const h = 11 + (i % 3) * 3.2;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const s = 0.55;
    const corners: [number, number][] = [[-s, -s], [s, -s], [s, s], [-s, s]];
    corners.forEach(([dx, dz], k) => {
      const [nx, nz] = corners[(k + 1) % 4];
      pylonLines.seg([cx + dx, 0, cz + dz], [cx + dx * 0.15, h, cz + dz * 0.15], 0);
      pylonLines.seg([cx + dx, 0.0, cz + dz], [cx + nx, 0.0, cz + nz], 0);
      for (let y = 2; y < h; y += 2.4) {
        const f = 1 - y / h;
        const f2 = 1 - (y + 2.4) / h;
        pylonLines.seg([cx + dx * (f * 0.85 + 0.15), y, cz + dz * (f * 0.85 + 0.15)], [cx + nx * (f * 0.85 + 0.15), y, cz + nz * (f * 0.85 + 0.15)], 0);
        if (y + 2.4 < h) {
          pylonLines.seg([cx + dx * (f * 0.85 + 0.15), y, cz + dz * (f * 0.85 + 0.15)], [cx + nx * (f2 * 0.85 + 0.15), y + 2.4, cz + nz * (f2 * 0.85 + 0.15)], 0.3);
        }
      }
    });
    // glowing ground ring around each pylon
    pylonLines.circle(1.9, 0.03, 40, 1, cx, cz);
    tips.push(new THREE.Vector3(cx, h + 0.35, cz));
  }
  const pylonGeo = keep(pylonLines.build());

  /* ---------- data packets ---------- */
  const lanes: number[] = []; // vec4: axis, coord, speed, phase
  const trail: number[] = [];
  const col: number[] = [];
  const pos: number[] = [];
  const TRAIL = 6;
  const pushHead = (axis: number, coord: number, speed: number, phase: number, cyan: number, trailN = TRAIL) => {
    for (let t = 0; t < trailN; t++) {
      lanes.push(axis, coord, speed, phase);
      trail.push(t / trailN);
      col.push(cyan);
      pos.push(0, 0, 0);
    }
  };
  const gridHeads = lowPower ? 130 : 260;
  for (let i = 0; i < gridHeads; i++) {
    const axis = i % 2;
    const lane = Math.floor((rnd() * 2 - 1) * n) + 0.5;
    pushHead(axis, lane * CELL, (0.5 + rnd() * 1.4) * (rnd() < 0.5 ? -1 : 1), rnd(), rnd() < 0.3 ? 1 : 0);
  }
  const radialHeads = lowPower ? 44 : 84;
  for (let i = 0; i < radialHeads; i++) {
    pushHead(2, rnd() * Math.PI * 2, 0.5 + rnd() * 1.1, rnd(), rnd() < 0.35 ? 1 : 0, 7);
  }
  const mastHeads = lowPower ? 26 : 48;
  for (let i = 0; i < mastHeads; i++) {
    pushHead(3, rnd() * Math.PI * 2, 0.55 + rnd() * 1.2, rnd(), rnd() < 0.4 ? 1 : 0, 5);
  }
  const packetGeo = keep(new THREE.BufferGeometry());
  packetGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  packetGeo.setAttribute("aLane", new THREE.Float32BufferAttribute(lanes, 4));
  packetGeo.setAttribute("aTrail", new THREE.Float32BufferAttribute(trail, 1));
  packetGeo.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 1));
  const packetMat = keep(createPacketMaterial(shared, pixelRatio));
  packetMat.uniforms.uMastH.value = MAST_H;
  const packets = new THREE.Points(packetGeo, packetMat);
  packets.frustumCulled = false;
  group.add(packets);

  /* ---------- sky + stars (follow the camera) ---------- */
  const sky = new THREE.Group();
  const skyMat = keep(createSkyMaterial());
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(250, 32, 20)), skyMat);
  dome.renderOrder = -20;
  dome.frustumCulled = false;
  sky.add(dome);

  const starN = lowPower ? 450 : 1000;
  const sp = new Float32Array(starN * 3);
  const ss = new Float32Array(starN);
  const sr = mulberry32(8008);
  for (let i = 0; i < starN; i++) {
    const u = sr() * 2 - 1;
    const a = sr() * Math.PI * 2;
    const y = Math.abs(u) * 0.96 + 0.02;
    const rr = Math.sqrt(1 - y * y);
    sp.set([Math.cos(a) * rr * 240, y * 240, Math.sin(a) * rr * 240], i * 3);
    ss[i] = sr();
  }
  const starGeo = keep(new THREE.BufferGeometry());
  starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute("aSeed", new THREE.BufferAttribute(ss, 1));
  const starMat = keep(createStarMaterial(pixelRatio));
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -19;
  stars.frustumCulled = false;
  sky.add(stars);
  group.add(sky);

  return {
    group,
    sky,
    uniforms,
    pylonGeo,
    pylonTips: tips,
    packetMat,
    starMat,
    skyMat,
    count: N,
    setPixelRatio(pr: number) {
      packetMat.uniforms.uPR.value = pr;
      starMat.uniforms.uPR.value = pr;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export type City = ReturnType<typeof buildCity>;
