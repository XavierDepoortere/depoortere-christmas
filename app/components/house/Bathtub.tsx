"use client";

import { useState, type ReactNode } from "react";
import { playEffect } from "@/lib/sound";
import { useTween } from "./anim";
import { SteamPlume, WATER_CSS, WaterSpray, WaterStream, useTaps } from "./water";
import { FLOOR, U, type Pt3 } from "./Corridor";
import { ROOM, type PointFn, type RoomShape, type SegFn } from "./Room";
import { mixHex } from "./FoldedTowels";
import { ShowerCurtain } from "./ShowerCurtain";

// Baignoire sabot en fonte, posée sur quatre pieds de lion dorés, contre le mur du fond (d = dc), dans
// le sens de la largeur de la pièce (X). Vue depuis le milieu de la pièce, en vraie perspective :
// - le plan est un « superellipse » (coins bien ronds), rebord à la même hauteur tout autour ;
// - la cuve est faite d'anneaux superposés (rebord, bas du rebord roulé, ventre, base) reliés par des
//   facettes : seules celles tournées vers nous sont dessinées, des plus lointaines aux plus proches,
//   éclairées selon leur orientation ;
// - l'intérieur (émail blanc) est découpé par le bord intérieur du rebord : c'est ce bord qui cache la
//   partie de la cuve qu'on ne peut pas voir d'où l'on est ;
// - extérieur bleu canard comme le meuble-lavabo, filet doré sous le rebord, mélangeur « téléphone » en
//   laiton avec sa douchette, au milieu du rebord du fond.
// Échelle : 1 m ≈ 333 unités (X et Y), 0,67 en d. Baignoire ≈ 1,87 m × 0,75 m, rebord à ≈ 68 cm.

export const BATHTUB_DEFS = (
  <>
    <linearGradient id="bt-gilt" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f7d98a" />
      <stop offset="0.4" stopColor="#c9952f" />
      <stop offset="0.7" stopColor="#ffe9a8" />
      <stop offset="1" stopColor="#9a6c1c" />
    </linearGradient>
    <radialGradient id="bt-enamel" cx="0.5" cy="0.35" r="0.75">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset="0.7" stopColor="#e9eef0" />
      <stop offset="1" stopColor="#c9d3d6" />
    </radialGradient>
    <radialGradient id="bt-shadow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stopColor="#000" stopOpacity="0.45" />
      <stop offset="1" stopColor="#000" stopOpacity="0" />
    </radialGradient>
  </>
);

// douchette accrochée au mur du fond : hauteur de sa rosace, et haut de la pomme (y)
export const SHOWER_Y = FLOOR - 615;
export const SHOWER_TOP = SHOWER_Y - 23 * 1.5;

const N = 48; // points du contour
const EXP = 3.2; // exposant du superellipse : plus grand = coins plus carrés

// teintes de l'extérieur peint (ombre → lumière) et de l'émail
const PAINT_DARK = "#123f42";
const PAINT_LIGHT = "#3aa0a4";
const ENAMEL_DARK = "#aab6ba";
const ENAMEL_LIGHT = "#ffffff";

