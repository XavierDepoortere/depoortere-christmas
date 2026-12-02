import type { ReactNode } from "react";
import { U, type Pt3 } from "./Corridor";
import type { PointFn, RoomShape, SegFn } from "./Room";
import { mixHex } from "./FoldedTowels";

// Barre porte-serviette en laiton fixée à un mur de côté (X = wallX), serviette pliée par-dessus, en vraie
// perspective (rien n'est dessiné de face : ça suit le mur quand on tourne). La barre court le long du
// mur (en d), à `off` unités du mur, sur deux pattes à rosace ; la serviette passe par-dessus : le pan
// arrière (contre le mur) descend plus bas que le pan avant, plis verticaux, liteaux tissés près du bas,
// ourlet légèrement ondulé, grain éponge (ft-terry de TOWEL_DEFS), ombre portée au mur (ft-shadow).

export function TowelBar({
  shape,
  seg,
  point,
  wallX,
  dc,
  y,
  len = 0.3,
  color,
  band,
}: {
  shape: RoomShape;
  seg: SegFn;
  point: PointFn;
  wallX: number; // mur (X), la barre en ressort vers le milieu de la pièce
  dc: number; // milieu de la barre (d)
  y: number; // hauteur de la barre
  len?: number; // longueur de la barre (d)
  color: string;
  band: string;
}) {
  const s = Math.sign(wallX); // le milieu de la pièce est vers −s
  const xAt = (off: number) => wallX - s * off;
  const d1 = dc - len / 2;
  const d2 = dc + len / 2;
  // la serviette, un peu moins large que la barre
  const t1 = d1 + 0.035;
  const t2 = d2 - 0.035;
  const FRONT = 125; // pan avant
  const BACK = 165; // pan arrière
  const dark = mixHex(color, "#1b2020", 0.3);
  const onX = (x: number, a: number, b: number, ya: number, yb: number): Pt3[] => [
    [x, ya, a],
    [x, ya, b],
    [x, yb, b],
    [x, yb, a],
  ];
  // pan : bandes verticales (plis), bas ondulé, liteaux, grain
  const panel = (key: string, x: number, len: number, shade: number): ReactNode[] => {
    const out: ReactNode[] = [];
    const n = 8;
    const wave = (i: number) => (i % 2 ? 3 : -1);
    for (let i = 0; i < n; i++) {
      const a = t1 + ((t2 - t1) * i) / n;
      const b = t1 + ((t2 - t1) * (i + 1)) / n;
      // plis : creux et bosses alternés
      const k = 0.5 + 0.5 * Math.sin((i + 0.5) * 1.9);
      const c = mixHex(dark, color, Math.min(1, shade * (0.7 + 0.3 * k)));
      const strip: Pt3[] = [
        [x, y, a],
        [x, y, b],
        [x, y + len + wave(i + 1), b],
        [x, y + len + wave(i), a],
      ];
      out.push(shape(`${key}-s${i}`, strip, { fill: c, stroke: c, strokeWidth: 0.4 }));
    }
    // liteaux : une large bande et une fine, près du bas
    out.push(shape(`${key}-b1`, onX(x - s * 0.2, t1, t2, y + len - 34, y + len - 24), { fill: band, opacity: 0.9 }));
    out.push(shape(`${key}-b2`, onX(x - s * 0.2, t1, t2, y + len - 19, y + len - 15), { fill: band, opacity: 0.9 }));
    out.push(shape(`${key}-tx`, onX(x - s * 0.3, t1, t2, y, y + len), { fill: "url(#ft-terry)" }));
    return out;
  };
  const tube = (key: string, a: Pt3, b: Pt3, w: number) => {
    const l = seg(a, b);
    const k = point(a);
    if (!l || !k) return null;
    const sw = Math.max(1.4, w * k.s);
    return (
      <g key={key}>
        <line {...l} stroke="#8a5e14" strokeWidth={sw + 1.2} strokeLinecap="round" />
        <line {...l} stroke="#e0b450" strokeWidth={sw} strokeLinecap="round" />
        <line x1={l.x1} y1={l.y1 - sw * 0.25} x2={l.x2} y2={l.y2 - sw * 0.25} stroke="#fff3c2" strokeWidth={sw * 0.3} strokeLinecap="round" opacity={0.7} />
      </g>
    );
  };
  const BAR_OFF = 22;
  return (
    <g pointerEvents="none">
      {/* ombre de la serviette au mur */}
      {shape("tbShadow", onX(xAt(0.5), t1 + 0.012, t2 + 0.012, y + 8, y + BACK + 10), {
        fill: "#000",
        opacity: 0.16,
        filter: "url(#ft-shadow)",
      })}
      {/* pattes à rosace */}
      {[d1, d2].map((d, i) => (
        <g key={`leg${i}`}>
          {shape(
            `ros${i}`,
            Array.from({ length: 12 }, (_, k): Pt3 => {
              const a = (k / 12) * Math.PI * 2;
              return [xAt(0.3), y + 9 * Math.sin(a), d + (9 * Math.cos(a)) / U];
            }),
            { fill: "#c9952f", stroke: "#8a5e14", strokeWidth: 0.6 },
          )}
          {tube(`arm${i}`, [xAt(0), y, d], [xAt(BAR_OFF), y, d], 5)}
        </g>
      ))}
      {/* pan arrière, barre, puis pan avant qui l'enveloppe */}
      {panel("back", xAt(BAR_OFF - 6), BACK, 0.75)}
      {tube("bar", [xAt(BAR_OFF), y, d1], [xAt(BAR_OFF), y, d2], 6)}
      {panel("front", xAt(BAR_OFF + 6), FRONT, 1)}
      {/* le pli sur la barre : bourrelet clair en haut */}
      {shape("roll", onX(xAt(BAR_OFF + 6.3), t1, t2, y - 5, y + 4), { fill: mixHex(color, "#ffffff", 0.25) })}
      {shape("rollSh", onX(xAt(BAR_OFF + 6.4), t1, t2, y + 4, y + 9), { fill: dark, opacity: 0.4 })}
    </g>
  );
}
