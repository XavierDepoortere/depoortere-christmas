"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { rng } from "@/lib/rng";
import { playEffect, useAmbience } from "@/lib/sound";
import SleighShape from "../village/SleighShape";
import type { GameId } from "../games/discovery";
import RoomViewport from "./RoomViewport";
import Corridor from "./Corridor";
import Office from "./Office";
import Bathroom from "./Bathroom";
import { GoldFrame } from "./Painting";
import { BrassPlate } from "./brassPlate";
import { DoorHandle, HANDLE, useDoorOpening } from "./doorHandle";
import { Screw } from "./screw";
import { BOOKCASE, Bookcase, BookcaseArt, CardView, DoorKeyArt, type Project } from "./Bookcase";
import { takeOfficeKey, useOfficeKey, useOfficeOpen } from "./officeKey";
import { takeSafeCard, useSafeCardTaken } from "../cards/boxCard";
import { CardBack } from "../cards/XmasCard";
import type { CardRarity } from "../cards/collection";
import { TreeBody, TreeGlow, TreeOrnaments, TreeStar } from "./IndoorTreeArt";
import { LOCK_SCREWS, clearDialMoves, getDial, markDialStop, setDial, relockPainting, trySafe, turnDial, useDial, useSafeOpen, useUnlockedScrews, usePaintingOpen, type ScrewCorner } from "./paintingLock";

// Salon de la maison familiale, dessiné dans un repère x∈[-380, 1100] × y∈[0, 800].
//   mur de côté (bibliothèque) | lampadaire + fauteuil (chat) | fenêtre | cheminée (tableau, coupe) | fenêtre | grand sapin + cadeaux
// Le décor remplit la hauteur de l'écran ; sur téléphone on le fait défiler (glisser ou flèches),
// sur un écran large il est centré et le mur/parquet se prolongent sur les côtés.

// élargi à gauche pour le mur de côté et sa bibliothèque (x jusqu'à -380)
const VIEW_X0 = -380;
const VIEW_W = 1480;
const FIREPLACE_CX = 500;
// arrêts des flèches (centre de chaque vue) : bibliothèque + lampadaire · chat + lampadaire + fenêtre ·
// cheminée (entrée) · fenêtre de droite + sapin
const FOCUS_POINTS = [-215, 130, FIREPLACE_CX, VIEW_X0 + VIEW_W];

const WINDOWS = [200, 680]; // bord gauche du cadre de chaque fenêtre
const WIN_Y = 220;
const WIN_W = 120;
const WIN_H = 190;

const TREE = { cx: 965, base: 650, scale: 1.5 };

type GiftProps = { x: number; y: number; w: number; h: number; c: string; dark: string; r: string };
// y = bas du paquet (posé au sol)
const GIFTS: GiftProps[] = [
  // derrière
  { x: 899, y: 662, w: 40, h: 34, c: "#7b3fa0", dark: "#5c2d7a", r: "#ffd166" },
  { x: 1001, y: 660, w: 44, h: 36, c: "#ffd166", dark: "#d9a93a", r: "#c0161f" },
  // devant
  { x: 865, y: 694, w: 60, h: 46, c: "#c0161f", dark: "#8f0f17", r: "#ffd166" },
  { x: 919, y: 692, w: 44, h: 64, c: "#1f6b45", dark: "#154d31", r: "#f4f8ff" },
  { x: 959, y: 696, w: 64, h: 40, c: "#2a5f9e", dark: "#1d4677", r: "#ffd166" },
  { x: 1015, y: 698, w: 34, h: 30, c: "#f4f8ff", dark: "#c9d6ea", r: "#c0161f" },
];

function Gift({ x, y, w, h, c, dark, r }: GiftProps) {
  const top = y - h;
  const lidH = Math.max(7, h * 0.18);
  const rw = Math.max(5, w * 0.14); // largeur du ruban
  return (
    <g>
      <ellipse cx={x + w / 2} cy={y + 2} rx={w * 0.55} ry={4} fill="rgba(0,0,0,0.25)" />
      <rect x={x} y={top + lidH - 2} width={w} height={h - lidH + 2} fill={c} />
      <rect x={x + w * 0.78} y={top + lidH - 2} width={w * 0.22} height={h - lidH + 2} fill={dark} />
      <rect x={x + 3} y={top + lidH + 2} width={3} height={h - lidH - 6} fill="rgba(255,255,255,0.25)" />
      <rect x={x - 3} y={top} width={w + 6} height={lidH} rx={2} fill={c} />
      <rect x={x - 3 + (w + 6) * 0.78} y={top} width={(w + 6) * 0.22} height={lidH} rx={2} fill={dark} />
      <rect x={x - 3} y={top + lidH - 2} width={w + 6} height={2} fill="rgba(0,0,0,0.2)" />
      <rect x={x + w / 2 - rw / 2} y={top} width={rw} height={h} fill={r} />
      <rect x={x} y={top + lidH + (h - lidH) * 0.45 - rw / 2} width={w} height={rw} fill={r} opacity={0.95} />
      <g transform={`translate(${x + w / 2} ${top})`}>
        <ellipse cx={-rw * 1.1} cy={-rw * 0.6} rx={rw * 1.2} ry={rw * 0.7} transform="rotate(-25)" fill={r} />
        <ellipse cx={rw * 1.1} cy={-rw * 0.6} rx={rw * 1.2} ry={rw * 0.7} transform="rotate(25)" fill={r} />
        <path d={`M0 0 l${-rw} ${rw * 1.4} M0 0 l${rw} ${rw * 1.4}`} stroke={r} strokeWidth={rw * 0.5} strokeLinecap="round" />
        <circle r={rw * 0.55} fill={r} />
        <circle r={rw * 0.55} fill="rgba(0,0,0,0.15)" />
      </g>
    </g>
  );
}

// le dessin du sapin est partagé avec la cuisine (IndoorTreeArt, repère local : bas du pot en 0,0)
const TREE_TRANSFORM = `translate(${TREE.cx} ${TREE.base}) scale(${TREE.scale})`;

// Corps du sapin (s'assombrit avec la pièce) ; un toucher allume / éteint ses lumières.
function IndoorTree({ lit, onToggle }: { lit: boolean; onToggle: () => void }) {
  return (
    <g transform={TREE_TRANSFORM}>
      <TreeBody />
      <TreeOrnaments lit={lit} />
      <TreeStar lit={lit} />
      <rect
        x={-85}
        y={-320}
        width={170}
        height={300}
        fill="transparent"
        className="hi-switch"
        onClick={onToggle}
        role="button"
        aria-label={lit ? "Éteindre le sapin" : "Allumer le sapin"}
      />
    </g>
  );
}

// Lumières du sapin (dessinées par-dessus l'obscurité)
function TreeLights() {
  return (
    <g transform={TREE_TRANSFORM}>
      <TreeGlow filter="url(#hi-softglow)" twinkleClass="hi-ball" />
    </g>
  );
}

// Fauteuil à oreilles capitonné, avec un chat roux endormi dessus.
// Un clic le réveille : il relève la tête, ouvre les yeux, miaule, puis se rendort.
function Armchair() {
  const [awake, setAwake] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const wake = (e: React.MouseEvent) => {
    e.stopPropagation();
    playEffect("miaou", true);
    setAwake(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAwake(false), 3500);
  };
  return (
    <g>
      <ellipse cx="100" cy="640" rx="95" ry="10" fill="rgba(0,0,0,0.3)" />
      {/* pieds */}
      <path d="M38 606 l6 34 h8 l2 -34z M148 606 l2 34 h8 l6 -34z" fill="#4a2a16" />
      {/* dossier à oreilles */}
      <path d="M34 540 V470 Q30 430 56 424 Q100 410 144 424 Q170 430 166 470 V540Z" fill="url(#hi-velvet)" />
      <path d="M34 470 Q22 468 22 490 V560 H40Z M166 470 Q178 468 178 490 V560 H160Z" fill="#1d4a82" />
      {/* capitons */}
      {[
        [70, 450],
        [100, 444],
        [130, 450],
        [85, 478],
        [115, 478],
        [70, 505],
        [100, 505],
        [130, 505],
      ].map(([bx, by], k) => (
        <g key={k}>
          <circle cx={bx} cy={by} r="3" fill="#163a66" />
          <circle cx={bx - 0.8} cy={by - 0.8} r="1" fill="rgba(255,255,255,0.35)" />
        </g>
      ))}
      <path d="M70 450 L85 478 L100 444 L115 478 L130 450 M85 478 L70 505 M85 478 L100 505 L115 478 L130 505" stroke="#1d4a82" strokeWidth="1.5" fill="none" />
      {/* assise + jupe */}
      <rect x="40" y="532" width="120" height="30" rx="12" fill="#3a7bc4" />
      <rect x="34" y="556" width="132" height="52" rx="10" fill="#235590" />
      <path d="M44 600 q8 6 16 0 q8 6 16 0 q8 6 16 0 q8 6 16 0 q8 6 16 0 q8 6 16 0 q8 6 16 0" stroke="#1a4275" strokeWidth="2" fill="none" />
      {/* accoudoirs roulés */}
      <rect x="14" y="520" width="40" height="88" rx="16" fill="#1f4f8a" />
      <rect x="146" y="520" width="40" height="88" rx="16" fill="#1f4f8a" />
      <ellipse cx="34" cy="524" rx="21" ry="10" fill="#2f6db3" />
      <ellipse cx="166" cy="524" rx="21" ry="10" fill="#2f6db3" />
      {/* coussin */}
      <g transform="rotate(12 140 515)">
        <rect x="118" y="494" width="44" height="40" rx="10" fill="#c0161f" />
        <path d="M122 514 h36 M140 498 v32" stroke="#e0b04a" strokeWidth="2" />
      </g>

      {/* chat roux endormi, roulé en boule */}
      <g className={`hi-cat ${awake ? "is-awake" : ""}`}>
        <path className="hi-cat-tail" d="M132 548 Q 150 560 120 566 Q 80 570 64 556" stroke="#d9772e" strokeWidth="9" fill="none" strokeLinecap="round" />
        <ellipse cx="102" cy="538" rx="36" ry="18" fill="#e8903f" />
        <path d="M86 524 q4 12 0 26 M100 521 q4 14 0 30 M114 523 q4 12 0 26" stroke="#c96a22" strokeWidth="4" fill="none" strokeLinecap="round" />
        <g className="hi-cat-head">
          <circle cx="72" cy="534" r="15" fill="#e8903f" />
          <path d="M60 526 l2 -14 l9 9z M78 521 l9 -9 l2 14z" fill="#e8903f" />
          <path d="M63 524 l1.5 -7 l4.5 4.5z M81 520 l4.5 -4.5 l1.5 7z" fill="#f6b8a0" />
          {awake ? (
            <g>
              {/* yeux ouverts (verts, pupilles fendues) + bouche ouverte qui miaule */}
              {[66, 78].map((ex) => (
                <g key={ex}>
                  <path d={`M${ex - 4.5} 533 Q${ex} 528 ${ex + 4.5} 533 Q${ex} 538 ${ex - 4.5} 533Z`} fill="#b8e04a" stroke="#5a2e10" strokeWidth="0.8" />
                  <ellipse cx={ex} cy="533" rx="0.9" ry="2.6" fill="#1a1a08" />
                  <circle cx={ex - 1.4} cy="531.8" r="0.7" fill="#fff" />
                </g>
              ))}
              <path d="M72 539 l-2 2 h4z" fill="#d46a6a" />
              <path d="M68 542.5 Q72 549 76 542.5 Q72 544 68 542.5Z" fill="#7a2020" />
              <path d="M70.5 545 Q72 546.5 73.5 545" stroke="#e88a8a" strokeWidth="1" fill="none" />
            </g>
          ) : (
            <g>
              <path d="M64 535 q4 3 8 0 M76 535 q4 3 8 0" stroke="#5a2e10" strokeWidth="1.6" fill="none" strokeLinecap="round" />
              <path d="M72 539 l-2 2 h4z" fill="#d46a6a" />
            </g>
          )}
          <path d="M58 540 h-8 M58 543 l-7 2 M86 540 h8 M86 543 l7 2" stroke="#fff" strokeWidth="0.8" opacity="0.8" />
        </g>
        <path d="M80 552 q6 4 14 2" stroke="#f3b27a" strokeWidth="5" fill="none" strokeLinecap="round" />
        {/* zone de clic sur le chat */}
        <rect x="54" y="508" width="92" height="64" fill="transparent" className="hi-cat-hit" onClick={wake} role="button" aria-label="Chat" />
      </g>
      {!awake && ["z", "z", "Z"].map((t, k) => (
        <text key={k} x={58 + k * 6} y={510 - k * 4} className="hi-zzz" style={{ animationDelay: `${k * 1.1}s` }} fontSize={10 + k * 3} fontWeight="700" fill="#fff">
          {t}
        </text>
      ))}
    </g>
  );
}

// Tourne-disque sur son meuble à vinyles, sous la fenêtre de droite (entre la cheminée et le sapin).
// Éteint au départ ; un clic pose le diamant et joue « Douce nuit » en boucle, un autre clic l'arrête.
const SLEEVES = ["#c0161f", "#1f6b45", "#e0b04a", "#2a5f9e", "#f4ead6", "#8e0f17", "#3a7bc4", "#d8a84a"];
function RecordPlayer() {
  const [on, setOn] = useState(false);
  useAmbience("vinyle", on);
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    playEffect("interrupteur", !on);
    setOn(!on);
  };
  const RX = 732; // centre du plateau
  const RY = 534;
  return (
    <g className="hi-player" onClick={toggle} role="button" aria-label={on ? "Arrêter le tourne-disque" : "Écouter un disque"}>
      <defs>
        <linearGradient id="hi-teak" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a2e12" />
          <stop offset="0.35" stopColor="#9a5a2a" />
          <stop offset="0.7" stopColor="#7a4420" />
          <stop offset="1" stopColor="#4a240c" />
        </linearGradient>
      </defs>
      <ellipse cx="740" cy="624" rx="80" ry="7" fill="rgba(0,0,0,0.3)" />
      {/* meuble à vinyles : pieds compas, deux casiers remplis de pochettes */}
      <path d="M684 610 l-6 16 h5 l7 -16z M796 610 l6 16 h-5 l-7 -16z" fill="#3a1c08" />
      <rect x="668" y="556" width="144" height="56" rx="3" fill="url(#hi-teak)" />
      <rect x="668" y="556" width="144" height="3" fill="#b8784a" />
      {[674, 742].map((bx) => (
        <g key={bx}>
          <rect x={bx} y="563" width="64" height="44" rx="2" fill="#2a140a" />
          {SLEEVES.map((col, k) => (
            <rect key={k} x={bx + 3 + k * 7.4} y={566 + (k % 3)} width="6" height={40 - (k % 3)} rx="0.8" fill={col} opacity="0.92" />
          ))}
        </g>
      ))}
      {/* socle du tourne-disque */}
      <path d="M676 540 H788 L792 546 V556 H672 V546Z" fill="#6b3a18" />
      <path d="M672 546 H792" stroke="#b8784a" strokeWidth="1" />
      <rect x="674" y="548" width="116" height="7" fill="url(#hi-teak)" />
      <circle cx="770" cy="551.5" r="2.4" fill="#d8c8a0" />
      <circle cx="780" cy="551.5" r="2.4" fill="#d8c8a0" />
      <circle cx="684" cy="551.5" r="1.6" fill={on ? "#ff4a3a" : "#5a1a10"} />
      {/* plateau + disque vu de biais : on écrase un disque rond qui tourne */}
      <ellipse cx={RX} cy={RY + 6} rx="42" ry="7" fill="#2a2a2a" />
      <g transform={`translate(${RX} ${RY + 4}) scale(1 0.17)`}>
        <g className={`hi-record ${on ? "is-spinning" : ""}`}>
          <circle r="38" fill="#141414" />
          {[33, 28, 23, 18].map((r) => (
            <circle key={r} r={r} fill="none" stroke="#2c2c2c" strokeWidth="1.2" />
          ))}
          <circle r="12" fill="#c0161f" />
          <path d="M-8 -3 H8 M-6 3 H6" stroke="#ffd166" strokeWidth="1.6" />
          <circle r="1.6" fill="#ddd" />
          {/* reflet qui tourne avec le disque */}
          <path d="M14 -30 A33 33 0 0 1 30 -14" stroke="rgba(255,255,255,0.35)" strokeWidth="4" fill="none" />
          <path d="M-14 30 A33 33 0 0 1 -30 14" stroke="rgba(255,255,255,0.2)" strokeWidth="4" fill="none" />
        </g>
      </g>
      {/* bras : au repos sur son support à droite, ou posé sur le disque quand il joue */}
      <rect x="777" y="541" width="6" height="4" rx="1" fill="#6a6a6a" />
      <circle cx="784" cy="534" r="4.5" fill="#bfbfbf" stroke="#6a6a6a" strokeWidth="1" />
      <circle cx="784" cy="534" r="1.6" fill="#6a6a6a" />
      {on ? (
        <g>
          <path d="M784 534 Q776 531 758 535" stroke="#d8d8d8" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <rect x="751" y="533" width="9" height="4.5" rx="1" fill="#4a4a4a" />
        </g>
      ) : (
        <g>
          <path d="M784 534 Q783 539 780 543" stroke="#d8d8d8" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <rect x="776" y="542" width="8" height="4.5" rx="1" fill="#4a4a4a" />
        </g>
      )}
      {/* notes de musique */}
      {on &&
        ["♪", "♫", "♪"].map((n, k) => (
          <text key={k} x={712 + k * 16} y="512" fontSize={14 + (k % 2) * 3} fill="#f4ead6" className="hi-note" style={{ animationDelay: `${k * 1.3}s` }}>
            {n}
          </text>
        ))}
    </g>
  );
}