export function Bathtub({
  shape,
  point,
  seg,
  dc,
  active = true,
}: {
  shape: RoomShape;
  point: PointFn;
  seg: SegFn;
  dc: number; // milieu de la baignoire en profondeur
  active?: boolean; // robinets et inverseur touchables (tourné vers le fond)
}) {
  // robinets chaud / froid comme au lavabo (water.tsx) ; inverseur bain / douche
  const { toggle, hotK, coldK, steamK, flow, running } = useTaps();
  const [shower, setShower] = useState(false);
  const modeK = useTween(shower ? 1 : 0, 300);
  const toggleMode = () => {
    playEffect("robinet");
    setShower((v) => !v);
  };
  // la baignoire se remplit tant que l'eau coule (aux 4/5 en ~35 s), et se vide (bonde ouverte) en ~1 min
  const level = useTween(running ? 0.8 : 0, running ? 44000 : 75000);
  const a = 312; // demi-longueur (X)
  const b = 0.25; // demi-largeur (d)
  const RIM = FLOOR - 225; // rebord
  const LIP = 13; // hauteur du rebord roulé
  const BOTTOM = FLOOR - 44; // dessous de la cuve (les pieds en dessous)
  const IN_FLOOR = FLOOR - 72; // fond intérieur
  const WALL = 15; // épaisseur du rebord

  // contour (cos, sin) du superellipse
  const sup = (th: number): [number, number] => {
    const c = Math.cos(th);
    const s = Math.sin(th);
    return [Math.sign(c) * Math.abs(c) ** (2 / EXP), Math.sign(s) * Math.abs(s) ** (2 / EXP)];
  };
  const TH = Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2);
  // anneau : facteur sa sur la longueur, sb sur la largeur (ou demi-tailles absolues), hauteur y(RIM)
  const ring = (ra: number, rb: number, y: (yr: number) => number): Pt3[] =>
    TH.map((th) => {
      const [u, v] = sup(th);
      return [ra * u, y(RIM), dc + rb * v];
    });
  const rimOut = ring(a, b, (yr) => yr);
  const lipBot = ring(a, b, (yr) => yr + LIP);
  const belly = ring(a * 0.95, b * 0.92, (yr) => yr + LIP + (BOTTOM - yr - LIP) * 0.45);
  const base = ring(a * 0.8, b * 0.72, () => BOTTOM);
  const rimIn = ring(a - WALL, b - WALL / U, (yr) => yr + 1);
  const inMid = ring((a - WALL) * 0.9, (b - WALL / U) * 0.86, (yr) => yr + (IN_FLOOR - yr) * 0.55);
  const inFloor = ring((a - WALL) * 0.7, (b - WALL / U) * 0.62, () => IN_FLOOR);
  // surface de l'eau au niveau t (0 : fond, 1 : 28 unités sous le rebord) : contour pris entre les anneaux
  // intérieurs qui l'encadrent
  const MID_Y = RIM + (IN_FLOOR - RIM) * 0.55;
  const waterY = IN_FLOOR + (RIM + 28 - IN_FLOOR) * level;
  const lerpRing = (r1: Pt3[], r2: Pt3[], t: number, Y: number): Pt3[] =>
    r1.map((p, i) => [p[0] + (r2[i][0] - p[0]) * t, Y, p[2] + (r2[i][2] - p[2]) * t]);
  const surface =
    waterY >= MID_Y
      ? lerpRing(inFloor, inMid, (IN_FLOOR - waterY) / (IN_FLOOR - MID_Y), waterY)
      : lerpRing(inMid, rimIn, (MID_Y - waterY) / (MID_Y - RIM - 1), waterY);

  // normale extérieure (dans le plan, en unités d) au milieu du segment i → i+1
  const normal = (i: number): [number, number] => {
    const p = rimOut[i];
    const q = rimOut[(i + 1) % N];
    const tX = (q[0] - p[0]) / U;
    const tD = q[2] - p[2];
    const l = Math.hypot(tX, tD) || 1;
    // contour parcouru dans le sens trigonométrique (X, d) : la normale extérieure est (tD, −tX)
    return [tD / l, -tX / l];
  };
  // facettes entre deux anneaux ; inward : on regarde la face intérieure (cuve)
  type Facet = { key: string; pts: Pt3[]; dist: number; k: number };
  const facets = (name: string, r1: Pt3[], r2: Pt3[], inward = false): Facet[] =>
    TH.flatMap((_, i) => {
      const j = (i + 1) % N;
      const pts = [r1[i], r1[j], r2[j], r2[i]];
      const mX = pts.reduce((s, p) => s + p[0], 0) / 4 / U;
      const mD = pts.reduce((s, p) => s + p[2], 0) / 4;
      const [nX, nD] = normal(i);
      const vX = -mX;
      const vD = ROOM.CAM - mD;
      const vl = Math.hypot(vX, vD) || 1;
      const dot = ((inward ? -1 : 1) * (nX * vX + nD * vD)) / vl;
      if (dot <= 0) return [];
      // un peu de lumière du plafonnier, à gauche : les facettes tournées vers −X sont plus claires
      const k = Math.min(1, Math.max(0, 0.25 + 0.6 * dot + 0.25 * (inward ? nX : -nX)));
      return [{ key: `${name}${i}`, pts, dist: vl, k }];
    });
  const byDepth = (fs: Facet[]) => fs.sort((p, q) => q.dist - p.dist);

  const body = byDepth([...facets("bA", lipBot, belly), ...facets("bB", belly, base)]);
  const lip = byDepth(facets("lip", rimOut, lipBot));
  const inner = byDepth([...facets("iA", rimIn, inMid, true), ...facets("iB", inMid, inFloor, true)]);

  // filet doré sous le rebord : sur les facettes visibles du haut du ventre
  const giltY = (yr: number) => yr + LIP + 9;
  const gilt = ring(a * 0.995, b * 0.99, giltY);
  const visibleBody = new Set(facets("g", lipBot, belly).map((f) => Number(f.key.slice(1))));

  // pieds de lion sous la base, aux quatre « coins »
  const feet = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]
    .map((th) => {
      const [u, v] = sup(th);
      const p: Pt3 = [a * 0.78 * u, FLOOR, dc + b * 0.7 * v];
      return { th, p, far: v > 0 };
    })
    // les deux du fond d'abord
    .sort((p, q) => Number(q.far) - Number(p.far));

  const sprite = (key: string, p: Pt3, draw: ReactNode) => {
    const k = point(p);
    return k ? (
      <g key={key} transform={`translate(${k.x} ${k.y}) scale(${k.s})`}>
        {draw}
      </g>
    ) : null;
  };

  // mélangeur au milieu du rebord du fond, douchette au mur au-dessus (≈ 1,85 m du sol)
  const mixerP: Pt3 = [0, RIM, dc + b - WALL / U / 2];
  const showerP: Pt3 = [0, SHOWER_Y, ROOM.DEPTH - 0.004];
  const mk = point(mixerP);
  const sk = point(showerP);
  const at = (k: typeof mk, o: { x: number; y: number }, sc: number) => (k ? { x: k.x + o.x * sc * k.s, y: k.y + o.y * sc * k.s, s: k.s } : null);
  const mouth = at(mk, MIXER_MOUTH, MIXER_SCALE);
  const face = at(sk, SHOWER_FACE, SHOWER_SCALE);
  const hoseA = at(mk, MIXER_HOSE, MIXER_SCALE);
  const hoseB = at(sk, SHOWER_HOSE, SHOWER_SCALE);
  // l'eau tombe sur le fond ou à la surface ; débit partagé entre le bec et la douche selon l'inverseur
  const landY = level > 0.02 ? waterY : IN_FLOOR;
  const spoutFlow = flow * (1 - modeK);
  const showerFlow = flow * modeK;
  const spray = Array.from({ length: 9 }, (_, i) => {
    const t = (i / 9) * Math.PI * 2;
    return point([52 * Math.cos(t), landY, dc + 0.03 + (40 * Math.sin(t)) / U]);
  });
  // ce qui coule n'est visible qu'au-dessus du rebord du fond ou dans la cuve (le devant le cache)
  const backRim = point([0, RIM, dc + b - WALL / U]);
  const tapsOn = active ? { onHot: () => toggle("hot"), onCold: () => toggle("cold"), onMode: toggleMode } : {};

  // ombre au sol, ellipse dans le plan du sol
  const floorShadow: Pt3[] = TH.map((th) => {
    const [u, v] = sup(th);
    return [a * 1.02 * u, FLOOR - 0.5, dc + b * 0.95 * v];
  });

  return (
    <g pointerEvents="none">
      <style>{WATER_CSS}</style>
      {shape("btShadow", floorShadow, { fill: "url(#bt-shadow)" })}
      {feet.map((f, i) => sprite(`foot${i}`, f.p, <ClawFoot flip={Math.cos(f.th) < 0} />))}

      {/* cuve peinte, puis rebord roulé en émail */}
      {body.map((f) =>
        shape(f.key, f.pts, { fill: mixHex(PAINT_DARK, PAINT_LIGHT, f.k), stroke: mixHex(PAINT_DARK, PAINT_LIGHT, f.k), strokeWidth: 0.6 }),
      )}
      {TH.map((_, i) => {
        if (!visibleBody.has(i)) return null;
        const l = seg(gilt[i], gilt[(i + 1) % N]);
        return l && <line key={`gilt${i}`} {...l} stroke="#e0b450" strokeWidth={1.6} strokeLinecap="round" />;
      })}
      {lip.map((f) =>
        shape(f.key, f.pts, {
          fill: mixHex(ENAMEL_DARK, ENAMEL_LIGHT, f.k),
          stroke: mixHex(ENAMEL_DARK, ENAMEL_LIGHT, f.k),
          strokeWidth: 0.6,
        }),
      )}
      {/* dessus du rebord, puis l'intérieur découpé par son bord intérieur */}
      {shape("rimTop", rimOut, { fill: "#f7f6f1" })}
      <clipPath id="bt-cavity">{shape("cavityClip", rimIn, {})}</clipPath>
      <g clipPath="url(#bt-cavity)">
        {shape("cavity", rimIn, { fill: "url(#bt-enamel)" })}
        {inner.map((f) =>
          shape(f.key, f.pts, {
            fill: mixHex(ENAMEL_DARK, ENAMEL_LIGHT, 0.35 + 0.65 * f.k),
            stroke: mixHex(ENAMEL_DARK, ENAMEL_LIGHT, 0.35 + 0.65 * f.k),
            strokeWidth: 0.6,
          }),
        )}
        {shape("inFloor", inFloor, { fill: "#eef2f3" })}
        {/* bonde dorée, côté pieds */}
        {shape(
          "drain",
          TH.filter((_, i) => i % 3 === 0).map((th): Pt3 => [a * 0.42 + 12 * Math.cos(th), IN_FLOOR - 0.3, dc + (12 * Math.sin(th)) / U]),
          { fill: "url(#bt-gilt)", stroke: "#9a6c1c", strokeWidth: 0.8 },
        )}
        {/* l'eau du bain : surface claire, reflet */}
        {level > 0.01 && shape("water", surface, { fill: "#9fd0da", opacity: 0.62 })}
        {level > 0.01 &&
          shape(
            "waterHi",
            surface.map((p): Pt3 => [p[0] * 0.55 - 40, p[1] - 0.2, dc + (p[2] - dc) * 0.35 + 0.04]),
            { fill: "#fff", opacity: 0.18 },
          )}
        {/* ombre du rebord sur la paroi du fond */}
        {shape("rimShade", ring(a - WALL, b - WALL / U, (yr) => yr + 1).concat(ring(a - WALL - 8, b - (WALL + 8) / U, (yr) => yr + 16).reverse()), {
          fill: "#000",
          opacity: 0.07,
        })}
      </g>
      {/* arête intérieure du rebord, un peu brillante */}
      {TH.map((_, i) => {
        const l = seg(rimIn[i], rimIn[(i + 1) % N]);
        return l && <line key={`rimHi${i}`} {...l} stroke="#ffffff" strokeWidth={1.1} opacity={0.8} />;
      })}

      {/* flexible gainé de la douche, du mélangeur à la poignée de la douchette */}
      {hoseA && hoseB && (
        <g>
          <path
            d={`M${hoseA.x} ${hoseA.y} C${hoseA.x - 60 * hoseA.s} ${hoseA.y + 10 * hoseA.s} ${hoseB.x - 70 * hoseB.s} ${hoseB.y + 120 * hoseB.s} ${hoseB.x} ${hoseB.y}`}
            fill="none"
            stroke="#8a6a24"
            strokeWidth={Math.max(1.5, 4.4 * hoseA.s)}
            strokeLinecap="round"
          />
          <path
            d={`M${hoseA.x} ${hoseA.y} C${hoseA.x - 60 * hoseA.s} ${hoseA.y + 10 * hoseA.s} ${hoseB.x - 70 * hoseB.s} ${hoseB.y + 120 * hoseB.s} ${hoseB.x} ${hoseB.y}`}
            fill="none"
            stroke="#e8c064"
            strokeWidth={Math.max(0.8, 2.4 * hoseA.s)}
            strokeDasharray={`${2 * hoseA.s} ${1.6 * hoseA.s}`}
          />
        </g>
      )}
      {/* douchette en hauteur, mélangeur au milieu du rebord du fond */}
      {sprite("shower", showerP, <ShowerHead on={showerFlow} />)}
      {mk && (
        <g transform={`translate(${mk.x} ${mk.y}) scale(${mk.s})`}>
          <Mixer hotK={hotK} coldK={coldK} modeK={modeK} {...tapsOn} />
        </g>
      )}
      {/* l'eau : du bec (bain) ou de la pomme (douche), découpée par le devant de la cuve */}
      <clipPath id="bt-water">
        {shape("waterClip", rimIn, {})}
        {backRim && <rect x={-5000} y={-5000} width={10000} height={backRim.y + 5000} />}
      </clipPath>
      <g clipPath="url(#bt-water)">
        <WaterStream from={mouth} to={point([0, landY, mixerP[2] - 0.07])} flow={spoutFlow} />
        <WaterSpray from={face} to={spray} flow={showerFlow} r={face ? 9 * SHOWER_SCALE * face.s : 0} />
      </g>
      {/* vapeur quand l'eau chaude coule seule (au bout de 5 s) */}
      {steamK > 0.02 && sprite("steam", [0, landY - 4, dc], <SteamPlume k={steamK} width={2.2} />)}

      {/* rideau de douche de Noël, fermé au départ */}
      <ShowerCurtain shape={shape} point={point} seg={seg} dc={dc} a={a} b={b} rimY={RIM} active={active} />

    </g>
  );
}

