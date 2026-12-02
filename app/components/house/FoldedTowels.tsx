import type { ReactNode } from "react";
import { U, type Pt3 } from "./Corridor";
import { ROOM, type RoomShape, type Tints } from "./Room";

// Pile de serviettes pliées (module partagé : meuble-lavabo, puis tout meuble à étagères), dans une pièce en
// perspective (Room.tsx). On voit la pile de face : le côté plié de chaque serviette (X = x, le plus proche
// de nous), le dessus de la dernière et les flancs. Pour que ça se lise comme du tissu épais et pas comme
// des livres : façade aux coins arrondis, reflet sur le haut du pli (le bourrelet), pli sombre en bas, deux
// liteaux tissés près de chaque bout, plis un peu décalés comme une pile faite à la main, et sur le dessus
// le bord replié de la serviette.

// à mettre dans les <defs> de la pièce : bombé du pli, grain du tissu éponge
export const TOWEL_DEFS = (
  <>
    <linearGradient id="ft-roll" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
      <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
      <stop offset="0.7" stopColor="#000" stopOpacity="0" />
      <stop offset="1" stopColor="#000" stopOpacity="0.32" />
    </linearGradient>
    <pattern id="ft-terry" width="3" height="3" patternUnits="userSpaceOnUse">
      <circle cx="0.8" cy="0.8" r="0.6" fill="#000" opacity="0.08" />
      <circle cx="2.3" cy="2.2" r="0.55" fill="#fff" opacity="0.14" />
    </pattern>
    {/* plis verticaux d'une serviette suspendue : creux sombres et bosses claires */}
    <linearGradient id="ft-drape" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#000" stopOpacity="0.22" />
      <stop offset="0.16" stopColor="#fff" stopOpacity="0.16" />
      <stop offset="0.34" stopColor="#000" stopOpacity="0.12" />
      <stop offset="0.52" stopColor="#fff" stopOpacity="0.2" />
      <stop offset="0.72" stopColor="#000" stopOpacity="0.14" />
      <stop offset="0.88" stopColor="#fff" stopOpacity="0.1" />
      <stop offset="1" stopColor="#000" stopOpacity="0.24" />
    </linearGradient>
    <linearGradient id="ft-ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f7d98a" />
      <stop offset="0.45" stopColor="#c9952f" />
      <stop offset="0.7" stopColor="#ffe9a8" />
      <stop offset="1" stopColor="#9a6c1c" />
    </linearGradient>
    <filter id="ft-shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="3" />
    </filter>
  </>
);

export type Fold = { color: string; band?: string; h: number };

// serviettes crème à liteaux rouges, bleu canard, crème à liteaux bleus, rouge : celles de l'anneau
export const TOWEL_FOLDS: Fold[] = [
  { color: "#f2ece0", band: "#c24a4a", h: 24 },
  { color: "#3f9fa6", h: 22 },
  { color: "#f2ece0", band: "#2f7fd2", h: 24 },
  { color: "#c24a4a", band: "#f2ece0", h: 21 },
];