// --------------------------------------------------------------------------- mur de côté + bibliothèque
// Mur perpendiculaire à gauche du lampadaire, vu en perspective : il part du coin (x = SIDE.corner)
// et vient vers nous en s'agrandissant. Y = hauteur « comme sur le mur du fond » (0 haut, 600 sol).
// Point de fuite proche du coin (vpx) : le mur fuit fortement, l'angle avec le mur du fond se lit
// comme un angle droit (avec un point de fuite lointain, il paraissait ouvert, ~150°).
const SIDE = { corner: -120, near: -380, vpx: 200, vpy: 330 };
// échelle apparente du mur de côté à l'abscisse x (1 au coin, de plus en plus grand vers nous)
const sideScale = (x: number) => (x - SIDE.vpx) / (SIDE.corner - SIDE.vpx);
const sy = (x: number, Y: number) => SIDE.vpy + (Y - SIDE.vpy) * sideScale(x);
// quadrilatère sur le mur de côté entre x1 et x2 (x1 > x2 : x1 côté fond), de la hauteur Y1 à Y2
const sideQuad = (x1: number, x2: number, Y1: number, Y2: number) =>
  `${x1},${sy(x1, Y1)} ${x2},${sy(x2, Y1)} ${x2},${sy(x2, Y2)} ${x1},${sy(x1, Y2)}`;

// la bibliothèque (Bookcase.tsx) est plaquée sur ce mur entre ces deux x (u = 0 côté fond, 1 côté pièce)
// (largeur 171 : la perspective l'allongeait trop à 190)
const SHELF = { back: -160, front: -331 };
const sideX = (u: number) => SHELF.back + (SHELF.front - SHELF.back) * u;
const sideP: Project = (u, Y) => {
  const x = sideX(u);
  return [x, sy(x, Y)];
};
const sideF = (u: number) => sideScale(sideX(u));

function SideWall({ onBookcase }: { onBookcase: () => void }) {
  // le mur se prolonge jusqu'au bord gauche des écrans très larges
  const { corner } = SIDE;
  const near = -1500;
  return (
    <g>
      {/* mur (papier peint, plus sombre : il est dans l'ombre), lambris, cimaise, plinthe */}
      <polygon points={sideQuad(corner, near, -200, 600)} fill="url(#hi-paper)" />
      <polygon points={sideQuad(corner, near, 465, 600)} fill="#3d1515" />
      <polygon points={sideQuad(corner, near, 465, 473)} fill="#6b3a1f" />
      <polygon points={sideQuad(corner, near, 588, 602)} fill="#4a2a16" />
      <polygon points={sideQuad(corner, near, -200, 602)} fill="rgba(0,0,0,0.28)" />
      {/* arête du coin */}
      <path d={`M${corner} 0 V${sy(corner, 602)}`} stroke="rgba(0,0,0,0.35)" strokeWidth="3" />
      <path d={`M${corner + 2} 0 V${sy(corner, 602)}`} stroke="rgba(255,220,180,0.08)" strokeWidth="1.5" />

      {/* bibliothèque (clic : gros plan) */}
      <g className="hi-bookcase" onClick={onBookcase} role="button" aria-label="Regarder la bibliothèque de près">
        <Bookcase P={sideP} f={sideF} id="bks" />
      </g>
    </g>
  );
}

// Vue tournée vers le mur de la bibliothèque (flèche gauche depuis l'angle) : le mur est vu de face et
// la vue est décalée vers la gauche : seul un sixième de la bibliothèque dépasse au bord droit,
// avec une porte (fermée à clé) plus loin sur le mur.
// Repère : mêmes hauteurs que le salon (cimaise 465, sol 600). Les motifs (#hi-paper, #hi-planks,
// #hi-floorshade) sont ceux du dessin du salon, toujours présent dans la page.
const WALL_VIEW = {
  // bord droit de la vue : un sixième de la bibliothèque (largeur 220) visible, pour garder le fil
  right: -220 + 220 / 6,
};
const frontWallP: Project = (u, Y) => [-220 * u, Y]; // u = 0 côté coin (à droite), u = 1 à gauche
// Porte, à gauche de la bibliothèque. Dessinée dans un repère de base (haut du cadre à y = 250,
// largeur 170), puis agrandie depuis le sol pour arriver en haut de la bibliothèque (corniche comprise),
// en gardant ses proportions. right = bord droit du cadre une fois agrandie.
const WALL_DOOR = { x: -480, w: 170, top: 250, right: -350 };
const DOOR_SCALE = (600 - (BOOKCASE.top - 26)) / (600 - WALL_DOOR.top);
const DOOR_T = `translate(${WALL_DOOR.right} 600) scale(${DOOR_SCALE}) translate(${-(WALL_DOOR.x + WALL_DOOR.w)} -600)`;
// axe de la poignée (repère de base), dessin commun dans doorHandle.tsx
const DOOR_HANDLE = { x: WALL_DOOR.x + WALL_DOOR.w - HANDLE.fromRight, y: HANDLE.y };
// bords du battant (repère de base, chambranle de 14)
const DOOR_LEAF = { x0: WALL_DOOR.x + 14, x1: WALL_DOOR.x + WALL_DOOR.w - 14 };
// trou de serrure (sous la poignée) : rond + fente
const keyholePath = (x: number, y: number) => `M${x - 1.6} ${y + 18} h3.2 v7 h-3.2z M${x - 2.2} ${y + 18} a2.2 2.2 0 1 1 4.4 0 a2.2 2.2 0 1 1 -4.4 0z`;

// Porte en bois à panneaux ; la poignée (bec-de-cane) s'abaisse mais la porte est fermée à clé, tant que
// la clé dorée du bureau n'a pas été glissée dans la serrure (Pocket.tsx). Déverrouillée, la clé reste
// plantée dans la serrure et un toucher sur la poignée ouvre la porte : on entre dans le bureau (onEnter).
// lock = false : même porte sans serrure ni plaque (porte du fond du salon), poignée inerte pour l'instant.
// leverAngle : poignée abaissée par qui ouvre la porte de l'extérieur (PlainDoor).
function WallDoor({ lock = true, onEnter, leverAngle = 0 }: { lock?: boolean; onEnter?: () => void; leverAngle?: number }) {
  const unlocked = useOfficeOpen() && lock;
  const { x, w, top } = WALL_DOOR;
  const [rattle, setRattle] = useState(0);
  const [openAngle, open] = useDoorOpening();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const tryOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (unlocked && onEnter) {
      open(onEnter);
      return;
    }
    playEffect("porte-fermee");
    setRattle((n) => n + 1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setRattle(0), 650);
  };
  const f = 14; // largeur du chambranle
  const leaf = { x: x + f, y: top + f, w: w - 2 * f, h: 600 - top - f };
  const pw = (leaf.w - 3 * 12) / 2; // largeur d'un panneau
  const rows = [
    { y: leaf.y + 16, h: 110 },
    { y: leaf.y + 142, h: 160 },
  ];
  const { x: hx, y: hy } = DOOR_HANDLE;
  return (
    <g transform={DOOR_T}>
      {/* ombre sur le mur + chambranle mouluré */}
      <rect x={x - 4} y={top - 4} width={w + 8} height={600 - top + 6} fill="rgba(0,0,0,0.25)" />
      <rect x={x} y={top} width={w} height={602 - top} fill="#5a3014" />
      <rect x={x + 3} y={top + 3} width={w - 6} height={599 - top} fill="none" stroke="#8a5228" strokeWidth="1.5" />
      {/* battant */}
      <rect x={leaf.x} y={leaf.y} width={leaf.w} height={leaf.h} fill="#6b3a18" />
      <rect x={leaf.x} y={leaf.y} width={leaf.w} height={leaf.h} fill="url(#hi-doorgrain)" />
      {rows.map((r) =>
        [0, 1].map((c) => {
          const px = leaf.x + 12 + c * (pw + 12);
          return (
            <g key={`${r.y}-${c}`}>
              <rect x={px} y={r.y} width={pw} height={r.h} rx="2" fill="#5e3215" />
              <rect x={px + 5} y={r.y + 5} width={pw - 10} height={r.h - 10} rx="2" fill="#74401c" />
              <path d={`M${px} ${r.y + r.h} V${r.y} H${px + pw}`} stroke="rgba(0,0,0,0.35)" strokeWidth="2" fill="none" />
              <path d={`M${px + pw} ${r.y} V${r.y + r.h} H${px}`} stroke="rgba(255,220,170,0.18)" strokeWidth="1.5" fill="none" />
            </g>
          );
        })
      )}
      {/* seuil */}
      <rect x={x - 6} y="598" width={w + 12} height="6" fill="#4a2410" />

      {/* petite plaque en laiton « Bureau », en haut du battant */}
      {lock && <BrassPlate cx={x + w / 2} label="Bureau" />}

      {/* poignée en laiton, côté bibliothèque : plaque + serrure, bec-de-cane qui s'abaisse au toucher */}
      <g className={`hi-door ${rattle ? "is-rattling" : ""}`} key={rattle}>
        <DoorHandle
          hx={hx}
          hy={hy}
          leverClassName="hi-door-lever"
          angle={openAngle || leverAngle}
          overPlate={
            <>
              {lock && <path d={keyholePath(hx, hy)} fill="#2a160a" className="hi-keyhole" />}
              {/* la clé dorée, restée dans la serrure : tige et anneau qui dépassent */}
              {unlocked && (
                <g pointerEvents="none">
                  <rect x={hx - 1.2} y={hy + 19} width="2.4" height="9" fill="#a8792a" />
                  <circle cx={hx} cy={hy + 32} r="4.6" fill="none" stroke="#e0b04a" strokeWidth="2.4" />
                  <circle cx={hx - 1.4} cy={hy + 30.6} r="1" fill="#fff3c2" opacity="0.8" />
                </g>
              )}
            </>
          }
        />
        {/* zone de clic plus large que la poignée (doigt) */}
        {lock && <rect x={hx - 34} y={hy - 18} width="44" height="56" fill="transparent" className="hi-door-hit" onClick={tryOpen} role="button" aria-label="Poignée de la porte" />}
      </g>
    </g>
  );
}

// Paillasson devant la porte du bureau : un leurre. Au toucher, on le soulève (il se relève contre la
// porte, on voit son dessous) : rien dessous, juste la trace de poussière. « Trop facile… », puis il
// retombe à plat. Posé à plat sur le parquet (vu de face, comme le sol de cette vue), centré sur la porte.
const MAT = (() => {
  const doorW = WALL_DOOR.w * DOOR_SCALE;
  const cx = WALL_DOOR.right - doorW / 2;
  const w = (WALL_DOOR.w - 20) * DOOR_SCALE;
  return { cx, w, x: cx - w / 2, y: 606, h: 46 };
})();
function DoorMat() {
  const [lifted, setLifted] = useState(false);
  const [toast, setToast] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const lift = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (lifted) return;
    playEffect("paillasson", true);
    setLifted(true);
    timers.current.push(setTimeout(() => setToast(true), 350));
    timers.current.push(
      setTimeout(() => {
        setLifted(false);
        playEffect("paillasson", false);
      }, 1900),
    );
    timers.current.push(setTimeout(() => setToast(false), 3000));
  };
  const { x, y, w, h, cx } = MAT;
  const fiber = "#a8783a";
  return (
    <g>
      {/* trace plus claire sur le parquet, sous le paillasson (poussière) : seule chose qu'on y trouve */}
      <rect x={x + 3} y={y + 2} width={w - 6} height={h - 3} rx="3" fill="rgba(255,235,200,0.10)" />
      <g className={`hi-mat ${lifted ? "is-lifted" : ""}`} style={{ transformOrigin: `${cx}px ${y}px` }} onClick={lift} role="button" aria-label="Le paillasson">
        {/* ombre portée */}
        <rect x={x + 2} y={y + 3} width={w} height={h} rx="3" fill="rgba(0,0,0,0.35)" className="hi-mat-shadow" />
        {/* dessus : fibres de coco, bordure foncée, « Joyeux Noël » */}
        <g className="hi-mat-top">
          <rect x={x} y={y} width={w} height={h} rx="3" fill={fiber} />
          <rect x={x} y={y} width={w} height={h} rx="3" fill="url(#hi-matfiber)" />
          <rect x={x + 4} y={y + 3} width={w - 8} height={h - 6} rx="2" fill="none" stroke="#6b4318" strokeWidth="3" />
          <text x={cx} y={y + h / 2 + 5} textAnchor="middle" fontSize="19" fontWeight="800" fontFamily="Georgia, serif" fill="#7a1a1a" transform={`translate(${cx} ${y + h / 2}) scale(1 0.8) translate(${-cx} ${-(y + h / 2)})`}>
            Joyeux Noël
          </text>
          {[0.16, 0.84].map((t) => (
            <path key={t} d={`M${x + w * t - 5} ${y + h / 2} l5 -6 l5 6 l-5 6z`} fill="#2e6b45" />
          ))}
        </g>
        {/* dessous (visible une fois relevé) : caoutchouc foncé, picots */}
        <g className="hi-mat-under">
          <rect x={x} y={y} width={w} height={h} rx="3" fill="#3a2a1e" />
          {Array.from({ length: 24 }, (_, k) => (
            <circle key={k} cx={x + 10 + (k % 12) * ((w - 20) / 11)} cy={y + h * (k < 12 ? 0.33 : 0.67)} r="1.6" fill="#2a1d14" />
          ))}
        </g>
      </g>
      {toast && typeof document !== "undefined" && createPortal(<p className="hi-toast">Trop facile… la clé n&apos;est pas sous le paillasson !</p>, document.body)}
    </g>
  );
}

