import type { ReactNode } from "react";
import { FLOOR, U, type Pt3 } from "./Corridor";
import { ROOM, type PointFn, type RoomShape, type SegFn } from "./Room";
import { mixHex } from "./FoldedTowels";

// Corbeille à linge sale en osier, posée au sol (centre [X, d]), en vraie perspective comme la baignoire :
// panier rond qui s'évase vers le haut (≈ 45 cm de large, 60 cm de haut). Le tressage est posé sur des
// facettes (rangées × secteurs) : un brin sur deux passe devant le montant, en décalé d'une rangée à
// l'autre ; seules les facettes tournées vers nous sont dessinées, éclairées selon leur orientation. Rebord
// torsadé, anses de corde sur les côtés, doublure en vichy rouge qui retombe sur le bord côté pièce, coin
// de serviette et chaussette rayée qui dépassent, couvercle tressé entrouvert (soulevé côté mur).

const W_LIGHT = "#d2ad72";
const W_MID = "#a87d44";
const W_DARK = "#6f4f28";
const N = 64; // secteurs (montants fins)
const ROWS = 26; // rangées de brins

export function LaundryHamper({
  shape,
  point,
  seg,
  at: [cx, cd],
}: {
  shape: RoomShape;
  point: PointFn;
  seg: SegFn;
  at: [number, number];
}) {
  const H = 186;
  const R0 = 56; // rayon en bas
  const R1 = 72; // rayon en haut
  const Y0 = FLOOR - 6; // bas du tressage (un pied sombre dessous)
  const Y1 = FLOOR - H; // haut du panier
  const rAt = (y: number) => R0 + ((R1 - R0) * (Y0 - y)) / (Y0 - Y1);
  const ang = (i: number) => (i / N) * Math.PI * 2;
  const P = (a: number, y: number, r = rAt(y)): Pt3 => [cx + r * Math.cos(a), y, cd + (r * Math.sin(a)) / U];
  // le côté pièce : vers la caméra depuis le centre (pour la doublure et le linge qui dépasse)
  const toCam = Math.atan2((ROOM.CAM - cd) * U, 0 - cx);
  // visibilité et lumière d'un secteur (normale radiale, à peine penchée par l'évasement)
  const sector = (i: number) => {
    const a = (ang(i) + ang(i + 1)) / 2;
    const nX = Math.cos(a);
    const nD = Math.sin(a);
    const m = P(a, (Y0 + Y1) / 2);
    const vX = -m[0] / U;
    const vD = ROOM.CAM - m[2];
    const vl = Math.hypot(vX, vD) || 1;
    const dot = (nX * vX + nD * vD) / vl;
    // lumière du plafonnier, un peu de face
    return { a, dot, lit: Math.min(1, Math.max(0, 0.3 + 0.7 * dot)) };
  };
  const secs = Array.from({ length: N }, (_, i) => ({ i, ...sector(i) }));
  const visible = secs.filter((s) => s.dot > 0);
  const quad = (a0: number, a1: number, y0: number, y1: number, r0?: number, r1?: number): Pt3[] => [
    P(a0, y0, r0),
    P(a1, y0, r0),
    P(a1, y1, r1),
    P(a0, y1, r1),
  ];
  const rowH = (Y0 - Y1) / ROWS;
  const out: ReactNode[] = [];

  // ombre au sol
  out.push(
    shape(
      "lhShadow",
      Array.from({ length: 24 }, (_, i) => P((i / 24) * Math.PI * 2, FLOOR - 0.5, R0 + 22)),
      { fill: "#000", opacity: 0.25 },
    ),
  );
  // anses : celle du fond avant le panier, l'autre après
  const handle = (side: 1 | -1) => {
    const a = toCam + (side * Math.PI) / 2;
    const y = Y1 + 34;
    const pts = Array.from({ length: 9 }, (_, k) => {
      const t = (k / 8) * Math.PI;
      // boucle de corde qui sort du panier : attachée en haut et 32 unités plus bas
      return P(a, y + 16 * (1 - Math.cos(t)), rAt(y) + 15 * Math.sin(t));
    });
    return pts.slice(1).map((p, k) => {
      const l = seg(pts[k], p);
      return l && <line key={`hd${side}${k}`} {...l} stroke="#e8d3a8" strokeWidth={3.2} strokeLinecap="round" />;
    });
  };
  // les deux anses sont de côté : on dessine d'abord celle qui est la plus loin
  const hd = ([1, -1] as const).map((s) => {
    const m = P(toCam + (s * Math.PI) / 2, Y1);
    return { s, dist: Math.hypot(m[0] / U, ROOM.CAM - m[2]) };
  });
  hd.sort((p, q) => q.dist - p.dist);
  out.push(<g key="hFar">{handle(hd[0].s)}</g>);

  // pied sombre
  visible.forEach((s) => out.push(shape(`ft${s.i}`, quad(ang(s.i), ang(s.i + 1), FLOOR, Y0, R0 - 2, R0), { fill: W_DARK })));
  // tressage : brins et montants
  visible.forEach((s) => {
    for (let r = 0; r < ROWS; r++) {
      const y0 = Y0 - r * rowH;
      const y1 = y0 - rowH;
      const over = (r + s.i) % 2 === 0; // le brin passe devant le montant
      const base = r % 3 === 1 ? W_LIGHT : W_MID;
      const c = over ? mixHex(W_DARK, base, 0.45 + 0.55 * s.lit) : mixHex("#3a2610", W_MID, 0.3 + 0.45 * s.lit);
      out.push(shape(`w${s.i}-${r}`, quad(ang(s.i), ang(s.i + 1), y0 - 0.4, y1 + 0.4), { fill: c, stroke: c, strokeWidth: 0.4 }));
      if (over) {
        // reflet bombé du brin
        const am = (ang(s.i) + ang(s.i + 1)) / 2;
        const l = seg(P(am - 0.05, y1 + rowH * 0.32), P(am + 0.05, y1 + rowH * 0.32));
        if (l) out.push(<line key={`hl${s.i}-${r}`} {...l} stroke="#f4dcae" strokeWidth={1.2} strokeLinecap="round" opacity={0.35 + 0.4 * s.lit} />);
      }
    }
    // joint d'ombre entre les secteurs
    const l = seg(P(ang(s.i), Y0), P(ang(s.i), Y1));
    if (l) out.push(<line key={`sj${s.i}`} {...l} stroke="#2a1a0a" strokeWidth={0.5} opacity={0.18} />);
  });
  // rebord torsadé
  visible.forEach((s) => {
    const c = mixHex(W_DARK, s.i % 2 ? W_LIGHT : W_MID, 0.4 + 0.6 * s.lit);
    out.push(shape(`rim${s.i}`, quad(ang(s.i), ang(s.i + 1), Y1 + 3, Y1 - 9, R1 + 4, R1 + 4), { fill: c, stroke: c, strokeWidth: 0.4 }));
  });
  out.push(<g key="hNear">{handle(hd[1].s)}</g>);

  // doublure en vichy rouge qui retombe sur le bord, côté pièce : 3 rangées de carreaux, bas festonné
  const SPAN = 1.15; // demi-ouverture de l'arc (rad)
  const CHECK = 3; // secteurs par carreau du vichy
  visible
    .filter((s) => Math.abs(Math.atan2(Math.sin(s.a - toCam), Math.cos(s.a - toCam))) < SPAN)
    .forEach((s) => {
      for (let r = 0; r < 3; r++) {
        const y0 = Y1 - 6 + r * 9;
        const drop = r === 2 ? 4 * Math.abs(Math.sin((s.i * Math.PI) / 6)) : 0;
        const red = (r + Math.floor(s.i / CHECK)) % 2 === 0;
        const c = red ? mixHex("#5a0c10", "#d4434a", s.lit) : mixHex("#a89c8c", "#fbf6ec", s.lit);
        out.push(
          shape(`ln${s.i}-${r}`, quad(ang(s.i), ang(s.i + 1), y0, y0 + 9 + drop, R1 + 6, R1 + 6 - r * 0.5), { fill: c, stroke: c, strokeWidth: 0.4 }),
        );
      }
    });

  // linge qui dépasse (dessiné de face, posé sur le bord côté pièce)
  const sprite = (key: string, p: Pt3, draw: ReactNode) => {
    const k = point(p);
    return k ? (
      <g key={key} transform={`translate(${k.x} ${k.y}) scale(${k.s})`}>
        {draw}
      </g>
    ) : null;
  };
  out.push(
    sprite(
      "towel",
      P(toCam + 0.75, Y1 - 4, R1 + 4),
      <g>
        <path d="M-6 -10 Q-18 6 -16 40 L-2 38 Q0 8 10 -10 Z" fill="#f4f1ea" />
        <path d="M-15 30 L-2 28" stroke="#2f7fd2" strokeWidth="2.6" />
      </g>,
    ),
  );
  out.push(
    sprite(
      "sock",
      P(toCam - 0.7, Y1 - 4, R1 + 4),
      <g transform="rotate(14)">
        <path d="M-7 -8 L7 -8 L8 26 Q8 36 18 38 Q24 42 20 48 L4 48 Q-8 46 -8 32 Z" fill="#f4ede2" />
        {[-2, 8, 18].map((y) => (
          <rect key={y} x="-8" y={y} width="16" height="5" fill="#c0202a" />
        ))}
        <path d="M4 48 Q-8 46 -8 32 L8 32 Q8 36 18 38 Q24 42 20 48 Z" fill="#2e7d4f" opacity="0.9" />
      </g>,
    ),
  );

  // couvercle tressé, soulevé côté mur (à l'opposé de la pièce) : tranche, dessus, cercles tressés,
  // rayons, bouton en bois
  const RL = R1 + 8;
  const lidY = (a: number, h = 0) => Y1 - 14 - h - 6 * ((1 - Math.cos(a - toCam)) / 2);
  const lidRing = (f: number, h = 0) => Array.from({ length: 40 }, (_, k) => {
    const a = (k / 40) * Math.PI * 2;
    return P(a, lidY(a, h), RL * f);
  });
  out.push(shape("lidEdge", lidRing(1, -6), { fill: W_DARK }));
  out.push(shape("lidTop", lidRing(1), { fill: W_MID }));
  [0.86, 0.72, 0.58, 0.44, 0.3].forEach((f, i) => {
    const ring = lidRing(f, 0.2);
    ring.forEach((p, k) => {
      const l = seg(p, ring[(k + 1) % ring.length]);
      if (l) out.push(<line key={`lr${i}-${k}`} {...l} stroke={i % 2 ? W_LIGHT : W_DARK} strokeWidth={2} opacity={0.75} />);
    });
  });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const l = seg(P(a, lidY(a, 0.3), RL * 0.12), P(a, lidY(a, 0.3), RL * 0.95));
    if (l) out.push(<line key={`sp${k}`} {...l} stroke={W_DARK} strokeWidth={1} opacity={0.4} />);
  }
  const rimL = lidRing(1, 0.3);
  rimL.forEach((p, k) => {
    const l = seg(p, rimL[(k + 1) % rimL.length]);
    if (l) out.push(<line key={`lrim${k}`} {...l} stroke={W_LIGHT} strokeWidth={2.4} />);
  });
  out.push(
    sprite(
      "knob",
      [cx, lidY(toCam + Math.PI / 2, 0.5) - 2, cd],
      <g>
        <ellipse cx="0" cy="0" rx="8" ry="5" fill="#7a4a24" />
        <ellipse cx="-2" cy="-2" rx="3" ry="1.6" fill="#c08a58" />
      </g>,
    ),
  );

  return <g pointerEvents="none">{out}</g>;
}
