// Contours de base (listes de points) pour les assets partagés : les mêmes points se dessinent à plat
// (<polygon>) ou se projettent sur un mur en perspective (Corridor.tsx).

export type Pt = [number, number];

export const toPoints = (pts: Pt[]) => pts.map(([x, y]) => `${x},${y}`).join(" ");

// rectangle à coins arrondis, en contour (seg points par quart de cercle)
export function roundedRect(x: number, y: number, w: number, h: number, r: number, seg = 4): Pt[] {
  r = Math.min(r, w / 2, h / 2);
  const corners: [number, number, number][] = [
    [x + w - r, y + r, -Math.PI / 2],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ];
  const pts: Pt[] = [];
  for (const [cx, cy, a0] of corners)
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  return pts;
}

export function circlePts(cx: number, cy: number, r: number, n = 20): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

// rotation de `deg` degrés autour de (cx, cy) (sens des aiguilles d'une montre à l'écran, y vers le bas)
export function rotatePt([x, y]: Pt, cx: number, cy: number, deg: number): Pt {
  const a = (deg * Math.PI) / 180;
  return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
}
