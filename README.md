This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## How this portfolio works

The home page is one scroll-driven 3D journey (Three.js + GSAP ScrollTrigger) — a night city of data
with "the Stack" tower at its centre. Native scrolling only; no scroll-jacking.

- `app/page.tsx` — the six scenes, in order.
- `app/components/Journey.tsx` — canvas, scroll → camera wiring, boot sequence, 3D on/off + fallback.
- `app/lib/scene/` — the 3D world: `world.ts` (scene + camera + interaction), `city.ts` (skyline, packets,
  sky), `materials.ts` (GLSL), `keyframes.ts` (camera pose per station), `geometry.ts`.
- `app/data/portfolio.ts` + `app/data/projects.ts` + `app/data/services.ts` — **all content lives here**.
- A section becomes a camera stop by carrying `data-kf="<key>"` where `<key>` exists in `keyframes.ts`.

Dev: `npm run dev`. The "3D environment" toggle (bottom-right) switches to a light 2D layout; it is also
used automatically when WebGL is unavailable.

