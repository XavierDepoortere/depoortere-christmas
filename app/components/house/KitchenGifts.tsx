"use client";

import SleighShape from "../village/SleighShape";
import { TreeBody, TreeOrnaments, TreeStar as TreeStarShape } from "./IndoorTreeArt";
import {
  BellsArt,
  BowArt,
  CandyJarArt,
  GingerbreadHouseArt,
  MittArt,
  CranberryGarlandArt,
  LanternArt,
  MiniSnowGlobeArt,
  NutcrackerArt,
  PlushSnowmanArt,
  PuppyArt,
  TowelArt,
  TrainArt,
  WindowLightsArt,
  SaintNicolasArt,
  SignArt,
  STOCKINGS,
  StockingArt,
} from "./KitchenCloseups";

// Cadeaux du calendrier de l'Avent : un élément de décor par jour, placé dans la cuisine
// (repère de la cuisine : x∈[-100, 1100] × y∈[0, 800]).
export { ADVENT_GIFTS } from "../advent/gifts";

// Fenêtre de la cuisine (doit correspondre à Window() dans KitchenInterior)
const WIN = { x: 145, y: 190, w: 180, h: 240 };
const WIN_MID = WIN.y + WIN.h * 0.5;

// Dossiers des chaises (doit correspondre à Table() dans KitchenInterior)
const CHAIRS = [778, 972];


