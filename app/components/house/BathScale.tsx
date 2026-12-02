"use client";

import type { ReactNode } from "react";
import { CardMini } from "../cards/XmasCard";
import { ClockKeyArt, DoorKeyArt } from "./Bookcase";
import { LOUPE_BOX, LoupeArt } from "./Magnifier";
import { SCALE_DROP_CLASS, SCALE_WEIGHT, clearScale, useOnScale, type ScaleItem } from "./scaleStore";
import { FLOOR, U, type Pt3 } from "./Corridor";
import { ROOM, type RoomShape, type SegFn } from "./Room";
import { mixHex } from "./FoldedTowels";

// Pèse-personne rétro posé au sol, en vraie perspective (≈ 32 × 32 cm, 4 cm d'épaisseur) : plateau aux
// coins très arrondis en émail crème, tranche éclairée selon son orientation, liseré chromé, cadran rond
// sous verre côté mur (graduations, aiguille rouge
// sur 0, cache central). at : centre au sol [X, d] ; toward : sens de la pièce en X (−1 : vers les X
// décroissants, pour un pèse-personne contre le mur de droite).

const EXP = 4.5;
// taille du cadran (1 = taille d'origine), dans la pièce et en gros plan
const DIAL = 0.75;
const N = 40;

export function BathScale({
  shape,
  seg,
  at: [cx, cd],
  toward = -1,
  onOpen,
}: {
  shape: RoomShape;
  seg: SegFn;
  at: [number, number];
  toward?: 1 | -1;
  onOpen?: () => void; // toucher : gros plan
}) {
  const touch = onOpen
    ? {
        pointerEvents: "all" as const,
        style: { cursor: "pointer" },
        role: "button",
        "aria-label": "Regarder le pèse-personne",
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          onOpen();
        },
      }
    : {};
  const HX = 54; // demi-taille (unités X), même chose en d
  const TOP = FLOOR - 14;
  // repère local : u vers la pièce, v le long du mur (d)
  const P = (u: number, v: number, y: number): Pt3 => [cx + toward * u, y, cd + v / U];
  const sp = (t: number) => Math.sign(t) * Math.abs(t) ** (2 / EXP);
  const ring = (r: number, y: number) =>
    Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2;
      return P(r * sp(Math.cos(a)), r * sp(Math.sin(a)), y);
    });
  const ellipse = (u0: number, v0: number, ru: number, rv: number, y: number, n = 20) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return P(u0 + ru * Math.cos(a), v0 + rv * Math.sin(a), y);
    });
  const out: ReactNode[] = [];

  // ombre au sol
  out.push(shape("scSh", ring(HX + 8, FLOOR - 0.4), { fill: "#000", opacity: 0.22 }));
  // tranche : facettes tournées vers nous, éclairées selon l'orientation
  const top = ring(HX, TOP);
  const bot = ring(HX - 3, FLOOR - 1);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const tX = (top[j][0] - top[i][0]) / U;
    const tD = top[j][2] - top[i][2];
    const l = Math.hypot(tX, tD) || 1;
    // contour parcouru dans un sens qui dépend de toward : normale extérieure = celle qui s'éloigne du centre
    let nX = tD / l;
    let nD = -tX / l;
    const mX = (top[i][0] + top[j][0]) / 2;
    const mD = (top[i][2] + top[j][2]) / 2;
    if (nX * (mX - cx) / U + nD * (mD - cd) < 0) {
      nX = -nX;
      nD = -nD;
    }
    const vX = -mX / U;
    const vD = ROOM.CAM - mD;
    const vl = Math.hypot(vX, vD) || 1;
    const dot = (nX * vX + nD * vD) / vl;
    if (dot <= 0) continue;
    const c = mixHex("#8f8573", "#e9dfca", 0.3 + 0.7 * dot);
    out.push(shape(`scS${i}`, [top[i], top[j], bot[j], bot[i]], { fill: c, stroke: c, strokeWidth: 0.4 }));
  }
  // plateau, liseré chromé
  out.push(shape("scTop", top, { fill: "#f1e8d6", ...touch }));
  top.forEach((p, i) => {
    const l = seg(p, top[(i + 1) % N]);
    if (l) out.push(<line key={`scR${i}`} {...l} stroke="#c9d1d6" strokeWidth={1.6} />);
  });
  // cadran : lunette chromée, fond blanc, graduations, aiguille rouge sur 0, cache, reflet du verre
  const DU = -38; // côté mur
  const K = DIAL; // taille du cadran
  out.push(shape("scBez", ellipse(DU, 0, 17 * K, 17 * K, TOP - 0.3, 28), { fill: "#b8c2c8", stroke: "#7d878d", strokeWidth: 0.8 }));
  out.push(shape("scFace", ellipse(DU, 0, 14 * K, 14 * K, TOP - 0.5, 28), { fill: "#fbfaf4" }));
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const r1 = (k % 5 ? 11.5 : 9.5) * K;
    const l = seg(P(DU + r1 * Math.cos(a), r1 * Math.sin(a), TOP - 0.7), P(DU + 13 * K * Math.cos(a), 13 * K * Math.sin(a), TOP - 0.7));
    if (l) out.push(<line key={`scT${k}`} {...l} stroke="#2a2a2a" strokeWidth={k % 5 ? 0.6 : 1} />);
  }
  // on monte dessus face au mur : le 0, en haut du cadran pour qui lit, est côté mur
  const needle = seg(P(DU, 0, TOP - 0.9), P(DU - 11 * K, 0, TOP - 0.9));
  if (needle) out.push(<line key="scNeedle" {...needle} stroke="#d22f2f" strokeWidth={1.4} strokeLinecap="round" />);
  out.push(shape("scCap", ellipse(DU, 0, 2.2, 2.2, TOP - 1, 10), { fill: "#7d878d" }));
  out.push(shape("scGlass", ellipse(DU - 5 * K, -5 * K, 5 * K, 2.2 * K, TOP - 1.1, 12), { fill: "#fff", opacity: 0.5 }));

  return <g pointerEvents="none">{out}</g>;
}

