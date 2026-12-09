/** Shared orb layout (3D units; the scene shows -2.2..2.2 on both axes). Used by the 3D scene and the CSS poster. */
export const VIEW = 2.2;
const SPOTS = [
  { x: -1.05, y: 0.85, r: 0.78 },
  { x: 1.0, y: 1.0, r: 0.66 },
  { x: -0.9, y: -0.95, r: 0.7 },
  { x: 1.05, y: -0.75, r: 0.9 },
];
export type Orb = { percent: number; color: string; x: number; y: number; r: number };
export function layoutOrbs(tiers: { percent: number; color: string }[]): Orb[] {
  return tiers.slice(0, SPOTS.length).map((t, i) => ({ ...t, ...SPOTS[i] }));
}