// Portemanteau perroquet en bois, entre la porte du bureau et la bibliothèque (vide pour l'instant :
// un manteau pourra y être accroché plus tard). Pied à trois branches, anneau à mi-hauteur, patères en
// haut ; un peu plus bas que la porte.
const COAT_RACK = (() => {
  const doorTop = 600 - (600 - WALL_DOOR.top) * DOOR_SCALE;
  return { x: (WALL_DOOR.right + -220) / 2, top: 600 - (600 - doorTop) * 0.86 };
})();
function CoatRack() {
  const { x, top } = COAT_RACK;
  const wood = "#5a3014";
  const light = "#8a5228";
  const hookY = top + 26;
  return (
    <g>
      {/* ombre sur le mur */}
      <path d={`M${x + 7} ${top + 4} V598`} stroke="rgba(0,0,0,0.22)" strokeWidth="9" strokeLinecap="round" />
      {/* pied : trois branches galbées */}
      <path d={`M${x} 560 Q${x - 10} 586 ${x - 30} 600 M${x} 560 Q${x + 10} 586 ${x + 30} 600 M${x} 562 V602`} stroke={wood} strokeWidth="5" fill="none" strokeLinecap="round" />
      <ellipse cx={x - 30} cy="600" rx="5" ry="2.2" fill="#3a1f0c" />
      <ellipse cx={x + 30} cy="600" rx="5" ry="2.2" fill="#3a1f0c" />
      {/* fût tourné */}
      <rect x={x - 4} y={top + 8} width="8" height={562 - top} rx="3" fill={wood} />
      <rect x={x - 2.6} y={top + 10} width="2" height={548 - top} rx="1" fill={light} opacity="0.7" />
      {[top + 60, 470, 548].map((y) => (
        <ellipse key={y} cx={x} cy={y} rx="6" ry="3" fill={light} stroke={wood} strokeWidth="1" />
      ))}
      {/* anneau porte-parapluies */}
      <ellipse cx={x} cy="520" rx="16" ry="4.5" fill="none" stroke={wood} strokeWidth="2.6" />
      <path d={`M${x - 14} 518 Q${x - 6} 516 ${x - 2} 517`} stroke={light} strokeWidth="1" fill="none" opacity="0.7" />
      {/* patères : deux de profil (gauche, droite) et une de face, boules au bout */}
      {[-1, 1].map((d) => (
        <g key={d}>
          <path d={`M${x} ${hookY} Q${x + d * 14} ${hookY - 2} ${x + d * 20} ${hookY - 16}`} stroke={wood} strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <circle cx={x + d * 20.5} cy={hookY - 17.5} r="3" fill={light} stroke={wood} strokeWidth="1" />
          <path d={`M${x} ${hookY + 18} Q${x + d * 10} ${hookY + 17} ${x + d * 14} ${hookY + 7}`} stroke={wood} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <circle cx={x + d * 14.5} cy={hookY + 6} r="2.4" fill={light} stroke={wood} strokeWidth="0.8" />
        </g>
      ))}
      <circle cx={x} cy={hookY + 4} r="3.2" fill={light} stroke={wood} strokeWidth="1" />
      {/* boule du sommet */}
      <circle cx={x} cy={top + 6} r="6.5" fill={wood} />
      <circle cx={x - 2} cy={top + 4} r="2.2" fill={light} opacity="0.8" />
      {/* chapeau accroché à la patère de droite */}
      <Fedora x={x + 20.5} y={hookY - 17.5} />
    </g>
  );
}

// Chapeau de feutre type Borsalino (fedora) suspendu par la calotte à une patère (x, y = boule de la
// patère, cachée dans la calotte) : calotte pincée sur le dessus, ruban noir avec petit nœud, bord
// relevé à l'arrière et rabattu à l'avant, légèrement penché.
const FEDORA_CROWN = "M-16 16 C-17.5 6 -14.5 -4 -8.5 -6.5 Q-3.5 -3 0 -7.5 Q3.5 -3 8.5 -6.5 C14.5 -4 17.5 6 16 16 Z";
const FEDORA_BRIM = "M-31 15.5 Q-26 12 -16 14.5 Q0 17.5 16 14.5 Q26 12 31 16.5 Q27 23.5 0 22.5 Q-25 22.5 -31 15.5 Z";
function Fedora({ x, y }: { x: number; y: number }) {
  const felt = "#6a5440";
  const feltDark = "#4e3c2c";
  const feltLight = "#8a7258";
  return (
    <g transform={`translate(${x} ${y}) rotate(10)`} pointerEvents="none">
      {/* ombre portée sur le mur */}
      <g transform="translate(4 4)" fill="#000" opacity="0.25">
        <path d={FEDORA_CROWN} />
        <path d={FEDORA_BRIM} />
      </g>
      {/* calotte, avec le pincement central du dessus */}
      <path d={FEDORA_CROWN} fill={felt} />
      <path d="M-8.5 -6.5 Q-3.5 -3 0 -7.5 Q3.5 -3 8.5 -6.5 Q3 -1.5 0 -3.5 Q-3 -1.5 -8.5 -6.5Z" fill={feltDark} opacity="0.8" />
      <path d="M-13.5 12 C-14.5 4 -12 -2 -7.5 -4.5" stroke={feltLight} strokeWidth="1.6" fill="none" opacity="0.7" strokeLinecap="round" />
      <path d="M2.5 -2.5 C1.5 4 2 9 3 12.5" stroke={feltDark} strokeWidth="1.2" fill="none" opacity="0.6" strokeLinecap="round" />
      {/* ruban + petit nœud sur le côté gauche */}
      <path d="M-16.6 9.5 Q0 12 16.6 9.5 L16.4 16 Q0 18.5 -16.4 16 Z" fill="#1d1510" />
      <path d="M-16 10.6 Q0 13 16 10.6" stroke="#4a3a2e" strokeWidth="0.8" fill="none" opacity="0.7" />
      <path d="M-11 11.8 l-3.5 -1.6 v5.6 l3.5 -1.4z M-11 11.8 l2.5 -1.2 v4.8 l-2.5 -1z" fill="#2c2018" />
      {/* bord : relevé à l'arrière, rabattu à l'avant (« snap brim ») */}
      <path d={FEDORA_BRIM} fill={felt} />
      <path d="M-29.5 16.5 Q-24 21 0 21.2 Q26 22 29.5 17" stroke={feltDark} strokeWidth="1.4" fill="none" />
      <path d="M-28 15 Q-24 13 -17 15" stroke={feltLight} strokeWidth="1.2" fill="none" opacity="0.8" strokeLinecap="round" />
    </g>
  );
}

// Motifs propres aux vues tournées (une seule vue tournée est affichée à la fois : pas de doublon d'id)
function TurnedViewDefs() {
  return (
    <defs>
      {/* même parquet que dans le salon, tourné d'un quart de tour : face à ce mur, les lames viennent vers nous */}
      <pattern id="hi-planks-turned" href="#hi-planks" patternTransform="rotate(90)" />
      <linearGradient id="hi-doorspill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffd98a" stopOpacity="0.38" />
        <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
      </linearGradient>
      <filter id="hi-doorspill-blur" x="-20%" y="-50%" width="140%" height="200%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
      {/* fibres de coco du paillasson */}
      <pattern id="hi-matfiber" width="4" height="4" patternUnits="userSpaceOnUse">
        <path d="M0 1 h4 M0 3 h4" stroke="#8a5e28" strokeWidth="0.8" opacity="0.6" />
        <path d="M1 0 v4" stroke="#c4934e" strokeWidth="0.6" opacity="0.35" />
      </pattern>
      <pattern id="hi-doorgrain" width="12" height="60" patternUnits="userSpaceOnUse">
        <path d="M3 0 q2 30 0 60 M9 0 q-2 30 0 60" stroke="#5a3014" strokeWidth="0.8" fill="none" opacity="0.5" />
      </pattern>
    </defs>
  );
}

// Mur vu de face : parquet, papier peint, boiserie, cimaise, plinthe (un peu dans l'ombre)
function TurnedWall() {
  return (
    <>
      <rect x="-5000" y="600" width="10000" height="200" fill="url(#hi-planks-turned)" />
      <rect x="-5000" y="600" width="10000" height="200" fill="url(#hi-floorshade)" />
      <rect x="-5000" y="-400" width="10000" height="1000" fill="url(#hi-paper)" />
      <rect x="-5000" y="470" width="10000" height="130" fill="#3d1515" />
      <rect x="-5000" y="465" width="10000" height="8" fill="#6b3a1f" />
      <rect x="-5000" y="588" width="10000" height="14" fill="#4a2a16" />
      <rect x="-5000" y="588" width="10000" height="2.5" fill="#7a4a26" />
      <rect x="-5000" y="-400" width="10000" height="1002" fill="rgba(0,0,0,0.14)" />
    </>
  );
}

// Pièce dans le noir : voile sombre, et la pièce d'à côté (le bureau) est allumée : la lumière passe par
// le trou de la serrure et sous la porte (filet entre le battant et le seuil, qui s'étale sur le parquet)
function TurnedDarkness({ darkness }: { darkness: number }) {
  return (
    <>
      <rect x="-5000" y="-400" width="10000" height="1600" fill="#03050c" opacity={0.9 * darkness} pointerEvents="none" />
      {darkness > 0.3 && (
        <g transform={DOOR_T} opacity={Math.min(1, (darkness - 0.3) / 0.6)} pointerEvents="none">
          <ellipse cx={DOOR_HANDLE.x} cy={DOOR_HANDLE.y + 21} rx="9" ry="12" fill="url(#hi-lampglow)" />
          <path d={keyholePath(DOOR_HANDLE.x, DOOR_HANDLE.y)} fill="#ffd98a" filter="url(#hi-softglow)" />
          <path d={keyholePath(DOOR_HANDLE.x, DOOR_HANDLE.y)} fill="#fff3c2" />
          <path d={`M${DOOR_LEAF.x0} 603 H${DOOR_LEAF.x1} L${DOOR_LEAF.x1 + 14} 642 H${DOOR_LEAF.x0 - 14}Z`} fill="url(#hi-doorspill)" filter="url(#hi-doorspill-blur)" />
          <rect x={DOOR_LEAF.x0} y="596" width={DOOR_LEAF.x1 - DOOR_LEAF.x0} height="3" fill="#ffd98a" filter="url(#hi-softglow)" />
          <rect x={DOOR_LEAF.x0 + 2} y="596.8" width={DOOR_LEAF.x1 - DOOR_LEAF.x0 - 4} height="1.6" fill="#fff3c2" />
        </g>
      )}
    </>
  );
}

// dessin très large, à la hauteur de l'écran et calé sur son bord droit (x = right) : le bord droit coupe
// le décor au même endroit sur tous les écrans, les écrans larges voient plus de mur à gauche
const TURNED_W = 4000;
function TurnedSvg({ right, label, children }: { right: number; label: string; children: React.ReactNode }) {
  return (
    <svg
      viewBox={`${right - TURNED_W} 0 ${TURNED_W} 800`}
      style={{ position: "absolute", top: 0, right: 0, height: "100%", width: "auto", aspectRatio: `${TURNED_W} / 800` }}
      aria-label={label}
    >
      <TurnedViewDefs />
      {children}
    </svg>
  );
}

function BookcaseWallView({ onBookcase, darkness, onOffice }: { onBookcase: () => void; darkness: number; onOffice: () => void }) {
  return (
    <TurnedSvg right={WALL_VIEW.right} label="Le mur de la bibliothèque">
      <TurnedWall />
      <WallDoor onEnter={onOffice} />
      <DoorMat />
      <CoatRack />
      <g className="hi-bookcase" onClick={onBookcase} role="button" aria-label="Regarder la bibliothèque de près">
        <Bookcase P={frontWallP} f={() => 1} id="bkf" />
      </g>
      <TurnedDarkness darkness={darkness} />
    </TurnedSvg>
  );
}

// Vue suivante, en continuant vers la gauche le long du même mur : comme la bibliothèque dans la vue de la
// porte, un quart de la porte du bureau (côté gonds) dépasse au bord droit pour ne pas perdre le fil.
// Un tableau au centre de l'écran.
const DOOR_LEFT_VIEW = (() => {
  const doorW = WALL_DOOR.w * DOOR_SCALE;
  return { right: WALL_DOOR.right - doorW + doorW / 4 };
})();
function DoorLeftWallView({ darkness, onPainting }: { darkness: number; onPainting: () => void }) {
  return (
    <>
      <TurnedSvg right={DOOR_LEFT_VIEW.right} label="Le mur à gauche de la porte du bureau">
        <TurnedWall />
        <WallDoor />
        <DoorMat />
        <TurnedDarkness darkness={darkness} />
      </TurnedSvg>
      <WallPainting darkness={darkness} onZoom={onPainting} />
      <FlowerPot at="left" darkness={darkness} />
    </>
  );
}

// Vue suivante, toujours plus à gauche le long du mur, après celle du tableau. Le lien entre les deux :
// un pot de fleurs (étoile de Noël) posé au sol à la jonction des deux écrans : coupé en deux, une moitié
// au bord gauche de la vue du tableau, l'autre au bord droit de celle-ci.
// Mur nu pour l'instant, prêt à être meublé.
function PotWallView({ darkness, onDoor }: { darkness: number; onDoor: () => void }) {
  return (
    <>
      <TurnedSvg right={DOOR_LEFT_VIEW.right - 1000} label="Le mur, après le tableau">
        <TurnedWall />
        <rect x="-5000" y="-400" width="10000" height="1600" fill="#03050c" opacity={0.9 * darkness} pointerEvents="none" />
      </TurnedSvg>
      <FlowerPot at="right" darkness={darkness} />
      <PlainDoor darkness={darkness} onOpen={onDoor} />
    </>
  );
}

// Porte sans serrure, tout à gauche de l'écran (quelle que soit sa largeur) mais en entier : calque à la
// hauteur de l'écran calé sur son bord gauche, qui reprend le dessin de la porte du bureau (même taille).
// Au toucher, elle s'ouvre sur un long couloir (Corridor).
function PlainDoor({ darkness, onOpen }: { darkness: number; onOpen: () => void }) {
  const [leverAngle, open] = useDoorOpening();
  const doorW = WALL_DOOR.w * DOOR_SCALE;
  const m = 8; // ombre portée et seuil qui dépassent du cadre
  const x0 = WALL_DOOR.right - doorW - m;
  const vw = doorW + 2 * m;
  return (
    <svg
      viewBox={`${x0} 0 ${vw} 800`}
      style={{
        position: "absolute",
        top: 0,
        left: "0.75rem",
        height: "100%",
        width: "auto",
        aspectRatio: `${vw} / 800`,
        filter: darkness > 0 ? `brightness(${1 - 0.9 * darkness})` : undefined,
      }}
      aria-label="Une porte"
    >
      <g
        className="hi-plaindoor"
        onClick={(e) => {
          e.stopPropagation();
          open(onOpen);
        }}
        role="button"
        aria-label="Ouvrir la porte"
      >
        <WallDoor lock={false} leverAngle={leverAngle} />
      </g>
    </svg>
  );
}