// Pied de lion doré (sprite, origine au sol) : jambe galbée, griffes sur une boule. flip : tourné vers −X.
function ClawFoot({ flip }: { flip: boolean }) {
  return (
    <g transform={flip ? "scale(-1 1)" : undefined}>
      <ellipse cx="0" cy="-1" rx="20" ry="4" fill="#000" opacity="0.3" />
      {/* jambe : part du dessous de la cuve, s'affine, puis s'élargit en patte */}
      <path d="M-13 -46 Q-4 -40 -6 -30 Q-8 -22 -12 -16 L12 -16 Q8 -24 7 -32 Q8 -42 15 -46 Z" fill="url(#bt-gilt)" stroke="#8a5e14" strokeWidth="0.8" />
      <path d="M-4 -42 Q-1 -32 -3 -20" stroke="#fff3c2" strokeWidth="1.6" fill="none" opacity="0.7" strokeLinecap="round" />
      {/* boule et trois griffes */}
      <ellipse cx="0" cy="-8" rx="13" ry="8.5" fill="url(#bt-gilt)" stroke="#8a5e14" strokeWidth="0.8" />
      <path d="M-11 -14 Q-15 -6 -11 -1 Q-8 -7 -7 -13 Z M-3 -16 Q-5 -7 -1 0 Q2 -7 2 -16 Z M6 -15 Q11 -7 9 -1 Q5 -6 4 -14 Z" fill="#d9a53e" stroke="#8a5e14" strokeWidth="0.8" />
      <ellipse cx="-4" cy="-11" rx="3" ry="1.6" fill="#fff6d4" opacity="0.7" />
    </g>
  );
}

