"use client";

import { useEffect, useRef } from "react";
import type * as T from "three";

/**
 * Page background. Soft blurred glows (CSS) sit under an optional WebGL layer:
 * wireframe shapes standing in for the cloud services I build with (Lambda, API
 * Gateway, DynamoDB, S3, SNS, Cognito, the client), joined by lines that small
 * "request" packets travel along, drifting through a field of dust. The camera
 * follows the pointer and glides down the scene as the page scrolls.
 *
 * No WebGL, reduced motion or a hidden tab → glows only / loop paused.
 */
export default function Background() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    let webgl = false;
    try {
      const c = document.createElement("canvas");
      webgl = !!(window.WebGL2RenderingContext && c.getContext("webgl2", { failIfMajorPerformanceCaveat: true }));
    } catch {
      webgl = false;
    }
    if (!webgl) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lowPower =
      window.matchMedia("(pointer: coarse)").matches ||
      window.innerWidth < 800 ||
      (navigator.hardwareConcurrency ?? 8) <= 4;

    let cancelled = false;
    let teardown: (() => void) | undefined;

    (async () => {
      const THREE = await import("three");
      if (cancelled) return;

      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      el.appendChild(canvas);

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" });
      const maxPR = lowPower ? 1 : 1.5;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
      camera.position.set(0, 0, 14);

      const css = () => getComputedStyle(document.documentElement);
      const ink = new THREE.Color();
      const accent = new THREE.Color();
      const readColors = () => {
        ink.set(css().getPropertyValue("--pf-gl-ink").trim() || "#ffffff");
        accent.set(css().getPropertyValue("--pf-gl-accent").trim() || "#e5a93d");
      };
      readColors();

      const DEPTH = 78; // world height the page scroll maps onto
      const own: { dispose(): void }[] = [];
      const track = <T extends { dispose(): void }>(d: T) => (own.push(d), d);

      /* ---- dust ---- */
      const dustN = lowPower ? 260 : 620;
      const dp = new Float32Array(dustN * 3);
      const ds = new Float32Array(dustN);
      for (let i = 0; i < dustN; i++) {
        dp[i * 3] = (Math.random() - 0.5) * 46;
        dp[i * 3 + 1] = 8 - Math.random() * (DEPTH + 18);
        dp[i * 3 + 2] = -22 + Math.random() * 30;
        ds[i] = Math.random();
      }
      const dg = track(new THREE.BufferGeometry());
      dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
      dg.setAttribute("aSeed", new THREE.BufferAttribute(ds, 1));
      const dm = track(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: {
            uTime: { value: 0 },
            uColor: { value: ink },
            uPR: { value: renderer.getPixelRatio() },
            uAlpha: { value: 0.5 },
          },
          vertexShader: /* glsl */ `
            attribute float aSeed;
            uniform float uTime;
            uniform float uPR;
            varying float vFade;
            void main() {
              vec3 p = position;
              p.x += cos(uTime * 0.12 + aSeed * 12.0) * 0.6;
              p.y += sin(uTime * 0.16 + aSeed * 6.2831) * 0.7;
              vec4 mv = modelViewMatrix * vec4(p, 1.0);
              float d = -mv.z;
              vFade = smoothstep(60.0, 8.0, d);
              gl_PointSize = (1.2 + aSeed * 2.2) * uPR * (22.0 / d);
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            uniform float uAlpha;
            varying float vFade;
            void main() {
              float d = length(gl_PointCoord - 0.5) * 2.0;
              if (d > 1.0) discard;
              gl_FragColor = vec4(uColor, (1.0 - d) * uAlpha * vFade);
            }`,
        }),
      );
      scene.add(new THREE.Points(dg, dm));

      /* ---- service shapes ---- */
      const geos = [
        new THREE.IcosahedronGeometry(1.5, 0), // lambda
        new THREE.OctahedronGeometry(1.3, 0), // api gateway
        new THREE.CylinderGeometry(1, 1, 1.6, 12), // dynamodb
        new THREE.BoxGeometry(2.2, 0.9, 1.5), // s3
        new THREE.ConeGeometry(1.1, 1.9, 8), // sns
        new THREE.TorusGeometry(1, 0.3, 6, 16), // cognito
        new THREE.BoxGeometry(1.6, 1.6, 1.6), // client
        new THREE.TetrahedronGeometry(1.5, 0), // amplify
      ];
      geos.forEach(track);
      const edgeGeos = geos.map((g) => track(new THREE.EdgesGeometry(g, 12)));
      const lineMat = track(new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.25 }));
      const hotMat = track(new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.4 }));

      const count = lowPower ? 6 : 11;
      const shapes: { obj: T.LineSegments; spin: number; base: T.Vector3 }[] = [];
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const obj = new THREE.LineSegments(edgeGeos[i % edgeGeos.length], i % 5 === 2 ? hotMat : lineMat);
        const base = new THREE.Vector3(
          side * (5 + Math.random() * 8),
          2 - (i / (count - 1)) * (DEPTH - 6) - Math.random() * 3,
          -4 - Math.random() * 7,
        );
        obj.position.copy(base);
        obj.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        obj.scale.setScalar(0.9 + Math.random() * 0.9);
        scene.add(obj);
        shapes.push({ obj, spin: (Math.random() > 0.5 ? 1 : -1) * (0.08 + Math.random() * 0.12), base });
      }

      /* ---- links + request packets ---- */
      const linkPts: number[] = [];
      for (let i = 0; i < shapes.length - 1; i++) {
        const a = shapes[i].base;
        const b = shapes[i + 1].base;
        linkPts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
      const lg = track(new THREE.BufferGeometry());
      lg.setAttribute("position", new THREE.Float32BufferAttribute(linkPts, 3));
      const linkMat = track(new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.1 }));
      scene.add(new THREE.LineSegments(lg, linkMat));

      const packetN = lowPower ? 4 : 9;
      const pp = new Float32Array(packetN * 3);
      const packets = Array.from({ length: packetN }, (_, i) => ({
        seg: i % (shapes.length - 1),
        t: Math.random(),
        speed: 0.08 + Math.random() * 0.08,
      }));
      const pg = track(new THREE.BufferGeometry());
      pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
      const pm = track(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { uColor: { value: accent }, uPR: { value: renderer.getPixelRatio() } },
          vertexShader: /* glsl */ `
            uniform float uPR;
            void main() {
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              gl_PointSize = 7.0 * uPR * (22.0 / -mv.z);
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            void main() {
              float d = length(gl_PointCoord - 0.5) * 2.0;
              if (d > 1.0) discard;
              gl_FragColor = vec4(uColor, pow(1.0 - d, 1.6) * 0.9);
            }`,
        }),
      );
      const packetPoints = new THREE.Points(pg, pm);
      packetPoints.frustumCulled = false;
      scene.add(packetPoints);

      /* ---- sizing / input ---- */
      let W = 1;
      let H = 1;
      const resize = () => {
        W = Math.max(1, window.innerWidth);
        H = Math.max(1, window.innerHeight);
        renderer.setSize(W, H, false);
        camera.aspect = W / H;
        camera.updateProjectionMatrix();
      };
      resize();

      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        pointer.tx = (e.clientX / W) * 2 - 1;
        pointer.ty = (e.clientY / H) * 2 - 1;
      };
      let scrollTarget = 0;
      let scrollNow = 0;
      const onScroll = () => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        scrollTarget = Math.min(1, Math.max(0, window.scrollY / max));
      };
      if (!reduced) {
        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("scroll", onScroll, { passive: true });
      }
      onScroll();

      /* ---- loop ---- */
      let raf = 0;
      let last = performance.now();
      let time = 0;
      const render = () => renderer.render(scene, camera);

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (document.hidden) {
          last = now;
          return;
        }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt;
        const k = 1 - Math.exp(-3.2 * dt);
        pointer.x += (pointer.tx - pointer.x) * k;
        pointer.y += (pointer.ty - pointer.y) * k;
        scrollNow += (scrollTarget - scrollNow) * (1 - Math.exp(-4.5 * dt));

        camera.position.set(pointer.x * 1.2, -scrollNow * DEPTH - pointer.y * 0.6, 14);
        camera.lookAt(pointer.x * 0.4, camera.position.y, 0);

        dm.uniforms.uTime.value = time;
        for (const s of shapes) {
          s.obj.rotation.y += s.spin * dt;
          s.obj.rotation.x += s.spin * 0.4 * dt;
          s.obj.position.y = s.base.y + Math.sin(time * 0.35 + s.base.x) * 0.25;
        }
        for (let i = 0; i < packets.length; i++) {
          const p = packets[i];
          p.t += p.speed * dt;
          if (p.t >= 1) {
            p.t = 0;
            p.seg = (p.seg + 1) % (shapes.length - 1);
          }
          const a = shapes[p.seg].base;
          const b = shapes[p.seg + 1].base;
          pp[i * 3] = a.x + (b.x - a.x) * p.t;
          pp[i * 3 + 1] = a.y + (b.y - a.y) * p.t;
          pp[i * 3 + 2] = a.z + (b.z - a.z) * p.t;
        }
        pg.attributes.position.needsUpdate = true;
        render();
      };

      const onResize = () => {
        resize();
        if (reduced) render();
      };
      window.addEventListener("resize", onResize);

      const mo = new MutationObserver(() => {
        readColors();
        // the dark theme can take a bolder dust than the light one
        dm.uniforms.uAlpha.value = document.documentElement.dataset.theme === "light" ? 0.38 : 0.5;
        lineMat.color.copy(ink);
        linkMat.color.copy(ink);
        hotMat.color.copy(accent);
        if (reduced) render();
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      dm.uniforms.uAlpha.value = document.documentElement.dataset.theme === "light" ? 0.38 : 0.5;

      if (reduced) render();
      else raf = requestAnimationFrame(frame);
      requestAnimationFrame(() => el.classList.add("is-live"));

      teardown = () => {
        cancelAnimationFrame(raf);
        mo.disconnect();
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("scroll", onScroll);
        own.forEach((d) => d.dispose());
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
        el.classList.remove("is-live");
      };
    })().catch(() => {
      /* WebGL failed late: the CSS glows remain */
    });

    return () => {
      cancelled = true;
      teardown?.();
    };
  }, []);

  return (
    <div className="pf-bg" aria-hidden="true">
      <i className="pf-glow pf-glow--a" />
      <i className="pf-glow pf-glow--b" />
      <i className="pf-glow pf-glow--c" />
      <div ref={host} className="pf-bg__gl" />
    </div>
  );
}