// Pot de fleurs : calque à la hauteur de l'écran (800 unités), collé à un bord de l'écran quelle que soit
// sa largeur, et centré sur ce bord (moitié visible) : at = "left" → vue du tableau ; "right" → vue suivante.
// Grand pot de sol (haut et étroit) : la plante en dépasse, le tout fait le double de la hauteur d'un pot
// ordinaire, sans être plus large.
const POT_VW = 180;
const POT_RIM = 372; // haut du rebord (le sol est à 616)
const POT_LIFT = POT_RIM - 536; // décalage de la plante, dessinée pour un rebord à 536
function FlowerPot({ at, darkness }: { at: "left" | "right"; darkness: number }) {
  return (
    <svg
      viewBox={`${-POT_VW / 2} 0 ${POT_VW} 800`}
      style={{
        position: "absolute",
        top: 0,
        height: "100%",
        width: "auto",
        aspectRatio: `${POT_VW} / 800`,
        pointerEvents: "none",
        ...(at === "left" ? { left: 0, transform: "translateX(-50%)" } : { right: 0, transform: "translateX(50%)" }),
        filter: darkness > 0 ? `brightness(${1 - 0.9 * darkness})` : undefined,
      }}
      aria-label="Un pot de fleurs : une étoile de Noël"
    >
      <defs>
        <linearGradient id={`fp-pot-${at}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8a3e1e" />
          <stop offset="0.35" stopColor="#c4683a" />
          <stop offset="0.6" stopColor="#b25a30" />
          <stop offset="1" stopColor="#6e2e14" />
        </linearGradient>
      </defs>
      {/* ombre au sol */}
      <ellipse cx="4" cy="618" rx="52" ry="9" fill="#000" opacity="0.35" />
      {/* pot en terre cuite : corps évasé, rebord, ruban doré noué */}
      <path d={`M-34 ${POT_RIM + 12} L-26 616 Q0 621 26 616 L34 ${POT_RIM + 12} Z`} fill={`url(#fp-pot-${at})`} />
      <path d={`M-30 ${POT_RIM + 60} H30 M-28 ${POT_RIM + 150} H28`} stroke="#5a2410" strokeWidth="2" opacity="0.35" />
      <rect x="-40" y={POT_RIM} width="80" height="15" rx="3" fill={`url(#fp-pot-${at})`} />
      <path d={`M-40 ${POT_RIM + 2} h80`} stroke="#e08a5a" strokeWidth="1.5" opacity="0.6" />
      <path d={`M-40 ${POT_RIM + 15} h80`} stroke="#5a2410" strokeWidth="1.5" opacity="0.6" />
      <g transform={`translate(0 ${POT_LIFT})`}>
      <path d="M-32.5 566 Q0 571 32.5 566 L32 574 Q0 579 -32 574 Z" fill="#c99532" />
      <path d="M8 570 l-12 -9 l2 18z M8 570 l12 -9 l-2 18z" fill="#e0b04a" stroke="#9a6c1c" strokeWidth="0.8" />
      <circle cx="8" cy="570" r="3" fill="#9a6c1c" />
      {/* terreau */}
      <ellipse cx="0" cy="538" rx="36" ry="5" fill="#3a2414" />
      {/* feuilles vertes */}
      {[
        [-150, 52], [-120, 58], [-60, 50], [-30, 56], [30, 54], [60, 58], [120, 52], [150, 50], [-90, 44], [90, 46],
      ].map(([deg, len]) => (
        <path
          key={`g${deg}`}
          d={`M0 0 Q${len * 0.35} -10 ${len} 0 Q${len * 0.35} 10 0 0Z`}
          transform={`translate(0 520) rotate(${deg})`}
          fill="#2e6b45"
          stroke="#1f4a30"
          strokeWidth="1"
        />
      ))}
      {/* bractées rouges en étoile, en deux couronnes, cœurs jaunes */}
      {[
        { cx: -24, cy: 498, s: 1 },
        { cx: 22, cy: 494, s: 1.05 },
        { cx: 0, cy: 470, s: 1.15 },
      ].map(({ cx, cy, s }) => (
        <g key={`${cx}-${cy}`} transform={`translate(${cx} ${cy}) scale(${s})`}>
          {Array.from({ length: 6 }, (_, k) => (
            <path key={`a${k}`} d="M0 0 Q8 -6 26 0 Q8 6 0 0Z" transform={`rotate(${k * 60 - 90})`} fill="#b3121f" stroke="#7a0c14" strokeWidth="0.8" />
          ))}
          {Array.from({ length: 6 }, (_, k) => (
            <path key={`b${k}`} d="M0 0 Q6 -4 17 0 Q6 4 0 0Z" transform={`rotate(${k * 60 - 60})`} fill="#d8222e" />
          ))}
          {[-3, 0, 3].map((dx) => (
            <circle key={dx} cx={dx} cy={dx === 0 ? -2 : 1} r="1.8" fill="#f2c63a" />
          ))}
        </g>
      ))}
      </g>
    </svg>
  );
}

const PAINTING = { w: 230, h: 165, cy: 300, frame: 16 };
const PAINTING_BOX = (() => {
  const { w, h, cy, frame: f } = PAINTING;
  const x0 = -w / 2;
  const y0 = cy - h / 2;
  return { w, h, f, x0, y0, c: { x: x0 + f, y: y0 + f, w: w - 2 * f, h: h - 2 * f } };
})();

// Le tableau lui-même (toile + cadre), dans le repère du mur ; `id` préfixe ses dégradés pour pouvoir
// l'afficher deux fois (au mur et en gros plan)
function PaintingArt({ id, zoom = false }: { id: string; zoom?: boolean }) {
  const { w, h, f, x0, y0, c } = PAINTING_BOX;
  const unlocked = useUnlockedScrews();
  return (
    <>
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0cf72" />
          <stop offset="0.45" stopColor="#b8862e" />
          <stop offset="0.7" stopColor="#e6bd5a" />
          <stop offset="1" stopColor="#8a5e1c" />
        </linearGradient>
        <clipPath id={`${id}-canvas`}>
          <rect x={c.x} y={c.y} width={c.w} height={c.h} />
        </clipPath>
      </defs>

      {/* toile : « Le chalet sous la neige » (public/paintings/salon-chalet.jpg, au format de la toile 1,49) */}
      <g clipPath={`url(#${id}-canvas)`}>
        <image href="/paintings/salon-chalet.jpg" x={c.x} y={c.y} width={c.w} height={c.h} preserveAspectRatio="xMidYMid slice" />
      </g>

      {/* cadre doré mouluré */}
      <path fillRule="evenodd" d={`M${x0} ${y0} h${w} v${h} h${-w}Z M${c.x} ${c.y} h${c.w} v${c.h} h${-c.w}Z`} fill={`url(#${id}-gold)`} />
      <rect x={x0 + 4} y={y0 + 4} width={w - 8} height={h - 8} fill="none" stroke="#7a5418" strokeWidth="1.5" />
      <rect x={x0 + 8} y={y0 + 8} width={w - 16} height={h - 16} fill="none" stroke="#fff0b8" strokeWidth="1" opacity="0.55" />
      <rect x={c.x - 2} y={c.y - 2} width={c.w + 4} height={c.h + 4} fill="none" stroke="#5a3c10" strokeWidth="2" />
      {/* petits ronds aux quatre coins : têtes carrées ; ceux de droite sont des verrous (clé en laiton),
          tournés d'un huitième de tour une fois ouverts */}
      {(
        [
          ["tl", x0 + f / 2, y0 + f / 2], ["tr", -x0 - f / 2, y0 + f / 2], ["bl", x0 + f / 2, y0 + h - f / 2], ["br", -x0 - f / 2, y0 + h - f / 2],
        ] as [ScrewCorner, number, number][]
      ).map(([corner, px, py]) => {
        const turned = LOCK_SCREWS.includes(corner) && unlocked.includes(corner);
        return (
          <Screw key={corner} cx={px} cy={py} r={3.5} turned={turned} className={zoom ? "pt-screw-target" : undefined} data-corner={corner} />
        );
      })}

    </>
  );
}

// Ce qu'il y a derrière le tableau : une niche dans le mur et la porte d'un coffre-fort en acier
// (cadran à chiffres, poignée, charnières), dans le repère du tableau. Une fois la combinaison trouvée,
// la porte s'ouvre (pivotée vers nous sur ses charnières de gauche) : on voit l'intérieur, avec sur
// l'étagère la clé dorée du bureau et, debout contre le fond, la carte spéciale 010 (le Père Noël) de dos.
// Elle se referme quand on quitte le gros plan.
function SafeArt({ id, onDial }: { id: string; onDial?: () => void }) {
  const { w, h, x0, y0, c } = PAINTING_BOX;
  const value = useDial();
  const safeOpen = useSafeOpen();
  const keyTaken = useOfficeKey();
  const cardTaken = useSafeCardTaken();
  const [shown, setShown] = useState<{ card: string; rarity: CardRarity; isNew: boolean } | null>(null);
  const s = { x: c.x + 10, y: c.y + 4, w: c.w - 20, h: c.h - 8 };
  const dial = { x: s.x + s.w * 0.58, y: s.y + s.h / 2 };
  return (
    <>
      <defs>
        <linearGradient id={`${id}-steel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8d949c" />
          <stop offset="0.5" stopColor="#5f666e" />
          <stop offset="1" stopColor="#40464c" />
        </linearGradient>
        <radialGradient id={`${id}-dial`} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#d8dce0" />
          <stop offset="1" stopColor="#6d747b" />
        </radialGradient>
      </defs>
      {/* papier peint du mur autour, puis la niche (plus sombre, ombre en haut à gauche) */}
      <rect x={x0} y={y0} width={w} height={h} fill="url(#hi-paper)" />
      <rect x={x0} y={y0} width={w} height={h} fill="rgba(0,0,0,0.14)" />
      <rect x={c.x} y={c.y - 6} width={c.w} height={c.h + 12} fill="#1a0c08" />
      <path d={`M${c.x} ${c.y - 6} h${c.w} l-6 6 H${c.x + 6} V${c.y + c.h + 6} l-6 6Z`} fill="#000" opacity="0.5" />
      {safeOpen ? (
        <>
          {/* intérieur du coffre : parois d'acier sombre, une étagère ; la porte ouverte vue par la tranche */}
          <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="4" fill="#2c3034" stroke="#1a1d20" strokeWidth="2" />
          <rect x={s.x + 8} y={s.y + 8} width={s.w - 16} height={s.h - 16} fill="#16191c" />
          <path d={`M${s.x + 8} ${s.y + 8} h${s.w - 16} l-10 10 H${s.x + 18} V${s.y + s.h - 18} l-10 10Z`} fill="#3a3f44" opacity="0.6" />
          <rect x={s.x + 8} y={s.y + s.h * 0.55} width={s.w - 16} height="5" fill="#4a5056" />
          <rect x={s.x + 8} y={s.y + s.h * 0.55 + 5} width={s.w - 16} height="6" fill="#000" opacity="0.35" />
          {/* la clé du bureau, dorée, posée sur l'étagère : la toucher la met dans la poche */}
          {!keyTaken && (
            <g
              className="pt-officekey"
              role="button"
              aria-label="Prendre la clé dorée"
              onClick={(e) => {
                e.stopPropagation();
                playEffect("cle");
                takeOfficeKey();
              }}
            >
              <ellipse cx={s.x + s.w * 0.4} cy={s.y + s.h * 0.55 + 1} rx="26" ry="2.5" fill="#000" opacity="0.45" />
              <g transform={`translate(${s.x + s.w * 0.4} ${s.y + s.h * 0.55 - 6}) rotate(-3) scale(0.62)`}>
                <DoorKeyArt />
              </g>
              {/* zone de toucher plus large que la clé */}
              <rect x={s.x + s.w * 0.4 - 34} y={s.y + s.h * 0.55 - 22} width="68" height="28" fill="transparent" />
            </g>
          )}
          {/* la carte spéciale, de dos, debout contre le fond : la toucher la montre en grand et la met dans la poche */}
          {!cardTaken && (
            <g
              className="pt-officekey"
              role="button"
              aria-label="Prendre la carte"
              onClick={(e) => {
                e.stopPropagation();
                const t = takeSafeCard();
                playEffect("carte", t.isNew);
                setShown(t);
              }}
            >
              <rect x={s.x + s.w * 0.72 - 1} y={s.y + s.h * 0.55 - 46} width="34" height="46" fill="#000" opacity="0.35" transform="skewX(-8)" />
              <g transform={`rotate(4 ${s.x + s.w * 0.72 + 15} ${s.y + s.h * 0.55})`}>
                <CardBack x={s.x + s.w * 0.72} y={s.y + s.h * 0.55 - 42} w={30} id={`${id}-safecard`} />
              </g>
            </g>
          )}
          <polygon
            points={`${s.x},${s.y} ${s.x - s.w * 0.1},${s.y - 5} ${s.x - s.w * 0.1},${s.y + s.h + 5} ${s.x},${s.y + s.h}`}
            fill={`url(#${id}-steel)`}
            stroke="#2c3034"
            strokeWidth="2"
          />
          <polygon points={`${s.x - s.w * 0.1},${s.y - 5} ${s.x - s.w * 0.1 - 5},${s.y - 4} ${s.x - s.w * 0.1 - 5},${s.y + s.h + 4} ${s.x - s.w * 0.1},${s.y + s.h + 5}`} fill="#3a3f44" />
          <ellipse cx={s.x - s.w * 0.06} cy={s.y + s.h / 2} rx="2.5" ry="12" fill="#6d747b" stroke="#2c3034" strokeWidth="1" />
          {shown && <CardView card={shown.card} rarity={shown.rarity} isNew={shown.isNew} onClose={() => setShown(null)} />}
        </>
      ) : (
        <>
      {/* porte du coffre */}
      <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="4" fill={`url(#${id}-steel)`} stroke="#2c3034" strokeWidth="2" />
      <rect x={s.x + 7} y={s.y + 7} width={s.w - 14} height={s.h - 14} rx="3" fill="none" stroke="#a9b0b7" strokeWidth="1" opacity="0.5" />
      {[s.y + 18, s.y + s.h - 30].map((hy) => (
        <rect key={hy} x={s.x - 4} y={hy} width="7" height="12" rx="2" fill="#3a3f44" />
      ))}
      {/* molette à chiffres (au toucher : gros plan, voir SafeDialZoom) ; elle suit la position réglée */}
      <g
        className={onDial ? "pt-dial" : undefined}
        onClick={
          onDial
            ? (e) => {
                e.stopPropagation();
                onDial();
              }
            : undefined
        }
        role={onDial ? "button" : undefined}
        aria-label={onDial ? "Regarder la molette de près" : undefined}
      >
        <circle cx={dial.x} cy={dial.y} r="25" fill="#2c3034" />
        <g transform={`rotate(${-value * 3.6} ${dial.x} ${dial.y})`}>
          <circle cx={dial.x} cy={dial.y} r="22" fill={`url(#${id}-dial)`} />
          {Array.from({ length: 20 }, (_, k) => {
            const a = (k / 20) * Math.PI * 2;
            const r0 = k % 2 === 0 ? 15 : 18;
            return <path key={k} d={`M${dial.x + Math.sin(a) * r0} ${dial.y - Math.cos(a) * r0} L${dial.x + Math.sin(a) * 21} ${dial.y - Math.cos(a) * 21}`} stroke="#2c3034" strokeWidth="1" />;
          })}
          <circle cx={dial.x} cy={dial.y} r="8" fill="#4a5056" />
          <path d={`M${dial.x} ${dial.y - 8} v-5`} stroke="#c9302c" strokeWidth="1.4" />
        </g>
        <path d={`M${dial.x} ${dial.y - 26} l-3 -5 h6z`} fill="#c9302c" />
      </g>
      {/* poignée */}
      <g stroke="#2c3034" strokeWidth="1">
        <circle cx={s.x + s.w - 24} cy={dial.y} r="6" fill="#6d747b" />
        <rect x={s.x + s.w - 27} y={dial.y - 26} width="6" height="52" rx="3" fill="#9aa1a8" />
      </g>
        </>
      )}
    </>
  );
}

// Dos du tableau (vu quand il est grand ouvert) : tranche du cadre, carton kraft, deux traverses et
// l'étiquette de l'encadreur
function PaintingBackArt() {
  const { w, h, f, x0, y0, c } = PAINTING_BOX;
  return (
    <>
      <rect x={x0} y={y0} width={w} height={h} fill="#8a5e1c" />
      <rect x={x0 + 3} y={y0 + 3} width={w - 6} height={h - 6} fill="none" stroke="#5a3c10" strokeWidth="1.5" />
      <rect x={c.x - 2} y={c.y - 2} width={c.w + 4} height={c.h + 4} fill="#a8865a" />
      <rect x={c.x - 2} y={c.y - 2} width={c.w + 4} height={c.h + 4} fill="url(#hi-paper)" opacity="0.06" />
      {[c.x + c.w / 3, c.x + (2 * c.w) / 3].map((bx) => (
        <rect key={bx} x={bx - 5} y={c.y - 2} width="10" height={c.h + 4} fill="#7a5226" />
      ))}
      <rect x={-34} y={y0 + h / 2 - 14} width="68" height="28" fill="#efe6cf" transform={`rotate(-3 0 ${y0 + h / 2})`} />
      <text x="0" y={y0 + h / 2 - 2} textAnchor="middle" fontSize="7" fontFamily="Georgia, serif" fontStyle="italic" fill="#4a3a28" transform={`rotate(-3 0 ${y0 + h / 2})`}>
        Le chalet sous la neige
      </text>
      <path d={`M-24 ${y0 + h / 2 + 6} h48`} stroke="#8a7a60" strokeWidth="0.6" transform={`rotate(-3 0 ${y0 + h / 2})`} />
      {[y0 + f, y0 + h - f].map((ty) => (
        <circle key={ty} cx="0" cy={ty} r="2.2" fill="#c0c4c8" stroke="#5a5e62" strokeWidth="0.6" />
      ))}
    </>
  );
}

// Tableau sur charnières (côté gauche) au-dessus de son coffre : bloc HTML à la taille du tableau, le
// tableau est un battant épais (face, tranche, dos) qui pivote en 3D (CSS). Il ne s'ouvre qu'en gros plan
// (`zoom`), une fois ses deux verrous tournés ; sur le mur il reste fermé.
function PaintingStack({ id, zoom = false, perspective, onDial }: { id: string; zoom?: boolean; perspective: number | string; onDial?: () => void }) {
  const { w, h, x0, y0 } = PAINTING_BOX;
  const open = usePaintingOpen() && zoom;
  const box = `${x0} ${y0} ${w} ${h}`;
  return (
    <div className="pt-stack" style={{ perspective }}>
      {open && (
        <svg viewBox={box} className="pt-layer" aria-label="Un coffre-fort derrière le tableau">
          <SafeArt id={`${id}-safe`} onDial={onDial} />
        </svg>
      )}
      <div className={`pt-leaf ${open ? "is-open" : ""}`}>
        <svg viewBox={box} className="pt-layer pt-front" aria-label="Le chalet sous la neige">
          <PaintingArt id={id} zoom={zoom} />
        </svg>
        {zoom && (
          <>
            <div className="pt-edge" />
            <svg viewBox={box} className="pt-layer pt-back" aria-hidden>
              <PaintingBackArt />
            </svg>
          </>
        )}
      </div>
    </div>
  );
}

// Tableau accroché au centre de l'écran (quelle que soit sa largeur) : calque à part, à la même échelle
// que le mur (800 unités = hauteur de l'écran), centré horizontalement. Paysage d'hiver à la tombée de la
// nuit (montagnes, sapins, chalet éclairé) dans un cadre doré mouluré, à plat contre le mur (pas de fil :
// il est monté sur charnières, voir SafeArt). Au toucher : gros plan.
function WallPainting({ darkness, onZoom }: { darkness: number; onZoom: () => void }) {
  const { w, h, x0, y0 } = PAINTING_BOX;
  const vw = 300;
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: "50%",
        height: "100%",
        aspectRatio: `${vw} / 800`,
        transform: "translateX(-50%)",
        pointerEvents: "none",
        // même pénombre que le reste de la vue quand le salon est éteint
        filter: darkness > 0 ? `brightness(${1 - 0.9 * darkness})` : undefined,
      }}
    >
      <svg viewBox={`${-vw / 2} 0 ${vw} 800`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden>
        {/* ombre du tableau sur le mur */}
        <rect x={x0 + 6} y={y0 + 8} width={w} height={h} fill="#000" opacity="0.3" />
      </svg>
      <div
        className="hi-frame"
        onClick={onZoom}
        role="button"
        aria-label="Regarder le tableau de près"
        style={{ position: "absolute", left: `${((x0 + vw / 2) / vw) * 100}%`, top: `${(y0 / 800) * 100}%`, width: `${(w / vw) * 100}%`, height: `${(h / 800) * 100}%`, pointerEvents: "auto" }}
      >
        <PaintingStack id="hi-pt" perspective={500} />
      </div>
    </div>
  );
}

