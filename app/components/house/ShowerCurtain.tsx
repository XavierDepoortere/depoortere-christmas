"use client";

import { useState, type ReactNode } from "react";
import { playEffect } from "@/lib/sound";
import { useTween } from "./anim";
import { CEIL, U, type Pt3 } from "./Corridor";
import { ROOM, type PointFn, type RoomShape, type SegFn } from "./Room";
import { mixHex } from "./FoldedTowels";

// Rideau de douche de Noël autour de la baignoire du mur du fond (Bathtub.tsx) : tringle en laiton qui
// suit le tour de la baignoire, un peu en dedans du rebord (de la paroi gauche, par le devant arrondi,
// jusqu'à la paroi droite), tenue au plafond par deux tiges ; deux pans rouges qui se rejoignent au milieu
// du devant, bordure de fourrure blanche en bas, galon doré, flocons et sapins blancs, anneaux dorés.
// Fermé au départ ; un toucher ouvre (les pans glissent et se froncent contre le mur, de chaque côté) ou
// referme. Le rideau est fait de bandes verticales (les plis), dessinées des plus lointaines aux plus
// proches, en zigzag d'autant plus marqué qu'il est froncé ; à l'envers, l'imprimé transparaît, plus passé.

const RED_DARK = "#6e0f14";
const RED_LIGHT = "#d0323a";
// envers : l'imprimé transparaît, en plus passé
const LINING_DARK = "#7a3034";
const LINING_LIGHT = "#c9767a";
const STRIPS = 34; // plis par pan