// Laiton du mélangeur et de la douche
const BRASS_EDGE = "#8a5e14";
const BRASS_MID = "#d9a940";
const BRASS_HI = "#fff3c2";
export const MIXER_SCALE = 1.6;
export const SHOWER_SCALE = 1.5;
// repères dans les dessins (avant mise à l'échelle) : bouche du bec, sortie du flexible, centre de la pomme
export const MIXER_MOUTH = { x: 0, y: -68.5 };
export const MIXER_HOSE = { x: -31, y: -34.5 };
export const SHOWER_FACE = { x: 0, y: -15 };
export const SHOWER_HOSE = { x: 0, y: 50 };

// tube en laiton : contour sombre, corps, reflet
function brassTube(d: string, w: number, key: string) {
  return (
    <g key={key}>
      <path d={d} fill="none" stroke={BRASS_EDGE} strokeWidth={w + 2} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={BRASS_MID} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      <path
        d={d}
        fill="none"
        stroke={BRASS_HI}
        strokeWidth={w * 0.28}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.75"
        transform={`translate(${-w * 0.22} 0)`}
      />
    </g>
  );
}

// zone de toucher (dessin à l'échelle du sprite)
const hit = (label: string, onClick: (() => void) | undefined) =>
  onClick
    ? {
        pointerEvents: "all" as const,
        style: { cursor: "pointer" },
        role: "button",
        "aria-label": label,
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          onClick();
        },
      }
    : {};