// Gros plan du tableau : c'est là (et seulement là) qu'on peut tourner les verrous avec la clé ; en le
// quittant, le tableau se referme et se reverrouille
function PaintingZoomArt({ onDial }: { onDial: () => void }) {
  useEffect(() => relockPainting, []);
  return (
    <div className="pt-zoom">
      <PaintingStack id="hi-ptz" zoom perspective="380cqw" onDial={onDial} />
    </div>
  );
}

// bouton RESET au centre de la molette (rayon, en unités du dessin de la molette)
const RESET_R = 30;
// démultiplication du glisser sur la molette (1 = la molette suit le doigt ; 0,45 ≈ 45 chiffres par tour de doigt)
const DIAL_GEAR = 0.45;

// Gros plan de la molette du coffre : graduée de 0 à 99 (chiffres de 5 en 5, traits à chaque unité),
// repère rouge fixe en haut. On la tourne dans un sens ou dans l'autre en la faisant glisser du doigt
// (autour de son centre, démultiplié) ; un petit clic à chaque chiffre, calage sur le cran au doigt levé.
// On n'en sort que par la croix (un toucher à côté de la molette ne ferme rien). À chaque arrêt (doigt levé, bouton), on vérifie
// la combinaison (paintingLock.ts) : bonne, le coffre s'ouvre et on revient au tableau, porte ouverte.
function SafeDialZoom({ onClose }: { onClose: () => void }) {
  const value = useDial();
  const [turning, setTurning] = useState(false);
  const [opening, setOpening] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const check = () => {
    if (opening || !trySafe()) return;
    setOpening(true);
    playEffect("coffre");
    timers.current.push(setTimeout(onClose, 1300));
  };
  // bouton RESET (centre de la molette) : elle revient à 0 en tournant (un tic par chiffre passé) et les tours faits sont oubliés
  const [resetting, setResetting] = useState(false);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const reset = () => {
    if (opening || resetting) return;
    const from = getDial();
    clearDialMoves();
    if (from < 0.01) return;
    // par le plus court chemin
    const to = from > 50 ? 100 : 0;
    const ms = 250 + Math.abs(to - from) * 12;
    const t0 = performance.now();
    let last = Math.floor(from);
    setResetting(true);
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const v = from + (to - from) * (1 - (1 - p) ** 2);
      if (Math.floor(v) !== last) {
        last = Math.floor(v);
        playEffect("molette", last % 10 === 0);
      }
      setDial(v);
      if (p < 1) raf.current = requestAnimationFrame(step);
      else {
        setDial(0);
        clearDialMoves();
        setResetting(false);
      }
    };
    raf.current = requestAnimationFrame(step);
  };
  // center : l'appui a commencé sur le bouton RESET du centre (on ne tourne pas : au doigt levé, remise à zéro)
  const drag = useRef<{ cx: number; cy: number; a: number; center: boolean } | null>(null);
  const R = 100;

  // tourne la molette de `steps` chiffres (positif = sens des aiguilles d'une montre : les chiffres
  // défilent vers la gauche sous le repère, le nombre lu diminue)
  const turn = (steps: number) => {
    if (opening || resetting) return;
    const before = getDial();
    const after = before - steps;
    const crossed = Math.abs(Math.floor(after) - Math.floor(before));
    if (crossed > 0) {
      const lands = Math.floor(after);
      playEffect("molette", ((lands % 10) + 10) % 10 === 0);
    }
    turnDial(after);
  };

  const angleAt = (e: React.PointerEvent) => {
    const d = drag.current!;
    return Math.atan2(e.clientY - d.cy, e.clientX - d.cx);
  };
  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    // centre de la molette : (0, 0) du viewBox (-130 -140 260 270)
    const cx = r.left + (130 / 260) * r.width;
    const cy = r.top + (140 / 270) * r.height;
    const unit = r.width / 260;
    const center = Math.hypot(e.clientX - cx, e.clientY - cy) < RESET_R * unit;
    drag.current = { cx, cy, a: 0, center };
    drag.current.a = angleAt(e);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    setTurning(true);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || drag.current.center) return;
    const a = angleAt(e);
    let da = a - drag.current.a;
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    drag.current.a = a;
    // démultipliée : un tour complet du doigt ne fait avancer que de DIAL_GEAR × 100 chiffres (plus précis)
    turn((da / (2 * Math.PI)) * 100 * DIAL_GEAR);
  };
  const onUp = () => {
    if (!drag.current) return;
    const center = drag.current.center;
    drag.current = null;
    setTurning(false);
    if (center) {
      reset();
      return;
    }
    // doigt levé : la molette se cale sur le cran le plus proche (petit clic)
    const v = getDial();
    const snap = Math.round(v);
    if (Math.abs(snap - v) > 0.01) {
      turnDial(snap);
      playEffect("molette", ((snap % 10) + 10) % 10 === 0);
    }
    markDialStop();
    check();
  };

  const shown = Math.round(value) % 100;
  return (
    <div className="hi-zoom is-sticky" onClick={(e) => e.stopPropagation()}>
      <div className="sd-wrap" onClick={(e) => e.stopPropagation()}>
        <svg
          viewBox="-130 -140 260 270"
          className={`sd-dial ${turning ? "is-turning" : ""}`}
          aria-label={`Molette du coffre-fort, sur ${shown}`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <defs>
            <radialGradient id="sd-face" cx="0.38" cy="0.32" r="0.75">
              <stop offset="0" stopColor="#e6e9ec" />
              <stop offset="0.6" stopColor="#a7aeb5" />
              <stop offset="1" stopColor="#6d747b" />
            </radialGradient>
            <radialGradient id="sd-knob" cx="0.4" cy="0.35" r="0.7">
              <stop offset="0" stopColor="#8d949c" />
              <stop offset="1" stopColor="#3a3f44" />
            </radialGradient>
          </defs>
          {/* porte d'acier autour, bague fixe */}
          <circle r="126" fill="#4a5056" />
          <circle r="118" fill="#2c3034" />
          {/* repère fixe en haut */}
          <path d="M0 -112 l-8 -16 h16z" fill="#c9302c" stroke="#7a1a18" strokeWidth="1" />
          {/* partie qui tourne : graduations, chiffres, poignée crantée */}
          <g transform={`rotate(${-value * 3.6})`}>
            <circle r={R + 10} fill="url(#sd-face)" />
            {Array.from({ length: 100 }, (_, k) => {
              const a = (k / 100) * Math.PI * 2;
              const len = k % 10 === 0 ? 16 : k % 5 === 0 ? 11 : 6;
              const x = Math.sin(a);
              const y = -Math.cos(a);
              return <path key={k} d={`M${x * (R + 8)} ${y * (R + 8)} L${x * (R + 8 - len)} ${y * (R + 8 - len)}`} stroke="#1e2226" strokeWidth={k % 10 === 0 ? 2 : 1.1} />;
            })}
            {Array.from({ length: 20 }, (_, k) => {
              const n = k * 5;
              const a = (n / 100) * Math.PI * 2;
              const r = R - 18;
              return (
                <text
                  key={n}
                  x={Math.sin(a) * r}
                  y={-Math.cos(a) * r}
                  transform={`rotate(${n * 3.6} ${Math.sin(a) * r} ${-Math.cos(a) * r})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={n % 10 === 0 ? 13 : 9.5}
                  fontWeight={n % 10 === 0 ? 700 : 500}
                  fontFamily="Georgia, serif"
                  fill="#1e2226"
                >
                  {n}
                </text>
              );
            })}
            {/* poignée centrale crantée */}
            <circle r="56" fill="#2c3034" />
            <circle r="52" fill="url(#sd-knob)" />
            {Array.from({ length: 36 }, (_, k) => {
              const a = (k / 36) * Math.PI * 2;
              return <path key={k} d={`M${Math.sin(a) * 44} ${-Math.cos(a) * 44} L${Math.sin(a) * 52} ${-Math.cos(a) * 52}`} stroke="#22262a" strokeWidth="2.4" />;
            })}
            <circle r="40" fill="url(#sd-knob)" />
            <circle r="40" fill="none" stroke="#a9b0b7" strokeWidth="1" opacity="0.5" />
            <path d="M0 -38 v-12" stroke="#c9302c" strokeWidth="3" strokeLinecap="round" />
          </g>
          {/* reflet fixe (la lumière ne tourne pas avec la molette) */}
          <ellipse cx="-38" cy="-50" rx="46" ry="22" fill="#fff" opacity="0.12" transform="rotate(-30 -38 -50)" pointerEvents="none" />
          {/* bouton RESET au centre (fixe) : un appui ramène la molette à 0 ; inscription gravée dans l'acier */}
          <g className={`sd-resetbtn ${resetting ? "is-pressed" : ""}`}>
            <circle r={RESET_R} fill="#2c3034" />
            <circle r={RESET_R - 3} fill="url(#sd-knob)" />
            <circle r={RESET_R - 3} fill="none" stroke="#a9b0b7" strokeWidth="1" opacity="0.45" />
            <text y="1.2" textAnchor="middle" dominantBaseline="central" fontSize="10.5" fontWeight="700" letterSpacing="1.5" fontFamily="Georgia, serif" fill="#c4cad0" opacity="0.5">
              RESET
            </text>
            <text y="0" textAnchor="middle" dominantBaseline="central" fontSize="10.5" fontWeight="700" letterSpacing="1.5" fontFamily="Georgia, serif" fill="#1a1d20">
              RESET
            </text>
          </g>
        </svg>
        <p className="hi-plaque">
          <strong>Coffre-fort</strong>
          <span>{opening ? "Clic ! La porte du coffre s'ouvre…" : "Fais tourner la molette"}</span>
        </p>
      </div>
      <button className="hi-zoom-close" aria-label="Fermer" onClick={(e) => { e.stopPropagation(); onClose(); }}>
        ✕
      </button>
    </div>
  );
}


function FloorLamp({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <g>
      <path d="M-50 640 V350" stroke="#3a2010" strokeWidth="6" />
      <ellipse cx="-50" cy="640" rx="26" ry="7" fill="#3a2010" />
      <path d="M-84 360 L-70 314 H-30 L-16 360Z" fill={on ? "#f2d39a" : "#8a7a5a"} />
      <path d="M-84 360 H-16" stroke="#c99532" strokeWidth="4" />
      <rect x="-95" y="300" width="90" height="345" fill="transparent" className="hi-switch" onClick={onToggle} role="button" aria-label="Lampadaire" />
    </g>
  );
}

function FloorLampLight() {
  return (
    <g>
      <ellipse cx="-50" cy="380" rx="70" ry="90" fill="url(#hi-lampglow)" className="hi-lamp" />
      <path d="M-84 360 L-70 314 H-30 L-16 360Z" fill="#ffe7b0" />
      <path d="M-82 362 L-18 362 L10 470 L-110 470Z" fill="url(#hi-lampbeam)" />
    </g>
  );
}

// quiet : on est dans une autre pièce (couloir, bureau) : le feu brûle toujours mais on ne l'entend plus
function Fire({ on, quiet = false }: { on: boolean; quiet?: boolean }) {
  useAmbience("feu", on && !quiet); // crépitement tant que le feu est allumé
  const sparks = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 10 }, () => ({
      x: 470 + r() * 60,
      d: r() * 2.4,
      dur: 1.5 + r() * 1.2,
      dx: (r() - 0.5) * 30,
      s: 1 + r() * 1.4,
    }));
  }, []);
  return (
    <g>
      {/* lit de braises */}
      <ellipse className="hi-embers" cx="500" cy="594" rx="72" ry="9" fill="url(#hi-ember)" opacity={on ? 1 : 0.55} />
      {/* flammes : 3 couches (rouge-orange, orange-jaune, cœur clair) — s'affaissent quand on éteint */}
      <g className={`hi-flames ${on ? "" : "is-out"}`} filter="url(#hi-fireblur)">
        <path className="hi-flame a" d="M500 588 C 452 570 455 520 482 478 C 480 515 500 512 498 486 C 535 520 548 565 500 588Z" fill="url(#hi-flame-outer)" />
        <path className="hi-flame b" d="M470 590 C 440 574 444 540 460 515 C 462 540 474 540 472 526 C 492 548 494 578 470 590Z" fill="url(#hi-flame-outer)" />
        <path className="hi-flame c" d="M530 590 C 560 576 556 540 538 512 C 538 538 526 540 528 524 C 508 548 506 578 530 590Z" fill="url(#hi-flame-outer)" />
        <path className="hi-flame d" d="M500 588 C 470 576 472 540 492 510 C 492 535 506 534 504 518 C 528 544 530 574 500 588Z" fill="url(#hi-flame-mid)" />
        <path className="hi-flame e" d="M478 590 C 462 580 466 558 476 544 C 478 560 488 558 486 550 C 498 564 496 584 478 590Z" fill="url(#hi-flame-mid)" />
        <path className="hi-flame f" d="M522 590 C 538 580 534 558 524 546 C 522 560 512 560 514 552 C 502 566 504 584 522 590Z" fill="url(#hi-flame-mid)" />
        <path className="hi-flame g" d="M500 590 C 486 582 486 562 497 545 C 498 560 506 560 505 552 C 516 566 514 584 500 590Z" fill="url(#hi-flame-core)" />
      </g>
      {/* bûches (écorce, cernes, fissures incandescentes) */}
      <g transform="rotate(-7 500 590)">
        <rect x="448" y="582" width="104" height="16" rx="8" fill="#5a3418" />
        <path d="M456 586 h40 M470 592 h60" stroke="#3e230f" strokeWidth="2" />
        <ellipse cx="550" cy="590" rx="5" ry="8" fill="#c99a6a" />
        <ellipse cx="550" cy="590" rx="2.5" ry="4.5" fill="none" stroke="#8a6440" strokeWidth="1" />
        <path className="hi-crack" d="M478 589 l8 2 l6 -3 l10 3" stroke="#ff8a2a" strokeWidth="1.6" fill="none" />
      </g>
      <g transform="rotate(8 500 590)">
        <rect x="450" y="584" width="100" height="15" rx="7.5" fill="#6b4423" />
        <path d="M462 589 h30 M500 594 h40" stroke="#4e2f17" strokeWidth="2" />
        <ellipse cx="452" cy="591" rx="5" ry="7.5" fill="#c99a6a" />
        <ellipse cx="452" cy="591" rx="2.5" ry="4" fill="none" stroke="#8a6440" strokeWidth="1" />
        <path className="hi-crack" d="M508 592 l7 -2 l6 3 l9 -2" stroke="#ffb347" strokeWidth="1.6" fill="none" style={{ animationDelay: "-0.8s" }} />
      </g>
      {/* feu éteint : les bûches retombent dans l'ombre */}
      {!on && <rect x="438" y="572" width="124" height="34" fill="#03050c" opacity="0.72" />}
      {/* fumée quand le feu est éteint */}
      {!on &&
        [0, 1, 2].map((k) => (
          <path
            key={k}
            className="hi-smoke"
            d={`M${490 + k * 10} 585 q-8 -14 0 -28 q8 -14 0 -28`}
            stroke="rgba(200,200,210,0.5)"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            style={{ animationDelay: `${k * 0.9}s` }}
          />
        ))}
      {/* étincelles */}
      {on && sparks.map((s, k) => (
        <circle
          key={k}
          className="hi-spark"
          cx={s.x}
          cy={560}
          r={s.s}
          fill="#ffd36b"
          style={{ animationDuration: `${s.dur}s`, animationDelay: `${-s.d}s`, "--dx": `${s.dx}px` } as React.CSSProperties}
        />
      ))}
    </g>
  );
}

const CANDLES = [385, 615];

// Dans le noir complet : étoiles phosphorescentes au plafond, les yeux du chat qui
// brillent, et un message phosphorescent sur le mur — l'indice du traîneau.
const CAT_EYES = [
  { x: 68, y: 534 },
  { x: 80, y: 534 },
];
function Secret({ visible }: { visible: boolean }) {
  const decor = useMemo(() => {
    const r = rng(31);
    return Array.from({ length: 40 }, () => ({ x: -80 + r() * 1160, y: 66 + r() * 90, s: 0.8 + r() * 1.5, d: r() * 4 }));
  }, []);
  return (
    <g className={`hi-secret ${visible ? "is-visible" : ""}`} pointerEvents="none">
      <g filter="url(#hi-phospho)">
        {decor.map((d, k) => (
          <circle key={k} cx={d.x} cy={d.y} r={d.s} fill="#c8ff9e" className="hi-glowstar" style={{ animationDelay: `${d.d}s` }} />
        ))}
        <text x="500" y="212" textAnchor="middle" fontSize="16" fontStyle="italic" fill="#c8ff9e">
          Trouve les étoiles de la
        </text>
        <text x="500" y="236" textAnchor="middle" fontSize="18" fontWeight="700" fontStyle="italic" fill="#e6ffcc">
          constellation de Cassiopée
        </text>
      </g>
      {/* yeux du chat */}
      <g className="hi-cateyes" filter="url(#hi-phospho)">
        {CAT_EYES.map((e, k) => (
          <g key={k}>
            <ellipse cx={e.x} cy={e.y} rx={3.6} ry={2.6} fill="#d8ff5a" />
            <ellipse cx={e.x} cy={e.y} rx={0.8} ry={2.3} fill="#1a1a08" />
          </g>
        ))}
      </g>
    </g>
  );
}

export default function HouseInterior({
  onExit,
  onTrophy,
  onClue,
  onGame,
  me,
}: {
  onExit: () => void;
  onTrophy: () => void;
  /** appelé quand le salon est entièrement plongé dans le noir (indice découvert) */
  onClue?: () => void;
  /** lance un jeu (depuis une icône du bureau du PC) : le jeu s'ouvre par-dessus la maison */
  onGame?: (id: GameId) => void;
  /** participant connecté (pas invité) : la réponse du Père Noël posée sur le bureau lui est adressée */
  me?: { id: string; name: string } | null;
}) {
  const flakes = useMemo(() => {
    const r = rng(99);
    return WINDOWS.map((wx) =>
      Array.from({ length: 12 }, () => ({ x: wx + 14 + r() * 92, d: r() * 4, s: r() * 1.4 + 0.9 }))
    );
  }, []);

  // Gros plan sur le tableau
  const [zoom, setZoom] = useState(false);
  // Gros plan sur la bibliothèque
  const [bookZoom, setBookZoom] = useState(false);
  const [paintZoom, setPaintZoom] = useState(false);
  const [dialZoom, setDialZoom] = useState(false);
  // dans le couloir (derrière la porte sans serrure) : le salon reste dessous, on y revient au même endroit
  const [corridor, setCorridor] = useState(false);
  // dans le bureau (porte ouverte avec la clé dorée) : même principe que le couloir
  const [office, setOffice] = useState(false);
  // salle de bain : ouverte depuis le couloir, par-dessus lui (le couloir reste où on l'a laissé)
  const [bathroom, setBathroom] = useState(false);

  // Sources de lumière (toucher pour éteindre / rallumer)
  const [lights, setLights] = useState({ fire: true, tree: true, candle0: true, candle1: true, picture: true, floor: true });
  type LightKey = keyof typeof lights;
  const toggle = (k: LightKey) => (e?: React.MouseEvent) => {
    e?.stopPropagation();
    // clic d'interrupteur pour le lampadaire et la lampe du tableau
    if (k === "floor" || k === "picture") playEffect("interrupteur", !lights[k]);
    setLights((l) => ({ ...l, [k]: !l[k] }));
  };

  // Rideaux : [fenêtre][côté gauche, côté droit] → fermé ?
  const [closed, setClosed] = useState<boolean[][]>(WINDOWS.map(() => [false, false]));
  const toggleCurtain = (win: number, side: 0 | 1) => {
    playEffect("rideau", closed[win][side]); // fermé → on l'ouvre
    setClosed((c) => c.map((w, i) => (i === win ? w.map((v, s) => (s === side ? !v : v)) : w)));
  };

  // Part de lumière de chaque source ; une fenêtre n'éclaire plus quand ses deux rideaux sont fermés.
  const WEIGHTS = { fire: 0.28, tree: 0.16, candle0: 0.05, candle1: 0.05, picture: 0.08, floor: 0.14, window: 0.12 };
  const darkness =
    (Object.keys(lights) as LightKey[]).reduce((d, k) => d + (lights[k] ? 0 : WEIGHTS[k]), 0) +
    closed.reduce((d, w) => d + (w[0] && w[1] ? WEIGHTS.window : 0), 0);
  const allOff = darkness > 0.999;
  // L'indice est « découvert » après quelques secondes dans le noir complet.
  useEffect(() => {
    if (!allOff) return;
    const t = window.setTimeout(() => onClue?.(), 2500);
    return () => clearTimeout(t);
  }, [allOff, onClue]);

  // --- Traîneau qui passe de temps en temps dans une des fenêtres -------------------------
  const [sleigh, setSleigh] = useState<{ win: number; key: number } | null>(null);
  useEffect(() => {
    const ids: number[] = [];
    const loop = (delay: number) =>
      ids.push(
        window.setTimeout(() => {
          setSleigh({ win: Math.floor(Math.random() * WINDOWS.length), key: Date.now() });
          loop(9000 + Math.random() * 7000);
        }, delay)
      );
    loop(3000);
    return () => ids.forEach(clearTimeout);
  }, []);

  return (
    <>
      <RoomViewport
        viewX0={VIEW_X0}
        viewW={VIEW_W}
        focusX={FIREPLACE_CX}
        focusPoints={FOCUS_POINTS}
        onExit={onExit}
        leftView={[
          <BookcaseWallView key="bookcase" onBookcase={() => setBookZoom(true)} darkness={darkness} onOffice={() => setOffice(true)} />,
          <DoorLeftWallView key="door-left" darkness={darkness} onPainting={() => setPaintZoom(true)} />,
          <PotWallView key="pot" darkness={darkness} onDoor={() => setCorridor(true)} />,
        ]}
        overlay={
          <>
            {
          bookZoom ? (
            <div className="hi-zoom" onClick={() => setBookZoom(false)}>
              <figure className="hi-zoom-card is-tall">
                <BookcaseArt />
                <figcaption className="hi-plaque">
                  <strong>La bibliothèque</strong>
                  <span>Contes, romans et albums de Noël</span>
                </figcaption>
              </figure>
              <button className="hi-zoom-close" aria-label="Fermer">
                ✕
              </button>
            </div>
          ) : paintZoom ? (
            <>
              <div
                className="hi-zoom"
                onClick={() => {
                  setPaintZoom(false);
                  setDialZoom(false);
                }}
              >
                <figure className="hi-zoom-card">
                  <PaintingZoomArt onDial={() => setDialZoom(true)} />
                  <figcaption className="hi-plaque">
                    <strong>Le chalet sous la neige</strong>
                    <span>Huile sur toile</span>
                  </figcaption>
                </figure>
                <button className="hi-zoom-close" aria-label="Fermer">
                  ✕
                </button>
              </div>
              {/* gros plan de la molette, par-dessus celui du tableau (qui reste ouvert dessous) */}
              {dialZoom && <SafeDialZoom onClose={() => setDialZoom(false)} />}
            </>
          ) : zoom && (
        <div className="hi-zoom" onClick={() => setZoom(false)}>
          <figure className="hi-zoom-card">
            <svg viewBox="0 0 440 316" aria-label="La nuit du traîneau">
              <GoldFrame x={6} y={4} w={428} h={300} b={24} image="/paintings/salon-traineau.jpg" />
            </svg>
            <figcaption className="hi-plaque">
              <strong>La nuit du traîneau</strong>
              <span>Famille Depoortere · Noël 2026</span>
            </figcaption>
          </figure>
          <button className="hi-zoom-close" aria-label="Fermer">
            ✕
          </button>
        </div>
          )}
          {corridor && <Corridor
              onExit={() => {
                setCorridor(false);
                setBathroom(false);
              }}
              onBathroom={() => setBathroom(true)} />}
          {corridor && bathroom && <Bathroom onExit={() => setBathroom(false)} />}
          {office && <Office onExit={() => setOffice(false)} onGame={onGame} me={me ?? null} />}
          </>
        }
      >
          <defs>
            <pattern id="hi-paper" width="40" height="40" patternUnits="userSpaceOnUse">
              <rect width="40" height="40" fill="#5b1f1f" />
              <rect x="0" width="6" height="40" fill="#652424" />
              <circle cx="23" cy="20" r="2.2" fill="#7a3030" />
            </pattern>
            <pattern id="hi-planks" width="240" height="96" patternUnits="userSpaceOnUse">
              {/* rangée 1 */}
              <rect x="0" y="0" width="90" height="32" fill="#6e4626" />
              <rect x="90" y="0" width="110" height="32" fill="#7b502c" />
              <rect x="200" y="0" width="40" height="32" fill="#664020" />
              {/* rangée 2 */}
              <rect x="0" y="32" width="40" height="32" fill="#76492a" />
              <rect x="40" y="32" width="115" height="32" fill="#683f22" />
              <rect x="155" y="32" width="85" height="32" fill="#7f542f" />
              {/* rangée 3 */}
              <rect x="0" y="64" width="130" height="32" fill="#724827" />
              <rect x="130" y="64" width="110" height="32" fill="#643e1f" />
              {/* veines du bois */}
              <path
                d="M6 10 q30 -4 60 2 t60 -1 t70 3 M12 22 q40 3 80 -2 t90 2 M50 44 q30 -3 60 1 t70 -2 M8 54 q50 4 100 0 t110 2 M10 74 q40 -4 90 1 t100 -1 M30 86 q50 3 100 -2 t90 2"
                stroke="#4e2f17"
                strokeWidth="0.9"
                fill="none"
                opacity="0.45"
              />
              <ellipse cx="150" cy="16" rx="5" ry="2.5" fill="none" stroke="#4e2f17" strokeWidth="0.8" opacity="0.5" />
              <ellipse cx="70" cy="80" rx="4" ry="2" fill="none" stroke="#4e2f17" strokeWidth="0.8" opacity="0.5" />
              {/* joints */}
              <path d="M0 0.5 H240 M0 32.5 H240 M0 64.5 H240 M90 0 V32 M200 0 V32 M40 32 V64 M155 32 V64 M130 64 V96" stroke="#3e2410" strokeWidth="1.6" />
              {/* reflet sur le haut de chaque latte */}
              <path d="M0 2 H240 M0 34 H240 M0 66 H240" stroke="#a87444" strokeWidth="1" opacity="0.35" />
            </pattern>
            <linearGradient id="hi-floorshade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#000" stopOpacity="0.45" />
              <stop offset="0.25" stopColor="#000" stopOpacity="0.1" />
              <stop offset="1" stopColor="#000" stopOpacity="0.25" />
            </linearGradient>
            <pattern id="hi-rugmotif" width="26" height="14" patternUnits="userSpaceOnUse">
              <rect width="26" height="14" fill="#a3182b" />
              <path d="M13 1 L20 7 L13 13 L6 7Z" fill="none" stroke="#e0b04a" strokeWidth="1" opacity="0.55" />
              <circle cx="13" cy="7" r="1.4" fill="#f4e2b0" opacity="0.7" />
              <circle cx="0" cy="0" r="1.2" fill="#1f6b45" />
              <circle cx="26" cy="14" r="1.2" fill="#1f6b45" />
            </pattern>
            <pattern id="hi-bricks" width="40" height="20" patternUnits="userSpaceOnUse">
              <rect width="40" height="20" fill="#8a3e2c" />
              <path d="M0 19.5 H40 M20 0 V10 M0 10 H40 M10 10 V20 M30 10 V20" stroke="#5e2619" strokeWidth="1.5" />
            </pattern>
            <radialGradient id="hi-glow" cx="0.5" cy="0.6" r="0.6">
              <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hi-lampbeam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff1c4" stopOpacity="0.35" />
              <stop offset="1" stopColor="#fff1c4" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="hi-lampglow" cx="0.5" cy="0.4" r="0.5">
              <stop offset="0" stopColor="#ffe3a3" stopOpacity="0.45" />
              <stop offset="1" stopColor="#ffe3a3" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="hi-ember" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffd36b" />
              <stop offset="0.5" stopColor="#ff6a1a" />
              <stop offset="1" stopColor="#7a1a00" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hi-flame-outer" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ff8a1a" />
              <stop offset="0.55" stopColor="#ff4d0a" />
              <stop offset="1" stopColor="#c41a00" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="hi-flame-mid" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffd36b" />
              <stop offset="0.6" stopColor="#ff9a1a" />
              <stop offset="1" stopColor="#ff7a1a" stopOpacity="0.2" />
            </linearGradient>
            <linearGradient id="hi-flame-core" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#fffbe6" />
              <stop offset="0.6" stopColor="#ffe08a" />
              <stop offset="1" stopColor="#ffd36b" stopOpacity="0.3" />
            </linearGradient>
            <linearGradient id="hi-gold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#b8862b" />
              <stop offset="0.45" stopColor="#ffe08a" />
              <stop offset="1" stopColor="#c99532" />
            </linearGradient>
            <linearGradient id="hi-night" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0b1430" />
              <stop offset="1" stopColor="#1d3266" />
            </linearGradient>
            <linearGradient id="hi-velvet" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#24578f" />
              <stop offset="0.5" stopColor="#3a7bc4" />
              <stop offset="1" stopColor="#24578f" />
            </linearGradient>
            <linearGradient id="hi-curtain" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#1f6b45" />
              <stop offset="0.25" stopColor="#2a8a5a" />
              <stop offset="0.5" stopColor="#1a5c3b" />
              <stop offset="0.75" stopColor="#2a8a5a" />
              <stop offset="1" stopColor="#1f6b45" />
            </linearGradient>
            <filter id="hi-softglow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="hi-phospho" x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="2.2" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="hi-fireblur" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="1.4" result="b" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="halo" />
              <feMerge>
                <feMergeNode in="halo" />
                <feMergeNode in="b" />
              </feMerge>
            </filter>
            {WINDOWS.map((wx, i) => (
              <clipPath key={i} id={`hi-pane-${i}`}>
                <rect x={wx + 10} y={WIN_Y + 10} width={WIN_W - 20} height={WIN_H - 20} />
              </clipPath>
            ))}
          </defs>

          {/* murs + boiserie + parquet (prolongés au-delà du cadre pour les écrans larges) */}
          <rect x="-1500" width="4000" height="600" fill="url(#hi-paper)" />
          <rect x="-1500" y="470" width="4000" height="130" fill="#3d1515" />
          <rect x="-1500" y="465" width="4000" height="8" fill="#6b3a1f" />
          <rect x="-1500" y="600" width="4000" height="200" fill="url(#hi-planks)" />
          <rect x="-1500" y="600" width="4000" height="200" fill="url(#hi-floorshade)" />
          {/* plinthe */}
          <rect x="-1500" y="588" width="4000" height="14" fill="#4a2a16" />
          <rect x="-1500" y="588" width="4000" height="2.5" fill="#7a4a26" />
          <SideWall onBookcase={() => setBookZoom(true)} />

          {/* lueur du feu sur la pièce */}
          <g className={`hi-fx ${lights.fire ? "" : "is-off"}`}>
            <ellipse className="hi-roomglow" cx="500" cy="600" rx="420" ry="260" fill="url(#hi-glow)" />
          </g>

          {/* tapis ovale : franges, bordures, motif, médaillon */}
          <g>
            {Array.from({ length: 13 }, (_, k) => {
              const dy = (k - 6) * 6.5;
              const half = 250 * Math.sqrt(Math.max(0, 1 - (dy / 55) ** 2));
              return (
                <path
                  key={k}
                  d={`M${500 - half} ${705 + dy} h-12 M${500 + half} ${705 + dy} h12`}
                  stroke="#e8d3a8"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              );
            })}
            <ellipse cx="504" cy="710" rx="252" ry="56" fill="rgba(0,0,0,0.3)" />
            <ellipse cx="500" cy="705" rx="250" ry="55" fill="#5e0d17" />
            <ellipse cx="500" cy="705" rx="240" ry="51" fill="#1f6b45" />
            <ellipse cx="500" cy="705" rx="232" ry="47" fill="#7a1420" />
            <ellipse cx="500" cy="705" rx="222" ry="43" fill="none" stroke="#e0b04a" strokeWidth="3" strokeDasharray="8 6" />
            <ellipse cx="500" cy="705" rx="205" ry="37" fill="url(#hi-rugmotif)" />
            <ellipse cx="500" cy="705" rx="205" ry="37" fill="none" stroke="#e0b04a" strokeWidth="2" />
            <ellipse cx="500" cy="705" rx="72" ry="17" fill="#1f6b45" stroke="#e0b04a" strokeWidth="2.5" />
            <path
              d="M500 692 V718 M486 698 L514 712 M514 698 L486 712 M478 705 H522"
              stroke="#f4e2b0"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="500" cy="705" r="3" fill="#e0b04a" />
            {/* lueur du feu sur le tapis */}
            <g className={`hi-fx ${lights.fire ? "" : "is-off"}`}>
              <ellipse cx="500" cy="690" rx="160" ry="22" fill="#ffb347" fillOpacity="0.12" className="hi-fireglow" />
            </g>
          </g>

          <FloorLamp on={lights.floor} onToggle={toggle("floor")} />
          <Armchair />

          {/* fenêtres de part et d'autre de la cheminée */}
          {WINDOWS.map((wx, i) => (
            <g key={i}>
              <rect x={wx} y={WIN_Y} width={WIN_W} height={WIN_H} rx="6" fill="#3a2010" />
              <rect x={wx + 10} y={WIN_Y + 10} width={WIN_W - 20} height={WIN_H - 20} fill="url(#hi-night)" />
              {i === 1 && <circle cx={wx + 80} cy={WIN_Y + 45} r="13" fill="#fff8e1" />}
              <path
                d={`M${wx + 10} ${WIN_Y + 155} Q ${wx + 60} ${WIN_Y + 140} ${wx + 110} ${WIN_Y + 157} L${wx + 110} ${WIN_Y + 180} L${wx + 10} ${WIN_Y + 180}Z`}
                fill="#e8f0ff"
              />
              <g clipPath={`url(#hi-pane-${i})`}>
                {flakes[i].map((f, k) => (
                  <circle key={k} cx={f.x} cy={WIN_Y + 14} r={f.s} fill="#fff" className="hi-flake" style={{ animationDelay: `${-f.d}s` }} />
                ))}
                {sleigh?.win === i && (
                  <g
                    key={sleigh.key}
                    className="hi-win-sleigh"
                    style={{ "--from": `${wx - 70}px`, "--to": `${wx + WIN_W + 10}px` } as React.CSSProperties}
                    onAnimationEnd={() => setSleigh(null)}
                  >
                    <svg x="0" y={WIN_Y + 40} width="60" height="24" viewBox="0 0 200 80">
                      <SleighShape />
                    </svg>
                  </g>
                )}
              </g>
              <path
                d={`M${wx + 60} ${WIN_Y + 10} V${WIN_Y + WIN_H - 10} M${wx + 10} ${WIN_Y + 95} H${wx + WIN_W - 10}`}
                stroke="#3a2010"
                strokeWidth="6"
              />
              <rect x={wx - 10} y={WIN_Y + WIN_H - 2} width={WIN_W + 20} height="12" rx="3" fill="#4a2a16" />

              {/* rideaux : un clic de chaque côté les ouvre / ferme */}
              {([0, 1] as const).map((side) => {
                const outer = side === 0 ? wx - 26 : wx + WIN_W + 26;
                const inner = wx + WIN_W / 2 + (side === 0 ? 3 : -3);
                const left = Math.min(outer, inner);
                const width = Math.abs(inner - outer);
                const top = WIN_Y - 10;
                const bottom = WIN_Y + WIN_H + 14;
                return (
                  <g key={side}>
                    <g className={`hi-curtain ${side === 0 ? "is-left" : "is-right"} ${closed[i][side] ? "" : "is-open"}`}>
                      <path
                        d={`M${left} ${top} H${left + width} V${bottom - 4} Q ${left + width * 0.75} ${bottom + 4} ${left + width / 2} ${bottom - 2} Q ${left + width * 0.25} ${bottom + 4} ${left} ${bottom - 4}Z`}
                        fill="url(#hi-curtain)"
                      />
                      {[0.2, 0.4, 0.6, 0.8].map((t) => (
                        <path key={t} d={`M${left + width * t} ${top + 4} V${bottom - 6}`} stroke="rgba(0,0,0,0.18)" strokeWidth="2" />
                      ))}
                    </g>
                    <rect
                      className="hi-curtain-hit"
                      x={left}
                      y={top}
                      width={width}
                      height={bottom - top}
                      fill="transparent"
                      onClick={() => toggleCurtain(i, side)}
                    />
                  </g>
                );
              })}
              <rect x={wx - 32} y={WIN_Y - 16} width={WIN_W + 64} height="10" rx="5" fill="#c99532" />
              <circle cx={wx - 32} cy={WIN_Y - 11} r="7" fill="#e0b04a" />
              <circle cx={wx + WIN_W + 32} cy={WIN_Y - 11} r="7" fill="#e0b04a" />
            </g>
          ))}

          {/* tableau au-dessus de la cheminée et de la coupe : un toucher l'affiche en gros plan */}
          <g className="hi-frame" onClick={() => setZoom(true)} role="button" aria-label="Regarder le tableau de près">
            <GoldFrame x={422} y={170} w={156} h={106} b={11} image="/paintings/salon-traineau.jpg" />
          </g>
          {/* lampe de tableau en laiton : un toucher l'allume / l'éteint */}
          <g>
            <rect x="488" y="146" width="24" height="5" rx="2" fill="#c99532" />
            <path d="M500 151 V158" stroke="#9a6c1c" strokeWidth="3" />
            <rect x="452" y="156" width="96" height="9" rx="4.5" fill="#c99532" />
            <rect x="452" y="156" width="96" height="3" rx="1.5" fill="#ffe9a8" opacity="0.7" />
            <rect x="440" y="136" width="120" height="34" fill="transparent" className="hi-switch" onClick={toggle("picture")} role="button" aria-label="Lampe du tableau" />
          </g>

          {/* cheminée */}
          <rect x="370" y="400" width="260" height="200" fill="url(#hi-bricks)" />
          <path d="M420 600 V 520 Q 420 465 500 465 Q 580 465 580 520 V 600Z" fill="#1a0d08" />
          <g className={`hi-fx ${lights.fire ? "" : "is-off"}`}>
            <ellipse cx="500" cy="555" rx="85" ry="60" fill="url(#hi-glow)" className="hi-fireglow" />
          </g>
          <rect x="425" y="470" width="150" height="130" fill="transparent" className="hi-switch" onClick={toggle("fire")} role="button" aria-label="Feu de cheminée" />
          <rect x="350" y="388" width="300" height="18" rx="3" fill="#4a2a16" />
          <rect x="345" y="384" width="310" height="8" rx="3" fill="#5e3820" />

          {/* chaussettes */}
          {[405, 455, 545, 595].map((sx, k) => {
            const col = k % 2 ? "#1f6b45" : "#c0161f";
            const trim = k % 2 ? "#ffd166" : "#f4f8ff";
            return (
              <g key={k} className="hi-sock" style={{ transformOrigin: `${sx}px 406px`, animationDelay: `${k * 0.4}s` }}>
                <path d={`M${sx - 9} 408 h18 v28 q0 9 9 11 q7 2 7 9 q0 9 -12 9 h-10 q-12 0 -12 -12z`} fill={col} />
                <path d={`M${sx - 9} 426 h18 M${sx - 9} 436 h18`} stroke={trim} strokeWidth="2" strokeDasharray="3 3" />
                <rect x={sx - 11} y={404} width={22} height={9} rx={3} fill="#f4f8ff" />
              </g>
            );
          })}

          {/* bougies */}
          {CANDLES.map((cx, k) => (
            <g key={cx}>
              <rect x={cx - 6} y={354} width={12} height={30} rx={2} fill="#f4f8ff" />
              <path d={`M${cx} 354 v-5`} stroke="#2a1a08" strokeWidth="1.5" />
              <rect x={cx - 14} y={330} width={28} height={56} fill="transparent" className="hi-switch" onClick={toggle(k === 0 ? "candle0" : "candle1")} role="button" aria-label="Bougie" />
            </g>
          ))}

          {/* coupe posée sur le manteau (y=384) : ouvre le tableau des scores */}
          <g className="hi-trophy" transform="translate(462 295) scale(0.95)" onClick={onTrophy} role="button" aria-label="Tableau des scores">
            <rect x="-14" y="-14" width="108" height="112" fill="transparent" />
            <g filter="url(#hi-softglow)">
              <path d="M14 16 h-10 q0 26 20 28 M66 16 h10 q0 26 -20 28" stroke="url(#hi-gold)" strokeWidth="6" fill="none" />
              <path d="M14 8 h52 v14 q0 30 -26 34 q-26 -4 -26 -34z" fill="url(#hi-gold)" />
            </g>
            <rect x="34" y="56" width="12" height="16" fill="#c99532" />
            <rect x="22" y="72" width="36" height="8" rx="2" fill="#e0b04a" />
            <rect x="16" y="80" width="48" height="14" rx="3" fill="#4a2a16" />
            <text x="40" y="38" textAnchor="middle" fontSize="18" fontWeight="800" fill="#8a6410">
              1
            </text>
            <polygon className="hi-glint" points="22,10 25,18 33,21 25,24 22,32 19,24 11,21 19,18" fill="#fff" />
          </g>

          <RecordPlayer />

          {/* grand sapin + cadeaux (droite) */}
          <IndoorTree lit={lights.tree} onToggle={toggle("tree")} />
          {GIFTS.map((g, k) => (
            <Gift key={k} {...g} />
          ))}

          {/* ---------- obscurité : plus on éteint, plus la pièce s'assombrit ---------- */}
          <rect x="-1500" y="-100" width="4000" height="1000" fill="#03050c" opacity={0.9 * darkness} className="hi-dark" pointerEvents="none" />

          {/* sources encore allumées, par-dessus l'obscurité */}
          <g pointerEvents="none">
            <Fire on={lights.fire} quiet={corridor || office} />
            {CANDLES.map((cx, k) =>
              lights[k === 0 ? "candle0" : "candle1"] ? (
                <g key={cx}>
                  <circle cx={cx} cy={344} r={14} fill="url(#hi-lampglow)" />
                  <path className="hi-candle" d={`M${cx} 336 q6 8 0 16 q-6 -8 0 -16z`} fill="#ffcf6e" style={{ transformOrigin: `${cx}px 352px` }} />
                </g>
              ) : (
                <path key={`s${cx}`} className="hi-candle-smoke" d={`M${cx} 348 q-5 -10 0 -20 q5 -10 0 -20`} stroke="rgba(210,210,220,0.6)" strokeWidth="2" fill="none" />
              )
            )}
            {lights.picture && <path d="M440 168 L560 168 L600 285 L400 285Z" fill="url(#hi-lampbeam)" className="hi-beam" />}
            {lights.tree && <TreeLights />}
            {lights.floor && <FloorLampLight />}
          </g>

          {/* ---------- secret : tout est éteint ---------- */}
          <Secret visible={allOff} />
      </RoomViewport>

      <style jsx global>{`
        /* --- lumières --- */
        .hi-switch {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-dark {
          transition: opacity 0.9s ease;
        }
        .hi-fx {
          transition: opacity 0.9s ease;
        }
        .hi-fx.is-off {
          opacity: 0;
        }
        .hi-flames {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          transition: transform 1s ease, opacity 1s ease;
        }
        .hi-flames.is-out {
          transform: scaleY(0.05);
          opacity: 0;
        }
        .hi-smoke {
          opacity: 0;
          animation: hi-smoke 2.7s ease-out infinite;
        }
        @keyframes hi-smoke {
          0% { transform: translateY(0); opacity: 0; }
          20% { opacity: 0.7; }
          100% { transform: translateY(-50px); opacity: 0; }
        }
        .hi-candle-smoke {
          animation: hi-smoke 1.8s ease-out forwards;
        }
        .hi-glowstar {
          animation: hi-twinkle 3.2s ease-in-out infinite;
        }
        .hi-cateyes {
          transform-box: fill-box;
          transform-origin: center;
          animation: hi-blink 4.5s ease-in-out infinite;
        }
        @keyframes hi-blink {
          0%, 92%, 100% { transform: scaleY(1); }
          95% { transform: scaleY(0.1); }
        }
        .hi-secret {
          opacity: 0;
          transition: opacity 0.6s ease;
        }
        .hi-secret.is-visible {
          opacity: 1;
          transition: opacity 2.5s ease 0.8s;
        }
        /* --- feu --- */
        .hi-flame {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          animation: hi-flicker 0.9s ease-in-out infinite alternate;
        }
        .hi-flame.b { animation-duration: 0.75s; animation-delay: -0.3s; }
        .hi-flame.c { animation-duration: 0.85s; animation-delay: -0.6s; }
        .hi-flame.d { animation: hi-flicker2 0.6s ease-in-out infinite alternate; }
        .hi-flame.e { animation: hi-flicker2 0.5s ease-in-out -0.2s infinite alternate; }
        .hi-flame.f { animation: hi-flicker2 0.55s ease-in-out -0.4s infinite alternate; }
        .hi-flame.g { animation: hi-flicker 0.4s ease-in-out infinite alternate; }
        @keyframes hi-flicker {
          0% { transform: scale(1, 1) skewX(0deg); }
          35% { transform: scale(0.94, 1.08) skewX(2deg); }
          70% { transform: scale(1.03, 0.95) skewX(-2deg); }
          100% { transform: scale(0.97, 1.12) skewX(3deg); }
        }
        @keyframes hi-flicker2 {
          0% { transform: scale(1, 0.92) skewX(-3deg); }
          50% { transform: scale(0.9, 1.1) skewX(2deg); }
          100% { transform: scale(1.05, 1) skewX(4deg); }
        }
        .hi-spark {
          animation-name: hi-spark;
          animation-timing-function: ease-out;
          animation-iteration-count: infinite;
        }
        @keyframes hi-spark {
          0% { transform: translate(0, 0); opacity: 0; }
          10% { opacity: 1; }
          100% { transform: translate(var(--dx), -95px); opacity: 0; }
        }
        .hi-embers,
        .hi-crack {
          animation: hi-ember 1.8s ease-in-out infinite alternate;
        }
        @keyframes hi-ember {
          from { opacity: 0.55; }
          to { opacity: 1; }
        }
        .hi-fireglow,
        .hi-roomglow {
          animation: hi-glow 1.6s ease-in-out infinite alternate;
        }
        @keyframes hi-glow {
          0% { opacity: 0.7; }
          40% { opacity: 0.95; }
          60% { opacity: 0.82; }
          100% { opacity: 1; }
        }
        .hi-candle {
          animation: hi-flicker 0.5s ease-in-out infinite alternate;
        }
        .hi-sock {
          animation: hi-sway 3.5s ease-in-out infinite;
        }
        @keyframes hi-sway {
          0%, 100% { transform: rotate(-2deg); }
          50% { transform: rotate(2deg); }
        }
        .hi-lamp {
          animation: hi-ember 4s ease-in-out infinite alternate;
        }
        /* --- chat --- */
        .hi-cat {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          animation: hi-breathe 3.2s ease-in-out infinite;
        }
        @keyframes hi-breathe {
          0%, 100% { transform: scale(1, 1); }
          50% { transform: scale(1.02, 1.06); }
        }
        .hi-player {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-record.is-spinning {
          animation: hi-spin 1.8s linear infinite;
        }
        @keyframes hi-spin {
          to { transform: rotate(360deg); }
        }
        .hi-note {
          opacity: 0;
          animation: hi-note 3.9s ease-out infinite;
        }
        @keyframes hi-note {
          0% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
          15% { opacity: 0.85; }
          100% { transform: translate(-10px, -50px) rotate(-12deg); opacity: 0; }
        }
        .hi-cat-hit {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-cat-head {
          transform-box: fill-box;
          transform-origin: 80% 90%;
          transition: transform 0.35s cubic-bezier(0.3, 1.5, 0.5, 1);
        }
        .hi-cat.is-awake .hi-cat-head {
          transform: translate(-2px, -9px) rotate(-12deg);
        }
        .hi-cat.is-awake .hi-cat-tail {
          animation: hi-tail-awake 0.8s ease-in-out infinite alternate;
        }
        @keyframes hi-tail-awake {
          from { transform: rotate(-8deg); }
          to { transform: rotate(6deg); }
        }
        .hi-cat-tail {
          transform-box: fill-box;
          transform-origin: 100% 0%;
          animation: hi-tail 6s ease-in-out infinite;
        }
        @keyframes hi-tail {
          0%, 80%, 100% { transform: rotate(0deg); }
          85% { transform: rotate(-6deg); }
          90% { transform: rotate(3deg); }
        }
        .hi-zzz {
          opacity: 0;
          animation: hi-zzz 3.3s ease-out infinite;
        }
        @keyframes hi-zzz {
          0% { transform: translate(0, 0); opacity: 0; }
          20% { opacity: 0.9; }
          100% { transform: translate(-10px, -26px); opacity: 0; }
        }
        /* --- fenêtres --- */
        .hi-flake {
          animation: hi-snow 4s linear infinite;
        }
        @keyframes hi-snow {
          from { transform: translateY(0); }
          to { transform: translateY(165px); }
        }
        .hi-curtain {
          transform-box: fill-box;
          transition: transform 0.7s cubic-bezier(0.3, 0.8, 0.3, 1);
        }
        .hi-curtain.is-left { transform-origin: 0% 50%; }
        .hi-curtain.is-right { transform-origin: 100% 50%; }
        .hi-curtain.is-open { transform: scaleX(0.32); }
        .hi-curtain-hit {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-ball {
          animation: hi-twinkle 2s ease-in-out infinite;
        }
        @keyframes hi-twinkle {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.55; }
        }
        .hi-win-sleigh {
          animation: hi-win-sleigh 4.5s linear forwards;
        }
        @keyframes hi-win-sleigh {
          from { transform: translate(var(--from), 6px); }
          to { transform: translate(var(--to), -14px); }
        }
        .sleigh-spark {
          animation: hi-twinkle 0.6s ease-in-out infinite;
        }
        /* --- tableau --- */
        .hi-door-hit {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        /* porte fermée à clé : la poignée s'abaisse, on secoue deux fois, elle remonte (comme le son) */
        /* paillasson : se relève contre la porte (bascule sur son bord du fond), puis retombe */
        .hi-mat {
          cursor: pointer;
          transition: transform 0.35s cubic-bezier(0.3, 0.7, 0.4, 1);
        }
        .hi-mat.is-lifted {
          cursor: default;
          transform: scaleY(-1.6);
        }
        .hi-mat-top,
        .hi-mat-shadow {
          transition: opacity 0s linear 0.17s;
        }
        .hi-mat-under {
          opacity: 0;
          transition: opacity 0s linear 0.17s;
        }
        .hi-mat.is-lifted .hi-mat-top,
        .hi-mat.is-lifted .hi-mat-shadow {
          opacity: 0;
        }
        .hi-mat.is-lifted .hi-mat-under {
          opacity: 1;
        }
        .hi-door.is-rattling .hi-door-lever {
          animation: hi-door-lever 0.6s ease-out;
        }
        .hi-door.is-rattling {
          animation: hi-door-shake 0.6s linear;
        }
        @keyframes hi-door-lever {
          0% { transform: none; }
          15% { transform: rotate(-28deg); }
          23% { transform: rotate(-24deg); }
          50% { transform: rotate(-28deg); }
          58% { transform: rotate(-25deg); }
          100% { transform: none; }
        }
        @keyframes hi-door-shake {
          0%, 17%, 100% { transform: none; }
          19% { transform: translateX(-1.4px); }
          26% { transform: none; }
          51% { transform: translateX(-1px); }
          58% { transform: none; }
        }
        .hi-bookcase {
          cursor: zoom-in;
          -webkit-tap-highlight-color: transparent;
        }
        /* tableau sur charnières (côté gauche) */
        .pt-stack {
          position: relative;
          width: 100%;
          height: 100%;
          container-type: size; /* épaisseur du cadre en cqw */
        }
        .pt-zoom {
          aspect-ratio: 230 / 165;
          container-type: inline-size; /* perspective en cqw : même effet sur tous les écrans */
          filter: drop-shadow(0 20px 40px rgba(0, 0, 0, 0.6));
        }
        .pt-layer {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }
        /* battant : grand ouvert (au-delà de l'angle droit), il dégage tout le coffre et montre son dos */
        .pt-leaf {
          position: absolute;
          inset: 0;
          transform-origin: 0 50%;
          transform-style: preserve-3d;
          transition: transform 1.6s cubic-bezier(0.3, 0.1, 0.25, 1);
        }
        .pt-leaf.is-open {
          transform: rotateY(-112deg);
        }
        .pt-front,
        .pt-back {
          backface-visibility: hidden;
        }
        .pt-back {
          transform: translateZ(-4cqw) rotateY(180deg);
        }
        /* tranche du cadre côté verrous (doré, plus sombre vers le mur) */
        .pt-edge {
          position: absolute;
          top: 0;
          left: 100%;
          width: 4cqw;
          height: 100%;
          transform-origin: 0 50%;
          transform: rotateY(90deg);
          background: linear-gradient(90deg, #d9b052, #8a5e1c 70%, #5a3c10);
          box-shadow: inset 0 0 0 1px rgba(90, 60, 16, 0.6);
        }
        .pt-screw-target {
          cursor: grab;
        }
        .pt-dial {
          cursor: zoom-in;
        }
        .hi-plaindoor {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .sd-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.9rem;
          cursor: default;
        }
        .sd-dial {
          width: min(80vw, 420px, calc(100dvh - var(--header-height) - 13rem));
          height: auto;
          touch-action: none;
          cursor: grab;
          filter: drop-shadow(0 20px 40px rgba(0, 0, 0, 0.6));
          -webkit-user-select: none;
          user-select: none;
        }
        .pt-officekey {
          cursor: pointer;
        }
        .sd-resetbtn {
          cursor: pointer;
          transition: transform 0.12s;
        }
        .sd-resetbtn.is-pressed {
          transform: scale(0.94);
        }
        .sd-dial.is-turning {
          cursor: grabbing;
        }
        .hi-zoom-card.is-tall {
          width: min(94vw, 620px, calc((100dvh - var(--header-height) - 6rem) * 0.616));
        }
        .bk-art {
          touch-action: none;
          cursor: pointer;
          -webkit-user-select: none;
          user-select: none;
        }
        .bk-art .bk-lifted {
          transform: translateY(-9px);
          filter: brightness(1.18);
          transition: transform 0.08s ease-out;
        }
        /* petite boîte sous le doigt : elle glisse sur le côté, hors de la pile */
        .bk-art .bk-slid {
          transform: translateX(-12px);
          filter: brightness(1.18);
          transition: transform 0.1s ease-out;
        }
        .bk-cover {
          transform-box: fill-box;
          transform-origin: 50% 50%;
          animation: bk-cover 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.1);
        }
        @keyframes bk-cover {
          from { transform: translateY(30px) scale(0.25, 0.6); opacity: 0; }
          to { transform: none; opacity: 1; }
        }
        .bk-openbook {
          transform-box: fill-box;
          transform-origin: 50% 50%;
          animation: bk-open 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.05);
        }
        @keyframes bk-open {
          from { transform: scale(0.5, 0.95); opacity: 0.4; }
          to { transform: none; opacity: 1; }
        }
        .bk-cardback {
          animation: bk-glint 2.2s ease-in-out infinite;
        }
        @keyframes bk-glint {
          0%, 100% { filter: brightness(1); }
          50% { filter: brightness(1.35) drop-shadow(0 0 3px rgba(230, 193, 106, 0.8)); }
        }
        .bk-light {
          animation: bk-light 2.2s ease-in-out infinite;
        }
        @keyframes bk-light {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.45; }
        }
        .hi-frame {
          cursor: zoom-in;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-beam {
          animation: hi-ember 5s ease-in-out infinite alternate;
        }
        .hi-zoom {
          position: absolute;
          inset: 0;
          z-index: 10;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: calc(var(--header-height) + 1rem) 1rem 1.5rem;
          background: radial-gradient(circle at 50% 45%, rgba(60, 20, 10, 0.75), rgba(10, 4, 2, 0.92));
          backdrop-filter: blur(3px);
          cursor: zoom-out;
          animation: hi-fade 0.3s ease-out;
        }
        .hi-zoom.is-sticky {
          cursor: default;
        }
        .hi-zoom-card {
          width: min(94vw, 760px, calc((100dvh - var(--header-height) - 8rem) * 1.39));
          animation: hi-zoomin 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.05);
        }
        .hi-zoom-card > svg {
          width: 100%;
          height: auto;
          display: block;
          filter: drop-shadow(0 20px 40px rgba(0, 0, 0, 0.6));
        }
        .hi-plaque {
          margin: 0.8rem auto 0;
          width: fit-content;
          padding: 0.45rem 1.1rem;
          border-radius: 4px;
          background: linear-gradient(180deg, #f2d48a, #c99532);
          color: #3a2508;
          text-align: center;
          box-shadow: 0 3px 8px rgba(0, 0, 0, 0.4);
          display: flex;
          flex-direction: column;
          font-size: 0.8rem;
        }
        .hi-plaque strong {
          font-size: 0.95rem;
          font-style: italic;
        }
        .hi-zoom-close {
          position: absolute;
          top: calc(var(--header-height) + 0.75rem);
          right: 0.75rem;
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.5);
          color: #fff;
          font-size: 1.2rem;
        }
        @keyframes hi-fade {
          from { opacity: 0; }
        }
        @keyframes hi-zoomin {
          from { transform: translateY(-18%) scale(0.3); opacity: 0.4; }
          to { transform: none; opacity: 1; }
        }
        .pa-star {
          animation: hi-twinkle 2.6s ease-in-out infinite;
        }
        /* --- coupe --- */
        .hi-trophy {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-trophy:active {
          opacity: 0.85;
        }
        .hi-glint {
          transform-box: fill-box;
          transform-origin: center;
          animation: hi-glint 3s ease-in-out infinite;
        }
        @keyframes hi-glint {
          0%, 70%, 100% { opacity: 0; transform: scale(0.3) rotate(0deg); }
          80% { opacity: 1; transform: scale(1.2) rotate(45deg); }
        }
      `}</style>
    </>
  );
}
