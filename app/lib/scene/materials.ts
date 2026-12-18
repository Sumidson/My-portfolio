import * as THREE from "three";

/** Uniforms shared by every material so one tween drives the whole world. */
export interface SharedUniforms {
  uReveal: { value: number };
  uTime: { value: number };
  uFog: { value: number };
  uTopY: { value: number };
  uScanY: { value: number };
}

export const createShared = (): SharedUniforms => ({
  uReveal: { value: 0 },
  uTime: { value: 0 },
  uFog: { value: 0.0095 },
  uTopY: { value: 42 },
  uScanY: { value: 0 },
});

export const COLORS = {
  bg: "#080b14",
  fog: "#0b1122",
  cyan: "#5fd4ff",
  line: "#c3cde3",
  amber: "#E5A93D",
  slab: "#18223a",
};

/**
 * Hairline material. Additive, distance-fogged, and "drawn in" from the ground
 * up by a moving reveal front (uReveal 0 → 1). Per-vertex `aHot` blends the
 * neutral line colour toward the amber accent; `uActive` lifts a whole object.
 */
export function createLineMaterial(shared: SharedUniforms, opacity = 0.5) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(COLORS.line) },
      uHot: { value: new THREE.Color(COLORS.amber) },
      uOpacity: { value: opacity },
      uActive: { value: 0 },
      uReveal: shared.uReveal,
      uFog: shared.uFog,
      uTopY: shared.uTopY,
      uScanY: shared.uScanY,
    },
    vertexShader: /* glsl */ `
      attribute float aHot;
      varying float vHot;
      varying float vY;
      varying float vDist;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vY = wp.y;
        vHot = aHot;
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uHot;
      uniform float uOpacity;
      uniform float uActive;
      uniform float uReveal;
      uniform float uFog;
      uniform float uTopY;
      uniform float uScanY;
      varying float vHot;
      varying float vY;
      varying float vDist;
      void main() {
        float front = uReveal * (uTopY + 6.0) - 3.0;
        float vis = 1.0 - smoothstep(front - 2.5, front, vY);
        float fog = exp(-pow(uFog * vDist, 2.0));
        float scan = exp(-pow((vY - uScanY) / 1.4, 2.0));
        float hot = clamp(max(vHot, uActive) + scan * 0.8, 0.0, 1.0);
        vec3 c = mix(uColor, uHot, hot);
        float a = uOpacity * vis * fog * mix(0.6, 1.0, hot) * (1.0 + uActive * 0.6 + scan * 1.6);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Tech nodes: soft dots that sit on the plates; the active category lights up. */
export function createNodeMaterial(shared: SharedUniforms, pixelRatio: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color("#c4cee2") },
      uHot: { value: new THREE.Color(COLORS.amber) },
      uActiveCat: { value: 0 },
      uFocus: { value: 0 },
      uPR: { value: pixelRatio },
      uReveal: shared.uReveal,
      uTime: shared.uTime,
      uFog: shared.uFog,
      uTopY: shared.uTopY,
    },
    vertexShader: /* glsl */ `
      attribute float aCat;
      attribute float aSeed;
      uniform float uActiveCat;
      uniform float uFocus;
      uniform float uPR;
      uniform float uTime;
      varying float vAct;
      varying float vY;
      varying float vDist;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.6 + aSeed * 6.2831) * 0.05;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vY = wp.y;
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        float act = 1.0 - smoothstep(0.0, 1.0, abs(aCat - uActiveCat));
        vAct = act * uFocus;
        float size = mix(5.0, 15.0, vAct);
        gl_PointSize = clamp(size * uPR * (26.0 / vDist), 2.0, 40.0 * uPR);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uHot;
      uniform float uReveal;
      uniform float uFog;
      uniform float uTopY;
      varying float vAct;
      varying float vY;
      varying float vDist;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        float core = smoothstep(0.17, 0.1, d);
        float ring = smoothstep(0.035, 0.0, abs(d - 0.36)) * vAct;
        float glow = smoothstep(0.5, 0.0, d) * (0.18 + 0.4 * vAct);
        float front = uReveal * (uTopY + 6.0) - 3.0;
        float vis = 1.0 - smoothstep(front - 2.5, front, vY);
        float fog = exp(-pow(uFog * vDist, 2.0));
        vec3 c = mix(uColor, uHot, vAct);
        float a = (core + ring + glow) * vis * fog * mix(0.55, 1.0, vAct);
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Ambient dust. Drifts in the vertex shader — zero CPU cost per frame. */
export function createDustMaterial(shared: SharedUniforms, pixelRatio: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color("#b9c4dc") },
      uPR: { value: pixelRatio },
      uTime: shared.uTime,
      uFog: shared.uFog,
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPR;
      varying float vDist;
      varying float vTw;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.05 + aSeed * 40.0) * 0.9;
        p.y += sin(uTime * 0.07 + aSeed * 23.0) * 0.7;
        p.z += cos(uTime * 0.05 + aSeed * 31.0) * 0.9;
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
        vDist = -mv.z;
        vTw = 0.55 + 0.45 * sin(uTime * 0.8 + aSeed * 90.0);
        gl_PointSize = clamp((1.2 + aSeed * 1.8) * uPR * (22.0 / vDist), 1.0, 5.0 * uPR);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uFog;
      varying float vDist;
      varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vTw * 0.5 * exp(-pow(uFog * 0.8 * vDist, 2.0));
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Project panels: monochrome until active, cover-fit image, hairline scan. */
export function createPanelMaterial(aspect: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null as THREE.Texture | null },
      uHasMap: { value: 0 },
      uReveal: { value: 0 },
      uHover: { value: 0 },
      uPresence: { value: 0 },
      uTexAspect: { value: 1.7 },
      uPlaneAspect: { value: aspect },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform float uReveal;
      uniform float uHover;
      uniform float uPresence;
      uniform float uTexAspect;
      uniform float uPlaneAspect;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 uv = vUv;
        float r = uPlaneAspect / uTexAspect;
        if (r > 1.0) { uv.y = (uv.y - 0.5) / r + 0.5; } else { uv.x = (uv.x - 0.5) * r + 0.5; }
        float jit = uHover * 0.004 * sin(vUv.y * 90.0 + uTime * 9.0) * step(0.93, fract(uTime * 0.7 + vUv.y * 3.0));
        float split = uHover * 0.006 + 0.0012;
        vec3 tex = vec3(
          texture2D(uMap, uv + vec2(split + jit, 0.0)).r,
          texture2D(uMap, uv + vec2(jit, 0.0)).g,
          texture2D(uMap, uv - vec2(split - jit, 0.0)).b
        );
        float g = dot(tex, vec3(0.299, 0.587, 0.114));
        vec3 grey = vec3(g) * vec3(0.82, 0.88, 1.0) * 0.6;
        vec3 col = mix(grey, tex, uReveal);
        col *= 0.5 + 0.5 * uReveal + 0.18 * uHover;
        col *= 0.965 + 0.035 * sin(vUv.y * 420.0 + uTime * 0.6);
        vec2 e = abs(vUv - 0.5) * 2.0;
        col *= 1.0 - 0.22 * smoothstep(0.7, 1.2, max(e.x, e.y));
        vec3 empty = vec3(0.035, 0.045, 0.07);
        col = mix(empty, col, uHasMap);
        col *= uPresence;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Beacon glow sprite. */
