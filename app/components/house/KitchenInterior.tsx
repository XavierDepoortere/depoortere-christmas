"use client";

import { useEffect, useMemo, useState } from "react";
import { rng } from "@/lib/rng";
import RoomViewport from "./RoomViewport";
import AdventCalendar from "../advent/AdventCalendar";
import KitchenGifts from "./KitchenGifts";
import KitchenCloseup, { GIFT_LIST, capName, ideasOf, type GiftIdeaRow, type SaveIdeas } from "./KitchenCloseups";
import { READY_GIFT_DAYS, readOpenedDays } from "../advent/gifts";

// Cuisine de Noël (2e maison, à droite du sapin), repère x∈[-100, 1100] × y∈[0, 800].
//   casseroles + fenêtre + plan de travail (pain d'épices) | cuisinière (four, marmite) | horloge, étagères, table (bûche)
const VIEW_X0 = -100;
const VIEW_W = 1650; // élargie à droite pour le sapin (x jusqu'à 1550)
// arrêts des flèches sur mobile : gauche (buffet) · centre (gazinière) · droite (table) · tout à droite (sapin)
const FOCUS_POINTS = [VIEW_X0, 500, 880, 1400];
const STOVE_CX = 500;

// --- Perspective du sol et des meubles --------------------------------------------
// Point de fuite (500, 380). Profondeur Z en « carreaux » : le mur est à Z=10 (y=600),
// chaque carreau vers l'avant rapproche le sol (y augmente) et l'élargit.
const VP = { x: 500, y: 380 };
const FOCAL = 400;
const EYE = 5.5; // hauteur de l'œil, en carreaux
const WALL_Z = 10;
const proj = (X: number, Z: number, height = 0) => ({
  x: VP.x + (FOCAL * X) / Z,
  y: VP.y + (FOCAL * (EYE - height)) / Z,
});

// Carrelage en perspective (rouge / crème), des colonnes assez larges pour les écrans larges
function PerspectiveFloor() {
  const tiles = useMemo(() => {
    const out: { pts: string; red: boolean; z: number }[] = [];
    for (let z = WALL_Z; z > 4.4; z -= 1) {
      const z2 = z - 1;
      for (let X = -70; X < 70; X++) {
        const a = proj(X, z);
        const b = proj(X + 1, z);
        const c = proj(X + 1, z2);
        const d = proj(X, z2);
        if (Math.max(a.x, b.x, c.x, d.x) < -1600 || Math.min(a.x, b.x, c.x, d.x) > 2600) continue;
        out.push({
          pts: `${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`,
          red: (X + z) % 2 === 0,
          z,
        });
      }
    }
    return out;
  }, []);
  return (
    <g>
      {tiles.map((t, k) => (
        <polygon
          key={k}
          points={t.pts}
          fill={t.red ? "#a8222e" : "#efe3c8"}
          stroke="#cdbfa3"
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      ))}
      {/* léger reflet sur chaque rangée */}
      {[...new Set(tiles.map((t) => t.z))].map((z) => {
        const y = proj(0, z - 0.15).y;
        return <rect key={z} x="-1500" y={y - 1} width="4000" height="1.2" fill="#fff" opacity="0.12" />;
      })}
    </g>
  );
}

function Steam({ x, y, scale = 1, delay = 0 }: { x: number; y: number; scale?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {[0, 1, 2].map((k) => (
        <path
          key={k}
          className="ki-steam"
          d={`M${(k - 1) * 8} 0 q-6 -10 0 -20 q6 -10 0 -20`}
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          style={{ animationDelay: `${delay + k * 0.7}s` }}
        />
      ))}
    </g>
  );
}

// Boîte posée contre le mur (profondeur : un carreau, de Z=9 à Z=10), entre deux x de façade.
function wallBox(left: number, right: number, height: number) {
  const zF = WALL_Z - 1;
  const XL = ((left - VP.x) * zF) / FOCAL;
  const XR = ((right - VP.x) * zF) / FOCAL;
  return {
    fTL: proj(XL, zF, height),
    fTR: proj(XR, zF, height),
    fBL: proj(XL, zF, 0),
    fBR: proj(XR, zF, 0),
    bTL: proj(XL, WALL_Z, height),
    bTR: proj(XR, WALL_Z, height),
    bBR: proj(XR, WALL_Z, 0),
  };
}

