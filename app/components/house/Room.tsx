"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CEIL, CorridorDoor, DW, FLOOR, IN_DOOR_W, RAIL, SIDE, U, makeViewer, type Pt3, type Viewer } from "./Corridor";

// Coquille commune des pièces fermées vues depuis leur milieu (bureau, salle de bain…) : même rendu que le
// couloir (perspective, même repère : X latéral, Y vertical, d profondeur depuis la porte d'entrée).
// - useRoomView : orientation par crans de 45° (chevrons ‹ ›), et la projection V ;
// - roomShapes : murs, sol, plafond en polygones 3D ;
// - RoomShell : plafond, sol, quatre murs (papier peint en haut, soubassement en bas), porte d'entrée,
//   plafonnier, assombrissement des bords. Le mobilier de chaque pièce se glisse dedans (children).

export const ROOM = {
  DEPTH: 2.8, // le mur d'entrée en d = 0, le mur du fond en d = DEPTH
  CAM: 1.4, // on se tient au milieu de la pièce
  // objectif un peu reculé et regard un peu baissé : on voit les murs en entier, du plafond au sol
  F: 420,
  VPY: 330,
  TURN_MS: 700,
};

// orientation par crans de 45° : 0 vers le fond, 2 mur de droite, 4 vers la porte d'entrée, 6 mur de gauche ;
// skip : orientations sautées (on tourne alors de 90° d'un coup)
export function useRoomView(skip: number[] = []) {
  const look = useRef(0);
  const [yaw, setYaw] = useState(0);
  const [facing, setFacing] = useState(0);
  const busy = useRef(false);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const turn = (dir: -1 | 1) => {
    if (busy.current) return;
    busy.current = true;
    const from = look.current;
    let to = from + dir;
    for (let n = 0; n < 7 && skip.includes(((to % 8) + 8) % 8); n++) to += dir;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ROOM.TURN_MS);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setYaw(((from + (to - from) * e) * Math.PI) / 4);
      if (k < 1) raf.current = requestAnimationFrame(step);
      else {
        busy.current = false;
        // ramené dans ]-4, 4] : même angle, rien ne bouge à l'écran
        const l = ((((to + 3) % 8) + 8) % 8) - 3;
        look.current = l;
        setYaw((l * Math.PI) / 4);
        setFacing(((l % 8) + 8) % 8);
      }
    };
    raf.current = requestAnimationFrame(step);
  };
  const V = makeViewer(ROOM.CAM, yaw, ROOM.F, ROOM.VPY);
  return { V, facing, turn, busy };
}

// carreaux du sol : même taille dans toutes les pièces (celle d'une lame de parquet du bureau)
const FLOOR_TILE = (2 * SIDE) / 14;

export type RoomShape = (key: string, pts: Pt3[], props: React.SVGProps<SVGPolygonElement>) => ReactNode;

export type PointFn = (p: Pt3) => { x: number; y: number; s: number } | null;
export type SegFn = (a: Pt3, b: Pt3) => { x1: number; y1: number; x2: number; y2: number } | null;

// Meubles : pavé [x1, x2] × [y1, y2] × [e1, e2] : seules les faces tournées vers nous (caméra en X = 0,
// Y = 0, d = ROOM.CAM), aux teintes données. front : faces en d fixe ; side : faces en X fixe (les flancs
// d'un meuble du mur du fond… mais la façade d'un meuble contre un mur de côté) ; top : dessus.
// Les pavés se dessinent du plus enfoncé au plus proche.
export type Tints = { front: string; top: string; side: string };
export const makeBox =
  (shape: RoomShape) =>
  function box(key: string, x1: number, x2: number, y1: number, y2: number, e1: number, e2: number, c: Tints) {
    const { CAM } = ROOM;
    const out: ReactNode[] = [];
    if (CAM < e1)
      out.push(shape(`${key}-f`, [[x1, y1, e1], [x2, y1, e1], [x2, y2, e1], [x1, y2, e1]], { fill: c.front }));
    if (CAM > e2)
      out.push(shape(`${key}-b`, [[x1, y1, e2], [x2, y1, e2], [x2, y2, e2], [x1, y2, e2]], { fill: c.side }));
    if (y1 > 0) out.push(shape(`${key}-t`, [[x1, y1, e1], [x2, y1, e1], [x2, y1, e2], [x1, y1, e2]], { fill: c.top }));
    if (x1 > 0) out.push(shape(`${key}-l`, [[x1, y1, e1], [x1, y1, e2], [x1, y2, e2], [x1, y2, e1]], { fill: c.side }));
    if (x2 < 0) out.push(shape(`${key}-r`, [[x2, y1, e1], [x2, y1, e2], [x2, y2, e2], [x2, y2, e1]], { fill: c.side }));
    return <g key={key}>{out}</g>;
  };