// Gros plan (vue de dessus, à plat) : plateau crème aux coins arrondis, liseré chromé, cadran gradué de 0 à
// 150 kg sous verre, aiguille rouge. Le plateau reçoit les objets de la poche (Pocket.tsx, scaleStore.ts) :
// l'objet posé y est dessiné, l'aiguille sursaute puis se cale sur son poids ; le toucher le reprend.
export function ScaleZoomArt() {
  const item = useOnScale();
  const C = { x: 200, y: 98 };
  const R = 86;
  // 0 en bas à gauche, 150 en bas à droite, en passant par le haut : 300° de course
  const A0 = -240;
  const SPAN = 300;
  const ang = (kg: number) => ((A0 + (SPAN * kg) / 150) * Math.PI) / 180;
  const pt = (kg: number, r: number) => ({ x: C.x + r * Math.cos(ang(kg)), y: C.y + r * Math.sin(ang(kg)) });
  // plateau : superellipse
  const plate = Array.from({ length: 80 }, (_, i) => {
    const a = (i / 80) * Math.PI * 2;
    const sp = (t: number) => Math.sign(t) * Math.abs(t) ** (2 / 4.5);
    return `${200 + 180 * sp(Math.cos(a))},${200 + 180 * sp(Math.sin(a))}`;
  }).join(" ");
  const n0 = pt(0, R - 16);
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label="Le pèse-personne vu de dessus">
      <defs>
        <radialGradient id="scz-top" cx="0.4" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#fbf5e8" />
          <stop offset="1" stopColor="#e3d7bf" />
        </radialGradient>
        <linearGradient id="scz-chrome" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef3f5" />
          <stop offset="0.45" stopColor="#9aa5ab" />
          <stop offset="0.7" stopColor="#f4f8fa" />
          <stop offset="1" stopColor="#6c757a" />
        </linearGradient>
      </defs>
      <polygon points={plate} fill="url(#scz-chrome)" transform="translate(200 200) scale(1.03) translate(-200 -200)" />
      <polygon points={plate} fill="url(#scz-top)" className={SCALE_DROP_CLASS} />
      <style>{NEEDLE_CSS}</style>
      {/* cadran (réduit à 75 % autour de son centre) */}
      <g transform={`translate(${C.x} ${C.y}) scale(${DIAL}) translate(${-C.x} ${-C.y})`}>
      <circle cx={C.x} cy={C.y} r={R + 10} fill="url(#scz-chrome)" stroke="#6c757a" strokeWidth="1.5" />
      <circle cx={C.x} cy={C.y} r={R} fill="#fdfcf6" />
      {Array.from({ length: 151 }, (_, kg) => {
        const big = kg % 10 === 0;
        const mid = kg % 5 === 0;
        const a = pt(kg, R - 2);
        const b = pt(kg, R - (big ? 14 : mid ? 10 : 6));
        return <line key={kg} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={kg >= 100 ? "#b3262e" : "#222"} strokeWidth={big ? 1.6 : 0.7} />;
      })}
      {Array.from({ length: 16 }, (_, i) => {
        const kg = i * 10;
        const p = pt(kg, R - 26);
        return (
          <text key={kg} x={p.x} y={p.y + 3.5} fontSize="10" textAnchor="middle" fontFamily="Georgia, serif" fill={kg >= 100 ? "#b3262e" : "#222"}>
            {kg}
          </text>
        );
      })}
      <text x={C.x} y={C.y + 36} fontSize="11" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fill="#555">
        kg
      </text>
      {/* aiguille : sur 0, ou sur le poids de l'objet posé ; elle sursaute quand on pose quelque chose */}
      <g transform={`rotate(${(SPAN * (item ? SCALE_WEIGHT[item.kind] : 0)) / 150} ${C.x} ${C.y})`}>
        <g key={item ? JSON.stringify(item) : "vide"} className={item ? "sc-bounce" : undefined} style={{ transformOrigin: `${C.x}px ${C.y}px`, transformBox: "view-box" }}>
          <line x1={C.x} y1={C.y} x2={n0.x} y2={n0.y} stroke="#d22f2f" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </g>
      <circle cx={C.x} cy={C.y} r="6" fill="url(#scz-chrome)" stroke="#6c757a" />
      {/* reflet du verre */}
      <path d={`M${C.x - 60} ${C.y - 40} Q${C.x - 20} ${C.y - 80} ${C.x + 40} ${C.y - 66}`} stroke="#fff" strokeWidth="8" fill="none" opacity="0.45" strokeLinecap="round" />
      </g>
      {/* l'objet posé sur le plateau : le toucher le remet dans la poche */}
      {item && (
        <g
          className="sc-item"
          role="button"
          aria-label="Reprendre l'objet"
          style={{ cursor: "pointer" }}
          onClick={(e) => {
            e.stopPropagation();
            clearScale();
          }}
        >
          <ScaleItemArt item={item} />
        </g>
      )}
    </svg>
  );
}

