"use client";

import { useEffect, useState, type ReactNode } from "react";
import { playEffect } from "@/lib/sound";
import { useTween } from "./anim";
import { SteamPlume, WATER_CSS, WaterStream, useTaps } from "./water";
import { PC_PASSWORD } from "./pcCode";
import { FLOOR, U, type Pt3 } from "./Corridor";
import { makeBox, type PointFn, type RoomShape, type SegFn } from "./Room";
import { HangingTowel, TOWEL_DEFS, TOWEL_FOLDS, foldedTowels } from "./FoldedTowels";
import { takeTowelCard, useTowelCardTaken } from "../cards/boxCard";
import { CardView } from "./Bookcase";
import type { CardRarity } from "../cards/collection";

// Meuble-lavabo contre un mur de côté (X = wallX > 0), centré en d = dc, vu depuis le milieu de la pièce :
// caisson peint bleu canard (corniche, frise à filet doré et coquille, pilastres cannelés, socle sur pieds
// boules) à deux portes à panneau en relief et bouton en laiton : toucher une porte la fait pivoter sur sa
// charnière, l'intérieur apparaît (une étagère, piles de serviettes pliées : FoldedTowels.tsx) ; toucher
// l'intérieur ou la porte la referme. Plan en marbre, vasque en
// porcelaine posée, mélangeur chromé à deux robinets quart de tour (pastilles rouge et bleue), miroir
// cintré à cadre doré ; sur le plan : verre à dents, savon, flacon-pompe ; serviette à rayures à côté.
// Toucher un robinet (tourné vers le mur) l'ouvre d'un quart de tour : l'eau coule dans la vasque ; le
// toucher encore le referme.
// Échelle : 1 m ≈ 333 unités (X et Y), soit 0,67 en profondeur d. Plan à ≈ 85 cm du sol, ≈ 1 m de large.
// Les petits objets posés sont dessinés de face (« sprites », à l'échelle de leur point d'appui) : on les
// voit presque toujours de face, la vue ne tourne que de 45° de part et d'autre.
// Les dégradés (VANITY_DEFS) vont dans les <defs> de la pièce.

const V0 = {
  depth: 170, // profondeur du caisson (X), le plan déborde un peu
  top: FLOOR - 283, // dessus du plan
  slab: 14, // épaisseur du plan
  half: 0.3, // demi-largeur du caisson (d)
};

// bas du cadre du miroir (y) : la faïence de la salle de bain monte jusqu'un peu en dessous
export const MIRROR_BOTTOM = V0.top - 140;

export const VANITY_DEFS = (
  <>
    <linearGradient id="va-paint" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#2f9298" />
      <stop offset="1" stopColor="#1d666c" />
    </linearGradient>
    <linearGradient id="va-panel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#6cc2c0" />
      <stop offset="1" stopColor="#3a9399" />
    </linearGradient>
    <linearGradient id="va-marble" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f7f6f0" />
      <stop offset="0.5" stopColor="#ebe9e1" />
      <stop offset="1" stopColor="#f4f2ec" />
    </linearGradient>
    <linearGradient id="va-porcelain" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#d9dfe0" />
      <stop offset="0.35" stopColor="#ffffff" />
      <stop offset="1" stopColor="#c8d0d2" />
    </linearGradient>
    <radialGradient id="va-bowl" cx="0.62" cy="0.55" r="0.6">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset="0.6" stopColor="#e3e9ea" />
      <stop offset="1" stopColor="#b5c0c3" />
    </radialGradient>
    <linearGradient id="va-chrome" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#7d878d" />
      <stop offset="0.3" stopColor="#f4f8fa" />
      <stop offset="0.55" stopColor="#b9c3c9" />
      <stop offset="1" stopColor="#6c757a" />
    </linearGradient>
    <linearGradient id="va-mirror" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#e6f2f3" />
      <stop offset="0.4" stopColor="#a9c3c6" />
      <stop offset="1" stopColor="#6a878c" />
    </linearGradient>
    <linearGradient id="va-gilt" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f7d98a" />
      <stop offset="0.4" stopColor="#c9952f" />
      <stop offset="0.7" stopColor="#ffe9a8" />
      <stop offset="1" stopColor="#9a6c1c" />
    </linearGradient>
    <linearGradient id="va-glass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#bfe3ea" stopOpacity="0.5" />
      <stop offset="0.3" stopColor="#ffffff" stopOpacity="0.55" />
      <stop offset="0.55" stopColor="#dff1f4" stopOpacity="0.25" />
      <stop offset="1" stopColor="#8fc2cc" stopOpacity="0.55" />
    </linearGradient>
    {TOWEL_DEFS}
    {/* flacon : verre teinté vert, plus clair au milieu (le galbe) */}
    {/* buée sur le miroir : plus dense en bas et sur les bords, où la glace est plus froide */}
    <radialGradient id="va-fog" cx="0.5" cy="0.35" r="0.75">
      <stop offset="0" stopColor="#f2f6f7" stopOpacity="0.55" />
      <stop offset="0.6" stopColor="#eef3f4" stopOpacity="0.8" />
      <stop offset="1" stopColor="#e8eef0" stopOpacity="0.95" />
    </radialGradient>
    <filter id="va-wipe" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="0.7" />
    </filter>
    <linearGradient id="va-bottle" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#1f5c3f" />
      <stop offset="0.3" stopColor="#4fae7f" />
      <stop offset="0.5" stopColor="#3a9468" />
      <stop offset="1" stopColor="#174a32" />
    </linearGradient>
  </>
);