function Window() {
  // grande fenêtre : cadre 180 × 240, bas du rebord aligné sur le haut de la crédence
  const X = 145;
  const Y = 190;
  const W = 180;
  const H = 240;
  const P = 12; // épaisseur du cadre
  const flakes = useMemo(() => {
    const r = rng(12);
    return Array.from({ length: 16 }, () => ({ x: X + P + 4 + r() * (W - 2 * P - 8), d: r() * 4, s: 1 + r() * 1.5 }));
  }, []);
  const mid = Y + H * 0.5;
  return (
    <g>
      <rect x={X} y={Y} width={W} height={H} rx="6" fill="#f4ead6" />
      <rect x={X + P} y={Y + P} width={W - 2 * P} height={H - 2 * P} fill="url(#ki-night)" />
      <clipPath id="ki-pane">
        <rect x={X + P} y={Y + P} width={W - 2 * P} height={H - 2 * P} />
      </clipPath>
      <g clipPath="url(#ki-pane)">
        <circle cx={X + W * 0.72} cy={Y + H * 0.2} r="15" fill="#fff8e1" />
        {/* toits enneigés au loin */}
        <path
          d={`M${X + P} ${Y + H - 40} l24 -18 l24 18 l22 -13 l22 13 l26 -22 l30 22 l14 -8 V${Y + H - P} H${X + P}Z`}
          fill="#2a2240"
        />
        <path d={`M${X + P} ${Y + H - 26} Q ${X + W / 2} ${Y + H - 40} ${X + W - P} ${Y + H - 26} V${Y + H - P} H${X + P}Z`} fill="#e8f0ff" />
        <rect x={X + 34} y={Y + H - 50} width="6" height="6" fill="#ffcf6e" />
        <rect x={X + 108} y={Y + H - 48} width="6" height="6" fill="#ffcf6e" />
        {flakes.map((f, k) => (
          <circle key={k} cx={f.x} cy={Y + P + 2} r={f.s} fill="#fff" className="ki-flake" style={{ animationDelay: `${-f.d}s` }} />
        ))}
        {/* givre dans les coins */}
        <path
          d={`M${X + P} ${Y + H - P} q22 -8 30 -24 q5 16 20 24Z M${X + W - P} ${Y + P} q-18 5 -26 20 q-3 -13 -16 -20Z`}
          fill="rgba(255,255,255,0.55)"
        />
      </g>
      <path d={`M${X + W / 2} ${Y + P} V${Y + H - P} M${X + P} ${mid} H${X + W - P}`} stroke="#f4ead6" strokeWidth="7" />
      {/* flocons en papier collés */}
      {[
        [X + 44, Y + 52],
        [X + W - 44, Y + H * 0.7],
      ].map(([fx, fy], k) => (
        <g key={k} transform={`translate(${fx} ${fy})`} stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
          <path d="M0 -12 V12 M-10.5 -6 L10.5 6 M-10.5 6 L10.5 -6" />
          <path d="M0 -12 l-3.5 3.5 M0 -12 l3.5 3.5 M0 12 l-3.5 -3.5 M0 12 l3.5 -3.5" />
        </g>
      ))}
      {/* rideaux bistrot vichy (moitié basse) */}
      <rect x={X - 10} y={mid} width={W + 20} height="7" rx="3.5" fill="#a87444" />
      <path
        d={`M${X + 5} ${mid + 7} H${X + W / 2} V${mid + 68} Q ${X + W * 0.4} ${mid + 78} ${X + W * 0.29} ${mid + 68} Q ${X + W * 0.17} ${mid + 78} ${X + 5} ${mid + 68}Z`}
        fill="url(#ki-gingham)"
      />
      <path
        d={`M${X + W / 2} ${mid + 7} H${X + W - 5} V${mid + 68} Q ${X + W * 0.83} ${mid + 78} ${X + W * 0.71} ${mid + 68} Q ${X + W * 0.6} ${mid + 78} ${X + W / 2} ${mid + 68}Z`}
        fill="url(#ki-gingham)"
      />
      {/* rebord + petit pot de houx */}
      <rect x={X - 12} y={Y + H - 2} width={W + 24} height="12" rx="3" fill="#e9dcc0" />
      <path d={`M${X + W / 2 - 13} ${Y + H - 2} h26 l-3 -18 h-20z`} fill="#c0161f" />
      <path d={`M${X + W / 2} ${Y + H - 20} l-9 -9 m9 9 l9 -10 m-9 10 v-13`} stroke="#1f6b45" strokeWidth="3" strokeLinecap="round" />
      <circle cx={X + W / 2 - 2} cy={Y + H - 31} r="2.8" fill="#d01c2a" />
      <circle cx={X + W / 2 + 3} cy={Y + H - 29} r="2.8" fill="#d01c2a" />
    </g>
  );
}

function SHook({ x }: { x: number }) {
  // crochet en S accroché à la barre (y 251) ; l'extrémité basse arrive à y 266
  return (
    <path
      d={`M${x} 249 q4 0 4 4 q0 4 -4 4 q-4 0 -4 4.5 q0 4.5 4 4.5`}
      stroke="#3d3a38"
      strokeWidth="1.8"
      fill="none"
      strokeLinecap="round"
    />
  );
}

