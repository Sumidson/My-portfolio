/**
 * World layout + camera keyframes for the immersive journey.
 *
 * The world is one connected structure — "the Stack": six stacked plates
 * (one per skill category) pierced by a tall mast. Experience nodes ride the
 * mast, the project gallery orbits above the plates, and a beacon crowns the
 * top. Scrolling is a single continuous camera orbit up that structure.
 *
 * Camera poses are authored in cylindrical coordinates around the mast so the
 * camera *orbits* between stations instead of cutting through the structure.
 */

export const PLATE_SIZE = 9;
export const PLATE_THICK = 0.22;
export const PLATE_GAP = 2.6;
export const PLATE_COUNT = 6;
export const plateY = (i: number) => i * PLATE_GAP;

export const MAST_H = 40;
export const EXP_Y = [17, 20, 23, 26];
export const PROJ_Y = 31;
export const PROJ_R = 9.5;
export const PANEL_W = 8;
export const PANEL_H = 4.7;
export const BEACON_Y = 38;

/** Angles (deg) at which the three project panels sit around the mast. */
export const PANEL_ANGLES = [160, 280, 40];

const rad = (d: number) => (d * Math.PI) / 180;

export interface Pose {
  /** orbit angle in degrees, 0 = +Z, increasing toward +X */
  a: number;
  /** orbit radius */
  r: number;
  /** camera height */
  y: number;
  /** look-at target */
  lx: number;
  ly: number;
  lz: number;
  /** screen-space shift of the whole image (fraction of viewport) */
  sx: number;
  sy: number;
  /** extra upward shift applied only on portrait/mobile screens */
  my: number;
}

const P = (
  a: number,
  r: number,
  y: number,
  l: [number, number, number],
  sx = 0.17,
  sy = 0,
  my = 0,
): Pose => ({ a, r, y, lx: l[0], ly: l[1], lz: l[2], sx, sy, my });

export const panelPos = (i: number): [number, number, number] => {
  const a = rad(PANEL_ANGLES[i]);
  return [Math.sin(a) * PROJ_R, PROJ_Y, Math.cos(a) * PROJ_R];
};

const projPose = (i: number, baseA: number): Pose => {
  const [x, y, z] = panelPos(i);
  return P(baseA, 28, PROJ_Y + 1.8, [x, y, z], 0.2, 0, 0.1);
};

/** Pose keyed by the `data-kf` attribute on each station element in the DOM. */
export const POSES: Record<string, Pose> = {
  hero: P(30, 31, 4.5, [0, 9, 0], 0.2),
  about: P(75, 29, 10.5, [0, 9.5, 0], 0.22),
  services: P(120, 26, 14, [0, 12, 0], 0.22),

  ...Object.fromEntries(
    Array.from({ length: PLATE_COUNT }, (_, i) => [
      `skill-${i}`,
      P(160 + i * 52, 15.5, plateY(i) + 6.4, [0, plateY(i) + 0.2, 0], 0.17),
    ]),
  ),

  ...Object.fromEntries(
    EXP_Y.map((y, i) => [`exp-${i}`, P(430 + i * 25, 13.5, y + 1.4, [0, y, 0], 0.17)]),
  ),

  // camera angle = panel angle + whole turns, so the orbit keeps one direction
  "proj-0": projPose(0, PANEL_ANGLES[0] + 360),
  "proj-1": projPose(1, PANEL_ANGLES[1] + 360),
  "proj-2": projPose(2, PANEL_ANGLES[2] + 720),

  "contact-a": P(800, 36, 31, [0, 30, 0], 0.0, 0.03),
  "contact-b": P(830, 40, 33, [0, 32, 0], -0.045, 0.0),
};

/** Pose used while a project is open in the explore drawer. */
export const focusPose = (i: number): Pose => {
  const [x, y, z] = panelPos(i);
  const base = POSES[`proj-${i}`];
  return { ...base, r: 23, y: PROJ_Y + 0.8, lx: x, ly: y, lz: z, sx: 0.22 };
};

export const sceneOf = (key: string): "hero" | "about" | "skill" | "exp" | "proj" | "contact" => {
  if (key.startsWith("skill")) return "skill";
  if (key.startsWith("exp")) return "exp";
  if (key.startsWith("proj")) return "proj";
  if (key.startsWith("contact")) return "contact";
  if (key === "hero") return "hero";
  return "about"; // about + services
};

export const indexOfKey = (key: string) => {
  const m = key.match(/-(\d+)$/);
  return m ? parseInt(m[1], 10) : 0;
};
