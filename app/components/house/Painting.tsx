"use client";

import { useMemo } from "react";
import { rng } from "@/lib/rng";
import SleighShape from "../village/SleighShape";
import { Screw } from "./screw";

// Peinture « La nuit du traîneau », dessinée dans un repère 400×260.
// La même œuvre sert dans le cadre du salon et en gros plan.
export function PaintingArt() {
  const stars = useMemo(() => {
    const r = rng(2026);
    return Array.from({ length: 46 }, () => ({ x: r() * 400, y: r() * 130, r: r() * 1.1 + 0.4, d: r() * 3 }));
  }, []);
  return (
    <g>
      <defs>
        <linearGradient id="pa-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#081028" />
          <stop offset="0.6" stopColor="#1a3266" />
          <stop offset="1" stopColor="#3b5a8f" />
        </linearGradient>
        <radialGradient id="pa-moon" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.45" stopColor="#fff8e1" />
          <stop offset="0.55" stopColor="#fff8e1" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff8e1" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pa-vignette" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </radialGradient>
        <pattern id="pa-canvas" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 0.5 H4 M0.5 0 V4" stroke="#fff" strokeWidth="0.4" opacity="0.07" />
        </pattern>
      </defs>

      <rect width="400" height="260" fill="url(#pa-sky)" />
      {stars.map((s, k) => (
        <circle key={k} cx={s.x} cy={s.y} r={s.r} fill="#fff" className="pa-star" style={{ animationDelay: `${s.d}s` }} />
      ))}
      <circle cx="300" cy="72" r="58" fill="url(#pa-moon)" />
      <circle cx="300" cy="72" r="24" fill="#fff8e1" />
      <circle cx="292" cy="66" r="4" fill="#f0e6c4" />
      <circle cx="308" cy="80" r="3" fill="#f0e6c4" />

      {/* traîneau devant la lune */}
      <svg x="186" y="62" width="120" height="48" viewBox="0 0 200 80">
        <SleighShape />
      </svg>

      {/* collines */}
      <path d="M0 175 Q 80 140 170 165 T 330 155 T 400 162 V260 H0Z" fill="#1b2b55" />
      {/* village au loin */}
      {[
        [40, 168, 22, 16],
        [68, 164, 18, 20],
        [92, 170, 24, 14],
        [120, 166, 16, 18],
      ].map(([hx, hy, w, h], k) => (
        <g key={k}>
          <rect x={hx} y={hy - h} width={w} height={h} fill="#2a1f2e" />
          <polygon points={`${hx - 2},${hy - h} ${hx + w / 2},${hy - h - w * 0.55} ${hx + w + 2},${hy - h}`} fill="#eef4ff" />
          <rect x={hx + w * 0.3} y={hy - h * 0.65} width={w * 0.3} height={h * 0.3} fill="#ffcf6e" />
        </g>
      ))}
      {/* clocher */}
      <rect x="146" y="140" width="12" height="30" fill="#2a1f2e" />
      <polygon points="143,140 152,118 161,140" fill="#eef4ff" />
      <rect x="149" y="148" width="6" height="7" fill="#ffcf6e" />

      {/* neige au premier plan */}
      <path d="M0 200 Q 120 178 230 198 T 400 192 V260 H0Z" fill="#dfe9ff" />
      <path d="M0 228 Q 150 210 280 230 T 400 222 V260 H0Z" fill="#f4f8ff" />
      {/* sapins */}
      {[
        [250, 205, 1],
        [272, 210, 0.8],
        [356, 200, 1.2],
        [380, 212, 0.9],
        [20, 222, 1],
      ].map(([tx, ty, s], k) => (
        <g key={k} transform={`translate(${tx} ${ty}) scale(${s})`}>
          <rect x="-2" y="-4" width="4" height="8" fill="#4a2e1a" />
          <polygon points="0,-46 -16,-4 16,-4" fill="#14583a" />
          <polygon points="0,-46 -9,-24 9,-24" fill="#eef4ff" opacity="0.85" />
        </g>
      ))}

      {/* texture de toile + vignettage */}
      <rect width="400" height="260" fill="url(#pa-canvas)" />
      <rect width="400" height="260" fill="url(#pa-vignette)" />
    </g>
  );
}

// Cadre doré mouluré (x, y = coin haut-gauche ; b = largeur de la moulure)
// `image` : toile peinte (image) à la place du dessin « La nuit du traîneau »
export function GoldFrame({ x, y, w, h, b, image }: { x: number; y: number; w: number; h: number; b: number; image?: string }) {
  const c = b * 0.55; // taille des ornements d'angle
  return (
    <g>
      <defs>
        <linearGradient id="gf-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7d98a" />
          <stop offset="0.35" stopColor="#c9952f" />
          <stop offset="0.6" stopColor="#ffe9a8" />
          <stop offset="1" stopColor="#9a6c1c" />
        </linearGradient>
      </defs>
      <rect x={x + b * 0.35} y={y + b * 0.5} width={w} height={h} rx={3} fill="rgba(0,0,0,0.35)" />
      <rect x={x} y={y} width={w} height={h} rx={3} fill="url(#gf-gold)" />
      {/* biseaux */}
      <rect x={x + b * 0.18} y={y + b * 0.18} width={w - b * 0.36} height={h - b * 0.36} fill="none" stroke="#fff3c8" strokeWidth={b * 0.08} opacity="0.7" />
      <rect x={x + b * 0.55} y={y + b * 0.55} width={w - b * 1.1} height={h - b * 1.1} fill="none" stroke="#7a5210" strokeWidth={b * 0.1} opacity="0.6" />
      {/* petits ronds d'angle à tête carrée, comme ceux du tableau du chalet (ici purement décoratifs) */}
      {[
        [x + b / 2, y + b / 2],
        [x + w - b / 2, y + b / 2],
        [x + b / 2, y + h - b / 2],
        [x + w - b / 2, y + h - b / 2],
      ].map(([ox, oy], k) => (
        <Screw key={k} cx={ox} cy={oy} r={c * 0.4} />
      ))}
      {/* filet sombre puis la toile */}
      <rect x={x + b - 2} y={y + b - 2} width={w - 2 * b + 4} height={h - 2 * b + 4} fill="#2a1a08" />
      {image ? (
        <image href={image} x={x + b} y={y + b} width={w - 2 * b} height={h - 2 * b} preserveAspectRatio="xMidYMid slice" />
      ) : (
        <svg x={x + b} y={y + b} width={w - 2 * b} height={h - 2 * b} viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
          <PaintingArt />
        </svg>
      )}
    </g>
  );
}
