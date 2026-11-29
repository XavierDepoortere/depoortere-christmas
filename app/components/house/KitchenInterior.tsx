"use client";

import { useEffect, useMemo, useState } from "react";
import { rng } from "@/lib/rng";
import { playEffect, useAmbience } from "@/lib/sound";
import RoomViewport from "./RoomViewport";
import { CardView } from "./Bookcase";
import { setTestClockStop, useClockStopDay, useClockWound, useTestClockStop, useWindPhase } from "./clock";
import { CardBack } from "../cards/XmasCard";
import { takeBuffetCard, takeClockCard, useBuffetCardTaken, useClockCardTaken } from "../cards/boxCard";
import { BUFFET_CARD_STORAGE } from "../session/items";
import { PROGRESS_EVENT } from "../session/progressPush";
import type { CardRarity } from "../cards/collection";
import AdventCalendar from "../advent/AdventCalendar";
import KitchenGifts from "./KitchenGifts";
import KitchenCloseup, { GIFT_LIST, capName, ideasOf, type GiftIdeaRow, type SaveIdeas } from "./KitchenCloseups";
import { READY_GIFT_DAYS, readOpenedDays } from "../advent/gifts";

// Cuisine de Noël (2e maison, à droite du sapin), repère x∈[-100, 1100] × y∈[0, 800].
//   casseroles + fenêtre + plan de travail (radio) | cuisinière (four, marmite) | horloge, étagères, table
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
      {/* rebord + étoile de Noël dans son pot en terre cuite */}
      <rect x={X - 12} y={Y + H - 2} width={W + 24} height="12" rx="3" fill="#e9dcc0" />
      <rect x={X - 12} y={Y + H - 2} width={W + 24} height="2.5" rx="1.2" fill="#f8f0de" />
      <rect x={X - 12} y={Y + H + 7} width={W + 24} height="3" rx="1.5" fill="rgba(0,0,0,0.12)" />
      <Poinsettia cx={X + W / 2} base={Y + H - 2} />
    </g>
  );
}

