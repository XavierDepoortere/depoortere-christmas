import type { SVGProps } from "react";
import { circlePts, rotatePt, toPoints, type Pt } from "./shapes";

// Petit rond en laiton à tête carrée : coins des cadres dorés (GoldFrame, tableau du chalet, tableaux du
// couloir) et verrou des W.C. sous la poignée de porte. turned : la tête carrée a tourné d'un huitième
// de tour (verrou du tableau ouvert, W.C. libres).
// - Screw : à plat ;
// - screwParts : les contours, que le couloir projette sur ses murs.

export const SCREW_COLORS = { head: "#f0cf72", rim: "#8a5e1c", slot: "#4a3210" };

// r = rayon de la tête ; bord de 0,28 r ; tête carrée de demi-côté 0,35 r
export function screwParts(cx: number, cy: number, r: number, turned = false) {
  const h = r * 0.35;
  const slot: Pt[] = (
    [
      [cx - h, cy - h],
      [cx + h, cy - h],
      [cx + h, cy + h],
      [cx - h, cy + h],
    ] as Pt[]
  ).map((p) => rotatePt(p, cx, cy, turned ? 45 : 0));
  return { head: circlePts(cx, cy, r, 16), rim: r * 0.28, slot };
}

export function Screw({ cx, cy, r, turned = false, ...props }: { cx: number; cy: number; r: number; turned?: boolean } & SVGProps<SVGGElement>) {
  const { slot, rim } = screwParts(cx, cy, r, turned);
  return (
    <g {...props}>
      <circle cx={cx} cy={cy} r={r} fill={SCREW_COLORS.head} stroke={SCREW_COLORS.rim} strokeWidth={rim} />
      <polygon points={toPoints(slot)} fill={SCREW_COLORS.slot} />
    </g>
  );
}