function CopperPans() {
  // casseroles en cuivre suspendues par le manche, fond tourné vers nous
  const pans = [
    { x: -20, r: 20, l: 30 },
    { x: 38, r: 28, l: 36 },
    { x: 98, r: 16, l: 26 },
  ];
  const HOOK_Y = 266;
  return (
    <g>
      {/* barre murale + supports */}
      {[-62, 112].map((bx) => (
        <rect key={bx} x={bx - 3} y="238" width="6" height="14" rx="1.5" fill="#5e4630" />
      ))}
      <rect x="-72" y="248" width="194" height="5" rx="2.5" fill="#8c6a45" />
      <rect x="-70" y="248.6" width="190" height="1.4" rx="0.7" fill="rgba(255,255,255,0.3)" />
      <circle cx="-73" cy="250.5" r="4" fill="#6b4f33" />
      <circle cx="123" cy="250.5" r="4" fill="#6b4f33" />

      {/* louche en bois */}
      <g>
        <SHook x={-55} />
        <path d={`M-55 ${HOOK_Y - 3} V326`} stroke="#a87444" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="-55" cy={HOOK_Y + 1} r="1.6" fill="#5e4630" />
        <path d="M-66 326 a11 10 0 0 0 22 0Z" fill="#c49a6c" stroke="#8a5f38" strokeWidth="1.5" />
        <path d="M-62 328 a7 5 0 0 0 9 3" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </g>

      {pans.map((p, k) => {
        const cy = HOOK_Y + p.l + p.r;
        return (
          <g key={k}>
            {/* ombre portée sur le mur */}
            <circle cx={p.x + 4} cy={cy + 5} r={p.r} fill="rgba(0,0,0,0.14)" />
            <SHook x={p.x} />
            {/* manche en laiton avec trou de suspension */}
            <rect x={p.x - 3.5} y={HOOK_Y - 5} width="7" height={p.l + 8} rx="3.5" fill="#9a5a28" />
            <rect x={p.x - 1.2} y={HOOK_Y - 3} width="1.6" height={p.l + 4} rx="0.8" fill="rgba(255,255,255,0.25)" />
            <circle cx={p.x} cy={HOOK_Y} r="2" fill="#2e2016" />
            {/* rebord, fond martelé, cercles de tournage */}
            <circle cx={p.x} cy={cy} r={p.r} fill="#8a4318" />
            <circle cx={p.x} cy={cy} r={p.r - 3} fill="url(#ki-copper)" />
            <circle cx={p.x} cy={cy} r={p.r * 0.62} fill="none" stroke="rgba(90,40,10,0.22)" strokeWidth="1" />
            <circle cx={p.x} cy={cy} r={p.r * 0.3} fill="none" stroke="rgba(90,40,10,0.18)" strokeWidth="1" />
            {/* rivets du manche */}
            <circle cx={p.x - 2.4} cy={cy - p.r + 5} r="1.3" fill="#5a2e14" />
            <circle cx={p.x + 2.4} cy={cy - p.r + 5} r="1.3" fill="#5a2e14" />
            {/* reflet en arc */}
            <path
              d={`M${p.x - p.r * 0.7} ${cy - p.r * 0.05} A${p.r * 0.72} ${p.r * 0.72} 0 0 1 ${p.x - p.r * 0.1} ${cy - p.r * 0.7}`}
              stroke="rgba(255,240,220,0.55)"
              strokeWidth={Math.max(2, p.r * 0.14)}
              fill="none"
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </g>
  );
}

const COUNTER = { left: -80, right: 340, height: 2.4 };

function Counter() {
  const { fTL, fTR, fBL, fBR, bTL, bTR, bBR } = wallBox(COUNTER.left, COUNTER.right, COUNTER.height);
  const lip = 10; // épaisseur du plan de travail
  const DOORS = 5;
  const doorW = (fTR.x - fTL.x) / DOORS;
  return (
    <g>
      {/* crédence derrière le buffet */}
      <rect x={bTL.x} y="440" width={bTR.x - bTL.x} height={bTL.y - 440} fill="url(#ki-tiles)" />
      {/* ombre portée sur le sol */}
      <polygon points={`${fBL.x - 4},${fBL.y} ${fBR.x},${fBR.y} ${fBR.x + 30},${fBR.y + 10} ${fBL.x + 6},${fBL.y + 10}`} fill="rgba(0,0,0,0.18)" />
      {/* flanc droit (visible : le buffet est à gauche du point de fuite) */}
      <polygon points={`${fTR.x},${fTR.y + lip} ${bTR.x},${bTR.y + lip} ${bBR.x},${bBR.y} ${fBR.x},${fBR.y}`} fill="#24543e" />
      {/* façade + portes (calculées pour tenir dans la façade) */}
      <rect x={fTL.x} y={fTL.y + lip} width={fTR.x - fTL.x} height={fBL.y - fTL.y - lip} fill="#2f6b4f" />
      {Array.from({ length: DOORS }, (_, k) => {
        const dx = fTL.x + k * doorW;
        return (
          <g key={k}>
            <rect x={dx + 5} y={fTL.y + lip + 8} width={doorW - 10} height={fBL.y - fTL.y - lip - 18} rx="3" fill="#357a5a" stroke="#24543e" strokeWidth="2" />
            <rect x={dx + doorW / 2 - 6} y={fTL.y + lip + 14} width="12" height="4" rx="2" fill="#e0b04a" />
          </g>
        );
      })}
      <rect x={fBL.x} y={fBL.y - 6} width={fBR.x - fBL.x} height="6" fill="#1f4d3a" />
      {/* dessus du plan de travail (fuit vers le mur), tranche droite, chant avant */}
      <polygon points={`${bTL.x},${bTL.y} ${bTR.x},${bTR.y} ${fTR.x},${fTR.y} ${fTL.x},${fTL.y}`} fill="#ddb889" />
      <polygon points={`${fTR.x},${fTR.y} ${bTR.x},${bTR.y} ${bTR.x},${bTR.y + lip} ${fTR.x},${fTR.y + lip}`} fill="#a87c50" />
      <rect x={fTL.x - 2} y={fTL.y} width={fTR.x - fTL.x + 2} height={lip} fill="#c49a6c" />
      <rect x={fTL.x - 2} y={fTL.y} width={fTR.x - fTL.x + 2} height="2.5" fill="#efd3a6" />
      {/* sac de farine */}
      <path d="M-72 514 q-6 -40 6 -58 h40 q12 18 6 58z" fill="#efe6d2" />
      <path d="M-68 464 h40" stroke="#b9a27a" strokeWidth="3" />
      <text x="-48" y="496" textAnchor="middle" fontSize="10" fontWeight="700" fill="#8a6440">
        FARINE
      </text>
      {/* rouleau à pâtisserie */}
      <rect x="160" y="500" width="70" height="12" rx="6" fill="#d8b07a" />
      <rect x="148" y="503" width="14" height="6" rx="3" fill="#a87444" />
      <rect x="228" y="503" width="14" height="6" rx="3" fill="#a87444" />
      {/* maison en pain d'épices sur sa planche (à gauche, sous les casseroles) */}
      <g transform="translate(58 514)">
        <rect x="-64" y="-6" width="128" height="8" rx="3" fill="#a87444" />
        <rect x="-44" y="-56" width="88" height="50" fill="#b8733a" />
        <path d="M-52 -54 L0 -96 L52 -54Z" fill="#8f5527" />
        <path d="M-52 -54 L0 -96 L52 -54" stroke="#fff" strokeWidth="5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M-46 -60 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0" stroke="#fff" strokeWidth="2.5" fill="none" />
        <rect x="-10" y="-34" width="20" height="28" rx="10" fill="#6b3d1a" />
        <rect x="-34" y="-46" width="16" height="14" fill="#ffd166" stroke="#fff" strokeWidth="2" />
        <rect x="18" y="-46" width="16" height="14" fill="#ffd166" stroke="#fff" strokeWidth="2" />
        {[-36, -20, 20, 36].map((bx, k) => (
          <circle key={k} cx={bx} cy={-14} r={3.2} fill={["#c0161f", "#1f6b45", "#4fc3f7", "#ffd166"][k]} />
        ))}
        <circle cx="0" cy="-74" r="5" fill="#c0161f" />
        <path d="M-60 -2 l6 -10 l6 10z M48 -2 l6 -12 l6 12z" fill="#1f6b45" />
      </g>
    </g>
  );
}

const STOVE = { left: 380, right: 620, height: 2.6 };

// Note « idées cadeaux » scotchée sur la hotte : en petit, quelques lignes lisibles de loin
// (prénom + idée, tronqués) ; un clic ouvre la liste complète en gros plan.
function HoodNote({ ideas, onOpen }: { ideas: GiftIdeaRow[]; onOpen: () => void }) {
  const lines = ideas
    .flatMap((p) => ideasOf(p).map((idea) => `${capName(p.name)} : ${idea}`))
    .slice(0, 6)
    .map((s) => (s.length > 22 ? s.slice(0, 21) + "…" : s));
  return (
    <g className="ki-list" role="button" aria-label="Voir la liste des idées cadeaux" onClick={onOpen}>
      <g transform="rotate(-4 500 235)">
        {/* ombre portée sur l'inox */}
        <rect x="471" y="196" width="64" height="84" rx="1.5" fill="rgba(60,40,10,0.22)" />
        {/* feuille + bord déchiré en haut */}
        <path d="M468 196 l4 -2 l4 2 l4 -2 l4 2 l4 -2 l4 2 l4 -2 l4 2 l4 -2 l4 2 l4 -2 l4 2 l4 -2 l4 2 l4 -2 V277 H468Z" fill="#fffdf3" />
        {[0, 1, 2, 3, 4, 5, 6].map((k) => (
          <path key={k} d={`M468 ${215 + k * 9} H532`} stroke="#9cb8d8" strokeWidth="0.6" />
        ))}
        <path d="M476 196 V277" stroke="#e08a90" strokeWidth="0.8" />
        <text x="500" y="209" textAnchor="middle" fontSize="8.5" fill="#c0161f" fontFamily="'Segoe Print','Bradley Hand','Comic Sans MS',cursive" fontWeight="700">
          Idées cadeaux
        </text>
        {lines.length
          ? lines.map((s, k) => (
              <text key={k} x="479" y={213.5 + k * 9} fontSize="4.6" fill="#24345f" fontFamily="'Segoe Print','Bradley Hand','Comic Sans MS',cursive">
                {s}
              </text>
            ))
          : [0, 1, 2, 3].map((k) => (
              // pas encore d'idées : gribouillis
              <path key={k} d={`M480 ${212 + k * 9} q4 -3 8 0 t8 0 t8 0 t8 0 t${8 - k * 2} 0`} stroke="#24345f" strokeWidth="0.7" fill="none" opacity="0.6" />
            ))}
        {/* ruban adhésif */}
        <rect x="488" y="189" width="24" height="9" fill="rgba(238,222,176,0.8)" transform="rotate(5 500 193)" />
        {/* crayon accroché par une ficelle */}
        <path d="M532 262 q6 10 4 22" stroke="#7a5a3a" strokeWidth="0.7" fill="none" />
        <g transform="rotate(12 538 292)">
          <rect x="535" y="282" width="5" height="20" fill="#d01c2a" />
          <rect x="535" y="282" width="5" height="3" fill="#c99532" />
          <path d="M535 302 h5 l-2.5 6z" fill="#f2d2a0" />
          <path d="M536.8 306 h1.4 l-0.7 2z" fill="#333" />
        </g>
      </g>
    </g>
  );
}

function Stove({ ideas, onOpenList }: { ideas: GiftIdeaRow[]; onOpenList: () => void }) {
  const { fTL, fTR, fBL, fBR, bTL, bTR } = wallBox(STOVE.left, STOVE.right, STOVE.height);
  const topY = (fTL.y + bTL.y) / 2; // milieu du dessus, où l'on pose la marmite
  const burner = (X: number, z: number) => {
    const c = proj(X, z, STOVE.height);
    const rx = (0.55 * FOCAL) / z;
    return { cx: c.x, cy: c.y, rx, ry: rx * 0.22 };
  };
  return (
    <g>
      <defs>
        {/* inox crème bombé : lumière à gauche, bords qui tournent dans l'ombre */}
        <linearGradient id="ki-hood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c9b58a" />
          <stop offset="0.3" stopColor="#fbf3df" />
          <stop offset="0.55" stopColor="#efe2c4" />
          <stop offset="1" stopColor="#bfa979" />
        </linearGradient>
        <linearGradient id="ki-duct" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#bba67a" />
          <stop offset="0.35" stopColor="#f6ecd4" />
          <stop offset="1" stopColor="#c7b386" />
        </linearGradient>
        <linearGradient id="ki-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc95" />
          <stop offset="0.5" stopColor="#c99532" />
          <stop offset="1" stopColor="#7d5a1c" />
        </linearGradient>
        <radialGradient id="ki-hoodlight" cx="0.5" cy="0" r="1">
          <stop offset="0" stopColor="#fff1c2" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff1c2" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* conduit jusqu'au plafond (frise dorée) */}
      <rect x="474" y="70" width="52" height="102" fill="url(#ki-duct)" />
      <rect x="470" y="72" width="60" height="6" rx="2" fill="url(#ki-brass)" />
      <rect x="472" y="118" width="56" height="4" rx="1.5" fill="url(#ki-brass)" opacity="0.9" />
      {/* ombre de la hotte sur le mur */}
      <path d="M418 308 L448 176 H570 L600 308Z" fill="rgba(70,45,15,0.16)" />
      {/* hotte : face avant + arêtes des pans */}
      <path d="M410 300 L440 170 H560 L590 300Z" fill="url(#ki-hood)" />
      <path d="M440 170 L410 300 M560 170 L590 300" stroke="rgba(90,65,25,0.35)" strokeWidth="1.5" />
      <path d="M466 170 L452 300 M534 170 L548 300" stroke="rgba(90,65,25,0.12)" strokeWidth="1.2" />
      <path d="M468 170 L454 300" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
      {/* bandeau du haut en laiton */}
      <rect x="436" y="164" width="128" height="9" rx="2.5" fill="url(#ki-brass)" />
      <path d="M439 165.5 H561" stroke="#fff6d6" strokeWidth="0.8" opacity="0.8" />
      {/* lèvre en laiton, rivets, et dessous (grille) entrevu d'en bas */}
      <path d="M404 308 H596 L586 318 H414Z" fill="#3a2c1c" />
      {Array.from({ length: 15 }, (_, k) => (
        <path key={k} d={`M${420 + k * 11.4} 309 v8`} stroke="#6a5638" strokeWidth="1.2" />
      ))}
      <rect x="404" y="296" width="192" height="12" rx="4" fill="url(#ki-brass)" />
      <path d="M408 297.5 H592" stroke="#fff6d6" strokeWidth="0.9" opacity="0.8" />
      {Array.from({ length: 8 }, (_, k) => (
        <circle key={k} cx={418 + k * 23.4} cy="302.5" r="1.6" fill="#8a6520" stroke="#f6dc95" strokeWidth="0.5" />
      ))}
      {/* lampe de hotte : lumière douce sur le carrelage */}
      <ellipse cx="500" cy="318" rx="110" ry="70" fill="url(#ki-hoodlight)" />
      <HoodNote ideas={ideas} onOpen={onOpenList} />
      {/* guirlande d'oranges séchées */}
      <path d="M400 312 Q 500 345 600 312" stroke="#7a5a3a" strokeWidth="1.5" fill="none" />
      {[0.1, 0.27, 0.44, 0.61, 0.78, 0.92].map((t, k) => {
        const ox = 400 + t * 200;
        const oy = 312 + Math.sin(t * Math.PI) * 24;
        return k % 2 ? (
          <g key={k}>
            <circle cx={ox} cy={oy + 7} r={8} fill="#f08a24" />
            <circle cx={ox} cy={oy + 7} r={5.5} fill="#f7b25a" />
            <path d={`M${ox} ${oy + 2} v10 M${ox - 5} ${oy + 7} h10`} stroke="#f08a24" strokeWidth="0.8" />
          </g>
        ) : (
          <g key={k}>
            <rect x={ox - 2.5} y={oy} width="5" height="16" rx="2" fill="#8a4a20" />
            <path d={`M${ox - 7} ${oy + 2} l7 -5 l7 5`} stroke="#1f6b45" strokeWidth="3" fill="none" />
            <circle cx={ox} cy={oy - 1} r="2.2" fill="#d01c2a" />
          </g>
        );
      })}

      {/* carrelage mural derrière la gazinière, jusqu'à la hotte */}
      <rect x={bTL.x} y="340" width={bTR.x - bTL.x} height={bTL.y - 340} fill="url(#ki-tiles)" />
      {/* étagère avec sel/poivre */}
      <rect x="404" y="398" width="192" height="6" rx="2" fill="#a87444" />
      <rect x="424" y="382" width="10" height="16" rx="3" fill="#f4f8ff" />
      <rect x="438" y="382" width="10" height="16" rx="3" fill="#3a2a20" />

      {/* ombre au sol */}
      <polygon points={`${fBL.x - 6},${fBL.y} ${fBR.x + 6},${fBR.y} ${fBR.x + 14},${fBR.y + 10} ${fBL.x - 14},${fBL.y + 10}`} fill="rgba(0,0,0,0.22)" />
      {/* dessus en fonte (fuit vers le mur) avec les feux */}
      <polygon points={`${bTL.x},${bTL.y} ${bTR.x},${bTR.y} ${fTR.x},${fTR.y} ${fTL.x},${fTL.y}`} fill="#2a1a10" />
      {[
        burner(-1.4, 9.35),
        burner(1.4, 9.35),
        burner(-1.4, 9.75),
        burner(1.4, 9.75),
      ].map((b, k) => (
        <g key={k}>
          <ellipse cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} fill="none" stroke="#5a4a40" strokeWidth="2" />
          <ellipse cx={b.cx} cy={b.cy} rx={b.rx * 0.5} ry={b.ry * 0.5} fill="#3a2a20" />
        </g>
      ))}
      {/* façade en fonte émaillée */}
      <rect x={fTL.x} y={fTL.y} width={fTR.x - fTL.x} height={fBL.y - fTL.y} rx="6" fill="#1f4d3a" />
      <rect x={fTL.x} y={fTL.y} width={fTR.x - fTL.x} height="4" fill="#2f6b4f" />
      {[420, 455, 545, 580].map((kx) => (
        <g key={kx}>
          <circle cx={kx} cy={fTL.y + 14} r={6.5} fill="#e9dcc0" />
          <path d={`M${kx} ${fTL.y + 14} v-5`} stroke="#5a4a30" strokeWidth="2" />
        </g>
      ))}
      <rect x="486" y={fTL.y + 8} width="28" height="11" rx="3" fill="#c99532" />
      {/* porte du four : poignée en haut, vitre qui rougeoie dessous, plaque de biscuits */}
      <rect x={fTL.x + 18} y={fTL.y + 28} width={fTR.x - fTL.x - 36} height={fBL.y - fTL.y - 42} rx="8" fill="#163a2b" stroke="#c99532" strokeWidth="3" />
      <rect x={fTL.x + 36} y={fTL.y + 48} width={fTR.x - fTL.x - 72} height={fBL.y - fTL.y - 72} rx="6" fill="url(#ki-oven)" className="ki-oven" />
      <rect x={fTL.x + 46} y={fBL.y - 34} width={fTR.x - fTL.x - 92} height="5" rx="2" fill="#5a3a20" />
      {[445, 475, 505, 535, 560].map((bx, k) => {
        const by = fBL.y - 34;
        return (
          <g key={bx}>
            {k % 2 ? (
              <path d={`M${bx} ${by - 1} a6 6 0 1 1 0.1 0`} fill="#b8733a" />
            ) : (
              <path d={`M${bx} ${by - 13} l3 6 l7 1 l-5 4 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -4 l7 -1z`} fill="#c98a4a" />
            )}
          </g>
        );
      })}
      <rect x={fTL.x + 36} y={fTL.y + 48} width={fTR.x - fTL.x - 72} height="14" rx="6" fill="rgba(255,255,255,0.12)" />
      {/* poignée en haut de la porte (le torchon de la case 16 est plié dessus) */}
      <rect x={fTL.x + 50} y={fTL.y + 31} width={fTR.x - fTL.x - 100} height="7" rx="3.5" fill="#c99532" />
      {/* pieds */}
      <rect x={fBL.x + 8} y={fBL.y} width="16" height="8" fill="#1a1a1a" />
      <rect x={fBR.x - 24} y={fBR.y} width="16" height="8" fill="#1a1a1a" />

      {/* marmite de chocolat chaud, posée sur le dessus */}
      <g transform={`translate(0 ${topY - 420})`}>
        <rect x="430" y="386" width="80" height="34" rx="6" fill="#a83224" />
        <rect x="424" y="382" width="92" height="8" rx="4" fill="#c0402e" />
        <path d="M424 396 h-10 M516 396 h10" stroke="#7a2418" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="470" cy="384" rx="40" ry="5" fill="#5a2e14" />
        <path d="M488 384 l20 -44" stroke="#c49a6c" strokeWidth="4" strokeLinecap="round" />
        <Steam x={462} y={376} />
      </g>
      {/* bouilloire */}
      <g transform={`translate(0 ${topY - 420})`}>
        <path d="M540 420 q-4 -34 22 -38 q26 4 22 38z" fill="#c0161f" />
        <path d="M584 404 q14 -4 18 -16" stroke="#c0161f" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M546 388 q16 -22 32 0" stroke="#2a1a10" strokeWidth="3" fill="none" />
        <circle cx="562" cy="382" r="4" fill="#2a1a10" />
        <path d="M552 400 h20" stroke="#ffd166" strokeWidth="2" />
        <Steam x={604} y={384} scale={0.6} delay={0.4} />
      </g>
    </g>
  );
}

function Clock() {
  return (
    <g>
      <rect x="652" y="170" width="56" height="170" rx="8" fill="#6b3d1a" />
      <path d="M648 176 Q 680 140 712 176Z" fill="#7d4a22" />
      <circle cx="680" cy="210" r="22" fill="#f4ead6" stroke="#c99532" strokeWidth="3" />
      {[0, 1, 2, 3].map((k) => (
        <circle key={k} cx={680 + 16 * Math.cos((k * Math.PI) / 2)} cy={210 + 16 * Math.sin((k * Math.PI) / 2)} r="1.6" fill="#3a2a20" />
      ))}
      <path d="M680 210 L680 196 M680 210 L690 214" stroke="#3a2a20" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="664" y="244" width="32" height="88" rx="4" fill="#3a2010" />
      <clipPath id="ki-clockcase">
        <rect x="666" y="246" width="28" height="84" rx="3" />
      </clipPath>
      <g clipPath="url(#ki-clockcase)">
        <g className="ki-pendulum">
          <path d="M680 246 V290" stroke="#c99532" strokeWidth="2" />
          <circle cx="680" cy="296" r="7" fill="#e0b04a" />
          <circle cx="678" cy="294" r="2" fill="#fff3c8" opacity="0.7" />
        </g>
      </g>
      {/* vitre du coffre */}
      <rect x="666" y="246" width="28" height="84" rx="3" fill="rgba(255,255,255,0.08)" stroke="#c99532" strokeWidth="1.5" />
      {/* brin de houx sur l'horloge */}
      <path d="M668 166 l-10 -6 m10 6 l2 -11 m-2 11 l12 -4" stroke="#1f6b45" strokeWidth="4" strokeLinecap="round" />
      <circle cx="670" cy="162" r="3" fill="#d01c2a" />
    </g>
  );
}

function Shelves({ onAdvent }: { onAdvent: () => void }) {
  return (
    <g>
      {[250, 340].map((sy) => (
        <g key={sy}>
          <rect x="760" y={sy} width="230" height="8" rx="2" fill="#a87444" />
          <path d={`M772 ${sy + 8} l8 12 M978 ${sy + 8} l-8 12`} stroke="#7a5a3a" strokeWidth="4" />
        </g>
      ))}
      {/* étagère haute : bocal de sucres d'orge (le casse-noisette de la case 10 prend le milieu,
          le Saint Nicolas de la case 6 la droite) */}
      <g>
        <rect x="780" y="196" width="40" height="54" rx="8" fill="rgba(220,240,255,0.35)" stroke="#dfefff" strokeWidth="2" />
        <rect x="784" y="190" width="32" height="8" rx="3" fill="#c0161f" />
        {[790, 800, 810].map((cx, k) => (
          <path key={k} d={`M${cx} 246 V214 q0 -8 7 -8`} stroke="url(#ki-candycane)" strokeWidth="4" fill="none" strokeLinecap="round" />
        ))}
      </g>
      {/* étagère basse : calendrier de l'Avent en bois (ouvre le calendrier) */}
      <g className="ki-advent" onClick={onAdvent} role="button" aria-label="Calendrier de l&apos;Avent">
        <ellipse cx="845" cy="340" rx="58" ry="4" fill="rgba(0,0,0,0.25)" />
        {/* toit enneigé */}
        <path d="M786 292 L845 262 L904 292Z" fill="#a8222e" />
        <path d="M786 292 L845 262 L904 292" stroke="#fff" strokeWidth="5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <polygon className="ki-advent-star" points="845,250 848,257 856,258 850,263 852,271 845,267 838,271 840,263 834,258 842,257" fill="#ffd166" />
        {/* façade en bois et 24 petites portes */}
        <rect x="792" y="290" width="106" height="50" rx="3" fill="#b8733a" stroke="#7a4a26" strokeWidth="2.5" />
        {Array.from({ length: 24 }, (_, k) => {
          const col = k % 6;
          const row = Math.floor(k / 6);
          const dx = 797 + col * 16.4;
          const dy = 294 + row * 11.2;
          const colors = ["#c0161f", "#1f6b45", "#e0b04a", "#2a5f9e"];
          return (
            <g key={k}>
              <rect x={dx} y={dy} width={14} height={9.4} rx={1.5} fill={colors[(k + row) % 4]} />
              <text x={dx + 7} y={dy + 7} textAnchor="middle" fontSize="6" fontWeight="700" fill="#fff">
                {k + 1}
              </text>
            </g>
          );
        })}
        <rect x="786" y="248" width="124" height="96" fill="transparent" />
      </g>
    </g>
  );
}

function Table() {
  return (
    <g>
      {/* dossiers des chaises derrière la table */}
      {[770, 960].map((cx) => (
        <g key={cx}>
          <rect x={cx - 26} y="470" width="52" height="96" rx="8" fill="#7a4a26" />
          <rect x={cx - 18} y="480" width="36" height="40" rx="4" fill="#5a3418" />
          <path d={`M${cx - 18} 500 h36`} stroke="#7a4a26" strokeWidth="4" />
        </g>
      ))}
      <ellipse cx="870" cy="690" rx="170" ry="14" fill="rgba(0,0,0,0.25)" />
      {/* nappe rouge à bord vichy */}
      <path d="M720 560 H1020 L1032 640 H708Z" fill="#b3121f" />
      <path d="M708 640 H1032 V656 H708Z" fill="url(#ki-gingham)" />
      <rect x="720" y="554" width="300" height="10" rx="3" fill="#c81b2a" />
      {/* pieds de table */}
      <rect x="732" y="656" width="14" height="36" fill="#5a3418" />
      <rect x="994" y="656" width="14" height="36" fill="#5a3418" />
      {/* bûche de Noël */}
      <g>
        <ellipse cx="870" cy="556" rx="70" ry="10" fill="#f4f8ff" />
        <rect x="818" y="516" width="104" height="38" rx="18" fill="#5a2e14" />
        <path d="M826 524 q20 6 40 0 t40 2 M824 540 q24 -6 48 0 t46 -2" stroke="#3e1f0c" strokeWidth="2.5" fill="none" />
        <ellipse cx="920" cy="535" rx="11" ry="18" fill="#6b3d1a" />
        <path d="M920 524 a7 9 0 1 1 -0.1 0 M920 530 a3 5 0 1 1 -0.1 0" stroke="#3e1f0c" strokeWidth="1.5" fill="none" />
        <path d="M818 520 q10 -8 20 0 q10 -8 20 0 q10 -8 20 0 q10 -8 20 0 q10 -8 20 0" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
        {/* houx + champignons meringue */}
        <path d="M852 514 l-10 -6 m10 6 l4 -11 m-4 11 l11 -3" stroke="#1f6b45" strokeWidth="4" strokeLinecap="round" />
        <circle cx="854" cy="510" r="3" fill="#d01c2a" />
        <circle cx="859" cy="513" r="3" fill="#d01c2a" />
        <path d="M886 516 a8 6 0 0 1 16 0z" fill="#f4f8ff" />
        <rect x="892" y="514" width="4" height="6" fill="#efe6d2" />
      </g>
      {/* tasses de chocolat chaud avec guimauves */}
      {[745, 990].map((mx, k) => (
        <g key={mx}>
          <path d={`M${mx - 14} 528 h28 v20 q0 8 -8 8 h-12 q-8 0 -8 -8z`} fill={k ? "#1f6b45" : "#c0161f"} />
          <path d={`M${mx + 14} 534 q10 0 10 8 q0 8 -10 8`} stroke={k ? "#1f6b45" : "#c0161f"} strokeWidth="4" fill="none" />
          <ellipse cx={mx} cy={528} rx={14} ry={3} fill="#5a2e14" />
          <rect x={mx - 8} y={523} width={7} height={6} rx={2} fill="#fff" />
          <rect x={mx + 1} y={522} width={7} height={6} rx={2} fill="#ffd1dc" />
          <Steam x={mx} y={518} scale={0.5} delay={k * 0.6} />
        </g>
      ))}
    </g>
  );
}

function Mistletoe() {
  return (
    <g>
      <path d="M880 60 V128" stroke="#c99532" strokeWidth="1.5" />
      <g className="ki-sway" style={{ transformOrigin: "880px 60px" }}>
        <path d="M880 128 l-18 10 M880 128 l18 10 M880 128 l-8 18 M880 128 l8 18" stroke="#4e8a3a" strokeWidth="6" strokeLinecap="round" />
        {[
          [874, 136],
          [886, 136],
          [880, 140],
        ].map(([bx, by], k) => (
          <circle key={k} cx={bx} cy={by} r={3.2} fill="#f4f8ff" />
        ))}
        <path d="M872 126 q8 -8 16 0 q-8 8 -16 0z" fill="#c0161f" />
      </g>
    </g>
  );
}

// Guirlande festonnée en haut des murs, avec nœuds rouges
function WallGarland() {
  const swags = [];
  for (let x = -100; x < 1550; x += 150) swags.push(x);
  return (
    <g>
      {swags.map((x) => (
        <g key={x}>
          <path d={`M${x} 82 Q ${x + 75} 118 ${x + 150} 82`} stroke="#1f6b45" strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d={`M${x} 82 Q ${x + 75} 118 ${x + 150} 82`} stroke="#2a8a5a" strokeWidth="4" fill="none" strokeDasharray="2 6" strokeLinecap="round" />
          <circle cx={x + 50} cy={97} r={3} fill="#ffd166" className="ki-bulb" />
          <circle cx={x + 100} cy={97} r={3} fill="#4fc3f7" className="ki-bulb" style={{ animationDelay: "0.6s" }} />
          <path d={`M${x} 82 l-10 -6 v12z M${x} 82 l10 -6 v12z`} fill="#c0161f" />
          <circle cx={x} cy={82} r={3.5} fill="#a8101c" />
        </g>
      ))}
    </g>
  );
}

// Carreaux du sol : [x, y, teinte, biseau clair, biseau sombre]
const FLOOR_TILES: [number, number, string, string, string][] = [
  [0, 0, "#a8222e", "#c43a46", "#7f1620"],
  [40, 40, "#a01f2b", "#bd3541", "#7a141e"],
  [40, 0, "#efe3c8", "#fbf4e4", "#d3c3a0"],
  [0, 40, "#ece0c4", "#f9f1e0", "#cfbf9b"],
];

// Anneaux du tapis tressé, de l'extérieur vers le centre
const RUG_RINGS = ["#8f1d27", "#2f6b4f", "#e9dcc0", "#b3242f", "#1f4d3a", "#d8a84a", "#a8222e", "#efe3c8"];

export default function KitchenInterior({
  onExit,
  participants = [],
  onSaveIdeas,
  meId = null,
  onLogin,
}: {
  onExit: () => void;
  participants?: GiftIdeaRow[];
  onSaveIdeas?: SaveIdeas;
  meId?: string | null;
  onLogin?: () => void;
}) {
  const [advent, setAdvent] = useState(false);
  // Cases ouvertes dans le calendrier : relues à l'entrée et en refermant le calendrier,
  // pour que les nouveaux cadeaux apparaissent sous les yeux en revenant dans la cuisine.
  const [opened, setOpened] = useState<number[]>([]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du localStorage après le montage
    setOpened(readOpenedDays());
  }, []);
  const giftDays = READY_GIFT_DAYS.filter((d) => opened.includes(d));
  // Gros plan sur un objet cliquable (peluche, Saint Nicolas…)
  const [inspect, setInspect] = useState<number | null>(null);
  return (
    <>
      <RoomViewport
        viewX0={VIEW_X0}
        viewW={VIEW_W}
        focusX={STOVE_CX}
        focusPoints={FOCUS_POINTS}
        background="#3a2a1a"
        onExit={onExit}
        overlay={
          inspect !== null ? (
            <KitchenCloseup day={inspect} ideas={participants} onSaveIdeas={onSaveIdeas} meId={meId} onLogin={onLogin} onClose={() => setInspect(null)} />
          ) : (
            advent && (
            <div className="ki-advent-overlay">
              <AdventCalendar
                onClose={() => {
                  setAdvent(false);
                  setOpened(readOpenedDays());
                }}
              />
            </div>
            )
          )
        }
      >
        <defs>
          {/* papier peint : rayures crème ton sur ton + petites fleurs fanées en quinconce */}
          <pattern id="ki-wall" width="56" height="112" patternUnits="userSpaceOnUse">
            <rect width="56" height="112" fill="#f1e2c0" />
            <rect x="28" width="28" height="112" fill="#ead8b0" />
            <path d="M28.5 0 V112 M55.5 0 V112" stroke="rgba(150,110,60,0.14)" strokeWidth="1" />
            {[
              [14, 28],
              [42, 84],
            ].map(([fx, fy], k) => (
              <g key={k} transform={`translate(${fx} ${fy})`}>
                <path d="M0 4 q-5 3 -7 9 M0 4 q5 3 7 9" stroke="rgba(110,145,105,0.4)" strokeWidth="1.2" fill="none" strokeLinecap="round" />
                {[0, 90, 180, 270].map((a) => (
                  <ellipse key={a} cx="0" cy="-3" rx="2.2" ry="3.2" fill="rgba(185,95,85,0.32)" transform={`rotate(${a})`} />
                ))}
                <circle r="1.4" fill="rgba(200,150,70,0.55)" />
              </g>
            ))}
          </pattern>
          <pattern id="ki-tiles" width="24" height="12" patternUnits="userSpaceOnUse">
            <rect width="24" height="12" fill="#f7f4ee" />
            <path d="M0 11.5 H24 M12 0 V6 M0 6 H24 M0 6 V12 M24 6 V12" stroke="#d6d0c4" strokeWidth="1" />
          </pattern>
          <pattern id="ki-floor" width="80" height="80" patternUnits="userSpaceOnUse">
            <rect width="80" height="80" fill="#cdbfa3" />
            {/* 4 carreaux biseautés (rouge / crème), joints clairs */}
            {FLOOR_TILES.map(([tx, ty, base, light, dark], k) => (
              <g key={k} transform={`translate(${tx} ${ty})`}>
                <rect x="1" y="1" width="38" height="38" rx="1.5" fill={base} />
                <path d="M1 1 H39 L35 5 H5 V35 L1 39Z" fill={light} opacity="0.8" />
                <path d="M39 39 H1 L5 35 H35 V5 L39 1Z" fill={dark} opacity="0.8" />
                <rect x="5" y="5" width="30" height="30" fill={base} />
                <path d="M8 9 q10 -3 22 1" stroke="#fff" strokeWidth="1" opacity="0.18" fill="none" />
              </g>
            ))}
          </pattern>
          <radialGradient id="ki-floorglow" cx="0.5" cy="0.3" r="0.6">
            <stop offset="0" stopColor="#ffb347" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
          </radialGradient>
          <pattern id="ki-gingham" width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="12" height="12" fill="#f7f1e6" />
            <rect width="6" height="12" fill="rgba(192,22,31,0.45)" />
            <rect width="12" height="6" fill="rgba(192,22,31,0.45)" />
          </pattern>
          <linearGradient id="ki-candycane" x1="0" y1="0" x2="1" y2="1" spreadMethod="repeat">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.5" stopColor="#fff" />
            <stop offset="0.5" stopColor="#d01c2a" />
            <stop offset="1" stopColor="#d01c2a" />
          </linearGradient>
          <linearGradient id="ki-night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b1430" />
            <stop offset="1" stopColor="#1d3266" />
          </linearGradient>
          <radialGradient id="ki-copper" cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#f0a868" />
            <stop offset="0.6" stopColor="#c26a2e" />
            <stop offset="1" stopColor="#8a4318" />
          </radialGradient>
          <radialGradient id="ki-oven" cx="0.5" cy="0.6" r="0.7">
            <stop offset="0" stopColor="#ffcf6e" />
            <stop offset="0.6" stopColor="#ff8a2a" />
            <stop offset="1" stopColor="#a8361a" />
          </radialGradient>
          <radialGradient id="ki-candleglow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe3a3" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ffe3a3" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ki-warm" cx="0.5" cy="0.7" r="0.6">
            <stop offset="0" stopColor="#ffb347" stopOpacity="0.28" />
            <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ki-floorshade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0.35" />
            <stop offset="0.3" stopColor="#000" stopOpacity="0.05" />
            <stop offset="1" stopColor="#000" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* murs, frise, sol en damier (prolongés pour les écrans larges) */}
        <rect x="-1500" width="4000" height="600" fill="url(#ki-wall)" />
        <rect x="-1500" y="600" width="4000" height="220" fill="#cdbfa3" />
        <PerspectiveFloor />
        <rect x="-1500" y="600" width="4000" height="200" fill="url(#ki-floorshade)" />
        {/* reflet chaud du four sur le carrelage */}
        <ellipse cx="500" cy="650" rx="300" ry="90" fill="url(#ki-floorglow)" className="ki-warmglow" />
        <rect x="-1500" y="590" width="4000" height="12" fill="#2f6b4f" />
        <rect x="-1500" y="60" width="4000" height="10" fill="#c99532" />

        {/* chaleur du four sur la pièce */}
        <ellipse cx="500" cy="560" rx="380" ry="240" fill="url(#ki-warm)" className="ki-warmglow" />

        <WallGarland />
        <CopperPans />
        <Window />
        <Counter />
        <Stove ideas={participants} onOpenList={() => setInspect(GIFT_LIST)} />
        <Clock />
        <Shelves onAdvent={() => setAdvent(true)} />
        <Mistletoe />
        <Table />

        {/* tapis ovale tressé devant la cuisinière */}
        <g>
          <ellipse cx="503" cy="690" rx="150" ry="38" fill="rgba(0,0,0,0.28)" />
          {RUG_RINGS.map((c, k) => {
            const rx = 148 - k * 19;
            const ry = 37 - k * 4.8;
            return (
              <g key={k}>
                <ellipse cx="500" cy="684" rx={rx} ry={ry} fill={c} />
                {/* relief de la tresse */}
                <ellipse cx="500" cy="684" rx={rx - 4.5} ry={ry - 1.2} fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="3" strokeDasharray="4 3" />
                <ellipse cx="500" cy="684" rx={rx - 4.5} ry={ry - 1.2} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="4 3" strokeDashoffset="3.5" />
              </g>
            );
          })}
        </g>

        {/* cadeaux des cases ouvertes du calendrier de l'Avent */}
        <KitchenGifts days={giftDays} onInspect={setInspect} />
      </RoomViewport>

      <style jsx global>{`
        .ki-list {
          cursor: pointer;
          transform-box: fill-box;
          transform-origin: 50% 0;
          transition: transform 0.2s ease;
        }
        .ki-list:hover {
          transform: rotate(2deg) scale(1.04);
        }
        .ki-steam {
          opacity: 0;
          animation: ki-steam 2.6s ease-out infinite;
        }
        @keyframes ki-steam {
          0% { transform: translateY(0); opacity: 0; }
          25% { opacity: 0.8; }
          100% { transform: translateY(-30px); opacity: 0; }
        }
        .ki-flake {
          animation: ki-snow 4.5s linear infinite;
        }
        @keyframes ki-snow {
          from { transform: translateY(0); }
          to { transform: translateY(160px); }
        }
        .ki-oven,
        .ki-warmglow {
          animation: ki-glow 2s ease-in-out infinite alternate;
        }
        @keyframes ki-glow {
          from { opacity: 0.8; }
          to { opacity: 1; }
        }
        .ki-pendulum {
          transform-origin: 680px 246px;
          animation: ki-swing 2s ease-in-out infinite alternate;
        }
        @keyframes ki-swing {
          from { transform: rotate(-7deg); }
          to { transform: rotate(7deg); }
        }
        .ki-candle {
          animation: ki-flicker 0.5s ease-in-out infinite alternate;
        }
        @keyframes ki-flicker {
          from { transform: scale(1, 1); }
          to { transform: scale(0.9, 1.12); }
        }
        .ki-sway {
          animation: ki-sway 4s ease-in-out infinite;
        }
        @keyframes ki-sway {
          0%, 100% { transform: rotate(-3deg); }
          50% { transform: rotate(3deg); }
        }
        .ki-advent {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .ki-advent-star {
          transform-box: fill-box;
          transform-origin: center;
          animation: ki-advent-star 2.4s ease-in-out infinite;
        }
        @keyframes ki-advent-star {
          0%, 100% { transform: scale(1); opacity: 0.85; }
          50% { transform: scale(1.25); opacity: 1; }
        }
        .ki-advent-overlay {
          position: absolute;
          inset: 0;
          z-index: 10;
          overflow-y: auto;
          padding-top: var(--header-height);
          background: #0c1533;
          animation: ki-advent-in 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
        }
        @keyframes ki-advent-in {
          from { opacity: 0; transform: scale(0.85); }
          to { opacity: 1; transform: none; }
        }
        .ki-bulb {
          animation: ki-bulb 1.8s ease-in-out infinite;
        }
        @keyframes ki-bulb {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.35; }
        }
      `}</style>
    </>
  );
}