// mélange de deux couleurs « #rrggbb » (t = 0 : a, 1 : b)
export function mixHex(a: string, b: string, t: number) {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const A = p(a);
  const B = p(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

type Box = (key: string, x1: number, x2: number, y1: number, y2: number, e1: number, e2: number, c: Tints) => ReactNode;

// rectangle aux coins arrondis dans le plan X = x : de d1 à d2, de y1 à y2, rayon r (unités Y)
function roundedOnX(x: number, d1: number, d2: number, y1: number, y2: number, r: number): Pt3[] {
  const rd = r / U;
  // centres des coins, dans l'ordre du tour ; angle a : (−r, 0) en 0, (0, +rd) en π/2, (+r, 0) en π…
  const corners: [number, number][] = [
    [y1 + r, d2 - rd], // haut, côté d2
    [y2 - r, d2 - rd], // bas, côté d2
    [y2 - r, d1 + rd], // bas, côté d1
    [y1 + r, d1 + rd], // haut, côté d1
  ];
  const pts: Pt3[] = [];
  corners.forEach(([cy, cd], k) => {
    for (let i = 0; i <= 4; i++) {
      const a = (k + i / 4) * (Math.PI / 2);
      pts.push([x, cy - r * Math.cos(a), cd + rd * Math.sin(a)]);
    }
  });
  return pts;
}

export function foldedTowels({
  box,
  shape,
  key,
  x,
  yBase,
  dA,
  dB,
  folds = TOWEL_FOLDS,
  depth = 100,
}: {
  box: Box;
  shape: RoomShape;
  key: string;
  x: number; // côté plié de la pile (le plus proche de la caméra)
  yBase: number; // y du dessous de la pile (sur l'étagère)
  dA: number;
  dB: number;
  folds?: Fold[];
  depth?: number; // profondeur en X
}): ReactNode {
  const out: ReactNode[] = [];
  let y = yBase;
  folds.forEach((f, i) => {
    const y1 = y - f.h;
    // décalages d'une pile faite à la main : en largeur (d) et en profondeur (X)
    const off = [0, 0.008, -0.006, 0.005, -0.004][i % 5];
    const dx = [0, 3, -2, 4, -1][i % 5];
    const d1 = dA + off;
    const d2 = dB + off;
    const fx = x + dx;
    const dark = mixHex(f.color, "#1b2a2a", 0.4);
    const mid = mixHex(f.color, "#1b2a2a", 0.16);
    const light = mixHex(f.color, "#ffffff", 0.22);
    // côté de la pile tourné vers nous (flanc en d fixe), s'il y en a un
    const dSide = ROOM.CAM > d2 ? d2 : ROOM.CAM < d1 ? d1 : null;
    const sideQuad = (ya: number, yb: number, xa = fx, xz = fx + depth): Pt3[] => [
      [xa, ya, dSide!],
      [xz, ya, dSide!],
      [xz, yb, dSide!],
      [xa, yb, dSide!],
    ];
    // le corps du pli (dessus et flanc), grain du tissu éponge par-dessus
    out.push(box(`${key}-p${i}`, fx, fx + depth, y1 + 1, y, d1, d2, { front: mid, top: light, side: mid }));
    out.push(
      shape(
        `${key}-tt${i}`,
        [
          [fx, y1 + 1, d1],
          [fx + depth, y1 + 1, d1],
          [fx + depth, y1 + 1, d2],
          [fx, y1 + 1, d2],
        ],
        { fill: "url(#ft-terry)" },
      ),
    );
    if (dSide !== null) {
      // sur le flanc : les épaisseurs de la serviette pliée en trois, et le liteau qui court le long
      [0.36, 0.68].forEach((t, j) =>
        out.push(shape(`${key}-l${i}-${j}`, sideQuad(y1 + f.h * t - 0.6, y1 + f.h * t + 0.6), { fill: dark, opacity: 0.55 })),
      );
      if (f.band) out.push(shape(`${key}-b${i}`, sideQuad(y1 + f.h * 0.44, y1 + f.h * 0.6, fx + 4, fx + depth), { fill: f.band, opacity: 0.8 }));
      out.push(shape(`${key}-st${i}`, sideQuad(y1 + 1, y), { fill: "url(#ft-terry)" }));
    }
    // façade : le côté plié, bombé (dégradé clair en haut, sombre dans le creux du bas), grain éponge
    const face = roundedOnX(fx - 1.5, d1 - 0.002, d2 + 0.002, y1, y, f.h * 0.28);
    out.push(shape(`${key}-f${i}`, face, { fill: f.color }));
    out.push(shape(`${key}-r${i}`, face, { fill: "url(#ft-roll)" }));
    out.push(shape(`${key}-x${i}`, face, { fill: "url(#ft-terry)" }));
    // sur le dessus de la pile : le bord replié de la dernière serviette
    if (i === folds.length - 1) {
      const xe = fx + depth * 0.58;
      out.push(
        shape(
          `${key}-e`,
          [
            [xe, y1 + 0.8, d1 + 0.004],
            [xe, y1 + 0.8, d2 - 0.004],
            [xe + 3, y1 + 0.8, d2 - 0.004],
            [xe + 3, y1 + 0.8, d1 + 0.004],
          ],
          { fill: dark, opacity: 0.4 },
        ),
      );
    }
    y = y1;
  });
  return <g key={key}>{out}</g>;
}

// hauteur totale d'une pile
export const stackHeight = (folds: Fold[] = TOWEL_FOLDS) => folds.reduce((s, f) => s + f.h, 0);

// Serviette suspendue à un anneau mural en laiton, dessinée de face (sprite) : rosace et tige au mur,
// anneau dont le bas disparaît derrière le tissu froncé, serviette qui s'évase en tombant, plis verticaux,
// envers visible sur les bords, liteaux qui suivent le bas arrondi, ourlet, grain éponge, ombre au mur.
// Origine : centre de l'anneau. bands : couleurs des liteaux (le 1er en double).
const DRAPE_FRONT =
  "M-15 16 C-22 42 -32 92 -35 158 Q-26 163 -17 160 Q-8 165 0 162 Q9 166 18 161 Q27 164 35 158 C32 92 22 42 15 16 Q0 22 -15 16 Z";
const DRAPE_BACK = "M-18 14 C-28 44 -39 96 -40 152 Q0 158 40 152 C39 96 28 44 18 14 Z";
// bande qui suit le bas arrondi de la serviette, de y à y + h (demi-largeur à cette hauteur ≈ w)
const hemBand = (y: number, h: number, w: number) =>
  `M${-w} ${y} Q-17 ${y + 3} 0 ${y + 2} Q17 ${y + 3} ${w} ${y} L${w + 0.4} ${y + h} Q17 ${y + h + 3} 0 ${y + h + 2} Q-17 ${y + h + 3} ${-w - 0.4} ${y + h} Z`;

export function HangingTowel({ color = "#f2ece0", bands }: { color?: string; bands: [string, string] }) {
  const back = mixHex(color, "#1b2a2a", 0.22);
  const crease = mixHex(color, "#1b2a2a", 0.45);
  return (
    <g>
      {/* ombre portée sur le mur */}
      <path d={DRAPE_BACK} transform="translate(5 6)" fill="#000" opacity="0.16" filter="url(#ft-shadow)" />
      {/* rosace et tige au mur, anneau (arrière) */}
      <circle cx="0" cy="-30" r="8.5" fill="url(#ft-ring)" stroke="#9a6c1c" strokeWidth="1" />
      <circle cx="0" cy="-30" r="3" fill="#9a6c1c" opacity="0.5" />
      <rect x="-2.5" y="-30" width="5" height="10" fill="url(#ft-ring)" />
      <circle cx="0" cy="0" r="21" fill="none" stroke="url(#ft-ring)" strokeWidth="4.5" />
      <path d="M-14 -15 A21 21 0 0 1 8 -19.5" fill="none" stroke="#fff6d4" strokeWidth="1.2" opacity="0.7" />
      {/* envers (sur les bords), endroit, plis, grain */}
      <path d={DRAPE_BACK} fill={back} />
      <path d={DRAPE_FRONT} fill={color} />
      {/* liteaux */}
      <path d={hemBand(118, 3, 33.2)} fill={bands[1]} />
      <path d={hemBand(124, 9, 33.6)} fill={bands[0]} />
      <path d={hemBand(137, 3, 34.2)} fill={bands[0]} />
      <path d={DRAPE_FRONT} fill="url(#ft-drape)" />
      <path d={DRAPE_FRONT} fill="url(#ft-terry)" />
      {/* ourlet du bas */}
      <path d="M-34 154 Q-26 159 -17 156 Q-8 161 0 158 Q9 162 18 157 Q27 160 34 154" fill="none" stroke={crease} strokeWidth="1.2" opacity="0.6" />
      {/* tissu froncé dans l'anneau : il cache le bas de l'anneau */}
      <path d="M-19 17 Q-13 7 0 9 Q13 7 19 17 Q9 25 0 23 Q-9 25 -19 17 Z" fill={color} />
      <path d="M-19 17 Q-13 7 0 9 Q13 7 19 17 Q9 25 0 23 Q-9 25 -19 17 Z" fill="url(#ft-terry)" />
      <path d="M-10 13 Q-8 19 -9 23 M0 11 Q1 17 0 23 M10 13 Q8 19 9 23" fill="none" stroke={crease} strokeWidth="1" opacity="0.5" />
    </g>
  );
}
