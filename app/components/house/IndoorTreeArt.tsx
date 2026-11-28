"use client";

import { useId } from "react";

// Sapin d'intérieur partagé par le salon (HouseInterior) et la cuisine (KitchenGifts, cases 1 à 3).
// Repère local : (0, 0) = bas du pot, y vers le haut négatif, hauteur ≈ 320 unités.
// L'appelant place et met à l'échelle : translate(cx base) scale(s).

const TIERS = [
  { bottom: -48, half: 84, top: -143 },
  { bottom: -113, half: 68, top: -203 },
  { bottom: -173, half: 52, top: -253 },
  { bottom: -223, half: 34, top: -292 },
];

// étage : bords légèrement creusés et bas festonné (pointes des branches qui retombent)
function tierPath({ bottom, half, top }: (typeof TIERS)[number]) {
  const n = Math.max(4, Math.round((half * 2) / 17));
  const w = (half * 2) / n;
  const midY = top + (bottom - top) * 0.6;
  let d = `M0 ${top} Q ${-half * 0.42} ${midY} ${-half} ${bottom}`;
  for (let i = 0; i < n; i++) d += ` q ${w / 2} ${7} ${w} 0`;
  return `${d} Q ${half * 0.42} ${midY} 0 ${top}Z`;
}

// petites aiguilles plus claires sur chaque étage (positions fixes)
function needles({ bottom, half, top }: (typeof TIERS)[number]) {
  const out: string[] = [];
  const rows = [0.45, 0.75];
  for (const f of rows) {
    const y = top + (bottom - top) * f;
    const hw = half * f * 0.8;
    const count = Math.max(2, Math.round(hw / 14));
    for (let i = 0; i <= count; i++) {
      const x = -hw + (2 * hw * i) / count + (f > 0.5 ? 6 : 0);
      const s = x < 0 ? -1 : 1;
      out.push(`M${x.toFixed(1)} ${y.toFixed(1)} l${s * 4} 7`);
    }
  }
  return out.join(" ");
}

// guirlandes lumineuses : arcs (début, point de contrôle, fin) et nombre d'ampoules
const SWAGS = [
  { a: [-50, -80], c: [0, -48], b: [48, -88], n: 8 },
  { a: [-40, -144], c: [0, -116], b: [38, -150], n: 6 },
  { a: [-27, -204], c: [0, -184], b: [25, -209], n: 5 },
] as const;
const BULB_COLORS = ["#ffd166", "#ff5a5f", "#6fd3ff", "#fff4d6", "#8ee07a"];
const BULBS = SWAGS.flatMap((s, si) =>
  Array.from({ length: s.n }, (_, i) => {
    const t = 0.06 + (0.88 * i) / (s.n - 1);
    const u = 1 - t;
    return {
      x: u * u * s.a[0] + 2 * u * t * s.c[0] + t * t * s.b[0],
      y: u * u * s.a[1] + 2 * u * t * s.c[1] + t * t * s.b[1],
      col: BULB_COLORS[(i + si * 2) % BULB_COLORS.length],
    };
  }),
);

// boules : x, y, rayon, couleur
const BALLS = [
  [-60, -57, 7, "#c0161f"],
  [-22, -60, 7.5, "#e0b04a"],
  [20, -57, 6.5, "#2a6fc0"],
  [58, -60, 7, "#e8eef8"],
  [-34, -100, 6, "#2a6fc0"],
  [4, -97, 6, "#c0161f"],
  [30, -106, 5.5, "#e0b04a"],
  [-48, -121, 6.5, "#e0b04a"],
  [44, -125, 6, "#c0161f"],
  [6, -131, 5.5, "#e8eef8"],
  [-18, -161, 5.5, "#c0161f"],
  [20, -166, 5, "#2a6fc0"],
  [-34, -181, 5.5, "#2a6fc0"],
  [30, -183, 5.5, "#e0b04a"],
  [2, -176, 4.8, "#e8eef8"],
  [-10, -226, 4.5, "#e0b04a"],
  [12, -233, 4.5, "#c0161f"],
  [-12, -248, 4.2, "#2a6fc0"],
  [10, -262, 4, "#e8eef8"],
] as const;

const CANES = [
  [-44, -94],
  [36, -146],
  [-20, -196],
] as const;

// étoile à 5 branches centrée sur la pointe du sapin
const STAR_CY = -300;
const starPoints = (R: number, r: number) =>
  Array.from({ length: 10 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 ? r : R;
    return `${(Math.cos(a) * rad).toFixed(2)},${(STAR_CY + Math.sin(a) * rad).toFixed(2)}`;
  }).join(" ");
const STAR_OUTER = starPoints(21, 9);
const STAR_INNER = starPoints(11, 4.6);