const NEEDLE_CSS = `
.sc-bounce { animation: sc-bounce 1.3s cubic-bezier(0.3, 0.7, 0.4, 1); }
@keyframes sc-bounce {
  0% { transform: rotate(0deg); }
  18% { transform: rotate(16deg); }
  40% { transform: rotate(-6deg); }
  62% { transform: rotate(3deg); }
  82% { transform: rotate(-1deg); }
  100% { transform: rotate(0deg); }
}
.sc-item { animation: sc-drop 0.35s ease-out; }
@keyframes sc-drop { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
`;

// dessin de l'objet posé, au milieu du bas du plateau (ombre portée dessous)
function ScaleItemArt({ item }: { item: ScaleItem }) {
  const shadow = (rx: number, ry: number) => <ellipse cx="203" cy="282" rx={rx} ry={ry} fill="#000" opacity="0.18" />;
  switch (item.kind) {
    case "key":
    case "officeKey":
      return (
        <>
          {shadow(70, 12)}
          <svg x="120" y="250" width="160" height="51.2" viewBox="-50 -16 100 32" overflow="visible">
            <g transform="rotate(-12)">{item.kind === "key" ? <ClockKeyArt /> : <DoorKeyArt />}</g>
          </svg>
        </>
      );
    case "loupe": {
      const h = 150;
      const w = (h * LOUPE_BOX.w) / LOUPE_BOX.h;
      return (
        <>
          {shadow(w * 0.45, 14)}
          <svg x={200 - w / 2} y={205} width={w} height={h} viewBox={`0 0 ${LOUPE_BOX.w} ${LOUPE_BOX.h}`} overflow="visible">
            <LoupeArt />
          </svg>
        </>
      );
    }
    case "card":
      return (
        <>
          {shadow(58, 12)}
          <svg x="150" y="200" width="100" height="140" viewBox="0 0 250 350">
            <g transform="rotate(-6 125 175)">
              <CardMini rarity={item.rarity} x={0} y={0} w={250} id={`sc-${item.u}`} card={item.id} />
            </g>
          </svg>
        </>
      );
  }
}