// pastilles des robinets : rouge = eau chaude, bleu = eau froide
export const TAP_HOT = "#d22f2f";
export const TAP_COLD = "#2f7fd2";

export function Vanity({
  shape,
  point,
  seg,
  wallX,
  dc,
  active = true,
}: {
  shape: RoomShape;
  point: PointFn;
  seg: SegFn;
  wallX: number;
  dc: number;
  active?: boolean; // robinets touchables (tourné vers le mur du meuble)
}) {
  // robinets chaud / froid, débit, vapeur et bruit de l'eau : water.tsx (partagé avec la baignoire)
  const { toggle, hotK, coldK, hotOnly, steamK, flow } = useTaps();
  // la buée commence au bout de 10 s d'eau chaude seule ; elle se forme en ~7 s et s'efface plus
  // lentement (~20 s) une fois l'eau chaude coupée
  const [hot10s, setHot10s] = useState(false);
  useEffect(() => {
    if (!hotOnly) return;
    const t = setTimeout(() => setHot10s(true), 10000);
    return () => {
      clearTimeout(t);
      setHot10s(false);
    };
  }, [hotOnly]);
  const fogOn = hotOnly && hot10s;
  const fog = useTween(fogOn ? 1 : 0, fogOn ? 7000 : 20000);
  // portes : ouvertes ou fermées (0 → 1 : elles pivotent en 0,45 s)
  const [doorOpen, setDoorOpen] = useState([false, false]);
  const dk0 = useTween(doorOpen[0] ? 1 : 0, 450);
  const dk1 = useTween(doorOpen[1] ? 1 : 0, 450);
  const dks = [dk0, dk1];
  // carte glissée entre deux serviettes de la pile du haut, porte de gauche (vu de face) : un coin dépasse
  const towelCardTaken = useTowelCardTaken();
  const [shownCard, setShownCard] = useState<{ card: string; rarity: CardRarity; isNew: boolean } | null>(null);
  const toggleDoor = (i: number) => {
    const next = !doorOpen[i];
    playEffect("placard", next);
    setDoorOpen((o) => o.map((v, j) => (j === i ? next : v)));
  };

  const { top, slab, half } = V0;
  const xf = wallX - V0.depth;
  const under = top + slab;
  const box = makeBox(shape);
  // contre un mur de côté, la façade est une face « side » de makeBox et les flancs des faces « front »
  const paint = { front: "#25787b", top: "#3aa0a4", side: "url(#va-paint)" };
  // toucher une porte (ou l'intérieur ouvert) l'ouvre ou la referme
  const doorTouch = (i: number) =>
    active
      ? {
          pointerEvents: "all" as const,
          style: { cursor: "pointer" },
          role: "button",
          "aria-label": doorOpen[i] ? "Refermer la porte" : "Ouvrir la porte",
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            toggleDoor(i);
          },
        }
      : {};
  const marble = { front: "#d8d6cf", top: "url(#va-marble)", side: "#e6e4dd" };
  // quadrilatère dans un plan X = x (façade, mur), de d1 à d2 et de y1 à y2
  const onX = (x: number, d1: number, d2: number, y1: number, y2: number): Pt3[] => [
    [x, y1, d1],
    [x, y1, d2],
    [x, y2, d2],
    [x, y2, d1],
  ];
  // ovale (ou arc de a0 à a1) dans un plan horizontal Y = y : rx en X, rd en d
  const oval = (cx: number, y: number, cd: number, rx: number, rd: number, a0 = 0, a1 = Math.PI * 2, n = 32): Pt3[] =>
    Array.from({ length: a1 - a0 < Math.PI * 2 ? n + 1 : n }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [cx + rx * Math.cos(a), y, cd + rd * Math.sin(a)];
    });
  // petit objet dessiné de face, posé au point p (unités locales = unités X à cette distance)
  const sprite = (key: string, p: Pt3, draw: ReactNode, props?: React.SVGProps<SVGGElement>) => {
    const k = point(p);
    return k ? (
      <g key={key} transform={`translate(${k.x} ${k.y}) scale(${k.s})`} {...props}>
        {draw}
      </g>
    ) : null;
  };
  // tuyau chromé : un trait plein (un dégradé ne s'applique pas au trait d'une ligne droite, sa boîte est
  // plate) et un reflet clair décalé
  const tube = (key: string, a: Pt3, b: Pt3, w: number, stroke = "#a9b3b9") => {
    const l = seg(a, b);
    const k = point(a);
    if (!l || !k) return null;
    const sw = Math.max(1.5, w * k.s);
    return (
      <g key={key}>
        <line {...l} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
        <line x1={l.x1 - sw * 0.18} y1={l.y1 - sw * 0.12} x2={l.x2 - sw * 0.18} y2={l.y2 - sw * 0.12} stroke="#f4f8fa" strokeWidth={sw * 0.28} strokeLinecap="round" opacity="0.8" />
      </g>
    );
  };

  // Façade, de haut en bas : corniche sous le marbre, frise à filet doré et coquille, deux portes entre des
  // pilastres cannelés, traverse basse, socle mouluré sur pieds boules.
  const OY1 = under + 46; // haut des ouvertures (et des portes)
  const OY2 = FLOOR - 40; // bas des ouvertures
  const BASE = FLOOR - 30; // dessus du socle
  const FEET = FLOOR - 16; // dessous du socle, les pieds en dessous
  const stile = 0.036; // montants extérieurs (d), les pilastres y sont posés
  const mull = 0.012; // demi-montant du milieu
  // les deux caissons : ouverture de oA à oB ; charnière au bord extérieur (sgn : sens de la charnière
  // vers le bord libre). Vu de face, les d croissants sont à gauche : le 0 est le caisson de droite.
  const bays = [
    { oA: dc - half + stile, oB: dc - mull, sgn: 1 },
    { oA: dc + mull, oB: dc + half - stile, sgn: -1 },
  ].map((b) => ({ ...b, hinge: b.sgn > 0 ? b.oA : b.oB, W: b.oB - b.oA }));
  const xb = wallX - 14; // fond des caissons
  const SH = Math.round((OY1 + OY2) / 2) + 4; // dessus de l'étagère
  // porte pivotée de th (0 = fermée, ouverte ≈ 110°) : point à la fraction u de la charnière au bord libre,
  // v du haut au bas, décalé de off (unités X) le long de sa normale (off > 0 : devant la face avant)
  const doorX = xf - 0.6;
  const DOOR_T = 5; // épaisseur
  const doorPt = (i: number, th: number, u: number, v: number, off = 0): Pt3 => {
    const { hinge, W, sgn } = bays[i];
    const c = Math.cos(th);
    const s = Math.sin(th);
    return [doorX - u * W * U * s - off * c, OY1 + v * (OY2 - OY1), hinge + u * sgn * W * c - (off * sgn * s) / U];
  };
  // rectangle de la porte en coordonnées (u, v), marges en unités (mu le long de la porte, mv en hauteur)
  const doorRect = (i: number, th: number, mu: number, mv: number, off = 0): Pt3[] => {
    const a = mu / (bays[i].W * U);
    const b = mv / (OY2 - OY1);
    return [
      doorPt(i, th, a, b, off),
      doorPt(i, th, 1 - a, b, off),
      doorPt(i, th, 1 - a, 1 - b, off),
      doorPt(i, th, a, 1 - b, off),
    ];
  };
  // la face avant de la porte se voit-elle ? (normale de la face avant vers la caméra, au milieu de la porte)
  const frontSeen = (i: number, th: number) => {
    const { sgn } = bays[i];
    const m = doorPt(i, th, 0.5, 0.5);
    const nX = -Math.cos(th);
    const nD = -sgn * Math.sin(th);
    return nX * (0 - m[0] / U) + nD * (dc - m[2]) > 0;
  };
  // vasque en porcelaine posée sur le plan
  const bowl = { x: xf + 82, rx: 74, rd: 0.2, h: 34 };
  const bTop = top - bowl.h;
  // flanc visible de la vasque (la moitié tournée vers nous, X < centre), du rebord au pied plus étroit
  const bowlSide = [
    ...oval(bowl.x, bTop, dc, bowl.rx, bowl.rd, Math.PI / 2, (3 * Math.PI) / 2, 16),
    ...oval(bowl.x, top - 0.5, dc, bowl.rx * 0.8, bowl.rd * 0.8, Math.PI / 2, (3 * Math.PI) / 2, 16).reverse(),
  ];
  // mélangeur : colonne derrière la vasque, bec au-dessus d'elle ; robinets de part et d'autre (hh : leur
  // hauteur), le chaud à gauche (vu de face : vers les d croissants), le froid à droite
  const tap = { x: wallX - 30, h: 150, hh: 78 };
  const mouth: Pt3 = [bowl.x + 4, top - tap.h + 20, dc];
  const taps = [
    { which: "hot" as const, d: dc + 0.15, k: hotK, color: TAP_HOT, out: -1 },
    { which: "cold" as const, d: dc - 0.15, k: coldK, color: TAP_COLD, out: 1 },
  ];

  // miroir cintré au-dessus du meuble : contour (u le long du mur, en unités X ; y) d'un rectangle surmonté
  // d'un demi-cercle, demi-largeur w, bas en yb, haut de la partie droite en ys
  const mx = wallX - 1;
  const mir = { w: 120, yb: MIRROR_BOTTOM, ys: top - 370, b: 16 };
  const arch = (w: number, yb: number, ys: number, x: number): Pt3[] => {
    const pts: Pt3[] = [[x, yb, dc - w / U]];
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI + (i / 24) * Math.PI;
      pts.push([x, ys + w * Math.sin(a), dc + (w * Math.cos(a)) / U]);
    }
    pts.push([x, yb, dc + w / U]);
    return pts;
  };
  const archLine = (w: number, yb: number, ys: number, x: number) => {
    const pts = arch(w, yb, ys, x).map((p) => point(p));
    return pts.every(Boolean) ? pts.map((p, i) => `${i ? "L" : "M"}${p!.x} ${p!.y}`).join(" ") + "Z" : null;
  };
  const glassW = mir.w - mir.b;
  const moulding = archLine(mir.w - mir.b * 0.45, mir.yb - mir.b * 0.45, mir.ys, mx - 0.8);
  // ornement plaqué sur un plan X = constante (mur, façade) : le dessin de face (x vers la droite vu de
  // face, soit vers les d décroissants ; y vers le bas) est posé par une transformation affine calculée au
  // point p, pour suivre le mur quand on regarde de biais
  const onPlane = (key: string, p: Pt3, draw: ReactNode) => {
    const o = point(p);
    const a = point([p[0], p[1], p[2] - 20 / U]);
    const b = point([p[0], p[1] + 20, p[2]]);
    if (!o || !a || !b) return null;
    const m = [(a.x - o.x) / 20, (a.y - o.y) / 20, (b.x - o.x) / 20, (b.y - o.y) / 20, o.x, o.y];
    return (
      <g key={key} transform={`matrix(${m.join(" ")})`}>
        {draw}
      </g>
    );
  };

  return (
    <g pointerEvents="none">
      <style>{WATER_CSS}</style>
      {shownCard && <CardView card={shownCard.card} rarity={shownCard.rarity} isNew={shownCard.isNew} onClose={() => setShownCard(null)} />}

      {/* miroir : ombre, cadre doré mouluré, filet sombre, glace et reflets, ornement en coquille */}
      {shape("mShadow", arch(mir.w + 4, mir.yb + 12, mir.ys + 8, mx), { fill: "#000", opacity: 0.18 })}
      {shape("mFrame", arch(mir.w, mir.yb, mir.ys, mx - 0.5), { fill: "url(#va-gilt)" })}
      {moulding && <path d={moulding} fill="none" stroke="#fff3c8" strokeWidth={1.2} opacity={0.7} />}
      {shape("mFillet", arch(glassW + 3, mir.yb - mir.b + 3, mir.ys, mx - 0.9), { fill: "#6b4a14" })}
      {shape("mGlass", arch(glassW, mir.yb - mir.b, mir.ys, mx - 1), { fill: "url(#va-mirror)" })}
      {shape(
        "mHi1",
        [
          [mx - 1.5, mir.ys - 20, dc + 0.13],
          [mx - 1.5, mir.ys - 20, dc + 0.08],
          [mx - 1.5, mir.ys + 150, dc - 0.06],
          [mx - 1.5, mir.ys + 150, dc - 0.01],
        ],
        { fill: "#fff", opacity: 0.3 },
      )}
      {shape(
        "mHi2",
        [
          [mx - 1.5, mir.ys + 10, dc + 0.02],
          [mx - 1.5, mir.ys + 10, dc + 0.0],
          [mx - 1.5, mir.ys + 120, dc - 0.13],
          [mx - 1.5, mir.ys + 120, dc - 0.11],
        ],
        { fill: "#fff", opacity: 0.22 },
      )}
      {/* buée : voile blanc sur la glace, quelques coulures quand elle est épaisse */}
      {fog > 0.01 && shape("mFog", arch(glassW, mir.yb - mir.b, mir.ys, mx - 1.2), { fill: "url(#va-fog)", opacity: fog * 0.85 })}
      {fog > 0.55 &&
        [
          [0.07, 60],
          [-0.05, 90],
          [-0.15, 45],
        ].map(([dd, len], i) => {
          const y0 = mir.yb - mir.b - 8 - len * (1 - (fog - 0.55) / 0.45);
          const l = seg([mx - 1.4, y0 - 20, dc + dd], [mx - 1.4, y0, dc + dd]);
          return l && <line key={`drip${i}`} {...l} stroke="#9fb9bd" strokeWidth={1.4} strokeLinecap="round" opacity={(fog - 0.55) * 1.6} />;
        })}
      {/* le code de l'ordinateur du bureau, écrit au doigt dans le coin en bas à droite : la buée ne prend
          pas là où le doigt est passé, on y voit la glace (vu de face : vers les d décroissants) */}
      {fog > 0.05 &&
        sprite(
          "fogCode",
          [mx - 1.3, mir.yb - mir.b - 16, dc - 0.11],
          <g opacity={Math.min(1, fog * 1.3)} filter="url(#va-wipe)" transform="rotate(-6)">
            <text
              x="0"
              y="0"
              textAnchor="middle"
              fontSize="30"
              fontFamily="'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive"
              fill="#a3bec2"
              stroke="#8eaaae"
              strokeWidth="0.8"
            >
              {PC_PASSWORD}
            </text>
          </g>,
        )}
      {onPlane("crest", [mx - 1, mir.ys - mir.w, dc], <Shell />)}

      {/* anneau porte-serviette et serviette à rayures (rouge et bleue), à côté du meuble */}
      {sprite("towel", [mx, top - 170, dc + half + 0.17], <HangingTowel bands={[TAP_HOT, TAP_COLD]} />)}

      {/* caisson peint, retrait sombre sous le socle */}
      {box("body", xf, wallX, under, FEET, dc - half, dc + half, paint)}
      {shape("toe", onX(xf + 16, dc - half, dc + half, FEET, FLOOR), { fill: "#0f3537" })}
      {/* corniche moulurée sous le marbre, gorge sombre dessous */}
      {box("cornice", xf - 5, wallX, under, under + 7, dc - half - 0.01, dc + half + 0.01, {
        front: "#2a8085",
        top: "#3aa0a4",
        side: "#3d9ca0",
      })}
      {shape("corniceSh", onX(xf - 0.5, dc - half, dc + half, under + 7, under + 10), { fill: "#0f3a3c", opacity: 0.5 })}
      {/* frise : panneau en creux, filet doré, coquille (celle du miroir) au milieu */}
      {shape("frieze", onX(xf - 0.5, dc - half + stile, dc + half - stile, under + 14, under + 38), { fill: "url(#va-panel)" })}
      {shape("friezeGilt", onX(xf - 0.8, dc - half + stile + 0.018, dc + half - stile - 0.018, under + 19, under + 33), {
        fill: "none",
        stroke: GILT,
        strokeWidth: 1.3,
      })}
      {onPlane("friezeShell", [xf - 1, under + 31, dc], <Shell scale={0.6} />)}

      {/* les caissons : fermés, l'ombre du jeu autour des portes ; ouverts, l'intérieur (fond, flanc, sol,
          étagère, piles de serviettes pliées). Toucher l'intérieur referme la porte. */}
      {bays.map((b, i) => {
        if (dks[i] < 0.001) return shape(`gap${i}`, onX(xf - 0.2, b.oA, b.oB, OY1, OY2), { fill: "#0c2829" });
        const t = doorTouch(i);
        const mid = (b.oA + b.oB) / 2;
        const sw = 0.095; // demi-largeur des piles
        const wallAt = dc > b.oA ? b.oA : dc < b.oB ? b.oB : null;
        const [A, B, C, D] = TOWEL_FOLDS;
        const lower = i ? [D, C, B] : [A, B, C];
        const upper = i ? [B, A] : [C, D];
        // tout l'intérieur est découpé par l'ouverture : on le voit de haut, le fond remonterait sur la frise
        return (
          <g key={`in${i}`} clipPath={`url(#va-open${i})`}>
            <clipPath id={`va-open${i}`}>{shape(`clip${i}`, onX(xf - 0.2, b.oA, b.oB, OY1, OY2), {})}</clipPath>
            {shape(`back${i}`, onX(xb, b.oA, b.oB, OY1, OY2), { fill: "#93a8a0", ...t })}
            {shape(`backSh${i}`, onX(xb - 0.3, b.oA, b.oB, OY1, OY1 + 30), { fill: "#000", opacity: 0.2 })}
            {shape(`shelfSh${i}`, onX(xb - 0.3, b.oA, b.oB, SH + 7, SH + 24), { fill: "#000", opacity: 0.16 })}
            {wallAt !== null &&
              shape(
                `wall${i}`,
                [
                  [xf, OY1, wallAt],
                  [xb, OY1, wallAt],
                  [xb, OY2, wallAt],
                  [xf, OY2, wallAt],
                ],
                { fill: "#8ea39b" },
              )}
            {shape(
              `floor${i}`,
              [
                [xf, OY2, b.oA],
                [xb, OY2, b.oA],
                [xb, OY2, b.oB],
                [xf, OY2, b.oB],
              ],
              { fill: "#c3cfc8", ...t },
            )}
            {foldedTowels({ box, shape, key: `towelA${i}`, x: xf + 14, yBase: OY2, dA: mid - sw, dB: mid + sw, folds: lower, depth: 100 })}
            {box(`shelf${i}`, xf + 5, xb, SH, SH + 7, b.oA, b.oB, { front: "#b6c4bd", top: "#dfe6e0", side: "#cbd5cf" })}
            {foldedTowels({ box, shape, key: `towelB${i}`, x: xf + 18, yBase: SH, dA: mid - sw, dB: mid + sw, folds: upper, depth: 95 })}
            {/* coin de carte (dos argenté) qui dépasse à peine entre les deux serviettes du haut */}
            {i === 1 && !towelCardTaken && dks[i] > 0.6 && (
              <g
                pointerEvents="all"
                role="button"
                aria-label="Un coin de carte dépasse"
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  const c = takeTowelCard();
                  playEffect("carte", c.isNew);
                  setShownCard(c);
                }}
              >
                {(() => {
                  const y = SH - upper[0].h - 0.4;
                  const cd1 = mid + 0.035;
                  const cd2 = mid + 0.065;
                  return (
                    <>
                      {/* zone de toucher, plus large que le coin */}
                      {shape("tcHit", [[xf + 6, y - 10, cd1 - 0.03], [xf + 6, y - 10, cd2 + 0.03], [xf + 6, y + 10, cd2 + 0.03], [xf + 6, y + 10, cd1 - 0.03]], { fill: "transparent" })}
                      {shape("tcCorner", [[xf + 14, y, cd1 + 0.006], [xf + 14, y, cd2], [xf + 19, y, cd2], [xf + 19, y, cd1]], { fill: "#d4d7db" })}
                      {shape("tcEdge", [[xf + 14, y, cd1 + 0.006], [xf + 14, y, cd2], [xf + 14, y + 0.8, cd2], [xf + 14, y + 0.8, cd1 + 0.006]], { fill: "#a3a9b1" })}
                    </>
                  );
                })()}
              </g>
            )}
            {/* pénombre du haut du caisson, sous la frise */}
            {shape(`topSh${i}`, onX(xf - 0.25, b.oA, b.oB, OY1, OY1 + 10), { fill: "#000", opacity: 0.25 })}
          </g>
        );
      })}

      {/* pilastres cannelés sur les montants extérieurs, chapiteau et base dorés */}
      {[
        [dc - half + 0.006, dc - half + stile - 0.006],
        [dc + half - stile + 0.006, dc + half - 0.006],
      ].map(([a, z], j) => (
        <g key={`pil${j}`}>
          {shape(`pil${j}`, onX(xf - 1.5, a, z, OY1 - 4, OY2 + 4), { fill: "#2b8589" })}
          {[0.28, 0.5, 0.72].map((f) => {
            const l = seg([xf - 1.8, OY1 + 10, a + (z - a) * f], [xf - 1.8, OY2 - 10, a + (z - a) * f]);
            return l && <line key={f} {...l} stroke="#164c4f" strokeWidth={1.6} strokeLinecap="round" />;
          })}
          {shape(`pilCap${j}`, onX(xf - 2.2, a - 0.004, z + 0.004, OY1 - 8, OY1 + 1), { fill: "url(#va-gilt)" })}
          {shape(`pilFoot${j}`, onX(xf - 2.2, a - 0.004, z + 0.004, OY2 - 1, OY2 + 8), { fill: "url(#va-gilt)" })}
        </g>
      ))}

      {/* socle mouluré à filet doré, pieds boules */}
      {box("base", xf - 6, xf + 2, BASE, FEET, dc - half - 0.012, dc + half + 0.012, {
        front: "#1c5f62",
        top: "#3aa0a4",
        side: "url(#va-paint)",
      })}
      {shape("baseGilt", onX(xf - 6.4, dc - half - 0.012, dc + half + 0.012, BASE + 3, BASE + 5), { fill: "url(#va-gilt)" })}
      {[-1, 1].map((s) =>
        sprite(
          `foot${s}`,
          [xf + 4, FLOOR, dc + s * (half - 0.03)],
          <g>
            <ellipse cx="0" cy="-1" rx="17" ry="3.5" fill="#000" opacity="0.25" />
            <ellipse cx="0" cy="-7" rx="12" ry="7.5" fill="url(#va-paint)" />
            <ellipse cx="-3.5" cy="-9.5" rx="4" ry="2.5" fill="#fff" opacity="0.25" />
            <rect x="-9" y="-16" width="18" height="4" rx="1.5" fill="url(#va-gilt)" />
          </g>,
        ),
      )}

      {/* portes à panneau en relief (biseaux éclairés d'en haut à gauche), filet doré, bouton en laiton ;
          elles pivotent sur leur charnière (bord extérieur) jusqu'à ≈ 110° : on voit alors leur face
          intérieure, avec ses charnières */}
      {bays.map((b, i) => {
        const th = dks[i] * 1.92;
        const front = frontSeen(i, th);
        const t = doorTouch(i);
        const O = doorRect(i, th, 16, 16);
        const I = doorRect(i, th, 27, 27);
        const [hingeC, freeC] = i ? ["#4aa3a5", "#1d5a5d"] : ["#1d5a5d", "#4aa3a5"];
        const k = point(doorPt(i, th, 1 - 16 / (b.W * U), 0.2, 2));
        return (
          <g key={`door${i}`}>
            {th > 0.02 &&
              shape(
                `dEdge${i}`,
                [doorPt(i, th, 1, 0), doorPt(i, th, 1, 1), doorPt(i, th, 1, 1, -DOOR_T), doorPt(i, th, 1, 0, -DOOR_T)],
                { fill: "#1a5558", ...t },
              )}
            {front ? (
              <>
                {shape(`dFace${i}`, doorRect(i, th, 0, 0), { fill: "url(#va-paint)", ...t })}
                {shape(`dBevT${i}`, [O[0], O[1], I[1], I[0]], { fill: "#66b8b9" })}
                {shape(`dBevB${i}`, [I[3], I[2], O[2], O[3]], { fill: "#15494c" })}
                {shape(`dBevH${i}`, [O[0], I[0], I[3], O[3]], { fill: hingeC })}
                {shape(`dBevF${i}`, [I[1], O[1], O[2], I[2]], { fill: freeC })}
                {shape(`dField${i}`, I, { fill: "url(#va-panel)" })}
                {shape(`dGilt${i}`, doorRect(i, th, 34, 34, 0.3), { fill: "none", stroke: GILT, strokeWidth: 1.2 })}
                {k && (
                  <g transform={`translate(${k.x} ${k.y}) scale(${k.s})`} {...t}>
                    <circle cx="1.5" cy="2" r="7.5" fill="#000" opacity="0.3" />
                    <circle r="6.5" fill="url(#va-gilt)" stroke="#7a5414" strokeWidth="1" />
                    <circle r="3.2" fill="#f7d98a" />
                    <circle cx="-2" cy="-2" r="1.6" fill="#fff8dc" />
                  </g>
                )}
              </>
            ) : (
              <>
                {shape(`dBack${i}`, doorRect(i, th, 0, 0, -DOOR_T), { fill: "#1d6164", ...t })}
                {shape(`dBackFr${i}`, doorRect(i, th, 10, 10, -DOOR_T - 0.3), { fill: "none", stroke: "#2f8589", strokeWidth: 1.2 })}
                {[0.08, 0.82].map((v) =>
                  shape(
                    `dHinge${i}-${v}`,
                    [
                      doorPt(i, th, 0, v, -DOOR_T - 0.4),
                      doorPt(i, th, 0.07, v, -DOOR_T - 0.4),
                      doorPt(i, th, 0.07, v + 0.1, -DOOR_T - 0.4),
                      doorPt(i, th, 0, v + 0.1, -DOOR_T - 0.4),
                    ],
                    { fill: "url(#va-gilt)" },
                  ),
                )}
              </>
            )}
          </g>
        );
      })}

      {/* plan en marbre qui déborde, chant clair */}
      {box("top", xf - 10, wallX, top, under, dc - half - 0.035, dc + half + 0.035, marble)}
      {shape("edgeHi", onX(xf - 10.5, dc - half - 0.035, dc + half + 0.035, top + 2, top + 4), { fill: "#fff", opacity: 0.7 })}

      {/* verre à dents, au fond du plan : les brosses descendent jusqu'au fond, on les voit à travers */}
      {sprite(
        "cup",
        [xf + 128, top, dc - half + 0.03],
        <g>
          <ellipse cx="0" cy="0" rx="13" ry="3" fill="#000" opacity="0.12" />
          <path d="M-4 -4 L-17 -92" stroke={TAP_HOT} strokeWidth="4.5" strokeLinecap="round" />
          <rect x="-21.5" y="-106" width="8" height="15" rx="2.5" fill="#f4f4f4" stroke="#d6d6d6" strokeWidth="0.8" transform="rotate(-8 -17.5 -98)" />
          <path d="M4 -4 L14 -98" stroke={TAP_COLD} strokeWidth="4.5" strokeLinecap="round" />
          <rect x="10" y="-112" width="8" height="15" rx="2.5" fill="#f4f4f4" stroke="#d6d6d6" strokeWidth="0.8" transform="rotate(6 14 -104)" />
          {/* le verre par-dessus, translucide : fond épais, reflets */}
          <path d="M-14 -58 L-11 0 L11 0 L14 -58 Z" fill="url(#va-glass)" stroke="#9cc7cf" strokeWidth="1.2" />
          <path d="M-11 0 L11 0 L11.3 -6 L-11.3 -6 Z" fill="#cfe9ee" opacity="0.7" />
          <path d="M-9 -52 L-7.5 -10" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <ellipse cx="0" cy="-58" rx="14" ry="3.5" fill="none" stroke="#c8e6ec" strokeWidth="1.2" />
        </g>,
      )}

      {/* mélangeur chromé : socle, colonne, bec en col de cygne */}
      {tube("tapBase", [tap.x, top - 0.5, dc], [tap.x, top - 8, dc], 26, "#8a949a")}
      {tube("tapCol", [tap.x, top - 6, dc], [tap.x, top - tap.h, dc], 13)}
      {tube("tapSpout", [tap.x, top - tap.h, dc], [bowl.x + 10, top - tap.h - 4, dc], 11)}
      {tube("tapMouth", [bowl.x + 10, top - tap.h - 4, dc], mouth, 11)}
      {sprite("tapNeck", [tap.x, top - tap.h, dc], <ellipse cx="0" cy="-2" rx="9" ry="7" fill="#c3ccd1" stroke="#8a949a" strokeWidth="1.5" />)}
      {/* robinets quart de tour : tête chromée à pastille, tige qui pivote d'un quart de tour (fermé : le
          long du mur, vers l'extérieur ; ouvert : vers nous) */}
      {taps.map((t) => {
        const a = (t.k * Math.PI) / 2;
        const L = 30;
        const tipX = t.out * (6 + L * Math.cos(a));
        const tipY = 2 + 10 * Math.sin(a);
        return (
          <g key={t.which}>
            {tube(`stem-${t.which}`, [tap.x, top - 0.5, t.d], [tap.x, top - tap.hh + 4, t.d], 12)}
            {sprite(
              `head-${t.which}`,
              [tap.x - 6, top - tap.hh, t.d],
              <g>
                <rect x="-10" y="-14" width="20" height="24" rx="5" fill="url(#va-chrome)" stroke="#7d878d" strokeWidth="1" />
                <line x1={t.out * 6} y1="2" x2={tipX} y2={tipY} stroke="#a9b3b9" strokeWidth="6" strokeLinecap="round" />
                <line x1={t.out * 6} y1="0.5" x2={tipX} y2={tipY - 1.5} stroke="#f4f8fa" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
                <circle cx={tipX} cy={tipY} r={4.5 + 1.5 * Math.sin(a)} fill="#c3ccd1" stroke="#7d878d" strokeWidth="1" />
                {/* pastille émaillée sur le dessus */}
                <ellipse cx="0" cy="-14" rx="8" ry="4" fill={t.color} stroke="#fff" strokeWidth="1.2" />
                <ellipse cx="-2.4" cy="-15.2" rx="2.6" ry="1.2" fill="#fff" opacity="0.7" />
                {/* zone de toucher, plus large que le robinet (doigt) */}
                <rect x="-42" y="-34" width="84" height="60" fill="transparent" />
              </g>,
              active
                ? {
                    pointerEvents: "all",
                    style: { cursor: "pointer" },
                    role: "button",
                    "aria-label": t.which === "hot" ? "Robinet d'eau chaude" : "Robinet d'eau froide",
                    onClick: (e) => {
                      e.stopPropagation();
                      toggle(t.which);
                    },
                  }
                : undefined,
            )}
          </g>
        );
      })}

      {/* vasque en porcelaine posée : ombre, flanc, rebord, cuvette, bonde */}
      {shape("bowlShadow", oval(bowl.x + 4, top - 0.3, dc, bowl.rx * 0.95, bowl.rd * 0.95), { fill: "#000", opacity: 0.12 })}
      {shape("bowlSide", bowlSide, { fill: "url(#va-porcelain)" })}
      {shape("bowlRim", oval(bowl.x, bTop, dc, bowl.rx, bowl.rd), { fill: "#fbfdfd", stroke: "#cdd5d7", strokeWidth: 1 })}
      {shape("bowlIn", oval(bowl.x + 4, bTop - 0.2, dc, bowl.rx * 0.84, bowl.rd * 0.84), { fill: "url(#va-bowl)" })}
      {shape("drain", oval(bowl.x + 10, bTop - 0.3, dc, 7, 0.016), { fill: "#8a949a", stroke: "#5c6468", strokeWidth: 1 })}
      <WaterStream from={point(mouth)} to={point([bowl.x + 10, bTop - 0.4, dc])} flow={flow} />
      {/* vapeur de l'eau chaude (rouge seul) : volutes floues qui montent de la vasque vers le miroir */}
      {steamK > 0.02 &&
        sprite(
          "steam",
          [bowl.x + 10, bTop - 6, dc],
          <SteamPlume k={steamK} />,
        )}

      {/* savon rose dans sa coupelle */}
      {sprite(
        "soap",
        [xf + 34, top, dc + half - 0.08],
        <g>
          <ellipse cx="0" cy="-3" rx="24" ry="6" fill="#d9dfe0" />
          <path d="M-24 -3 Q0 6 24 -3 L22 -7 L-22 -7 Z" fill="#c3cbcd" />
          <rect x="-15" y="-17" width="30" height="12" rx="6" fill="#f2b6c6" />
          <rect x="-11" y="-16" width="14" height="3" rx="1.5" fill="#fff" opacity="0.6" />
        </g>,
      )}
      {/* flacon-pompe en verre vert : épaules arrondies, étiquette, pompe chromée, reflets */}
      {sprite(
        "bottle",
        [xf + 110, top, dc + half - 0.04],
        <g>
          <ellipse cx="0" cy="0" rx="15" ry="3" fill="#000" opacity="0.15" />
          <path d="M-14 0 L-14 -46 Q-14 -58 -6 -61 L-6 -66 L6 -66 L6 -61 Q14 -58 14 -46 L14 0 Q0 3 -14 0 Z" fill="url(#va-bottle)" stroke="#123a27" strokeWidth="0.8" />
          {/* étiquette crème, deux lignes et une feuille */}
          <rect x="-11" y="-38" width="22" height="24" rx="2" fill="#f4ede2" />
          <path d="M-3 -30 Q0 -36 4 -31 Q0 -27 -3 -30 Z" fill="#3f9a6e" />
          <path d="M-7 -23 H7 M-5 -19 H5" stroke="#8a7a62" strokeWidth="1.2" />
          {/* reflets du verre */}
          <path d="M-9 -50 Q-11 -30 -9 -6" stroke="#fff" strokeWidth="2.4" fill="none" opacity="0.45" strokeLinecap="round" />
          <path d="M9 -48 L9 -42" stroke="#fff" strokeWidth="1.4" opacity="0.3" strokeLinecap="round" />
          {/* pompe : bague, tige, tête et bec */}
          <rect x="-7.5" y="-71" width="15" height="7" rx="2" fill="url(#va-chrome)" stroke="#7d878d" strokeWidth="0.6" />
          <rect x="-2" y="-80" width="4" height="10" fill="#c3ccd1" />
          <rect x="-7" y="-87" width="14" height="8" rx="3" fill="url(#va-chrome)" stroke="#7d878d" strokeWidth="0.6" />
          <path d="M6 -85 H17 Q19 -85 19 -82.5" stroke="#a9b3b9" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>,
      )}
    </g>
  );
}

// filet doré (frise et portes du meuble)
const GILT = "#d9b45a";

// coquille dorée : en haut du miroir et au milieu de la frise du meuble
function Shell({ scale = 1 }: { scale?: number }) {
  return (
    <g transform={`scale(${scale})`}>
      <path d="M-26 6 Q-24 -18 0 -24 Q24 -18 26 6 Q14 0 0 2 Q-14 0 -26 6 Z" fill="url(#va-gilt)" stroke="#9a6c1c" strokeWidth="1.2" />
      <path d="M0 2 L0 -20 M-8 2 L-14 -15 M8 2 L14 -15 M-15 4 L-22 -6 M15 4 L22 -6" stroke="#9a6c1c" strokeWidth="1.2" />
    </g>
  );
}