const GIFTS: Record<number, () => React.ReactNode> = {
  // 1 — sapin identique à celui du salon, sans décoration, tout à droite (après la table)
  1: () => <BareTree cx={KITCHEN_TREE.cx} base={KITCHEN_TREE.base} scale={KITCHEN_TREE.scale} />,

  // 2 — décorations du sapin (identiques à celles du salon) : guirlande et boules
  2: () => <TreeDecorations cx={KITCHEN_TREE.cx} base={KITCHEN_TREE.base} scale={KITCHEN_TREE.scale} />,

  // 3 — l'étoile au sommet du sapin
  3: () => <TreeStar cx={KITCHEN_TREE.cx} base={KITCHEN_TREE.base} scale={KITCHEN_TREE.scale} />,

  // 4 — deux chaussettes suspendues sous la hotte — cliquable : gros plan
  4: () => (
    <g>
      {STOCKINGS.map((s) => (
        <g key={s.x} className="kg-sway" style={{ transformOrigin: `${s.x}px 302px` }}>
          <svg x={s.x - 18} y="302" width="36" height="63" viewBox="0 0 120 210">
            <StockingArt {...s.art} />
          </svg>
        </g>
      ))}
    </g>
  ),

  // 5 — bonhomme de neige en peluche (plan de travail) — cliquable : gros plan
  5: () => (
    <svg x="303" y="458" width="46" height="58.5" viewBox="0 0 220 280">
      <PlushSnowmanArt />
    </svg>
  ),

  // 6 — Saint Nicolas en pain d'épices (étagère du haut, à la place du bocal) — cliquable : gros plan
  6: () => (
    <svg x="920" y="172" width="54" height="81" viewBox="0 0 200 300">
      <SaintNicolasArt />
    </svg>
  ),

  // 7 — manique en forme de renne, suspendue par sa boucle à la guirlande d'oranges,
  // entre les deux chaussettes (fil de la hotte : M400 312 Q500 345 600 312) — cliquable : gros plan
  7: () => (
    <g className="kg-sway" style={{ transformOrigin: "504px 328px" }}>
      <svg x="488" y="327" width="32" height="48" viewBox="0 0 160 240">
        <MittArt />
      </svg>
    </g>
  ),

  // 8 — boule à neige (étagère basse, à droite du calendrier) — cliquable : gros plan interactif
  8: () => (
    <svg x="919" y="295" width="41.5" height="45" viewBox="0 0 120 130">
      <MiniSnowGlobeArt />
    </svg>
  ),

  // 9 — cartes de vœux sur une ficelle, au-dessus de la table — cliquable : gros plan
  9: () => {
    const cards = [0.08, 0.24, 0.4, 0.56, 0.72, 0.88];
    const colors = ["#c0161f", "#1f6b45", "#f4f8ff", "#2a5f9e", "#e0b04a", "#f4f8ff"];
    return (
      <g>
        <path d="M745 392 Q 880 414 1015 392" stroke="#a87444" strokeWidth="1.2" fill="none" />
        {cards.map((t, k) => {
          const x = 745 + t * 270;
          const y = 392 + 4 * 22 * t * (1 - t);
          return (
            <g key={k} transform={`translate(${x} ${y}) rotate(${k % 2 ? 5 : -5})`}>
              <rect x="-11" y="0" width="22" height="28" rx="1.5" fill={colors[k]} stroke="#d9cfc0" strokeWidth="0.8" />
              {k % 3 === 0 ? (
                <polygon points="0,6 3,12 9,12 4,16 6,22 0,18 -6,22 -4,16 -9,12 -3,12" fill="#ffd166" />
              ) : k % 3 === 1 ? (
                <polygon points="0,5 -7,21 7,21" fill={colors[k] === "#1f6b45" ? "#f4f8ff" : "#1f6b45"} />
              ) : (
                <path d="M0 6 v16 M-7 10 l14 8 M7 10 l-14 8" stroke={colors[k] === "#f4f8ff" ? "#4fa3d1" : "#fff"} strokeWidth="1.6" />
              )}
              <circle cx="0" cy="0" r="1.6" fill="#a87444" />
            </g>
          );
        })}
      </g>
    );
  },

  // 10 — casse-noisette en bois (étagère du haut, à la place de l'ancienne boîte verte) — cliquable : gros plan
  10: () => (
    <svg x="852" y="162" width="32" height="88" viewBox="0 0 120 330">
      <NutcrackerArt />
    </svg>
  ),

  // 11 — gros nœuds rouges sur les dossiers des chaises — cliquable : gros plan
  11: () => (
    <g>
      {CHAIRS.map((cx) => (
        <svg key={cx} x={cx - 22} y="463" width="44" height="41" viewBox="0 0 140 130">
          <BowArt />
        </svg>
      ))}
    </g>
  ),

  // 12 — clochettes dorées au milieu de la tringle des rideaux — cliquable : gros plan
  12: () => (
    <g className="kg-bells" style={{ transformOrigin: `${WIN.x + WIN.w / 2}px ${WIN_MID + 4}px` }}>
      <svg x={WIN.x + WIN.w / 2 - 17} y={WIN_MID + 4} width="34" height="45" viewBox="0 0 120 160">
        <BellsArt />
      </svg>
    </g>
  ),

  // 13 — pancarte en bois enneigée au-dessus de la fenêtre — cliquable : gros plan
  13: () => (
    <svg x={WIN.x + 2} y="110" width="176" height="89" viewBox="0 0 300 152">
      <SignArt />
    </svg>
  ),


  // 14 — chiot en bonnet qui dort dans son panier (au sol, sous la table) — cliquable : gros plan
  14: () => (
    <svg x="781" y="622" width="150" height="90" viewBox="0 0 240 144">
      <PuppyArt />
    </svg>
  ),

  // 15 — lanterne de Sainte-Lucie sur le rebord de la fenêtre — cliquable : gros plan
  15: () => (
    <svg x="272" y="376" width="36" height="60" viewBox="0 0 120 200">
      <LanternArt />
    </svg>
  ),

  // 16 — torchon de Noël (motif renne) sur la poignée du four — cliquable : gros plan
  16: () => (
    <svg x="474" y="537.8" width="32" height="33.6" viewBox="0 0 120 126">
      <TowelArt />
    </svg>
  ),

  // 17 — petit train qui tourne sur un circuit ovale, au sol entre la table et le sapin — cliquable : gros plan
  17: () => (
    <svg x="1088.5" y="592" width="195" height="106.6" viewBox="0 0 300 164">
      <TrainArt />
    </svg>
  ),

  // 18 — guirlande de canneberges en deux festons sous l'étagère basse — cliquable : gros plan
  18: () => (
    <svg x="755" y="344" width="240" height="50" viewBox="0 0 240 50">
      <CranberryGarlandArt />
    </svg>
  ),

  // 19 — guirlande lumineuse autour de la fenêtre — cliquable : gros plan
  19: () => (
    <svg x="128" y="180" width="214" height="256" viewBox="0 0 214 256">
      <WindowLightsArt />
    </svg>
  ),

  // 20 — pot de sucres d'orge (étagère haute, à gauche) — cliquable : gros plan
  20: () => (
    <svg x="774" y="178" width="48" height="72" viewBox="0 0 100 150">
      <CandyJarArt />
    </svg>
  ),

  // 21 — maison en pain d'épices sur sa planche (plan de travail, sous les casseroles) — cliquable : gros plan
  21: () => (
    <svg x="-14" y="394" width="144" height="126" viewBox="0 0 160 140">
      <GingerbreadHouseArt />
    </svg>
  ),

  // 23 — biscuits et verre de lait pour le Père Noël (table, premier plan)
  23: () => (
    <g>
      <ellipse cx="862" cy="568" rx="24" ry="5" fill="#f4f8ff" stroke="#c0161f" strokeWidth="1.5" />
      {[852, 862, 872].map((cx, k) => (
        <g key={cx}>
          <ellipse cx={cx} cy={564 - (k === 1 ? 3 : 0)} rx="8" ry="3.5" fill="#c98a4a" />
          <circle cx={cx - 2} cy={563 - (k === 1 ? 3 : 0)} r="1" fill="#5a2e14" />
          <circle cx={cx + 3} cy={565 - (k === 1 ? 3 : 0)} r="1" fill="#5a2e14" />
        </g>
      ))}
      <path d="M892 546 h12 l-1.5 24 h-9z" fill="#fbfbfb" stroke="#d6e2ee" strokeWidth="1" />
      <path d="M893 552 h10" stroke="#e8eef5" strokeWidth="1" />
    </g>
  ),

  // 24 — pile de cadeaux au sol + le Père Noël qui passe la tête par la fenêtre
  24: () => (
    <g>
      {/* cadeaux */}
      <ellipse cx="690" cy="702" rx="48" ry="7" fill="rgba(0,0,0,0.25)" />
      {[
        { x: 652, y: 700, w: 36, h: 30, c: "#2a5f9e", r: "#ffd166" },
        { x: 688, y: 700, w: 40, h: 36, c: "#c0161f", r: "#f4f8ff" },
        { x: 664, y: 670, w: 30, h: 24, c: "#1f6b45", r: "#e0b04a" },
        { x: 698, y: 664, w: 22, h: 20, c: "#e0b04a", r: "#c0161f" },
      ].map((g, k) => (
        <g key={k}>
          <rect x={g.x} y={g.y - g.h} width={g.w} height={g.h} fill={g.c} />
          <rect x={g.x + g.w * 0.78} y={g.y - g.h} width={g.w * 0.22} height={g.h} fill="rgba(0,0,0,0.18)" />
          <rect x={g.x + g.w / 2 - 3} y={g.y - g.h} width="6" height={g.h} fill={g.r} />
          <rect x={g.x} y={g.y - g.h / 2 - 3} width={g.w} height="6" fill={g.r} />
          <path d={`M${g.x + g.w / 2} ${g.y - g.h} q-8 -9 -10 -2 q2 6 10 2z M${g.x + g.w / 2} ${g.y - g.h} q8 -9 10 -2 q-2 6 -10 2z`} fill={g.r} />
        </g>
      ))}
      {/* Père Noël à la fenêtre (vitre du haut, côté droit) */}
      <g clipPath="url(#ki-pane)">
        <g className="kg-santa">
          <circle cx={WIN.x + WIN.w * 0.74} cy={WIN_MID - 22} r="16" fill="#f6d2ae" />
          <path d={`M${WIN.x + WIN.w * 0.74 - 18} ${WIN_MID - 30} q18 -30 40 -10 l-6 4z`} fill="#c0161f" />
          <circle cx={WIN.x + WIN.w * 0.74 + 22} cy={WIN_MID - 40} r="5" fill="#f4f8ff" />
          <rect x={WIN.x + WIN.w * 0.74 - 19} y={WIN_MID - 34} width="38" height="7" rx="3.5" fill="#f4f8ff" />
          <path d={`M${WIN.x + WIN.w * 0.74 - 16} ${WIN_MID - 18} q16 26 32 0 q-8 6 -16 5 q-8 1 -16 -5z`} fill="#f4f8ff" />
          <circle cx={WIN.x + WIN.w * 0.74 - 5} cy={WIN_MID - 24} r="1.8" fill="#3a2010" />
          <circle cx={WIN.x + WIN.w * 0.74 + 5} cy={WIN_MID - 24} r="1.8" fill="#3a2010" />
          <ellipse cx={WIN.x + WIN.w * 0.74} cy={WIN_MID - 19} rx="3" ry="2.4" fill="#e89a8a" />
        </g>
      </g>
      {/* et son traîneau qui l'attend dans le ciel */}
      <g clipPath="url(#ki-pane)">
        <svg x={WIN.x + 20} y={WIN.y + 22} width="50" height="20" viewBox="0 0 200 80">
          <SleighShape />
        </svg>
      </g>
    </g>
  ),
};