// W : demi-largeur de la pièce (murs de côté en X = ±W) ; par défaut celle du couloir et du bureau
export function roomShapes(V: Viewer, W = SIDE) {
  const { DEPTH } = ROOM;
  const shape: RoomShape = (key, pts, props) => {
    const p = V.poly(pts);
    return p ? <polygon key={key} points={p} {...props} /> : null;
  };
  // mur latéral (X fixe), plan horizontal (Y fixe), mur de face (d fixe)
  const side = (X: number, y1: number, y2: number): Pt3[] => [
    [X, y1, 0],
    [X, y1, DEPTH],
    [X, y2, DEPTH],
    [X, y2, 0],
  ];
  const flat = (Y: number): Pt3[] => [
    [-W, Y, 0],
    [W, Y, 0],
    [W, Y, DEPTH],
    [-W, Y, DEPTH],
  ];
  const face = (d: number, y1: number, y2: number): Pt3[] => [
    [-W, y1, d],
    [W, y1, d],
    [W, y2, d],
    [-W, y2, d],
  ];
  return { shape, side, flat, face };
}

// Habillage d'une pièce : couleurs ou motifs (url(#…), définis dans `defs`) des surfaces.
// floorLines : « boards » = lames de parquet (dans la profondeur) ; « tiles » = joints d'un carrelage.
export type RoomSkin = {
  id: string; // préfixe des dégradés propres à la coquille (halo du plafonnier, bords assombris)
  defs?: ReactNode;
  paper: string; // papier peint (du plafond à la cimaise)
  lower: string; // soubassement (boiserie, faïence…)
  rail: string; // cimaise
  plinth: string;
  ceil: string;
  floor: string;
  floorLines?: "boards" | "tiles";
  lineColor?: string; // couleur des lames / joints
  // faïence du soubassement : joints dessinés en perspective sur chaque mur (un motif SVG, lui, resterait
  // à plat à l'écran et glisserait quand on tourne) ; rows = nombre de rangées, carreaux deux fois plus
  // larges que hauts, posés en quinconce
  wallTiles?: { rows: number; joint: string };
  // haut du soubassement (y) par mur, au lieu de la cimaise commune (RAIL) ; la faïence garde la même
  // taille de carreaux, avec plus de rangées
  lowerTop?: Partial<Record<WallName, number>>;
};

export type WallName = "left" | "right" | "far" | "in";

// Joints d'une faïence posée en quinconce sur un mur, du haut du soubassement (y0) au haut de la plinthe.
// Le mur va de a à b ([X, d] au sol) ; un seul <path> par mur. rows : rangées sous la cimaise commune
// (RAIL), ce qui fixe la taille des carreaux.
function tileJoints(V: Viewer, a: [number, number], b: [number, number], rows0: number, y0 = RAIL) {
  const len = Math.hypot(b[0] - a[0], (b[1] - a[1]) * U); // longueur du mur, en unités X
  const y1 = FLOOR - 26;
  const rows = Math.max(1, Math.round(((y1 - y0) * rows0) / (y1 - RAIL)));
  const h = (y1 - y0) / rows;
  const n = Math.max(1, Math.round(len / (2 * h))); // carreaux par rangée
  const at = (t: number, y: number): Pt3 => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
  const segs: string[] = [];
  const add = (p: Pt3, q: Pt3) => {
    const l = V.seg(p, q);
    if (l) segs.push(`M${l.x1} ${l.y1}L${l.x2} ${l.y2}`);
  };
  for (let r = 1; r < rows; r++) add(at(0, y0 + r * h), at(1, y0 + r * h));
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? 0.5 : 0;
    for (let k = 1 - off; k < n; k++) if (k > 0) add(at(k / n, y0 + r * h), at(k / n, y0 + (r + 1) * h));
  }
  return segs.join("");
}