// Mélangeur « téléphone » en laiton, vu de face (sprite, origine sur le rebord, échelle MIXER_SCALE) : deux
// colonnes sur rosaces, corps horizontal, poignées en croix à boutons de porcelaine (chaud rouge à gauche,
// froid bleu à droite) qui tournent d'un huitième de tour à l'ouverture, col de cygne qui monte puis
// revient vers nous au-dessus de la cuve ; au milieu, l'INVERSEUR : bouton de porcelaine à manette, à
// gauche « B » (bain : l'eau sort du bec), à droite « D » (douche : elle sort de la pomme au mur). Le
// flexible de la douche part du bout gauche du corps.
function Mixer({
  hotK,
  coldK,
  modeK,
  onHot,
  onCold,
  onMode,
}: {
  hotK: number;
  coldK: number;
  modeK: number; // 0 bain, 1 douche
  onHot?: () => void;
  onCold?: () => void;
  onMode?: () => void;
}) {
  const lever = -55 + 110 * modeK;
  return (
    <g transform={`scale(${MIXER_SCALE})`}>
      <ellipse cx="0" cy="0.5" rx="40" ry="5" fill="#000" opacity="0.15" />
      {/* colonnes sur rosaces */}
      {[-24, 24].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="-1" rx="9" ry="3" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.7" />
          {brassTube(`M${x} -3 L${x} -30`, 7, `col${x}`)}
          <rect x={x - 5.5} y="-12" width="11" height="3" rx="1.5" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.5" />
        </g>
      ))}
      {/* col de cygne : monte du corps, s'arrondit et revient vers nous ; bouche vue de face */}
      {brassTube("M0 -40 L0 -84", 7, "neck")}
      <ellipse cx="0" cy="-86" rx="8" ry="6.5" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.8" />
      <ellipse cx="-2.5" cy="-88.5" rx="2.6" ry="1.6" fill={BRASS_HI} opacity="0.8" />
      {brassTube("M0 -82 L0 -70", 6.5, "spout")}
      <ellipse cx="0" cy="-68.5" rx="5.2" ry="2.6" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.7" />
      <ellipse cx="0" cy="-68.2" rx="3.2" ry="1.4" fill="#5a3d0c" />
      {/* corps horizontal, embout du flexible à gauche */}
      <rect x="-31" y="-40" width="62" height="11" rx="5.5" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.8" />
      <rect x="-28" y="-38.5" width="56" height="2.2" rx="1.1" fill={BRASS_HI} opacity="0.6" />
      <rect x="-36" y="-38" width="6" height="7" rx="1.5" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.6" />
      {/* inverseur bain / douche */}
      <g {...hit(modeK > 0.5 ? "Inverseur : douche (passer au bain)" : "Inverseur : bain (passer à la douche)", onMode)}>
        <circle cx="0" cy="-30" r="11" fill="transparent" />
        <circle cx="0" cy="-30" r="7.5" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.8" />
        <circle cx="0" cy="-30" r="5.6" fill="#f6f4ee" stroke={BRASS_EDGE} strokeWidth="0.5" />
        <text x="-3.4" y="-31.2" fontSize="3.4" fontWeight="700" textAnchor="middle" fill={modeK < 0.5 ? "#2a2a2a" : "#b0aaa0"} fontFamily="Georgia, serif">
          B
        </text>
        <text x="3.4" y="-31.2" fontSize="3.4" fontWeight="700" textAnchor="middle" fill={modeK > 0.5 ? "#2a2a2a" : "#b0aaa0"} fontFamily="Georgia, serif">
          D
        </text>
        <g transform={`rotate(${lever} 0 -30)`}>
          <path d="M0 -30 L0 -40" stroke={BRASS_EDGE} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M0 -30 L0 -40" stroke={BRASS_MID} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="0" cy="-41" r="2" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.5" />
        </g>
        <circle cx="0" cy="-30" r="2" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.5" />
      </g>
      {/* poignées en croix, boutons de porcelaine ; elles tournent quand on ouvre */}
      {(
        [
          [-24, "#d22f2f", hotK, "Robinet d'eau chaude", onHot],
          [24, "#2f7fd2", coldK, "Robinet d'eau froide", onCold],
        ] as const
      ).map(([x, c, k, label, on]) => (
        <g key={x} transform={`translate(${x} -46)`} {...hit(label, on)}>
          <rect x="-15" y="-18" width="30" height="27" fill="transparent" />
          <rect x="-2.5" y="-1" width="5" height="8" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.5" />
          <g transform={`rotate(${45 * k} 0 -3)`}>
            {brassTube("M-11 -3 L11 -3", 3.6, "h")}
            {brassTube("M0 -14 L0 8", 3.6, "v")}
            {(
              [
                [-12, -3],
                [12, -3],
                [0, -14],
                [0, 8],
              ] as const
            ).map(([ex, ey]) => (
              <circle key={`${ex}${ey}`} cx={ex} cy={ey} r="2.4" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.5" />
            ))}
          </g>
          <circle cx="0" cy="-3" r="4.6" fill="#f6f4ee" stroke={BRASS_EDGE} strokeWidth="0.7" />
          <circle cx="0" cy="-3" r="2.1" fill={c} />
          <circle cx="-1.6" cy="-4.6" r="1" fill="#fff" opacity="0.9" />
        </g>
      ))}
    </g>
  );
}