export function createGlowMaterial(shared: SharedUniforms, pixelRatio: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(COLORS.amber) },
      uIgnite: { value: 0 },
      uPR: { value: pixelRatio },
      uTime: shared.uTime,
      uReveal: shared.uReveal,
    },
    vertexShader: /* glsl */ `
      uniform float uIgnite;
      uniform float uPR;
      void main() {
        vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
        float d = -mv.z;
        gl_PointSize = clamp((90.0 + 520.0 * uIgnite) * uPR * (28.0 / d), 8.0, 900.0 * uPR);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIgnite;
      uniform float uTime;
      uniform float uReveal;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = exp(-d * d * 28.0);
        float halo = exp(-d * 3.6) * (1.0 - smoothstep(0.7, 1.0, d));
        float pulse = 0.92 + 0.08 * sin(uTime * 1.6);
        float a = (core * (0.55 + 0.45 * uIgnite) + halo * (0.12 + 0.5 * uIgnite)) * pulse * smoothstep(0.7, 1.0, uReveal);
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }
    `,
  });
}


/* =====================================================================
   THE CITY — instanced skyline, floor, sky, data packets
   ===================================================================== */

export const CITY = { CELL: 4.4, R0: 42, R1: 128 };

const NOISE = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
`;

export interface CityUniforms {
  uWave: { value: number };
  uPointer: { value: THREE.Vector3 };
  uPointerOn: { value: number };
}

export const createCityUniforms = (): CityUniforms => ({
  uWave: { value: 0 },
  uPointer: { value: new THREE.Vector3() },
  uPointerOn: { value: 0 },
});

/** Instanced buildings with procedural lit windows. One draw call. */
export function createBuildingMaterial(shared: SharedUniforms, city: CityUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uReveal: shared.uReveal,
      uFog: shared.uFog,
      uFogColor: { value: new THREE.Color(COLORS.fog) },
      uAmber: { value: new THREE.Color(COLORS.amber) },
      uCyan: { value: new THREE.Color(COLORS.cyan) },
      uWave: city.uWave,
      uPointer: city.uPointer,
      uPointerOn: city.uPointerOn,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aSize;
      attribute float aRot;
      uniform float uReveal;
      varying vec3 vLocal;
      varying vec3 vNormalL;
      varying vec3 vWorld;
      varying vec3 vSize;
      varying float vSeed;
      varying float vDist;
      void main() {
        vec3 local = position * aSize.xyz;
        float dc = length(aOffset.xz);
        float g = smoothstep(0.0, 1.0, clamp(uReveal * 2.4 - dc / 100.0, 0.0, 1.0));
        vec3 lp = local;
        lp.y *= max(g, 0.0001);
        float c = cos(aRot);
        float s = sin(aRot);
        vec3 rp = vec3(lp.x * c - lp.z * s, lp.y, lp.x * s + lp.z * c);
        vec3 wp = rp + aOffset;
        vLocal = local;
        vNormalL = normal;
        vWorld = wp;
        vSize = aSize.xyz;
        vSeed = aSize.w;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform float uTime;
      uniform float uFog;
      uniform vec3 uFogColor;
      uniform vec3 uAmber;
      uniform vec3 uCyan;
      uniform float uWave;
      uniform vec3 uPointer;
      uniform float uPointerOn;
      varying vec3 vLocal;
      varying vec3 vNormalL;
      varying vec3 vWorld;
      varying vec3 vSize;
      varying float vSeed;
      varying float vDist;
      void main() {
        vec3 n = normalize(vNormalL);
        float top = step(0.5, n.y);
        float hN = clamp(vLocal.y / max(vSize.y, 0.001), 0.0, 1.0);

        // body: deep navy, lifted toward the roofline and by the key light
        vec3 body = mix(vec3(0.020, 0.028, 0.055), vec3(0.060, 0.080, 0.140), hN);
        float lit = 0.55 + 0.45 * clamp(dot(n, normalize(vec3(0.5, 0.7, 0.35))), 0.0, 1.0);
        body *= lit;

        // windows (side faces only)
        float u = abs(n.x) > 0.5 ? vLocal.z : vLocal.x;
        vec2 q = vec2(u, vLocal.y) / vec2(0.62, 0.82);
        vec2 id = floor(q);
        vec2 f = fract(q);
        float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.3, f.y) * step(f.y, 0.72);
        float rnd = hash21(id + vSeed * 17.0 + (abs(n.x) > 0.5 ? 31.0 : 0.0));
        float dist2c = length(vWorld.xz);
        float wave = 1.0 - smoothstep(uWave - 22.0, uWave, dist2c);
        wave *= step(1.0, uWave);
        float pl = uPointerOn * (1.0 - smoothstep(0.0, 17.0, length(vWorld.xz - uPointer.xz)));
        float thr = mix(0.76, 0.08, clamp(wave + pl, 0.0, 1.0));
        float on = step(thr, rnd) * (1.0 - top);
        float tw = 0.72 + 0.28 * sin(uTime * (0.4 + rnd * 1.8) + rnd * 60.0);
        float cool = step(0.84, hash21(id.yx + vSeed * 5.0));
        vec3 wc = mix(uAmber, uCyan, cool);
        float fadeTop = smoothstep(vSize.y + 0.2, vSize.y - 0.6, vLocal.y);
        vec3 col = body + on * win * wc * tw * 1.15 * fadeTop;

        // roofline rim + beacon blink on tall towers
        float rim = smoothstep(vSize.y - 0.16, vSize.y, vLocal.y) * (1.0 - top);
        col += uAmber * rim * 0.5 * (0.35 + 0.65 * wave + pl);
        col += top * vec3(0.012, 0.018, 0.034);

        // glow toward the hot core while ignited
        col += uAmber * wave * 0.05 * hN;

        float fog = 1.0 - exp(-pow(uFog * vDist, 2.0));
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Ground: roads in the city, rings + spokes on the plaza, shockwave + cursor light. */
export function createFloorMaterial(shared: SharedUniforms, city: CityUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uReveal: shared.uReveal,
      uFog: shared.uFog,
      uFogColor: { value: new THREE.Color(COLORS.fog) },
      uAmber: { value: new THREE.Color(COLORS.amber) },
      uCyan: { value: new THREE.Color(COLORS.cyan) },
      uWave: city.uWave,
      uPointer: city.uPointer,
      uPointerOn: city.uPointerOn,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uFog;
      uniform vec3 uFogColor;
      uniform vec3 uAmber;
      uniform vec3 uCyan;
      uniform float uWave;
      uniform vec3 uPointer;
      uniform float uPointerOn;
      varying vec3 vWorld;
      const float CELL = ${CITY.CELL.toFixed(2)};
      const float TAU = 6.2831853;
      float roadLine(vec2 p, float cell, float w) {
        vec2 g = abs(fract(p / cell + 0.5) - 0.5) * cell;
        return 1.0 - smoothstep(0.0, w, min(g.x, g.y));
      }
      void main() {
        vec2 p = vWorld.xz;
        float r = length(p);
        float city = smoothstep(${(CITY.R0 - 4).toFixed(1)}, ${CITY.R0.toFixed(1)}, r);

        float roads = roadLine(p, CELL, 0.09) * city;
        float major = roadLine(p, CELL * 5.0, 0.16) * city;

        float dRing = abs(fract(r / 6.0 + 0.5) - 0.5) * 6.0;
        float ring = (1.0 - smoothstep(0.0, 0.09, dRing)) * (1.0 - city) * smoothstep(7.0, 10.0, r);
        float ang = atan(p.y, p.x) / TAU * 48.0;
        float dSpoke = abs(fract(ang + 0.5) - 0.5) * (r * TAU / 48.0);
        float spoke = (1.0 - smoothstep(0.0, 0.07, dSpoke)) * (1.0 - city) * smoothstep(9.0, 13.0, r);

        float pl = uPointerOn * (1.0 - smoothstep(0.0, 16.0, length(p - uPointer.xz)));
        float wave = exp(-pow((r - uWave) / 3.2, 2.0)) * step(1.0, uWave);
        float inWave = (1.0 - smoothstep(uWave - 4.0, uWave, r)) * step(1.0, uWave);

        vec3 base = vec3(0.012, 0.017, 0.034);
        vec3 col = base;
        col += uCyan * 0.16 * roads * (0.5 + 0.5 * pl + 0.8 * inWave);
        col += uAmber * (0.30 * major + 0.5 * pl * roads) ;
        col += mix(uCyan, uAmber, 0.5) * 0.20 * (ring + spoke * 0.8);
        col += uAmber * exp(-r * r / 130.0) * 0.28;
        col += uAmber * wave * 1.4;
        col += uAmber * pl * 0.10;

        // draw-in during the intro
        float rv = 1.0 - smoothstep(uReveal * 150.0 - 14.0, uReveal * 150.0, r);
        col = mix(base, col, rv);

        float dist = length(vWorld - cameraPosition);
        float fog = 1.0 - exp(-pow(uFog * dist, 2.0));
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Dusk gradient with a low amber sun and stars. Rendered around the camera. */
export function createSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uAmber: { value: new THREE.Color(COLORS.amber) },
      uSun: { value: new THREE.Vector3(Math.sin(2.1), 0.05, Math.cos(2.1)).normalize() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uAmber;
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 zenith = vec3(0.004, 0.007, 0.022);
        vec3 mid = vec3(0.012, 0.022, 0.07);
        vec3 horizon = vec3(0.10, 0.045, 0.05);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, zenith, smoothstep(0.18, 0.85, h));
        col = mix(col, vec3(0.013, 0.02, 0.04), smoothstep(0.0, -0.25, h));
        float s = max(dot(vDir, uSun), 0.0);
        col += uAmber * pow(s, 10.0) * 0.20;
        col += uAmber * pow(s, 70.0) * 0.55;
        col += vec3(1.0, 0.82, 0.55) * pow(s, 900.0) * 3.0;
        // thin haze band on the horizon
        col += vec3(0.25, 0.12, 0.08) * exp(-abs(h) * 22.0) * 0.45;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createStarMaterial(pixelRatio: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: pixelRatio } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPR;
      varying float vA;
      void main() {
        vA = (0.35 + 0.65 * fract(aSeed * 91.7)) * (0.7 + 0.3 * sin(uTime * (0.6 + aSeed * 2.0) + aSeed * 50.0));
        vA *= smoothstep(0.02, 0.2, normalize(position).y);
        gl_PointSize = (1.0 + aSeed * 1.8) * uPR;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA;
        if (a < 0.02) discard;
        gl_FragColor = vec4(0.75, 0.82, 1.0, a);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Data packets: bright heads with fading tails travelling along the roads,
 * converging on the tower across the plaza, and climbing the mast. All motion
 * is computed in the vertex shader.
 */
export function createPacketMaterial(shared: SharedUniforms, pixelRatio: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: shared.uTime,
      uFog: shared.uFog,
      uReveal: shared.uReveal,
      uPR: { value: pixelRatio },
      uAmber: { value: new THREE.Color(COLORS.amber) },
      uCyan: { value: new THREE.Color(COLORS.cyan) },
      uMastH: { value: 40 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aLane;
      attribute float aTrail;
      attribute float aCol;
      uniform float uTime;
      uniform float uPR;
      uniform float uReveal;
      uniform float uMastH;
      varying float vA;
      varying float vCol;
      varying float vDist;
      void main() {
        float axis = aLane.x;
        float coord = aLane.y;
        float speed = aLane.z;
        float phase = aLane.w;
        float u = fract(uTime * 0.028 * abs(speed) + phase);
        float s = u - aTrail * 0.011;
        float alive = step(0.0, s);
        s = max(s, 0.0);
        float pos = speed > 0.0 ? s : 1.0 - s;
        vec3 p;
        float vis = 1.0;
        if (axis < 0.5) {
          p = vec3((pos - 0.5) * 260.0, 0.14, coord);
          vis = step(${CITY.R0.toFixed(1)}, length(p.xz)) * step(length(p.xz), ${CITY.R1.toFixed(1)});
        } else if (axis < 1.5) {
          p = vec3(coord, 0.14, (pos - 0.5) * 260.0);
          vis = step(${CITY.R0.toFixed(1)}, length(p.xz)) * step(length(p.xz), ${CITY.R1.toFixed(1)});
        } else if (axis < 2.5) {
          float r = mix(${(CITY.R0 - 2).toFixed(1)}, 6.5, pos);
          p = vec3(cos(coord) * r, 0.14, sin(coord) * r);
        } else {
          p = vec3(cos(coord + pos * 5.0) * 0.28, pos * uMastH - 0.4, sin(coord + pos * 5.0) * 0.28);
        }
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
        vDist = -mv.z;
        float edge = smoothstep(0.0, 0.08, pos) * smoothstep(1.0, 0.92, pos);
        vA = vis * alive * edge * pow(1.0 - aTrail, 1.6) * smoothstep(0.2, 0.6, uReveal);
        vCol = aCol;
        float size = (axis > 2.5 ? 3.2 : 4.6) * (1.0 - aTrail * 0.65);
        gl_PointSize = clamp(size * uPR * (34.0 / vDist), 1.0, 14.0 * uPR);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uAmber;
      uniform vec3 uCyan;
      uniform float uFog;
      varying float vA;
      varying float vCol;
      varying float vDist;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.5, 0.0, d);
        float a = core * core * vA * exp(-pow(uFog * vDist * 0.9, 2.0)) * 1.6;
        if (a < 0.01) discard;
        vec3 c = mix(uAmber, uCyan, vCol);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }
    `,
  });
}