export function RoomShell({
  V,
  facing,
  skin,
  onLeave,
  onWalls,
  children,
  halfWidth: W = SIDE,
}: {
  V: Viewer;
  facing: number;
  skin: RoomSkin;
  onLeave: () => void;
  onWalls?: ReactNode; // ce qui est accroché aux murs, derrière la porte et le mobilier (cadres…)
  children?: ReactNode; // mobilier
  halfWidth?: number; // demi-largeur (murs de côté en X = ±halfWidth), comme roomShapes
}) {
  const { DEPTH, CAM } = ROOM;
  const { shape, side, flat, face } = roomShapes(V, W);
  const cols = Math.round((2 * W) / FLOOR_TILE);
  const rows = Math.round((DEPTH * U) / FLOOR_TILE);
  // ends : bouts du mur au sol ([X, d]), pour poser la faïence en perspective
  const wallLayers = (key: WallName, pts: (y1: number, y2: number) => Pt3[], ends: [number, number][], shade: number) => {
    const top = skin.lowerTop?.[key] ?? RAIL;
    return (
    <g key={key}>
      {shape("paper", pts(CEIL, top), { fill: skin.paper })}
      {shape("lower", pts(top, FLOOR), { fill: skin.lower })}
      {skin.wallTiles && (
        <path d={tileJoints(V, ends[0], ends[1], skin.wallTiles.rows, top)} stroke={skin.wallTiles.joint} strokeWidth="1.2" fill="none" />
      )}
      {shape("rail", pts(top - 10, top), { fill: skin.rail })}
      {shape("plinth", pts(FLOOR - 26, FLOOR), { fill: skin.plinth })}
      {shape("shade", pts(CEIL, FLOOR), { fill: "#000", opacity: shade })}
    </g>
    );
  };
  // plafonnier, au centre du plafond
  const lamp = V.point([0, CEIL + 70, CAM + 0.35]);
  const rose = V.point([0, CEIL, CAM + 0.35]);
  return (
    <>
      <defs>
        {skin.defs}
        <radialGradient id={`${skin.id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${skin.id}-depth`} gradientUnits="userSpaceOnUse" cx="500" cy="380" r="1100">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.3" stopColor="#000" stopOpacity="0.08" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0.28" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </radialGradient>
      </defs>

      {/* plafond et sol */}
      {shape("ceil", flat(CEIL), { fill: skin.ceil })}
      {shape("floor", flat(FLOOR), { fill: skin.floor })}
      {/* lames du parquet (dans le sens de la profondeur), ou joints du carrelage (dans les deux sens) */}
      {skin.floorLines &&
        Array.from({ length: cols + 1 }, (_, k) => -W + (k * 2 * W) / cols).map((X) => {
          const l = V.seg([X, FLOOR, 0], [X, FLOOR, DEPTH]);
          return l && <line key={X} {...l} stroke={skin.lineColor ?? "#2a1608"} strokeWidth="1.2" opacity="0.6" />;
        })}
      {skin.floorLines === "tiles" &&
        // carreaux carrés : autant de rangées que la profondeur en contient (U unités par unité de d)
        Array.from({ length: rows - 1 }, (_, k) => ((k + 1) * DEPTH) / rows).map((d) => {
          const l = V.seg([-W, FLOOR, d], [W, FLOOR, d]);
          return l && <line key={`d${d}`} {...l} stroke={skin.lineColor ?? "#2a1608"} strokeWidth="1.2" opacity="0.6" />;
        })}

      {/* murs : gauche, droite, fond, entrée */}
      {wallLayers("left", (y1, y2) => side(-W, y1, y2), [[-W, 0], [-W, DEPTH]], 0.12)}
      {wallLayers("right", (y1, y2) => side(W, y1, y2), [[W, 0], [W, DEPTH]], 0.22)}
      {wallLayers("far", (y1, y2) => face(DEPTH, y1, y2), [[-W, DEPTH], [W, DEPTH]], 0.05)}
      {wallLayers("in", (y1, y2) => face(0, y1, y2), [[-W, 0], [W, 0]], 0.18)}

      {onWalls}

      {/* la porte par laquelle on est entré (vue de dos : poignée à gauche) ; tourné vers elle, la toucher
          fait ressortir */}
      <g style={{ cursor: facing === 4 ? "pointer" : undefined }}>
        <CorridorDoor V={V} place={(u) => [-IN_DOOR_W / 2 + (u / DW) * IN_DOOR_W, 0]} onOpen={facing === 4 ? onLeave : undefined} />
      </g>

      {children}

      {/* plafonnier : rosace, tige, abat-jour et halo */}
      {lamp && rose && (
        <g pointerEvents="none">
          <circle cx={lamp.x} cy={lamp.y} r={260 * lamp.s} fill={`url(#${skin.id}-glow)`} />
          <ellipse cx={rose.x} cy={rose.y} rx={30 * rose.s} ry={8 * rose.s} fill="#3a2a1a" />
          <line x1={rose.x} y1={rose.y} x2={lamp.x} y2={lamp.y} stroke="#2a1a0e" strokeWidth={Math.max(1, 4 * lamp.s)} />
          <path
            d={`M${lamp.x - 34 * lamp.s} ${lamp.y + 22 * lamp.s} L${lamp.x - 14 * lamp.s} ${lamp.y} H${lamp.x + 14 * lamp.s} L${lamp.x + 34 * lamp.s} ${lamp.y + 22 * lamp.s} Z`}
            fill="#c9a050"
          />
          <ellipse cx={lamp.x} cy={lamp.y + 22 * lamp.s} rx={34 * lamp.s} ry={6 * lamp.s} fill="#ffe7a8" />
        </g>
      )}

      {/* assombrissement des bords : centré sur l'écran, couvre aussi les côtés des écrans larges */}
      <rect x="-3000" y="-400" width="7000" height="1600" fill={`url(#${skin.id}-depth)`} pointerEvents="none" />
    </>
  );
}