// Douchette « téléphone » accrochée en hauteur au mur, prête à servir (sprite, origine sur la rosace du
// support, échelle SHOWER_SCALE) : rosace et bras au mur, fourche qui tient la poignée, pomme penchée vers
// la baignoire (on en voit la face percée), flexible qui part du bas de la poignée.
function ShowerHead({ on }: { on: number }) {
  return (
    <g transform={`scale(${SHOWER_SCALE})`}>
      {/* ombre au mur */}
      <ellipse cx="3" cy="22" rx="12" ry="34" fill="#000" opacity="0.1" />
      {/* support : rosace, bras, fourche */}
      <circle cx="0" cy="0" r="7" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.8" />
      <circle cx="-1.8" cy="-1.8" r="2" fill={BRASS_HI} opacity="0.7" />
      {brassTube("M0 4 L0 12", 3.6, "arm")}
      <path d="M-6 9 Q-6 15 0 15 Q6 15 6 9" fill="none" stroke={BRASS_EDGE} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M-6 9 Q-6 15 0 15 Q6 15 6 9" fill="none" stroke={BRASS_MID} strokeWidth="1.8" strokeLinecap="round" />
      {/* poignée, bague, embout du flexible */}
      {brassTube("M0 -4 L0 48", 5.4, "grip")}
      <rect x="-4.5" y="13" width="9" height="3.5" rx="1.5" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.5" />
      <rect x="-3.6" y="46" width="7.2" height="5" rx="1.5" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.5" />
      {/* pomme : collerette, face percée de trous ; plus claire quand l'eau sort */}
      {brassTube("M0 -4 L0 -10", 6, "neck")}
      <ellipse cx="0" cy="-12" rx="15" ry="7" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.9" />
      <ellipse cx="0" cy="-15" rx="12.5" ry="7.5" fill="url(#bt-gilt)" stroke={BRASS_EDGE} strokeWidth="0.8" />
      <ellipse cx="0" cy="-15" rx="10" ry="5.8" fill="#e9dcb2" stroke={BRASS_EDGE} strokeWidth="0.5" />
      {[
        [0, 0],
        [-5, -1],
        [5, -1],
        [-3, -3.4],
        [3, -3.4],
        [-3, 2.8],
        [3, 2.8],
        [-7.4, 1.4],
        [7.4, 1.4],
        [0, -4.4],
        [0, 4],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={-15 + y} r="0.75" fill={on > 0.05 ? "#cfe9f0" : "#7a5a1a"} />
      ))}
      <ellipse cx="-5" cy="-19" rx="3.6" ry="1.4" fill="#fff" opacity="0.45" />
    </g>
  );
}