// étoile de Noël (poinsettia) en pot de terre cuite, posée en (cx, base)
const BRACT = "M0 0 Q5.5 -6 1.2 -15 Q0 -17 -1.2 -15 Q-5.5 -6 0 0Z";
function Poinsettia({ cx, base }: { cx: number; base: number }) {
  const top = base - 22; // haut du pot
  return (
    <g>
      <ellipse cx={cx + 3} cy={base} rx="20" ry="2.5" fill="rgba(0,0,0,0.18)" />
      {/* pot évasé, bord roulé, ruban doré */}
      <path d={`M${cx - 14} ${top + 6} h28 l-3.5 16 h-21z`} fill="#c06a3c" />
      <path d={`M${cx + 6} ${top + 6} h8 l-3.5 16 h-6z`} fill="#9c4f2a" />
      <path d={`M${cx - 11} ${top + 9} l2.5 12`} stroke="#e08a5a" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <rect x={cx - 17} y={top} width="34" height="7" rx="2" fill="#d27a48" />
      <rect x={cx - 17} y={top} width="34" height="2" rx="1" fill="#e8a070" />
      <rect x={cx - 13.5} y={top + 12} width="27" height="3" fill="#e0b04a" />
      <path d={`M${cx} ${top + 13.5} q-6 -5 -7 0 q1 4 7 0z M${cx} ${top + 13.5} q6 -5 7 0 q-1 4 -7 0z`} fill="#f0c860" stroke="#b08424" strokeWidth="0.6" />
      {/* feuilles vertes derrière */}
      {[-118, -62, 62, 118, 180].map((a) => (
        <path key={a} d={BRACT} fill="#2a6b3a" transform={`translate(${cx} ${top - 8}) rotate(${a}) scale(0.95 1.05)`} />
      ))}
      {/* bractées rouges (deux couronnes) */}
      {[-150, -90, -30, 30, 90, 150, 210].map((a) => (
        <path key={a} d={BRACT} fill="#b5121c" transform={`translate(${cx} ${top - 8}) rotate(${a}) scale(1.05)`} />
      ))}
      {[-120, -60, 0, 60, 120, 180].map((a) => (
        <g key={a} transform={`translate(${cx} ${top - 8}) rotate(${a}) scale(0.72)`}>
          <path d={BRACT} fill="#e02a36" />
          <path d="M0 -1 V-13" stroke="#8e0f17" strokeWidth="0.8" />
        </g>
      ))}
      {/* cœur doré */}
      {[
        [-1.6, -1], [1.6, -1.2], [0, 1.4], [-0.4, -2.6], [2.4, 1.2], [-2.4, 1],
      ].map(([dx, dy], k) => (
        <circle key={k} cx={cx + dx} cy={top - 8 + dy} r="1.1" fill={k % 2 ? "#ffd166" : "#9bc53d"} />
      ))}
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

// Poste de radio vintage sur le plan de travail (à la place du rouleau à pâtisserie) :
// éteinte au départ ; un clic l'allume (« Jingle Bells » en boucle) ou l'éteint.
function Radio() {
  const [on, setOn] = useState(false); // éteinte en entrant : on l'allume d'un clic
  useAmbience("radio", on);
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    playEffect("interrupteur", !on);
    setOn(!on);
  };
  return (
    <g className="ki-radio" onClick={toggle} role="button" aria-label={on ? "Éteindre la radio" : "Allumer la radio"}>
      <defs>
        <linearGradient id="ki-radiowood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a2e12" />
          <stop offset="0.3" stopColor="#9a5a2a" />
          <stop offset="0.65" stopColor="#7a4420" />
          <stop offset="1" stopColor="#4a240c" />
        </linearGradient>
        <radialGradient id="ki-radiodial" cx="0.5" cy="0.5" r="0.7">
          <stop offset="0" stopColor="#fff3c2" />
          <stop offset="1" stopColor="#f0a83a" />
        </radialGradient>
        <pattern id="ki-radiogrille" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="#e9d8b4" />
          <path d="M0 2 H4 M2 0 V4" stroke="#c9b48a" strokeWidth="0.7" />
        </pattern>
      </defs>
      <ellipse cx="205" cy="513" rx="46" ry="3" fill="rgba(0,0,0,0.25)" />
      {/* pieds */}
      <rect x="170" y="506" width="10" height="6" rx="2" fill="#3a1c08" />
      <rect x="230" y="506" width="10" height="6" rx="2" fill="#3a1c08" />
      {/* caisse arrondie en bois verni */}
      <path d="M163 508 V480 Q163 452 205 452 Q247 452 247 480 V508Z" fill="url(#ki-radiowood)" />
      <path d="M168 506 V481 Q168 457 205 457 Q242 457 242 481 V506Z" fill="none" stroke="#c48a52" strokeWidth="1.4" />
      <path d="M172 470 Q182 459 200 458" stroke="rgba(255,230,190,0.45)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* haut-parleur : toile tressée derrière des lames dorées */}
      <rect x="172" y="466" width="40" height="36" rx="7" fill="url(#ki-radiogrille)" stroke="#5a2e12" strokeWidth="1.5" />
      {[480, 487, 494].map((y) => (
        <rect key={y} x="174" y={y - 1} width="36" height="2.2" rx="1" fill="#d8a84a" />
      ))}
      {/* cadran (s'allume avec la radio), aiguille, boutons */}
      <rect x="217" y="467" width="23" height="15" rx="3" fill={on ? "url(#ki-radiodial)" : "#8a7a5a"} stroke="#d8a84a" strokeWidth="1.2" />
      {[220, 224, 228, 232, 236].map((x) => (
        <path key={x} d={`M${x} 469 v3`} stroke="#5a3a10" strokeWidth="0.7" />
      ))}
      <path d="M229 468.5 V480.5" stroke="#c0161f" strokeWidth="1.2" />
      {on && <rect x="214" y="464" width="29" height="21" rx="5" fill="#ffcf6e" opacity="0.18" className="ki-radioglow" />}
      {[221, 236].map((x) => (
        <g key={x}>
          <circle cx={x} cy="494" r="5.2" fill="#3a1c08" />
          <circle cx={x} cy="494" r="3.8" fill="#e9d8b4" />
          <path d={`M${x} 494 V490.6`} stroke="#5a3a10" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      ))}
      <rect x="219" y="501" width="19" height="3" rx="1.5" fill="#d8a84a" />
      {/* brin de houx posé sur le dessus */}
      <path d="M226 455 q-9 -7 -14 -2 q6 5 14 2z M226 455 q5 -10 12 -8 q-3 8 -12 8z" fill="#1f6b45" />
      <circle cx="225" cy="454" r="2.2" fill="#d01c2a" />
      <circle cx="228.5" cy="456" r="2.2" fill="#d01c2a" />
      {/* notes de musique qui s'envolent */}
      {on &&
        ["♪", "♫", "♪"].map((n, k) => (
          <text key={k} x={182 + k * 14} y="452" fontSize={12 + (k % 2) * 3} fill="#5a2e12" className="ki-note" style={{ animationDelay: `${k * 1.2}s` }}>
            {n}
          </text>
        ))}
    </g>
  );
}

const COUNTER = { left: -80, right: 340, height: 2.4 };

// Boîte à biscuits en fer (4e placard du buffet), posée sur l'étagère (base y). Une carte y est cachée :
// tant qu'elle n'est pas prise, le couvercle est un peu soulevé et un coin de carte dépasse. Un toucher
// fait sauter le couvercle (la carte sort, de dos) ; toucher la carte la sort en grand → poche.
// Ensuite la boîte ne contient plus que des biscuits.
// zone : rectangle de toucher (toute la moitié haute du placard : la boîte est minuscule à l'écran)
function BiscuitTin({ x, y, zone }: { x: number; y: number; zone: { x: number; y: number; w: number; h: number } }) {
  const taken = useBuffetCardTaken();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<{ card: string; rarity: CardRarity; isNew: boolean } | null>(null);
  const w = 20;
  const h = 12;
  // 1er toucher : la boîte s'ouvre ; 2e : on prend la carte ; ensuite la boîte s'ouvre / se ferme
  const tap = (e: React.MouseEvent) => {
    e.stopPropagation(); // ne referme pas le placard
    if (open && !taken) return pick();
    playEffect("cle"); // petit tintement du couvercle en fer
    setOpen(!open);
  };
  const pick = () => {
    const { card, rarity, isNew } = takeBuffetCard();
    playEffect("carte", isNew);
    setShown({ card, rarity, isNew });
  };
  return (
    <g>
      {/* intérieur : biscuits (visibles boîte ouverte) */}
      {open && (
        <g>
          <rect x={x + 1} y={y - h - 1} width={w - 2} height="3" rx="1" fill="#1d3550" />
          {[3, 8, 13].map((dx) => (
            <circle key={dx} cx={x + dx + 1} cy={y - h} r="2.4" fill="#d9a35a" stroke="#a8742e" strokeWidth="0.5" />
          ))}
        </g>
      )}
      {/* la carte : un coin dépasse sous le couvercle soulevé ; boîte ouverte, elle sort de dos */}
      {!taken &&
        (open ? (
          <g className="ki-tincard" transform={`rotate(-8 ${x + w / 2} ${y - h - 10})`}>
            <CardBack x={x + 3} y={y - h - 20} w={13} id="tin-cb" />
          </g>
        ) : (
          <rect x={x + 11} y={y - h - 4.5} width="5" height="3.5" fill="#f2efe6" stroke="#c99532" strokeWidth="0.5" transform={`rotate(-14 ${x + 13} ${y - h - 3})`} />
        ))}
      {/* boîte (bleu nuit, frise dorée) */}
      <g>
        <rect x={x} y={y - h} width={w} height={h} rx="2" fill="#2e5a8a" />
        <path d={`M${x + 1} ${y - h + 4} h${w - 2}`} stroke="#e0b04a" strokeWidth="1" strokeDasharray="2 1.2" />
        <circle cx={x + w / 2} cy={y - h / 2 + 1.5} r="2.2" fill="#e0b04a" />
        {/* couvercle : un peu de travers (carte cachée dessous), posé à côté une fois ouvert */}
        {open ? (
          <rect x={x - 9} y={y - 3} width={w + 2} height="3" rx="1.5" fill="#e0b04a" transform={`rotate(-70 ${x - 9} ${y})`} />
        ) : (
          <rect x={x - 1} y={y - h - 2.5} width={w + 2} height="3" rx="1.5" fill="#e0b04a" transform={taken ? undefined : `rotate(-7 ${x - 1} ${y - h})`} />
        )}
      </g>
      <rect
        x={zone.x}
        y={zone.y}
        width={zone.w}
        height={zone.h}
        fill="transparent"
        onClick={tap}
        role="button"
        aria-label={open && !taken ? "Prendre la carte" : open ? "Refermer la boîte à biscuits" : "Ouvrir la boîte à biscuits"}
        style={{ cursor: "pointer" }}
      />
      {shown && <CardView card={shown.card} rarity={shown.rarity} isNew={shown.isNew} onClose={() => setShown(null)} />}
    </g>
  );
}

// Intérieur d'un placard du buffet (cadre x, y, w, h) : fond sombre, une étagère, et un rangement
// différent derrière chaque porte (vaisselle, confitures, casseroles, boîtes, bouteilles).
function CupboardInside({ k, x, y, w, h }: { k: number; x: number; y: number; w: number; h: number }) {
  const shelf = y + h * 0.5;
  const mid = x + w / 2;
  const items: React.ReactNode[] = [];
  // haut (posé sur l'étagère, base = shelf) et bas (base = y + h - 3)
  const bottom = y + h - 3;
  if (k === 0) {
    // piles d'assiettes et bols
    [0, 1].forEach((row) => {
      const b = row ? bottom : shelf;
      for (let i = 0; i < 4; i++) items.push(<rect key={`p${row}${i}`} x={mid - 16} y={b - 4 - i * 3.2} width="32" height="2.6" rx="1.3" fill={i % 2 ? "#e8e2d4" : "#f6f1e6"} />);
    });
    items.push(<path key="bol" d={`M${mid - 13} ${shelf - 17} q13 12 26 0z`} fill="#c94f3f" />);
  } else if (k === 1) {
    // bocaux de confiture, couvercles à carreaux
    [0, 1].forEach((row) => {
      const b = row ? bottom : shelf;
      [-12, 0, 12].forEach((dx, i) => {
        const c = ["#b0213a", "#e08a1e", "#6b2a6b"][(i + row) % 3];
        items.push(
          <g key={`j${row}${i}`}>
            <rect x={mid + dx - 5} y={b - 14} width="10" height="14" rx="2" fill={c} />
            <rect x={mid + dx - 5.5} y={b - 17} width="11" height="3.5" rx="1" fill="#f2efe6" />
            <path d={`M${mid + dx - 5.5} ${b - 15.3} h11`} stroke="#d01c2a" strokeWidth="0.8" strokeDasharray="1.5 1.5" />
          </g>,
        );
      });
    });
  } else if (k === 2) {
    // casseroles empilées (haut) et faitout (bas)
    items.push(
      <g key="cas">
        <rect x={mid - 14} y={shelf - 9} width="24" height="9" rx="2" fill="#9aa2ae" />
        <rect x={mid + 9} y={shelf - 8} width="12" height="2.5" rx="1.2" fill="#3a2a20" />
        <rect x={mid - 11} y={shelf - 15} width="20" height="6" rx="2" fill="#b8bfca" />
      </g>,
      <g key="fai">
        <rect x={mid - 17} y={bottom - 16} width="34" height="16" rx="3" fill="#c0702a" />
        <rect x={mid - 19} y={bottom - 18} width="38" height="3.5" rx="1.5" fill="#8a4c1a" />
        <circle cx={mid} cy={bottom - 20} r="2.2" fill="#3a2a20" />
      </g>,
    );
  } else if (k === 3) {
    // boîte à biscuits (une carte y est cachée), paquet de sucre ; en bas, boîtes de thé
    items.push(
      <g key="bis">
        <BiscuitTin x={mid - 15} y={shelf} zone={{ x, y, w, h: shelf - y }} />
        <rect x={mid + 8} y={shelf - 16} width="9" height="16" fill="#f2efe6" />
        <text x={mid + 12.5} y={shelf - 6} textAnchor="middle" fontSize="3.5" fontWeight="700" fill="#2e5a8a">SUCRE</text>
      </g>,
    );
    [-12, 0, 12].forEach((dx, i) => items.push(<rect key={`t${i}`} x={mid + dx - 5} y={bottom - 12} width="10" height="12" rx="1" fill={["#2e6b45", "#a3343a", "#c99532"][i]} />));
  } else {
    // bouteilles (huile, vinaigre) ; en bas, torchons pliés
    [-10, 2, 12].forEach((dx, i) =>
      items.push(
        <g key={`b${i}`}>
          <rect x={mid + dx - 3.5} y={shelf - 16} width="7" height="16" rx="2" fill={["#c9a23a", "#6b2a2a", "#3f7a4a"][i]} opacity="0.9" />
          <rect x={mid + dx - 1.5} y={shelf - 22} width="3" height="6" fill={["#c9a23a", "#6b2a2a", "#3f7a4a"][i]} opacity="0.9" />
          <rect x={mid + dx - 1.8} y={shelf - 23.5} width="3.6" height="2" fill="#3a2a20" />
        </g>,
      ),
    );
    [0, 1, 2].forEach((i) => items.push(<rect key={`to${i}`} x={mid - 16} y={bottom - 5 - i * 5} width="32" height="4.6" rx="1" fill={i % 2 ? "#f2efe6" : "#d9534f"} />));
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2" fill="#13251c" />
      {/* lumière qui entre par la porte ouverte, plus claire vers l'avant */}
      <rect x={x} y={y} width={w} height={h} rx="2" fill="url(#ki-cupboardlight)" />
      <rect x={x} y={shelf} width={w} height="3" fill="#2a4a3a" />
      <rect x={x} y={shelf + 3} width={w} height="2" fill="rgba(0,0,0,0.35)" />
      {items}
    </g>
  );
}

// Une porte du buffet : un toucher l'ouvre (elle pivote vers nous sur sa charnière, vue en raccourci)
// et montre l'intérieur ; un second toucher la referme. Charnières en alternance gauche / droite.
function CounterDoor({ k, x, y, w, h, handleY }: { k: number; x: number; y: number; w: number; h: number; handleY: number }) {
  const [open, setOpen] = useState(false);
  const hingeLeft = k % 2 === 0;
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    playEffect("placard", !open);
    setOpen(!open);
  };
  return (
    <g className="ki-cupboard" onClick={toggle} role="button" aria-label={open ? "Fermer le placard" : "Ouvrir le placard"}>
      <CupboardInside k={k} x={x} y={y} w={w} h={h} />
      <g className={`ki-cupdoor ${open ? "is-open" : ""}`} style={{ transformOrigin: `${hingeLeft ? x : x + w}px ${y}px` }}>
        <rect x={x} y={y} width={w} height={h} rx="3" fill="#357a5a" stroke="#24543e" strokeWidth="2" />
        {/* poignée verticale, du côté opposé à la charnière (les portes vont par paires) */}
        <rect x={hingeLeft ? x + w - 9 : x + 5} y={handleY} width="4" height="14" rx="2" fill="#e0b04a" className="ki-cupdoor-handle" />
      </g>
    </g>
  );
}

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
      <defs>
        <linearGradient id="ki-cupboardlight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgba(255,240,200,0.06)" />
          <stop offset="1" stopColor="rgba(255,240,200,0.16)" />
        </linearGradient>
      </defs>
      {Array.from({ length: DOORS }, (_, k) => {
        const dx = fTL.x + k * doorW;
        return <CounterDoor key={k} k={k} x={dx + 5} y={fTL.y + lip + 8} w={doorW - 10} h={fBL.y - fTL.y - lip - 18} handleY={fTL.y + lip + 14} />;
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
      <Radio />
      {/* (la maison en pain d'épices, sous les casseroles, arrive avec la case 21) */}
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
        <text x="500" y="209" textAnchor="middle" fontSize="7.4" fill="#c0161f" fontFamily="'Segoe Print','Bradley Hand','Comic Sans MS',cursive" fontWeight="700">
          Idées cadeaux
        </text>
        {/* le texte ne sort jamais de la feuille : les lignes longues sont resserrées pour
            tenir dans la largeur (x 479 → 530), et tout est coupé au bord de la feuille */}
        <clipPath id="ki-note-clip">
          <rect x="477" y="196" width="54" height="81" />
        </clipPath>
        {lines.length
          ? lines.map((s, k) => (
              <text
                key={k}
                x="479"
                y={213.5 + k * 9}
                fontSize="4.6"
                fill="#24345f"
                fontFamily="'Segoe Print','Bradley Hand','Comic Sans MS',cursive"
                clipPath="url(#ki-note-clip)"
                {...(s.length >= 17 ? { textLength: 51, lengthAdjust: "spacingAndGlyphs" } : {})}
              >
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

      {/* marmite en fonte émaillée, pleine de chocolat chaud, posée sur le dessus */}
      <g transform={`translate(0 ${topY - 420})`}>
        <defs>
          <linearGradient id="ki-enamel" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6e170f" />
            <stop offset="0.28" stopColor="#d4472f" />
            <stop offset="0.55" stopColor="#b2321f" />
            <stop offset="1" stopColor="#5e130c" />
          </linearGradient>
          <radialGradient id="ki-choco" cx="0.4" cy="0.4" r="0.7">
            <stop offset="0" stopColor="#8a4a22" />
            <stop offset="1" stopColor="#4a240f" />
          </radialGradient>
        </defs>
        <ellipse cx="470" cy="421" rx="44" ry="3.5" fill="rgba(0,0,0,0.45)" />
        {/* anses en boucle */}
        <path d="M430 392 q-15 -1 -15 7 q0 7 15 6" stroke="#5e130c" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <path d="M510 392 q15 -1 15 7 q0 7 -15 6" stroke="#5e130c" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        {/* cuve bombée */}
        <path d="M428 388 H512 V406 Q512 420 498 420 H442 Q428 420 428 406Z" fill="url(#ki-enamel)" />
        <path d="M430 414 Q470 424 510 414" stroke="rgba(0,0,0,0.25)" strokeWidth="2" fill="none" />
        {/* frise de points crème */}
        <path d="M434 400 H506" stroke="#f4e6c8" strokeWidth="2.6" strokeDasharray="0.1 7" strokeLinecap="round" />
        <path d="M434 395 H506 M434 405 H506" stroke="rgba(244,230,200,0.55)" strokeWidth="0.9" />
        <path d="M440 392 V412" stroke="#ff9a80" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
        {/* bord roulé + chocolat, guimauves, louche */}
        <ellipse cx="470" cy="386" rx="46" ry="6.5" fill="#c0402e" />
        <ellipse cx="470" cy="385" rx="42" ry="4.6" fill="#7a1c14" />
        <ellipse cx="470" cy="385.6" rx="40" ry="4" fill="url(#ki-choco)" />
        <path d="M450 385 q10 -2 20 0 q8 2 16 0" stroke="rgba(255,220,180,0.3)" strokeWidth="1" fill="none" />
        <rect x="452" y="381.5" width="7" height="5" rx="2" fill="#fbfbfb" transform="rotate(-12 455 384)" />
        <rect x="474" y="382.5" width="6.5" height="4.5" rx="2" fill="#ffd1dc" transform="rotate(10 477 385)" />
        <path d="M424 384 Q470 376 516 384" stroke="#ef6a52" strokeWidth="1.2" fill="none" opacity="0.8" />
        <path d="M492 386 l18 -42" stroke="#8a5f38" strokeWidth="5" strokeLinecap="round" />
        <path d="M492 386 l18 -42" stroke="#d8b07a" strokeWidth="3" strokeLinecap="round" />
        <circle cx="508.8" cy="347" r="1.3" fill="#5e4630" />
        <Steam x={462} y={376} />
      </g>
      {/* bouilloire émaillée crème à liseré rouge, sifflet sur le bec */}
      <g transform={`translate(0 ${topY - 420})`}>
        <defs>
          <radialGradient id="ki-kettle" cx="0.35" cy="0.35" r="0.75">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset="0.6" stopColor="#efe2c4" />
            <stop offset="1" stopColor="#bba67a" />
          </radialGradient>
        </defs>
        <ellipse cx="563" cy="421" rx="26" ry="3" fill="rgba(0,0,0,0.45)" />
        {/* bec + sifflet */}
        <path d="M580 404 Q594 402 598 386" stroke="#bba67a" strokeWidth="8" fill="none" strokeLinecap="round" />
        <path d="M580 404 Q594 402 598 386" stroke="#efe2c4" strokeWidth="5.5" fill="none" strokeLinecap="round" />
        <rect x="594" y="380" width="8" height="6" rx="2" fill="#c0161f" transform="rotate(-25 598 383)" />
        {/* anse arquée avec poignée en bois */}
        <path d="M546 390 Q546 362 563 362 Q580 362 580 390" stroke="#2a1a10" strokeWidth="3" fill="none" />
        <path d="M552 368 Q563 360 574 368" stroke="#8a5f38" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M554 366 Q563 361 572 366" stroke="#c49a6c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {/* corps ventru */}
        <path d="M540 420 Q534 394 552 386 H574 Q592 394 586 420Z" fill="url(#ki-kettle)" />
        <path d="M540 416 H586" stroke="#c0161f" strokeWidth="3" />
        <path d="M549 390 H577" stroke="#c0161f" strokeWidth="2" />
        {/* couvercle + bouton */}
        <path d="M551 387 Q563 376 575 387Z" fill="#efe2c4" stroke="#bba67a" strokeWidth="1" />
        <circle cx="563" cy="378" r="3.4" fill="#c0161f" />
        <circle cx="562" cy="377" r="1" fill="#ff8a8a" />
        {/* brin de houx peint */}
        <path d="M563 404 q-7 -6 -11 -1 q5 4 11 1z M563 404 q7 -6 11 -1 q-5 4 -11 1z" fill="#2a8a5a" />
        <circle cx="561.5" cy="404.5" r="1.8" fill="#d01c2a" />
        <circle cx="565" cy="405.5" r="1.8" fill="#d01c2a" />
        <path d="M545 396 Q542 406 544 414" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.8" />
        <Steam x={601} y={376} scale={0.6} delay={0.4} />
      </g>
    </g>
  );
}

// Horloge murale à balancier (régulateur) : les aiguilles donnent l'heure réelle.
// Le 12 décembre, elle s'arrête pour tout le monde (aiguilles figées, balancier immobile, plus de
// tic-tac). Remontoir : on glisse la clé en laiton (poche) sur le cadran → elle se plante dans le trou
// et tourne trois fois, l'horloge sonne et repart, une carte (au hasard) tombe au fond du coffre du
// balancier et la porte vitrée s'ouvre ; un toucher sort la carte en grand, elle part dans la poche.
// Tant que l'horloge marche, la clé est refusée (clock.ts).
const CLOCK = { cx: 680, cy: 212, r: 21 };
// trou de remontoir (sur le cadran, en bas à gauche du centre)
const WIND = { x: 671, y: 219 };
// PROVISOIRE (tests, en développement seulement) : arrête l'horloge comme le 12 décembre / la remet en
// marche ; chaque toucher rend aussi la clé (remise à zéro de l'horloge sur l'appareil et le compte).
function TestClockButton() {
  const testStop = useTestClockStop();
  return (
    <>
      <button className="ki-testclock" onClick={() => void resetBuffetCard()} title="Test : remettre la carte de la boîte à biscuits">
        ↺ Biscuits
      </button>
      <button className="ki-testclock" onClick={() => void setTestClockStop(!testStop)} title="Test : simuler le 12 décembre">
        {testStop ? "▶ Horloge" : "⏸ Horloge"}
      </button>
    </>
  );
}

// PROVISOIRE (tests, en développement) : remet la carte de la boîte à biscuits à prendre (appareil + compte)
async function resetBuffetCard() {
  try {
    localStorage.removeItem(BUFFET_CARD_STORAGE);
  } catch {}
  await fetch("/api/progress?only=buffet", { method: "DELETE" }).catch(() => {});
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

// heure où l'horloge s'est arrêtée (aiguilles figées)
const STOPPED_AT = { h: 9, m: 12 };
function Clock() {
  const wound = useClockWound();
  const stopDay = useClockStopDay();
  const cardTaken = useClockCardTaken();
  // juste après avoir glissé la clé : elle tourne, puis la carte tombe, puis la porte s'ouvre
  const windPhase = useWindPhase();
  const turning = windPhase === "turning";
  // arrêtée : à partir du 12, tant que la personne ne l'a pas remontée (la clé tourne encore)
  const stopped = stopDay && (!wound || turning);
  useAmbience("tictac", !stopped); // tic-tac discret, au rythme du balancier
  const [shown, setShown] = useState<{ card: string; rarity: CardRarity; isNew: boolean } | null>(null);
  const pickCard = () => {
    const { card, rarity, isNew } = takeClockCard();
    playEffect("carte", isNew);
    setShown({ card, rarity, isNew });
  };
  // une fois la carte prise, la porte se referme et la clé disparaît (son rôle est terminé)
  const open = wound && windPhase === "idle" && !cardTaken;
  // 10 h 10 au rendu serveur, puis l'heure de l'appareil (mise à jour chaque minute)
  const [now, setNow] = useState<{ h: number; m: number }>({ h: 10, m: 10 });
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNow({ h: d.getHours() % 12, m: d.getMinutes() });
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  const { cx, cy, r } = CLOCK;
  const shownTime = stopped ? STOPPED_AT : now;
  const hourA = ((shownTime.h + shownTime.m / 60) / 12) * 360;
  const minA = (shownTime.m / 60) * 360;
  return (
    <g>
      <defs>
        <linearGradient id="ki-clockwood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4a2610" />
          <stop offset="0.3" stopColor="#8a5228" />
          <stop offset="0.6" stopColor="#6b3d1a" />
          <stop offset="1" stopColor="#3e200c" />
        </linearGradient>
        <radialGradient id="ki-clockface" cx="0.45" cy="0.4" r="0.65">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#eadcbc" />
        </radialGradient>
        <radialGradient id="ki-bob" cx="0.35" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff3c8" />
          <stop offset="0.45" stopColor="#e0b04a" />
          <stop offset="1" stopColor="#8a6520" />
        </radialGradient>
        <clipPath id="ki-clockcase">
          <path d="M666 334 V266 a14 14 0 0 1 28 0 V334Z" />
        </clipPath>
      </defs>
      {/* ombre sur le mur */}
      <rect x="658" y="180" width="56" height="170" rx="6" fill="rgba(60,35,10,0.18)" />

      {/* fronton sculpté + épis */}
      <path d="M648 182 Q652 160 666 158 Q672 142 680 140 Q688 142 694 158 Q708 160 712 182Z" fill="url(#ki-clockwood)" />
      <path d="M656 178 Q662 164 672 164 Q676 152 680 150 Q684 152 688 164 Q698 164 704 178" stroke="#c99532" strokeWidth="1.4" fill="none" />
      <circle cx="680" cy="136" r="4" fill="url(#ki-brass)" />
      <path d="M680 132 V126" stroke="#c99532" strokeWidth="2" strokeLinecap="round" />
      {[650, 710].map((x) => (
        <g key={x}>
          <rect x={x - 3} y="174" width="6" height="8" fill="#5a3014" />
          <circle cx={x} cy="172" r="3" fill="url(#ki-brass)" />
        </g>
      ))}

      {/* caisse */}
      <rect x="652" y="182" width="56" height="156" rx="4" fill="url(#ki-clockwood)" />
      <rect x="648" y="180" width="64" height="6" rx="2" fill="#7d4a22" />
      <path d="M649 181 H711" stroke="#a8703c" strokeWidth="1" />
      <path d="M656 190 V332 M704 190 V332" stroke="rgba(255,220,170,0.18)" strokeWidth="1.5" />

      {/* cadran : lunette en laiton, chiffres romains */}
      <circle cx={cx} cy={cy} r={r + 4} fill="url(#ki-brass)" />
      <circle cx={cx} cy={cy} r={r + 1} fill="#7d5a1c" />
      <circle cx={cx} cy={cy} r={r} fill="url(#ki-clockface)" className="ki-clock-dial" />
      <circle cx={cx} cy={cy} r={r - 4} fill="none" stroke="rgba(60,40,20,0.35)" strokeWidth="0.6" />
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2;
        const long = k % 3 === 0;
        return (
          <path
            key={k}
            d={`M${cx + Math.sin(a) * (r - 1.5)} ${cy - Math.cos(a) * (r - 1.5)} L${cx + Math.sin(a) * (r - (long ? 5 : 3.5))} ${cy - Math.cos(a) * (r - (long ? 5 : 3.5))}`}
            stroke="#3a2a20"
            strokeWidth={long ? 1.6 : 0.9}
          />
        );
      })}
      {[
        ["XII", 0, -12.5],
        ["III", 12.5, 1.8],
        ["VI", 0, 15.5],
        ["IX", -12.5, 1.8],
      ].map(([t, dx, dy]) => (
        <text key={t as string} x={cx + (dx as number)} y={cy + (dy as number)} textAnchor="middle" fontSize="5" fontWeight="700" fill="#3a2a20" fontFamily="Georgia, serif">
          {t}
        </text>
      ))}
      {/* trou de remontoir (bague en laiton) */}
      <circle cx={WIND.x} cy={WIND.y} r="2.3" fill="url(#ki-brass)" stroke="#7d5a1c" strokeWidth="0.5" />
      <circle cx={WIND.x} cy={WIND.y} r="1.1" fill="#2a160a" />
      <path d={`M${cx} ${cy + 2} V${cy - 10}`} stroke="#2a1a10" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${hourA} ${cx} ${cy})`} />
      <path d={`M${cx} ${cy + 3} V${cy - 16}`} stroke="#2a1a10" strokeWidth="1.4" strokeLinecap="round" transform={`rotate(${minA} ${cx} ${cy})`} />
      <circle cx={cx} cy={cy} r="2" fill="#c99532" />
      <path d={`M${cx - 14} ${cy - 12} A19 19 0 0 1 ${cx - 2} ${cy - 18}`} stroke="#fff" strokeWidth="2" fill="none" opacity="0.6" strokeLinecap="round" />
      {/* la clé en laiton plantée dans le trou : vue de face, on ne voit que la tranche de sa poignée */}
      {wound && !cardTaken && (
        <g className={`ki-windkey ${turning ? "is-turning" : ""}`}>
          <path
            d={`M${WIND.x} ${WIND.y - 7} q2.2 0 2.2 2.6 q0 1.6 -1 2.4 V${WIND.y + 2} q1 0.8 1 2.4 q0 2.6 -2.2 2.6 q-2.2 0 -2.2 -2.6 q0 -1.6 1 -2.4 V${WIND.y - 2} q-1 -0.8 -1 -2.4 q0 -2.6 2.2 -2.6Z`}
            fill="#d9a441"
            stroke="#6e4a14"
            strokeWidth="0.6"
          />
          <circle cx={WIND.x} cy={WIND.y} r="1.6" fill="#b88a2e" stroke="#6e4a14" strokeWidth="0.4" />
          <path d={`M${WIND.x - 0.8} ${WIND.y - 5.6} V${WIND.y - 3.6}`} stroke="#fff0b8" strokeWidth="0.6" strokeLinecap="round" />
        </g>
      )}

      {/* coffre du balancier : fond, poids sur chaînes, balancier */}
      <path d="M664 336 V266 a16 16 0 0 1 32 0 V336Z" fill="#c99532" />
      <path d="M666 334 V266 a14 14 0 0 1 28 0 V334Z" fill="#2a160a" />
      <g clipPath="url(#ki-clockcase)">
        {[671, 689].map((x, k) => (
          <g key={x}>
            <path d={`M${x} 252 V${k ? 288 : 300}`} stroke="#c99532" strokeWidth="1.2" strokeDasharray="1.5 1" />
            <rect x={x - 3} y={k ? 288 : 300} width="6" height="18" rx="2" fill="url(#ki-brass)" />
          </g>
        ))}
        <g className={`ki-pendulum ${stopped ? "is-stopped" : ""}`}>
          <path d="M680 254 V300" stroke="#c99532" strokeWidth="1.6" />
          <path d="M676 262 Q680 272 684 262 M676 262 V286 M684 262 V286" stroke="#c99532" strokeWidth="1" fill="none" />
          <circle cx="680" cy="308" r="9" fill="url(#ki-bob)" />
          <circle cx="680" cy="308" r="5.5" fill="none" stroke="#8a6520" strokeWidth="0.8" />
        </g>
        {/* carte cachée au fond, appuyée contre la paroi (visible une fois la porte ouverte) */}
        {wound && !turning && !cardTaken && (
          <g
            className={`ki-clockcard ${windPhase === "dropping" ? "is-falling" : ""}`}
            style={{ cursor: "pointer" }}
            onClick={(e) => {
              e.stopPropagation();
              pickCard();
            }}
            role="button"
            aria-label="Prendre la carte"
          >
            <g transform="rotate(-7 680 320)">
              <CardBack x={670} y={304} w={20} id="clock-cb" />
            </g>
            {/* zone de toucher : toute la fenêtre du balancier */}
            <rect x="666" y="252" width="28" height="84" fill="transparent" />
          </g>
        )}
      </g>
      {/* porte vitrée du balancier (charnière à gauche) : elle pivote vers nous une fois l'horloge remontée */}
      <g className={`ki-clockdoor ${open ? "is-open" : ""}`}>
        <path d="M666 334 V266 a14 14 0 0 1 28 0 V334Z" fill="rgba(255,255,255,0.05)" stroke="#c99532" strokeWidth="1.4" />
        <path d="M672 262 V328" stroke="#fff" strokeWidth="2" opacity="0.25" strokeLinecap="round" />
        <circle cx="694" cy="300" r="1.6" fill="url(#ki-brass)" />
      </g>

      {/* socle + pendentif */}
      <rect x="648" y="336" width="64" height="7" rx="2" fill="#7d4a22" />
      <path d="M664 343 H696 Q690 352 680 360 Q670 352 664 343Z" fill="url(#ki-clockwood)" />
      <circle cx="680" cy="361" r="2.6" fill="url(#ki-brass)" />

      {/* brin de houx sur le fronton */}
      <path d="M690 156 q10 -10 18 -4 q-8 10 -18 4z M690 156 q4 -14 14 -16 q0 12 -14 16z" fill="#1f6b45" />
      <path d="M690 156 q-10 -10 -18 -4 q8 10 18 4z" fill="#2a8a5a" />
      {[
        [688, 154], [692, 157], [689, 159],
      ].map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r="2.6" fill="#d01c2a" />
      ))}
      {shown && <CardView card={shown.card} rarity={shown.rarity} isNew={shown.isNew} onClose={() => setShown(null)} />}
    </g>
  );
}

function Shelves({ onAdvent }: { onAdvent: () => void }) {
  return (
    <g>
      {/* planches en chêne sur consoles chantournées, frise festonnée peinte en rouge */}
      {[250, 340].map((sy) => (
        <g key={sy}>
          {/* ombre portée sur le mur */}
          <path d={`M760 ${sy + 10} H992 L986 ${sy + 18} H766Z`} fill="rgba(60,35,10,0.16)" />
          {[778, 974].map((bx) => {
            const s = bx < 870 ? -1 : 1; // la console s'ouvre vers l'extérieur
            return (
              <g key={bx}>
                <path
                  d={`M${bx} ${sy + 10} V${sy + 36} Q${bx + s * 2} ${sy + 28} ${bx + s * 8} ${sy + 26} Q${bx + s * 14} ${sy + 24} ${bx + s * 14} ${sy + 16} Q${bx + s * 14} ${sy + 10} ${bx + s * 20} ${sy + 10}Z`}
                  fill="#8a5a32"
                  stroke="#6b4426"
                  strokeWidth="1.2"
                />
                <circle cx={bx + s * 8} cy={sy + 17} r="2.4" fill="#6b4426" />
                <path d={`M${bx - s * 0.5} ${sy + 12} V${sy + 34}`} stroke="rgba(255,220,170,0.25)" strokeWidth="1.2" />
              </g>
            );
          })}
          {/* frise festonnée sous le chant */}
          <path
            d={`M758 ${sy + 9} H994 ${Array.from({ length: 13 }, (_, k) => `A9 4 0 0 1 ${994 - (k + 1) * (236 / 13)} ${sy + 9}`).join(" ")}Z`}
            fill="#b3242f"
          />
          <path d={`M762 ${sy + 11.5} H990`} stroke="#f4e6c8" strokeWidth="1.4" strokeDasharray="0.1 18.15" strokeDashoffset="-9" strokeLinecap="round" />
          {/* planche : dessus, chant avant, veinage */}
          <rect x="756" y={sy - 1} width="240" height="4" rx="1.5" fill="#c99566" />
          <rect x="756" y={sy + 2} width="240" height="8" rx="2" fill="#a87444" />
          <path d={`M770 ${sy + 6} q40 -2 80 0 t90 0 M880 ${sy + 4.5} q30 -1.5 60 0`} stroke="rgba(90,55,25,0.35)" strokeWidth="0.9" fill="none" />
          <path d={`M756 ${sy + 9.5} H996`} stroke="rgba(0,0,0,0.2)" strokeWidth="1" />
        </g>
      ))}
      {/* étagère haute : le pot de sucres d'orge (case 20) à gauche, le casse-noisette (case 10) au milieu,
          le Saint Nicolas (case 6) à droite */}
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
      {/* dossiers des chaises à barreaux derrière la table (mêmes x que CHAIRS dans KitchenGifts) */}
      {[778, 972].map((cx) => (
        <g key={cx}>
          <defs>
            <linearGradient id={`ki-chair${cx}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#5a3418" />
              <stop offset="0.4" stopColor="#9a6234" />
              <stop offset="1" stopColor="#5a3418" />
            </linearGradient>
          </defs>
          {/* ombre sur le mur */}
          <path d={`M${cx - 20} 472 H${cx + 34} V560 H${cx - 20}Z`} fill="rgba(60,35,10,0.12)" />
          {/* barreaux tournés */}
          {[-12, -4, 4, 12].map((dx) => (
            <g key={dx}>
              <rect x={cx + dx - 1.8} y="486" width="3.6" height="70" rx="1.8" fill="#7a4a26" />
              <ellipse cx={cx + dx} cy="510" rx="2.8" ry="4" fill="#8a5a32" />
              <path d={`M${cx + dx - 0.8} 488 V554`} stroke="rgba(255,220,170,0.3)" strokeWidth="0.8" />
            </g>
          ))}
          {/* montants avec boules en haut */}
          {[-24, 24].map((dx) => (
            <g key={dx}>
              <rect x={cx + dx - 4} y="466" width="8" height="92" rx="3" fill={`url(#ki-chair${cx})`} />
              <ellipse cx={cx + dx} cy="500" rx="5" ry="3" fill="#7a4a26" />
              <ellipse cx={cx + dx} cy="530" rx="5" ry="3" fill="#7a4a26" />
              <circle cx={cx + dx} cy="462" r="5.5" fill="#8a5a32" />
              <circle cx={cx + dx - 1.6} cy="460.4" r="1.8" fill="#c48a52" />
            </g>
          ))}
          {/* traverse haute cintrée + cœur découpé, traverse basse */}
          <path d={`M${cx - 22} 470 Q${cx} 462 ${cx + 22} 470 V486 Q${cx} 480 ${cx - 22} 486Z`} fill={`url(#ki-chair${cx})`} />
          <path d={`M${cx - 20} 471 Q${cx} 464 ${cx + 20} 471`} stroke="rgba(255,220,170,0.35)" strokeWidth="1" fill="none" />
          <path d={`M${cx} 479 q-4 -3 -4 -5.5 a2 2 0 0 1 4 0 a2 2 0 0 1 4 0 q0 2.5 -4 5.5z`} fill="#3a2010" />
          <rect x={cx - 22} y="536" width="44" height="6" rx="2" fill={`url(#ki-chair${cx})`} />
        </g>
      ))}
      <ellipse cx="875" cy="690" rx="200" ry="14" fill="rgba(0,0,0,0.25)" />
      {/* nappe rouge à bord vichy (table élargie : 700 → 1050) */}
      <path d="M700 560 H1050 L1062 640 H688Z" fill="#b3121f" />
      <path d="M760 562 L752 640 M875 562 V640 M990 562 L998 640" stroke="rgba(0,0,0,0.12)" strokeWidth="6" />
      <path d="M688 640 H1062 V656 H688Z" fill="url(#ki-gingham)" />
      <path d="M688 656 H1062" stroke="rgba(0,0,0,0.2)" strokeWidth="1.5" />
      <rect x="700" y="554" width="350" height="10" rx="3" fill="#c81b2a" />
      <path d="M702 555.5 H1048" stroke="#e8404c" strokeWidth="1" />
      {/* pieds de table */}
      <rect x="712" y="656" width="14" height="36" fill="#5a3418" />
      <rect x="1024" y="656" width="14" height="36" fill="#5a3418" />
      {/* tasses de chocolat chaud avec guimauves, une devant chaque chaise, sur leur soucoupe */}
      {[786, 964].map((mx, k) => (
        <g key={mx}>
          <ellipse cx={mx + 2} cy={556} rx={19} ry={3} fill="#f4ead6" stroke="#d6c7a6" strokeWidth="1" />
          <path d={`M${mx - 14} 528 h28 v20 q0 8 -8 8 h-12 q-8 0 -8 -8z`} fill={k ? "#1f6b45" : "#c0161f"} />
          <path d={`M${mx + 14} 534 q10 0 10 8 q0 8 -10 8`} stroke={k ? "#1f6b45" : "#c0161f"} strokeWidth="4" fill="none" />
          <path d={`M${mx - 10} 532 V548`} stroke="#fff" strokeWidth="2" opacity="0.35" strokeLinecap="round" />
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
      {/* crochet au plafond */}
      <rect x="874" y="60" width="12" height="5" rx="1.5" fill="url(#ki-brass)" />
      <g className="ki-sway" style={{ transformOrigin: "880px 64px" }}>
        {/* ruban de velours rouge */}
        <path d="M878 64 V114 M882 64 V114" stroke="#a8101c" strokeWidth="2.2" />
        <path d="M880 64 V114" stroke="#d01c2a" strokeWidth="2" />
        {/* tiges fourchues */}
        <path
          d="M880 118 Q872 126 858 128 M880 118 Q888 126 902 128 M880 118 Q874 132 866 146 M880 118 Q886 132 894 146 M880 118 V150 M866 128 Q860 136 852 140 M894 128 Q900 136 908 140"
          stroke="#7a8a3a"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        {/* feuilles en spatule, par paires (deux verts) */}
        {[
          [858, 128, -100], [858, 128, -160], [902, 128, 100], [902, 128, 160],
          [866, 146, -140], [866, 146, 160], [894, 146, 140], [894, 146, -160],
          [852, 140, -120], [908, 140, 120], [880, 150, 150], [880, 150, -150],
          [872, 124, -60], [888, 124, 60],
        ].map(([x, y, a], k) => (
          <g key={k} transform={`translate(${x} ${y}) rotate(${a})`}>
            <path d="M0 0 Q-5 -6 -4 -14 Q0 -19 4 -14 Q5 -6 0 0Z" fill={k % 3 ? "#6f9a3c" : "#8db04a"} />
            <path d="M0 -1 V-14" stroke="rgba(40,70,20,0.5)" strokeWidth="0.7" />
          </g>
        ))}
        {/* baies blanches translucides en grappes aux fourches */}
        {[
          [876, 124], [884, 124], [880, 127], [862, 132], [866, 129], [898, 132], [894, 129],
          [876, 142], [884, 143], [880, 139], [870, 150], [890, 150],
        ].map(([bx, by], k) => (
          <g key={k}>
            <circle cx={bx} cy={by} r={3} fill="#f4f8f0" stroke="#d6dccc" strokeWidth="0.6" />
            <circle cx={bx - 0.9} cy={by - 0.9} r={0.9} fill="#fff" />
            <circle cx={bx + 0.6} cy={by + 1} r={0.5} fill="#7a6a4a" />
          </g>
        ))}
        {/* nœud avec pans */}
        <path d="M880 116 q-16 -12 -18 1 q3 8 18 -1z M880 116 q16 -12 18 1 q-3 8 -18 -1z" fill="#d01c2a" stroke="#8e0f17" strokeWidth="1" />
        <path d="M862 114 q6 2 10 1 M898 114 q-6 2 -10 1" stroke="#8e0f17" strokeWidth="0.8" fill="none" />
        <path d="M878 118 q-6 10 -10 22 l4 -2 l2 5 q2 -14 6 -23z M882 118 q6 10 10 22 l-4 -2 l-2 5 q-2 -14 -6 -23z" fill="#b0121c" />
        <rect x="876" y="112" width="8" height="8" rx="2.5" fill="#a8101c" />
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
        tools={process.env.NODE_ENV === "development" ? <TestClockButton /> : undefined}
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
        /* clé de remontoir : trois tours (avec une pause à chaque tour, le temps de reprendre la clé) */
        .ki-windkey {
          transform-origin: 671px 219px;
        }
        .ki-windkey.is-turning {
          animation: ki-wind 1.9s ease-in-out 0.1s both;
        }
        @keyframes ki-wind {
          0% { transform: rotate(0deg); }
          28%, 36% { transform: rotate(360deg); }
          64%, 72% { transform: rotate(720deg); }
          100% { transform: rotate(1080deg); }
        }
        /* portes du buffet : pivotent vers nous sur leur charnière (vue en raccourci) */
        .ki-cupboard {
          cursor: pointer;
        }
        .ki-cupdoor {
          transition: transform 0.45s cubic-bezier(0.3, 0.8, 0.4, 1.05);
        }
        .ki-cupdoor.is-open {
          transform: scaleX(-0.22);
        }
        .ki-cupdoor-handle {
          transition: opacity 0s linear 0.2s;
        }
        .ki-cupdoor.is-open .ki-cupdoor-handle {
          opacity: 0;
        }
        /* porte vitrée du balancier : pivote sur sa charnière gauche (vue en raccourci) */
        .ki-clockdoor {
          transform-origin: 665px 300px;
          transition: transform 0.8s cubic-bezier(0.3, 0.8, 0.4, 1.1);
        }
        .ki-clockdoor.is-open {
          transform: scaleX(-0.28);
        }
        .ki-clockcard {
          animation: ki-cardpeek 2.2s ease-in-out infinite;
        }
        /* la carte, coincée dans le mécanisme, tombe au fond du coffre quand l'horloge repart */
        .ki-clockcard.is-falling {
          animation: ki-cardfall 0.75s cubic-bezier(0.5, 0, 0.75, 0) both;
        }
        @keyframes ki-cardfall {
          0% { transform: translateY(-48px); opacity: 0.4; }
          70% { transform: translateY(0); opacity: 1; }
          84% { transform: translateY(-4px); }
          100% { transform: translateY(0); }
        }
        @keyframes ki-cardpeek {
          0%, 100% { filter: brightness(1); }
          50% { filter: brightness(1.35) drop-shadow(0 0 2px rgba(230, 193, 106, 0.9)); }
        }
        .ki-pendulum {
          transform-origin: 680px 254px;
          animation: ki-swing 1s ease-in-out infinite alternate;
        }
        .ki-pendulum.is-stopped {
          animation: none;
        }
        /* PROVISOIRE (tests) : bouton « arrêter l'horloge », à gauche du bouton du son */
        .ki-testclock {
          height: 2.5rem;
          padding: 0 0.7rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          color: #fff;
          font-size: 0.8rem;
          white-space: nowrap;
        }
        @keyframes ki-swing {
          from { transform: rotate(-9deg); }
          to { transform: rotate(9deg); }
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
        .ki-radio {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .ki-radioglow {
          animation: ki-bulb 2.4s ease-in-out infinite;
        }
        .ki-note {
          opacity: 0;
          animation: ki-note 3.6s ease-out infinite;
        }
        @keyframes ki-note {
          0% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
          15% { opacity: 0.85; }
          100% { transform: translate(-8px, -42px) rotate(-12deg); opacity: 0; }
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
