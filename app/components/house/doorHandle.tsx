import { useEffect, useRef, useState, type ReactNode } from "react";
import { playEffect } from "@/lib/sound";
import { SCREW_COLORS, screwParts } from "./screw";
import { circlePts, rotatePt, roundedRect, toPoints, type Pt } from "./shapes";

// Poignée de porte en laiton (plaque + bec-de-cane), commune à toutes les portes de la maison.
// Un seul dessin, en contours (listes de points) dans le repère de la porte du salon (WallDoor : haut du
// cadre à y = 250, sol à 600, largeur 170) :
// - DoorHandle : à plat (portes du salon) ;
// - CorridorDoor (Corridor.tsx) projette les mêmes contours (doorHandleParts) sur le mur du couloir.
// Même principe que la plaque gravée (brassPlate.tsx).

// axe de la poignée : 30 du bord droit du cadre (chambranle 14 + 16), à 432 de haut
export const HANDLE = { fromRight: 30, y: 432 };

// stroke / strokeWidth : bord (la largeur, en unités du dessin, est mise à l'échelle par qui projette)
export type HandleShape = { pts: Pt[]; fill: string; opacity?: number; stroke?: string; strokeWidth?: number };
export type HandleLine = { pts: Pt[]; stroke: string; width: number; opacity?: number };

// verrou des W.C. sur la plaque, à la place du trou de serrure (keyholePath du salon, vers hy + 20) :
// le petit rond à tête carrée des cadres dorés (screw.tsx) ; tête droite = occupé, tournée = libre
export type LockIndicator = "occupe" | "libre";
export const LOCK = { dy: 20, r: 3.4 };

// plaque (fixe) puis bec-de-cane (mobile : moyeu, levier, reflet), centrés sur l'axe (hx, hy).
// angle : rotation du bec-de-cane en degrés (négatif = abaissé, comme la rotation CSS du salon).
export function doorHandleParts(
  hx: number,
  hy: number,
  { angle = 0, indicator }: { angle?: number; indicator?: LockIndicator } = {},
) {
  const plate: HandleShape[] = [
    { pts: roundedRect(hx - 5, hy - 12, 10, 44, 4), fill: "#a8792a" },
    { pts: roundedRect(hx - 3.5, hy - 10.5, 2, 41, 1), fill: "#e0b04a", opacity: 0.6 },
  ];
  if (indicator) {
    const s = screwParts(hx, hy + LOCK.dy, LOCK.r, indicator === "libre");
    plate.push(
      { pts: s.head, fill: SCREW_COLORS.head, stroke: SCREW_COLORS.rim, strokeWidth: s.rim },
      { pts: s.slot, fill: SCREW_COLORS.slot },
    );
  }
  const rot = (p: Pt) => rotatePt(p, hx, hy, angle);
  const lever: HandleShape[] = [
    { pts: circlePts(hx, hy, 4.5), fill: "#e0b04a" },
    { pts: roundedRect(hx - 26, hy - 2.8, 27, 5.6, 2.8).map(rot), fill: "#e0b04a" },
  ];
  const leverHi: HandleLine = {
    pts: [rot([hx - 24, hy - 1.5]), rot([hx - 2, hy - 1.5])],
    stroke: "#fff3c2",
    width: 1,
    opacity: 0.7,
  };
  return { plate, lever, leverHi };
}

// Poignée qu'on secoue sur une porte fermée (même mouvement que l'animation CSS hi-door-lever du salon) :
// angle du bec-de-cane selon le temps écoulé (ms) depuis le toucher.
export const LEVER_RATTLE_MS = 600;
const RATTLE_KEYS: Pt[] = [[0, 0], [0.15, -28], [0.23, -24], [0.5, -28], [0.58, -25], [1, 0]];
export function leverRattleAngle(ms: number) {
  const p = ms / LEVER_RATTLE_MS;
  if (p <= 0 || p >= 1) return 0;
  const i = RATTLE_KEYS.findIndex(([q]) => q >= p);
  const [q0, a0] = RATTLE_KEYS[i - 1];
  const [q1, a1] = RATTLE_KEYS[i];
  return a0 + ((a1 - a0) * (p - q0)) / (q1 - q0);
}

// Porte qu'on ouvre : le bec-de-cane s'abaisse (en 0,14 s) et reste abaissé ; on passe de l'autre côté
// au bout de DOOR_OPEN_MS, une fois le déclic et le pêne entendus.
export const DOOR_OPEN_MS = 450;
const LEVER_DOWN = -30;
export function leverOpenAngle(ms: number) {
  const p = Math.min(1, Math.max(0, ms / 140));
  return LEVER_DOWN * (1 - (1 - p) ** 2);
}

// Ouvrir une porte (toutes les portes de la maison) : son « porte-ouvre », poignée abaissée, puis `then`.
// Renvoie [angle du bec-de-cane, ouvrir(then)].
export function useDoorOpening() {
  const [t, start] = useBlip(DOOR_OPEN_MS + 150);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const open = (then: () => void) => {
    if (t != null) return;
    playEffect("porte-ouvre");
    start();
    timer.current = setTimeout(then, DOOR_OPEN_MS);
  };
  return [t == null ? 0 : leverOpenAngle(t), open] as const;
}

// Horloge d'un petit événement (secousse de poignée, bulle…) : start() la relance ; elle donne le temps
// écoulé en ms tant qu'il reste < ms, null sinon. Pour les dessins projetés (pas d'animation CSS possible).
export function useBlip(ms: number) {
  const [t, setT] = useState<number | null>(null);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const start = () => {
    cancelAnimationFrame(raf.current);
    const t0 = performance.now();
    const step = (now: number) => {
      const e = now - t0;
      setT(e < ms ? e : null);
      if (e < ms) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  return [t, start] as const;
}

const Shape = ({ s }: { s: HandleShape }) => (
  <polygon points={toPoints(s.pts)} fill={s.fill} opacity={s.opacity} stroke={s.stroke} strokeWidth={s.strokeWidth} />
);

// Poignée à plat. overPlate : ce qui se pose sur la plaque, sous le levier (serrure, clé…).
// leverClassName : pour animer le bec-de-cane en CSS (il pivote autour de l'axe) ; angle : sa rotation
// (useDoorOpening).
export function DoorHandle({
  hx,
  hy,
  indicator,
  angle = 0,
  overPlate,
  leverClassName,
}: {
  hx: number;
  hy: number;
  indicator?: LockIndicator;
  angle?: number;
  overPlate?: ReactNode;
  leverClassName?: string;
}) {
  const { plate, lever, leverHi } = doorHandleParts(hx, hy, { indicator, angle });
  return (
    <>
      {plate.map((s, i) => (
        <Shape key={i} s={s} />
      ))}
      {overPlate}
      <g className={leverClassName} style={{ transformOrigin: `${hx}px ${hy}px` }}>
        {lever.map((s, i) => (
          <Shape key={i} s={s} />
        ))}
        <polyline points={toPoints(leverHi.pts)} stroke={leverHi.stroke} strokeWidth={leverHi.width} opacity={leverHi.opacity} fill="none" />
      </g>
    </>
  );
}
