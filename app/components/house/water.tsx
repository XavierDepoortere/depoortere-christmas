"use client";

import { useEffect, useState } from "react";
import { playEffect, useAmbience } from "@/lib/sound";
import { useTween } from "./anim";

// Eau courante, partagée par le lavabo (Vanity.tsx) et la baignoire (Bathtub.tsx) :
// - useTaps : deux robinets chaud / froid qu'on ouvre et ferme d'un toucher (quart de tour animé), le
//   bruit de l'eau tant que l'un d'eux est ouvert, la vapeur quand le chaud coule SEUL depuis 5 s ;
// - WaterStream : filet d'eau d'un point à un autre (écran), ronds là où il tombe ;
// - WaterSpray : jet d'une pomme de douche, en cône de gouttes ;
// - SteamPlume : volutes de vapeur (dessin de face, à poser en « sprite ») ;
// - WATER_CSS (dans un <style>) et WATER_DEFS (dans les <defs> de la pièce).

export const WATER_DEFS = (
  <filter id="wa-steam-blur" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation="4" />
  </filter>
);

export const WATER_CSS = `
.wa-flow { animation: wa-flow 0.35s linear infinite; }
@keyframes wa-flow { to { stroke-dashoffset: -32; } }
.wa-ripple { transform-box: fill-box; transform-origin: center; animation: wa-ripple 0.8s ease-out infinite; }
.wa-ripple.is-late { animation-delay: 0.4s; }
@keyframes wa-ripple { from { transform: scale(0.4); opacity: 0.9; } to { transform: scale(1.3); opacity: 0; } }
.wa-steam { transform-box: fill-box; transform-origin: center bottom; animation: wa-steam 3.2s ease-out infinite; opacity: 0; }
@keyframes wa-steam {
  0% { transform: translate(0, 0) scale(0.5); opacity: 0; }
  25% { opacity: 0.55; }
  100% { transform: translate(var(--drift), -110px) scale(1.5); opacity: 0; }
}
`;

export type Tap = "hot" | "cold";

export function useTaps() {
  const [open, setOpen] = useState({ hot: false, cold: false });
  // quart de tour en 0,35 s
  const hotK = useTween(open.hot ? 1 : 0, 350);
  const coldK = useTween(open.cold ? 1 : 0, 350);
  // eau vraiment chaude seulement si le rouge coule SEUL (mélangée au froid : pas de vapeur)
  const hotOnly = open.hot && !open.cold;
  // l'eau met du temps à chauffer : la vapeur monte au bout de 5 s
  const [hot5s, setHot5s] = useState(false);
  useEffect(() => {
    if (!hotOnly) return;
    const t = setTimeout(() => setHot5s(true), 5000);
    return () => {
      clearTimeout(t);
      setHot5s(false);
    };
  }, [hotOnly]);
  const steamK = useTween(hotOnly && hot5s ? 1 : 0, 1200);
  // ruissellement + bulles (lib/sound.ts) tant qu'un robinet est ouvert
  const running = open.hot || open.cold;
  useAmbience("eau", running);
  const toggle = (which: Tap) => {
    playEffect("robinet");
    setOpen((o) => ({ ...o, [which]: !o[which] }));
  };
  // débit : chaque robinet ouvert en donne la moitié
  return { open, toggle, hotK, coldK, hotOnly, steamK, running, flow: (hotK + coldK) / 2 };
}

type ScreenPt = { x: number; y: number; s: number } | null;

// Filet d'eau du bec jusqu'en bas : d'autant plus épais que le débit est fort (0 → 1), stries qui
// descendent, ronds qui s'élargissent là où il tombe (ripples : false s'il tombe hors de vue).
export function WaterStream({ from, to, flow, ripples = true }: { from: ScreenPt; to: ScreenPt; flow: number; ripples?: boolean }) {
  if (!from || !to || flow < 0.02) return null;
  const w = (3 + 6 * flow) * from.s;
  const d = `M${from.x} ${from.y} L${to.x} ${to.y}`;
  const rx = (12 + 16 * flow) * to.s;
  return (
    <g opacity={Math.min(1, flow * 3)}>
      {ripples && <ellipse cx={to.x} cy={to.y} rx={rx * 1.2} ry={rx * 0.32} fill="#bfe3ea" opacity={0.45} />}
      <path d={d} stroke="#cfe9f0" strokeWidth={w} strokeLinecap="round" opacity={0.85} />
      <path d={d} className="wa-flow" stroke="#fff" strokeWidth={w * 0.4} strokeDasharray="6 10" opacity={0.8} />
      {ripples && <Ripples at={to} rx={rx} />}
    </g>
  );
}

function Ripples({ at, rx }: { at: { x: number; y: number }; rx: number }) {
  return (
    <>
      <ellipse className="wa-ripple" cx={at.x} cy={at.y} rx={rx} ry={rx * 0.28} fill="none" stroke="#fff" strokeWidth={1.2} />
      <ellipse className="wa-ripple is-late" cx={at.x} cy={at.y} rx={rx} ry={rx * 0.28} fill="none" stroke="#fff" strokeWidth={1.2} />
    </>
  );
}

// Jet de douche : des filets de gouttes partis de toute la face de la pomme (from, rayon r à l'écran)
// vers les points d'arrivée (to), ronds au milieu de la zone d'arrivée.
export function WaterSpray({ from, to, flow, r = 0 }: { from: ScreenPt; to: ScreenPt[]; flow: number; r?: number }) {
  if (!from || flow < 0.02) return null;
  const pts = to.filter((p): p is NonNullable<ScreenPt> => !!p);
  if (!pts.length) return null;
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const s = pts[0].s;
  return (
    <g opacity={Math.min(1, flow * 3)}>
      {pts.map((p, i) => (
        <path
          key={i}
          d={`M${from.x + r * Math.cos((i / pts.length) * Math.PI * 2)} ${from.y + r * 0.45 * Math.sin((i / pts.length) * Math.PI * 2)} L${p.x} ${p.y}`}
          className="wa-flow"
          style={{ animationDelay: `${(i * 0.07) % 0.35}s` }}
          stroke={i % 2 ? "#ffffff" : "#d6eef4"}
          strokeWidth={Math.max(0.8, 1.6 * from.s)}
          strokeDasharray="4 9"
          strokeLinecap="round"
          opacity={0.85}
        />
      ))}
      <Ripples at={{ x: cx, y: cy }} rx={(20 + 20 * flow) * s} />
    </g>
  );
}

// Vapeur : volutes floues qui montent (à poser en sprite, origine en bas au milieu ; k : 0 → 1)
export function SteamPlume({ k, width = 1 }: { k: number; width?: number }) {
  return (
    <g opacity={k} filter="url(#wa-steam-blur)">
      {[
        [-30, 0, 18],
        [0, 1.1, -12],
        [26, 2.1, 14],
        [-10, 1.6, 22],
      ].map(([x, delay, drift], i) => (
        <path
          key={i}
          className="wa-steam"
          style={{ animationDelay: `${delay}s`, ["--drift" as string]: `${drift}px` }}
          d={`M${x * width} 0 C${x * width - 12} -14 ${x * width + 12} -28 ${x * width} -42 C${x * width - 12} -56 ${x * width + 10} -70 ${x * width} -84`}
          stroke="#fff"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      ))}
    </g>
  );
}