// Sapin de la cuisine (case 1), décoré par la case 2
const KITCHEN_TREE = { cx: 1400, base: 650, scale: 1.5 };

// Le sapin de la cuisine est le même que celui du salon (IndoorTreeArt) : nu (case 1),
// puis décoré (case 2), puis coiffé de son étoile (case 3).
type TreeAt = { cx: number; base: number; scale: number };
const treeAt = ({ cx, base, scale }: TreeAt) => `translate(${cx} ${base}) scale(${scale})`;

function BareTree(p: TreeAt) {
  return (
    <g transform={treeAt(p)}>
      <TreeBody />
    </g>
  );
}

function TreeDecorations(p: TreeAt) {
  return (
    <g transform={treeAt(p)}>
      <TreeOrnaments twinkleClass="kg-twinkle" />
    </g>
  );
}

function TreeStar(p: TreeAt) {
  return (
    <g transform={treeAt(p)}>
      <TreeStarShape filter="url(#kg-glow)" className="kg-treestar" />
    </g>
  );
}

// Objets cliquables (gros plan) et leurs zones de toucher [x, y, largeur, hauteur]
// (plusieurs zones quand l'objet est en double : chaussettes, nœuds des chaises)
type Zone = [number, number, number, number];
const INSPECTABLE: Record<number, Zone[]> = {
  4: STOCKINGS.map((s): Zone => [s.x - 20, 300, 42, 68]),
  5: [[298, 454, 56, 66]],
  6: [[914, 168, 66, 88]],
  7: [[484, 324, 40, 54]],
  8: [[916, 292, 48, 50]],
  9: [[728, 382, 304, 56]],
  10: [[846, 158, 42, 94]],
  11: CHAIRS.map((cx): Zone => [cx - 26, 460, 52, 46]),
  12: [[WIN.x + WIN.w / 2 - 22, WIN_MID + 2, 44, 50]],
  13: [[WIN.x + 2, 110, 176, 82]],
  14: [[786, 632, 140, 78]],
  15: [[270, 380, 40, 56]],
  16: [[470, 536, 40, 38]],
  17: [[1088, 600, 195, 82]],
  18: [[755, 340, 240, 36]],
  // cadre de la fenêtre seulement (pas la vitre : les clochettes et la lanterne restent cliquables)
  20: [[774, 178, 48, 72]],
  21: [[-12, 398, 140, 122]],
  19: [
    [130, 186, 18, 244],
    [322, 186, 18, 244],
    [148, 186, 174, 18],
  ],
};