// Corps : ombre au sol, tronc, cache-pot, étages de branches
export function TreeBody() {
  const u = useId().replace(/:/g, "");
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-n`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2b8a57" />
          <stop offset="0.48" stopColor="#1c7346" />
          <stop offset="0.5" stopColor="#145c37" />
          <stop offset="1" stopColor="#0e4a2b" />
        </linearGradient>
        <linearGradient id={`${u}-pot`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d6303a" />
          <stop offset="0.55" stopColor="#a8131c" />
          <stop offset="1" stopColor="#6e0a10" />
        </linearGradient>
      </defs>
      <ellipse cx="0" cy="5" rx="46" ry="6" fill="rgba(0,0,0,0.25)" />
      <rect x="-8" y="-62" width="16" height="32" fill="#5a3418" />
      {/* cache-pot rouge, bande dorée et petit houx */}
      <path d="M-31 -36 h62 l-7 40 h-48z" fill={`url(#${u}-pot)`} />
      <path d="M-22 -30 l3 30" stroke="rgba(255,255,255,0.22)" strokeWidth="3" strokeLinecap="round" />
      <rect x="-34" y="-41" width="68" height="9" rx="3" fill="#e0b04a" />
      <rect x="-34" y="-34" width="68" height="2" fill="#a87a24" />
      <path d="M-6 -18 q-8 -6 -14 1 q8 4 14 -1z M6 -18 q8 -6 14 1 q-8 4 -14 -1z" fill="#1f6b45" />
      <circle cx="-2" cy="-19" r="2.6" fill="#f4d58a" />
      <circle cx="2.5" cy="-17" r="2.6" fill="#f4d58a" />

      {TIERS.map((t, k) => (
        <g key={k}>
          {/* ombre de l'étage sur celui du dessous */}
          {k > 0 && <ellipse cx="0" cy={t.bottom + 6} rx={t.half * 0.85} ry="7" fill="rgba(0,0,0,0.2)" />}
          <path d={tierPath(t)} fill={`url(#${u}-n)`} />
          <path d={needles(t)} stroke="#3fa06a" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
        </g>
      ))}
    </g>
  );
}

// Décorations : guirlandes lumineuses, boules, sucres d'orge.
// lit = false : ampoules éteintes (salon dans le noir).
export function TreeOrnaments({ lit = true, twinkleClass }: { lit?: boolean; twinkleClass?: string }) {
  const u = useId().replace(/:/g, "");
  return (
    <g>
      <defs>
        <radialGradient id={`${u}-shine`} cx="0.34" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </radialGradient>
      </defs>
      {/* fils des guirlandes */}
      {SWAGS.map((s, k) => (
        <path
          key={k}
          d={`M${s.a[0]} ${s.a[1]} Q ${s.c[0]} ${s.c[1]} ${s.b[0]} ${s.b[1]}`}
          stroke="#0b3320"
          strokeWidth="1.2"
          fill="none"
          opacity="0.8"
        />
      ))}
      {/* boules : attache dorée, reflet et ombre */}
      {BALLS.map(([x, y, r, col], k) => (
        <g key={k}>
          <path d={`M${x} ${y - r - 1} v-4`} stroke="#0b3320" strokeWidth="0.8" />
          <circle cx={x} cy={y} r={r} fill={col} />
          <circle cx={x} cy={y} r={r} fill={`url(#${u}-shine)`} />
          <rect x={x - 1.8} y={y - r - 2.4} width="3.6" height="3" rx="0.8" fill="#c99532" />
        </g>
      ))}
      {/* sucres d'orge */}
      {CANES.map(([x, y], k) => {
        const d = `M${x} ${y + 13} V${y + 2} q0 -5 4.5 -5 q4.5 0 4.5 5`;
        return (
          <g key={k} strokeLinecap="round" fill="none">
            <path d={d} stroke="#fff" strokeWidth="3.2" />
            <path d={d} stroke="#d01c2a" strokeWidth="3.2" strokeDasharray="2.6 2.6" />
          </g>
        );
      })}
      {/* ampoules */}
      {BULBS.map((b, k) => (
        <g key={k}>
          <rect x={b.x - 1.1} y={b.y - 1.6} width="2.2" height="2" fill="#2e3a2e" />
          <ellipse
            cx={b.x}
            cy={b.y + 2.6}
            rx="2.3"
            ry="3.2"
            fill={lit ? b.col : "#5d6660"}
            opacity={lit ? 1 : 0.75}
            className={lit ? twinkleClass : undefined}
            style={lit && twinkleClass ? { animationDelay: `${(k % 7) * 0.35}s` } : undefined}
          />
        </g>
      ))}
    </g>
  );
}

// Étoile dorée de la pointe (lit = false : éteinte)
export function TreeStar({ lit = true, filter, className }: { lit?: boolean; filter?: string; className?: string }) {
  return (
    <g className={className} filter={filter}>
      <polygon points={STAR_OUTER} fill={lit ? "#ffd166" : "#8a7340"} stroke={lit ? "#c99532" : "#6b5a30"} strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points={STAR_INNER} fill={lit ? "#fff2c4" : "#9c8a5a"} />
    </g>
  );
}

// Halo des lumières (dessiné par-dessus l'obscurité du salon)
export function TreeGlow({ filter, twinkleClass }: { filter: string; twinkleClass?: string }) {
  return (
    <g filter={filter}>
      {BULBS.map((b, k) => (
        <ellipse
          key={k}
          cx={b.x}
          cy={b.y + 2.6}
          rx="2.3"
          ry="3.2"
          fill={b.col}
          className={twinkleClass}
          style={twinkleClass ? { animationDelay: `${(k % 7) * 0.35}s` } : undefined}
        />
      ))}
      <TreeStar />
    </g>
  );
}