export function ShowerCurtain({
  shape,
  point,
  seg,
  dc,
  a,
  b,
  rimY,
  wallD = ROOM.DEPTH,
  active = true,
}: {
  shape: RoomShape;
  point: PointFn;
  seg: SegFn;
  dc: number; // milieu de la baignoire (d)
  a: number; // demi-longueur de la baignoire (X)
  b: number; // demi-largeur (d)
  rimY: number; // hauteur du rebord : le bas du rideau s'y arrête, juste en dedans
  wallD?: number; // mur du fond
  active?: boolean;
}) {
  const [closed, setClosed] = useState(true);
  // 0 ouvert → 1 fermé, en 0,9 s
  const k = useTween(closed ? 1 : 0, 900);
  const toggle = () => {
    playEffect("rideau", !closed);
    setClosed((c) => !c);
  };

  const RAIL_Y = CEIL + 150; // tringle, au-dessus de la douchette
  const TOP = RAIL_Y + 6;
  const BOT = rimY - 1;
  // tringle : de la paroi gauche (X = −ra) par le devant (superellipse) à la paroi droite
  const ra = a - 30;
  const rb = b - 30 / U;
  const EXP = 3.2;
  const supD = (th: number) => {
    const c = Math.cos(th);
    const s = Math.sin(th);
    return [Math.sign(c) * Math.abs(c) ** (2 / EXP), Math.sign(s) * Math.abs(s) ** (2 / EXP)];
  };
  const path: [number, number][] = [[-ra, wallD - 0.012]];
  for (let i = 0; i <= 40; i++) {
    const [u, v] = supD(Math.PI + (i / 40) * Math.PI);
    path.push([ra * u, dc + rb * v]);
  }
  path.push([ra, wallD - 0.012]);
  // longueurs cumulées (en unités d : X / U)
  const cum = [0];
  for (let i = 1; i < path.length; i++)
    cum.push(cum[i - 1] + Math.hypot((path[i][0] - path[i - 1][0]) / U, path[i][1] - path[i - 1][1]));
  const L = cum[cum.length - 1];
  // point de la tringle à l'abscisse s (0 → L), et normale extérieure (vers la caméra au milieu)
  const at = (s: number) => {
    const t = Math.max(0, Math.min(L, s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < t) i++;
    const f = (t - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    const p = path[i - 1];
    const q = path[i];
    const tx = (q[0] - p[0]) / U;
    const td = q[1] - p[1];
    const l = Math.hypot(tx, td) || 1;
    // parcours de gauche à droite par le devant : l'extérieur est à droite de la marche → (td, −tx)
    return { X: p[0] + (q[0] - p[0]) * f, d: p[1] + (q[1] - p[1]) * f, nX: td / l, nD: -tx / l };
  };

  // longueur occupée par chaque pan : moitié de la tringle fermé, froncé contre le mur ouvert
  const span = (0.07 + (0.505 - 0.07) * k) * L;
  // plus c'est froncé, plus les plis sont profonds (unités X)
  const depth = 5 + 16 * (1 - k);

  type Item = { dist: number; node: ReactNode };
  const items: Item[] = [];
  const touch = active
    ? {
        pointerEvents: "all" as const,
        style: { cursor: "pointer" },
        role: "button",
        "aria-label": closed ? "Ouvrir le rideau de douche" : "Fermer le rideau de douche",
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          toggle();
        },
      }
    : {};

  ([1, -1] as const).forEach((side) => {
    // côté gauche : depuis s = 0 ; côté droit : depuis s = L, à reculons
    const pts = Array.from({ length: STRIPS + 1 }, (_, j) => {
      const s = side > 0 ? (j / STRIPS) * span : L - (j / STRIPS) * span;
      const r = at(s);
      // zigzag des plis (le bord contre le mur et le bord libre restent sur la tringle)
      const w = j === 0 || j === STRIPS ? 0 : (j % 2 ? 1 : -1) * depth;
      return { X: r.X + r.nX * w, d: r.d + (r.nD * w) / U, rX: r.X, rd: r.d };
    });
    for (let j = 0; j < STRIPS; j++) {
      const p = pts[j];
      const q = pts[j + 1];
      // normale de la bande (vers l'extérieur) et sens de vue
      const tX = (q.X - p.X) / U;
      const tD = q.d - p.d;
      const tl = Math.hypot(tX, tD) || 1;
      // le tissu est continu : sa face extérieure est à droite du sens de la tringle (pan droit parcouru à
      // reculons, d'où side) ; dans les plis, une bande sur deux nous montre donc la doublure
      const nX = (tD / tl) * side;
      const nD = (-tX / tl) * side;
      const mX = (p.X + q.X) / 2 / U;
      const mD = (p.d + q.d) / 2;
      const vX = -mX;
      const vD = ROOM.CAM - mD;
      const vl = Math.hypot(vX, vD) || 1;
      const dot = (nX * vX + nD * vD) / vl;
      const outside = dot > 0;
      const lit = Math.min(1, Math.max(0, 0.3 + 0.7 * Math.abs(dot)));
      const fill = outside ? mixHex(RED_DARK, RED_LIGHT, lit) : mixHex(LINING_DARK, LINING_LIGHT, lit);
      // bord du bas légèrement ondulé
      const sag = (i: number) => (i % 2 ? 4 : 0);
      // le haut du tissu est tenu sur la tringle par les anneaux : les plis ne se creusent qu'en dessous
      const at3 = (c: typeof p, y: number): Pt3 => {
        const f = Math.min(1, Math.max(0, (y - TOP) / 110));
        return [c.rX + (c.X - c.rX) * f, y, c.rd + (c.d - c.rd) * f];
      };
      const quad = (y1: number, y2: number): Pt3[] => [
        at3(p, y1),
        at3(q, y1),
        at3(q, y2 + (y2 === BOT ? sag(j + 1) : 0)),
        at3(p, y2 + (y2 === BOT ? sag(j) : 0)),
      ];
      const key = `cu${side}-${j}`;
      const node = (
        <g key={key}>
          {shape(`${key}-f`, quad(TOP, BOT), { fill, stroke: fill, strokeWidth: 0.5, ...touch })}
          {/* creux du pli : fine ombre verticale, surtout visible quand le rideau est froncé */}
          {(() => {
            const l = seg(at3(p, TOP + 12), at3(p, BOT - 2));
            return l && <line {...l} stroke="#3a0608" strokeWidth={1} opacity={0.15 + 0.3 * (1 - k)} />;
          })()}
          {(
            <>
              {/* bordure de fourrure blanche, galon doré au-dessus, liseré blanc en haut */}
              {shape(`${key}-fur`, quad(BOT - 40, BOT), { fill: mixHex("#cfc8c0", "#ffffff", lit * (outside ? 1 : 0.6)) })}
              {shape(`${key}-gl`, quad(BOT - 50, BOT - 44), { fill: mixHex("#9a6c1c", "#f2cf72", lit) })}
              {shape(`${key}-hd`, quad(TOP, TOP + 12), { fill: mixHex("#cfc8c0", "#ffffff", lit) })}
              {/* motifs : flocons et sapins en quinconce, sur une bande sur deux, s'effacent quand c'est froncé */}
              {j % 2 === 0 &&
                [0, 1, 2, 3].map((row) => {
                  const y = TOP + 70 + row * ((BOT - 70 - TOP - 70) / 3);
                  const mid: Pt3 = [(p.X + q.X) / 2, y + ((j / 2) % 2 ? 40 : 0), (p.d + q.d) / 2];
                  const m = point(mid);
                  if (!m || y + 40 > BOT - 60 || k <= 0.4) return null;
                  const tree = (row + j / 2) % 2 === 0;
                  return (
                    <g key={row} transform={`translate(${m.x} ${m.y}) scale(${m.s})`} opacity={((k - 0.4) / 0.6) * (0.55 + 0.45 * lit) * (outside ? 1 : 0.4)}>
                      {tree ? <TreeMotif /> : <SnowflakeMotif />}
                    </g>
                  );
                })}
            </>
          )}
        </g>
      );
      items.push({ dist: vl, node });
      // anneau doré sur la tringle, un pli sur deux
      if (j % 2 === 0) {
        const r = point([p.rX, RAIL_Y, p.rd]);
        if (r)
          items.push({
            dist: vl - 0.001,
            node: <ellipse key={`ring${side}-${j}`} cx={r.x} cy={r.y + 3 * r.s} rx={5 * r.s} ry={6.5 * r.s} fill="none" stroke="#d9a940" strokeWidth={Math.max(0.8, 2.2 * r.s)} />,
          });
      }
    }
  });

  // tringle : par segments, triés avec le tissu (les bouts du fond passent derrière le devant)
  for (let i = 0; i < path.length - 1; i++) {
    const A: Pt3 = [path[i][0], RAIL_Y, path[i][1]];
    const B: Pt3 = [path[i + 1][0], RAIL_Y, path[i + 1][1]];
    const l = seg(A, B);
    const m = point(A);
    if (!l || !m) continue;
    const dist = Math.hypot((A[0] + B[0]) / 2 / U, ROOM.CAM - (A[2] + B[2]) / 2) + 0.0005;
    const w = Math.max(1.5, 7 * m.s);
    items.push({
      dist,
      node: (
        <g key={`rail${i}`}>
          <line {...l} stroke="#8a5e14" strokeWidth={w + 1.5} strokeLinecap="round" />
          <line {...l} stroke="#e0b450" strokeWidth={w} strokeLinecap="round" />
          <line x1={l.x1} y1={l.y1 - w * 0.25} x2={l.x2} y2={l.y2 - w * 0.25} stroke="#fff3c2" strokeWidth={w * 0.3} strokeLinecap="round" opacity={0.7} />
        </g>
      ),
    });
  }
  items.sort((p, q) => q.dist - p.dist);

  // tiges au plafond, aux deux coins de devant, et pattes de fixation au mur
  const rods = [Math.PI * 1.25, Math.PI * 1.75].map((th) => {
    const [u, v] = supD(th);
    return [ra * u, dc + rb * v] as [number, number];
  });

  return (
    <g pointerEvents="none">
      {[-1, 1].map((s) => {
        const l = seg([s * ra, RAIL_Y, wallD - 0.012], [s * ra, RAIL_Y, wallD]);
        return l && <line key={`fix${s}`} {...l} stroke="#c9952f" strokeWidth={6} strokeLinecap="round" />;
      })}
      {items.map((it) => it.node)}
      {rods.map(([X, d], i) => {
        const l = seg([X, CEIL, d], [X, RAIL_Y, d]);
        const top = point([X, CEIL + 0.5, d]);
        return (
          <g key={`rod${i}`}>
            {l && <line {...l} stroke="#8a5e14" strokeWidth={4} strokeLinecap="round" />}
            {l && <line {...l} stroke="#e0b450" strokeWidth={2.4} strokeLinecap="round" />}
            {top && <ellipse cx={top.x} cy={top.y} rx={9 * top.s} ry={3 * top.s} fill="#c9952f" />}
          </g>
        );
      })}
    </g>
  );
}

// motifs du tissu, dessinés de face (unités locales ≈ unités X)
function SnowflakeMotif() {
  return (
    <g stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none">
      {[0, 60, 120].map((r) => (
        <g key={r} transform={`rotate(${r})`}>
          <path d="M0 -13 L0 13" />
          <path d="M-4 -10 L0 -6 L4 -10 M-4 10 L0 6 L4 10" />
        </g>
      ))}
    </g>
  );
}

function TreeMotif() {
  return (
    <g>
      <path d="M0 -16 L9 -3 L5 -3 L12 8 L-12 8 L-5 -3 L-9 -3 Z" fill="#fff" />
      <rect x="-2.5" y="8" width="5" height="5" fill="#fff" />
      <path d="M0 -21 L1.4 -18 L4.5 -18 L2 -16 L3 -13 L0 -15 L-3 -13 L-2 -16 L-4.5 -18 L-1.4 -18 Z" fill="#f2cf72" />
    </g>
  );
}