export default function KitchenGifts({ days, onInspect }: { days: number[]; onInspect?: (day: number) => void }) {
  return (
    <g>
      <defs>
        <filter id="kg-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id="kg-warm" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe3a3" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe3a3" stopOpacity="0" />
        </radialGradient>
      </defs>
      {days.map((d) => {
        const zones = onInspect ? INSPECTABLE[d] : undefined;
        return (
          <g
            key={d}
            className={`kg-item ${zones ? "kg-inspect" : ""}`}
            data-day={d}
            onClick={zones ? () => onInspect?.(d) : undefined}
            role={zones ? "button" : undefined}
          >
            {GIFTS[d]?.()}
            {zones?.map(([x, y, w, h], k) => (
              <rect key={k} x={x} y={y} width={w} height={h} fill="transparent" />
            ))}
          </g>
        );
      })}
      <style jsx global>{`
        .kg-item {
          animation: kg-appear 1.4s ease-out;
        }
        @keyframes kg-appear {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        .kg-treestar {
          transform-box: fill-box;
          transform-origin: center;
          animation: kg-starpop 1.4s cubic-bezier(0.3, 1.6, 0.5, 1);
        }
        @keyframes kg-starpop {
          from { transform: scale(0) rotate(-90deg); }
          to { transform: scale(1) rotate(0deg); }
        }
        .kg-flame {
          animation: kg-flicker 0.5s ease-in-out infinite alternate;
        }
        @keyframes kg-flicker {
          from { transform: scale(1, 1); }
          to { transform: scale(0.85, 1.15); }
        }
        .kg-bulb {
          animation: kg-blink 1.6s ease-in-out infinite;
        }
        @keyframes kg-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        .kg-inspect {
          cursor: zoom-in;
          -webkit-tap-highlight-color: transparent;
        }
        .kg-twinkle {
          animation: kg-twinkle 2s ease-in-out infinite;
        }
        @keyframes kg-twinkle {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.55; }
        }
        .kg-glowstar {
          animation: kg-blink 3s ease-in-out infinite;
        }
        .kg-sway {
          animation: kg-sway 3.5s ease-in-out infinite;
        }
        @keyframes kg-sway {
          0%, 100% { transform: rotate(-3deg); }
          50% { transform: rotate(3deg); }
        }
        .kg-bells {
          animation: kg-bells 2.4s ease-in-out infinite;
        }
        @keyframes kg-bells {
          0%, 60%, 100% { transform: rotate(0deg); }
          70% { transform: rotate(12deg); }
          80% { transform: rotate(-10deg); }
          90% { transform: rotate(5deg); }
        }
        .kg-breathe {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          animation: kg-breathe 3s ease-in-out infinite;
        }
        @keyframes kg-breathe {
          0%, 100% { transform: scale(1, 1); }
          50% { transform: scale(1.02, 1.07); }
        }
        .kg-zzz {
          animation: kg-zzz 3s ease-out infinite;
        }
        @keyframes kg-zzz {
          0% { transform: translate(0, 0); opacity: 0; }
          20% { opacity: 0.9; }
          100% { transform: translate(-6px, -18px); opacity: 0; }
        }
        .kg-smoke {
          animation: kg-zzz 1.6s ease-out infinite;
        }
        .kg-santa {
          animation: kg-peek 6s ease-in-out infinite;
        }
        @keyframes kg-peek {
          0%, 15%, 100% { transform: translateY(46px); }
          30%, 80% { transform: translateY(0); }
        }
      `}</style>
    </g>
  );
}
