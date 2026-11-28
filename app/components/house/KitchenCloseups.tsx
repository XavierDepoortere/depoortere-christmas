import { useEffect, useId, useRef, useState } from "react";
import { rng } from "@/lib/rng";
import SnowGlobe from "../snowglobe/SnowGlobe";

// Objets cliquables de la cuisine : même dessin en petit dans la pièce et en gros plan
// (comme le tableau du salon).

// Liste des idées cadeaux punaisée sur la hotte : pas une case du calendrier, d'où le « jour » 0
export const GIFT_LIST = 0;
export type GiftIdeaRow = { id: string; name: string; giftIdea1: string | null; giftIdea2: string | null; giftIdea3: string | null };
// les prénoms sont enregistrés en minuscules : majuscule à l'affichage
export const capName = (name: string) => name.charAt(0).toLocaleUpperCase("fr") + name.slice(1);
export const ideasOf = (p: GiftIdeaRow) =>
  [p.giftIdea1, p.giftIdea2, p.giftIdea3].map((s) => s?.trim()).filter((s): s is string => !!s);

export const CLOSEUPS: Record<number, { title: string; subtitle: string }> = {
  [GIFT_LIST]: { title: "Idées cadeaux", subtitle: "la liste de courses du Père Noël" },
  4: { title: "Chaussettes de Noël", subtitle: "Case du 4 décembre" },
  5: { title: "Bonhomme de neige en peluche", subtitle: "Case du 5 décembre" },
  6: { title: "Saint Nicolas en pain d'épices", subtitle: "Case du 6 décembre · fête de Saint Nicolas" },
  7: { title: "Manique en forme de renne", subtitle: "Case du 7 décembre" },
  8: { title: "Boule à neige", subtitle: "Case du 8 décembre · secoue-la !" },
  9: { title: "Cartes de vœux", subtitle: "Case du 9 décembre" },
  10: { title: "Casse-noisette", subtitle: "Case du 10 décembre" },
  11: { title: "Nœuds de Noël", subtitle: "Case du 11 décembre · pour les chaises" },
  12: { title: "Clochettes dorées", subtitle: "Case du 12 décembre" },
  13: { title: "Pancarte de la cuisine", subtitle: "Case du 13 décembre" },
  14: { title: "Chiot qui fait la sieste", subtitle: "Case du 14 décembre · chut, il dort !" },
  15: { title: "Lanterne de Sainte-Lucie", subtitle: "Case du 15 décembre · une lumière dans la nuit d'hiver" },
  16: { title: "Torchon de Noël", subtitle: "Case du 16 décembre" },
  17: { title: "Petit train de Noël", subtitle: "Case du 17 décembre · tchou tchou !" },
  18: { title: "Guirlande de canneberges", subtitle: "Case du 18 décembre" },
  19: { title: "Guirlande lumineuse", subtitle: "Case du 19 décembre" },
  20: { title: "Pot de sucres d'orge", subtitle: "Case du 20 décembre" },
  21: { title: "Maison en pain d'épices", subtitle: "Case du 21 décembre" },
};

// Poils de peluche autour d'un cercle (silhouette duveteuse)
function fur(cx: number, cy: number, r: number, n: number, seed: number) {
  const rand = rng(seed);
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2 + rand() * 0.05;
    const r1 = r - 3 - rand() * 2;
    const r2 = r + 0.3 + rand() * 2.2;
    const tilt = (rand() - 0.5) * 0.25;
    return {
      x1: cx + Math.cos(a) * r1,
      y1: cy + Math.sin(a) * r1,
      x2: cx + Math.cos(a + tilt) * r2,
      y2: cy + Math.sin(a + tilt) * r2,
      c: rand() < 0.5 ? "#ffffff" : "#e3eaf2",
    };
  });
}

// --------------------------------------------------------------------------- peluche
export function PlushSnowmanArt() {
  const bodyFur = fur(110, 196, 64, 150, 5);
  const headFur = fur(110, 98, 43, 110, 9);
  const armFur = [...fur(46, 172, 16, 40, 11), ...fur(174, 172, 16, 40, 13)];
  return (
    <svg viewBox="0 0 220 280" aria-hidden>
      <defs>
        <radialGradient id="ps-plush" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#f2f6fb" />
          <stop offset="0.85" stopColor="#d9e3ee" />
          <stop offset="1" stopColor="#c3d0de" />
        </radialGradient>
        <pattern id="ps-fuzz" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M1 1 l1.5 1 M3.5 3 l1 1.5" stroke="#dfe7f0" strokeWidth="0.7" />
        </pattern>
        <pattern id="ps-felt" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="#262626" />
          <circle cx="1" cy="1" r="0.5" fill="#3a3a3a" />
          <circle cx="3" cy="3" r="0.4" fill="#1a1a1a" />
        </pattern>
        <pattern id="ps-knit" width="8" height="10" patternUnits="userSpaceOnUse">
          <rect width="8" height="10" fill="#c0161f" />
          <path d="M0 0 l2 5 l2 -5 M4 0 l2 5 l2 -5 M0 5 l2 5 l2 -5 M4 5 l2 5 l2 -5" stroke="#9e0f18" strokeWidth="1.2" fill="none" />
        </pattern>
        <linearGradient id="ps-carrot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff9a3a" />
          <stop offset="1" stopColor="#d86a14" />
        </linearGradient>
        <radialGradient id="ps-eye" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#4a4a4a" />
          <stop offset="1" stopColor="#0a0a0a" />
        </radialGradient>
      </defs>

      <ellipse cx="110" cy="264" rx="76" ry="11" fill="rgba(0,0,0,0.22)" />

      {/* bras + moufles tricotées */}
      <g>
        <ellipse cx="46" cy="172" rx="17" ry="14" fill="url(#ps-plush)" />
        <ellipse cx="174" cy="172" rx="17" ry="14" fill="url(#ps-plush)" />
        {armFur.map((h, k) => (
          <line key={k} x1={h.x1} y1={h.y1} x2={h.x2} y2={h.y2} stroke={h.c} strokeWidth="1.7" strokeLinecap="round" />
        ))}
        {[
          [30, 186],
          [190, 186],
        ].map(([mx, my], k) => (
          <g key={k}>
            <ellipse cx={mx} cy={my} rx="12" ry="11" fill="url(#ps-knit)" />
            <rect x={mx - 11} y={my - 15} width="22" height="7" rx="3" fill="#f4f8ff" />
            <ellipse cx={mx + (k ? -9 : 9)} cy={my - 2} rx="4" ry="5" fill="url(#ps-knit)" />
          </g>
        ))}
      </g>

      {/* corps */}
      <circle cx="110" cy="196" r="64" fill="url(#ps-plush)" />
      <circle cx="110" cy="196" r="64" fill="url(#ps-fuzz)" />
      {bodyFur.map((h, k) => (
        <line key={k} x1={h.x1} y1={h.y1} x2={h.x2} y2={h.y2} stroke={h.c} strokeWidth="1.8" strokeLinecap="round" />
      ))}
      <ellipse cx="110" cy="240" rx="52" ry="16" fill="#b9c7d6" opacity="0.35" />
      <path d="M110 134 Q 104 196 110 258" stroke="#c4d1df" strokeWidth="1.2" strokeDasharray="3 3" fill="none" />
      {/* boutons en feutrine cousus */}
      {[172, 200, 228].map((by) => (
        <g key={by}>
          <circle cx="110" cy={by} r="8.5" fill="#b3121f" />
          <circle cx="110" cy={by} r="8.5" fill="none" stroke="#7e0c14" strokeWidth="1" strokeDasharray="1.5 1.5" />
          <path d={`M106 ${by - 4} l8 8 M114 ${by - 4} l-8 8`} stroke="#fff7ea" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
      {/* étiquette cousue */}
      <g transform="rotate(14 178 236)">
        <rect x="162" y="226" width="34" height="20" rx="2" fill="#f7f1e6" />
        <rect x="164" y="228" width="30" height="16" rx="1.5" fill="none" stroke="#d8c8a8" strokeDasharray="2 1.5" />
        <text x="179" y="238" textAnchor="middle" fontSize="6" fill="#8a6440">
          fait main
        </text>
        <path d="M179 241 l-2 -2 a1.2 1.2 0 0 1 2 -1.3 a1.2 1.2 0 0 1 2 1.3z" fill="#c0161f" />
      </g>

      {/* tête */}
      <circle cx="110" cy="98" r="43" fill="url(#ps-plush)" />
      <circle cx="110" cy="98" r="43" fill="url(#ps-fuzz)" />
      {headFur.map((h, k) => (
        <line key={k} x1={h.x1} y1={h.y1} x2={h.x2} y2={h.y2} stroke={h.c} strokeWidth="1.7" strokeLinecap="round" />
      ))}

      {/* écharpe en tricot */}
      <path d="M64 130 q46 22 92 0 l4 18 q-50 24 -100 0z" fill="url(#ps-knit)" />
      <path d="M64 130 q46 22 92 0" stroke="#7e0c14" strokeWidth="1.2" fill="none" />
      <path d="M66 141 q44 20 88 0" stroke="#f4f8ff" strokeWidth="3.5" strokeDasharray="7 5" fill="none" />
      <path d="M136 142 q6 26 12 50 l-20 4 q-4 -26 -6 -50z" fill="url(#ps-knit)" />
      <path d="M131 168 l18 -3" stroke="#f4f8ff" strokeWidth="3.5" />
      {[0, 1, 2, 3, 4].map((k) => (
        <path key={k} d={`M${129 + k * 4.5} ${195 - k * 0.8} q1 6 -1 12`} stroke="#c0161f" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      ))}

      {/* yeux boutons cousus */}
      {[93, 127].map((ex) => (
        <g key={ex}>
          <circle cx={ex} cy="88" r="7.5" fill="url(#ps-eye)" />
          <circle cx={ex - 1.8} cy="87" r="1" fill="#777" />
          <circle cx={ex + 1.8} cy="89" r="1" fill="#777" />
          <ellipse cx={ex - 2.5} cy="84.5" rx="2.2" ry="1.4" fill="#fff" opacity="0.85" />
        </g>
      ))}
      {/* nez carotte en feutrine */}
      <path d="M110 97 L146 103 L110 110 Z" fill="url(#ps-carrot)" />
      <path d="M110 97 L146 103 L110 110" stroke="#b85a10" strokeWidth="1" strokeDasharray="2 1.5" fill="none" />
      <path d="M118 99.5 l1.5 7 M127 101 l1.2 5" stroke="#b85a10" strokeWidth="1" />
      {/* sourire brodé + joues */}
      <path d="M90 116 q20 14 40 0" stroke="#4a3426" strokeWidth="2.2" strokeDasharray="3.5 3" fill="none" strokeLinecap="round" />
      <circle cx="82" cy="106" r="7" fill="#f6b8c6" opacity="0.55" />
      <circle cx="138" cy="106" r="7" fill="#f6b8c6" opacity="0.55" />

      {/* chapeau en feutrine */}
      <ellipse cx="110" cy="60" rx="46" ry="10" fill="url(#ps-felt)" />
      <ellipse cx="110" cy="60" rx="46" ry="10" fill="none" stroke="#444" strokeWidth="1" strokeDasharray="2.5 2" />
      <path d="M82 60 V22 q0 -6 6 -6 h44 q6 0 6 6 V60z" fill="url(#ps-felt)" />
      <ellipse cx="110" cy="17" rx="22" ry="4" fill="#333" />
      <rect x="82" y="44" width="56" height="10" fill="#c0161f" />
      <path d="M82 45.5 h56 M82 52.5 h56" stroke="#fff" strokeWidth="0.8" strokeDasharray="2 1.6" opacity="0.7" />
      {/* brin de houx */}
      <path d="M126 46 q8 -10 16 -6 q-4 4 -2 9 q-8 1 -14 -3z" fill="#1f6b45" />
      <path d="M126 48 q2 -12 12 -16 q0 6 4 8 q-8 6 -16 8z" fill="#2a8a5a" />
      <circle cx="124" cy="48" r="4" fill="#d01c2a" />
      <circle cx="130" cy="52" r="3.6" fill="#d01c2a" />
      <circle cx="123" cy="46.6" r="1.2" fill="#fff" opacity="0.7" />
    </svg>
  );
}

// --------------------------------------------------------------------------- Saint Nicolas
const COOKIE =
  "M100 8 L128 48 Q134 58 126 64 Q138 72 136 92 Q170 120 178 270 Q100 286 22 270 Q30 120 64 92 Q62 72 74 64 Q66 58 72 48Z";

// Trait de glaçage royal en relief : ombre + glaçage + reflet
function Icing({ d, w = 3, fill = "none" }: { d: string; w?: number; fill?: string }) {
  return (
    <g>
      <path d={d} transform="translate(0.8 1.4)" stroke="rgba(70,30,5,0.35)" strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} stroke="#fffdf8" strokeWidth={w} fill={fill} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} transform="translate(-0.4 -0.6)" stroke="#ffffff" strokeWidth={w * 0.35} fill="none" strokeLinecap="round" opacity="0.9" />
    </g>
  );
}

function Pearl({ x, y, r, gold = false }: { x: number; y: number; r: number; gold?: boolean }) {
  return (
    <g>
      <circle cx={x + 0.6} cy={y + 1} r={r} fill="rgba(70,30,5,0.3)" />
      <circle cx={x} cy={y} r={r} fill={gold ? "url(#sn-gold)" : "url(#sn-silver)"} />
      <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.3} fill="#fff" opacity="0.9" />
    </g>
  );
}

export function SaintNicolasArt() {
  const crumbs = rng(21);
  const specks = Array.from({ length: 70 }, () => ({ x: 30 + crumbs() * 140, y: 60 + crumbs() * 205, r: 0.5 + crumbs() * 0.9, dark: crumbs() < 0.6 }));
  return (
    <svg viewBox="0 0 200 300" aria-hidden>
      <defs>
        <linearGradient id="sn-ginger" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#d99550" />
          <stop offset="0.55" stopColor="#bd7a3c" />
          <stop offset="1" stopColor="#9c5d27" />
        </linearGradient>
        <linearGradient id="sn-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e0303c" />
          <stop offset="1" stopColor="#a8101c" />
        </linearGradient>
        <radialGradient id="sn-gold" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff3c0" />
          <stop offset="0.5" stopColor="#e6b445" />
          <stop offset="1" stopColor="#9a6c1c" />
        </radialGradient>
        <radialGradient id="sn-silver" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#cfd6df" />
          <stop offset="1" stopColor="#8d96a3" />
        </radialGradient>
        <linearGradient id="sn-gloss" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="sn-clip">
          <path d={COOKIE} />
        </clipPath>
      </defs>

      <ellipse cx="102" cy="290" rx="72" ry="8" fill="rgba(0,0,0,0.25)" />
      {/* épaisseur du biscuit */}
      <path d={COOKIE} transform="translate(3 6)" fill="#7a4418" />
      <path d={COOKIE} transform="translate(1.5 3)" fill="#8f5222" />
      {/* biscuit */}
      <path d={COOKIE} fill="url(#sn-ginger)" stroke="#8a5024" strokeWidth="1.5" />
      <g clipPath="url(#sn-clip)">
        {specks.map((p, k) => (
          <circle key={k} cx={p.x} cy={p.y} r={p.r} fill={p.dark ? "#8a5024" : "#e8b070"} opacity="0.55" />
        ))}
        <path d="M40 210 l6 4 l4 -3 M150 160 l-5 5 l3 4 M70 250 l5 -3" stroke="#8a5024" strokeWidth="0.8" fill="none" opacity="0.6" />
        {/* bords plus cuits */}
        <path d={COOKIE} fill="none" stroke="#8f5222" strokeWidth="8" opacity="0.35" />
      </g>

      {/* chape glacée rouge */}
      <path d="M62 128 Q100 150 138 128 Q160 170 168 262 Q100 276 32 262 Q40 170 62 128Z" fill="url(#sn-red)" />
      <path d="M62 128 Q100 150 138 128 Q160 170 168 262 Q100 276 32 262 Q40 170 62 128Z" fill="url(#sn-gloss)" opacity="0.5" />
      {/* orfroi doré central */}
      <path d="M92 144 H108 V266 H92Z" fill="#e6b445" />
      <path d="M92 144 H108 V266 H92Z" fill="url(#sn-gloss)" />
      {[156, 176, 196, 216, 236, 254].map((py) => (
        <path key={py} d={`M100 ${py - 6} l5 6 l-5 6 l-5 -6z`} fill="#c0161f" stroke="#fffdf8" strokeWidth="1" />
      ))}
      <Icing d="M62 128 Q100 150 138 128" w={4} />
      <Icing d="M32 262 Q100 276 168 262" w={4} />
      <Icing d="M44 186 l8 -7 l8 7 l8 -7 l8 7 l8 -7 l4 4 M112 186 l4 -4 l8 7 l8 -7 l8 7 l8 -7 l8 7" w={2.6} />
      <Icing d="M92 144 V266 M108 144 V266" w={1.8} />
      {[205, 230].map((py) => (
        <g key={py}>
          <Pearl x={60} y={py} r={3.6} />
          <Pearl x={140} y={py} r={3.6} />
        </g>
      ))}

      {/* mitre glacée rouge, bordure piquée, croix dorée, perles */}
      <path d="M100 16 L122 48 Q100 58 78 48Z" fill="url(#sn-red)" />
      <path d="M100 16 L122 48 Q100 58 78 48Z" fill="url(#sn-gloss)" opacity="0.5" />
      <Icing d="M78 48 Q100 58 122 48" w={4} />
      <Icing d="M100 16 L122 48 M100 16 L78 48" w={2.4} />
      <path d="M100 25 v18 M92 33 h16" stroke="#9a6c1c" strokeWidth="4.5" strokeLinecap="round" transform="translate(0.6 1)" />
      <path d="M100 25 v18 M92 33 h16" stroke="url(#sn-gold)" strokeWidth="3.6" strokeLinecap="round" />
      <Pearl x={100} y={13} r={3.4} gold />

      {/* visage glacé */}
      <circle cx="100" cy="76" r="17" fill="#f3d3ab" />
      <circle cx="100" cy="76" r="17" fill="url(#sn-gloss)" opacity="0.4" />
      <circle cx="93" cy="72" r="2.8" fill="#2a1408" />
      <circle cx="107" cy="72" r="2.8" fill="#2a1408" />
      <circle cx="92.2" cy="71" r="0.9" fill="#fff" />
      <circle cx="106.2" cy="71" r="0.9" fill="#fff" />
      <circle cx="100" cy="78" r="2.4" fill="#e89a8a" />
      <circle cx="88" cy="79" r="3.6" fill="#f08aa0" opacity="0.75" />
      <circle cx="112" cy="79" r="3.6" fill="#f08aa0" opacity="0.75" />

      {/* barbe festonnée en glaçage, moustache */}
      <path
        d="M80 82 q4 10 10 6 q4 10 10 6 q4 10 10 6 q4 10 10 4 q2 20 -14 32 q-6 6 -12 0 q-16 -12 -14 -34z"
        fill="#fffdf8"
        transform="translate(0.8 1.4)"
        opacity="0.35"
      />
      <path d="M80 82 q4 10 10 6 q4 10 10 6 q4 10 10 6 q4 10 10 4 q2 20 -14 32 q-6 6 -12 0 q-16 -12 -14 -34z" fill="#fffdf8" />
      <path d="M88 98 q4 6 0 12 q4 6 0 10 M100 100 q4 8 0 16 q4 6 0 10 M112 98 q4 6 0 12" stroke="#e6ddd0" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <Icing d="M88 85 q6 -4 12 1 q6 -5 12 -1" w={3} />

      {/* crosse dorée en relief */}
      <path d="M157 270 V108 q0 -22 -18 -22 q-14 0 -14 12 q0 10 10 10" stroke="#7a4418" strokeWidth="6" fill="none" strokeLinecap="round" transform="translate(1 1.5)" />
      <path d="M157 270 V108 q0 -22 -18 -22 q-14 0 -14 12 q0 10 10 10" stroke="#e6b445" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M156 268 V108 q0 -20 -17 -20" stroke="#fff3c0" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      {[130, 170, 210, 250].map((py) => (
        <Pearl key={py} x={157} y={py} r={2.6} gold />
      ))}
      {/* main (moufle glacée) qui tient la crosse */}
      <ellipse cx="152" cy="176" rx="8" ry="7" fill="#fffdf8" />
      <path d="M146 176 h12" stroke="#e6ddd0" strokeWidth="1" />
    </svg>
  );
}

// --------------------------------------------------------------------------- manique renne
export function MittArt() {
  return (
    <svg viewBox="0 0 160 240" aria-hidden>
      <defs>
        <linearGradient id="mt-fabric" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a8703f" />
          <stop offset="1" stopColor="#7a4a26" />
        </linearGradient>
        <pattern id="mt-quilt" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0 V16 M0 0 H16" stroke="#e8c79a" strokeWidth="1" strokeDasharray="2.5 2" opacity="0.55" />
        </pattern>
        <radialGradient id="mt-nose" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#ff8a8a" />
          <stop offset="0.5" stopColor="#e0202e" />
          <stop offset="1" stopColor="#8f0f17" />
        </radialGradient>
        <pattern id="mt-check" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#f7f1e6" />
          <rect width="5" height="10" fill="rgba(192,22,31,0.5)" />
          <rect width="10" height="5" fill="rgba(192,22,31,0.5)" />
        </pattern>
      </defs>
      {/* boucle de suspension */}
      <path d="M80 4 q-14 0 -12 18 l4 16 M80 4 q14 0 12 18 l-4 16" stroke="#c0161f" strokeWidth="5" fill="none" strokeLinecap="round" />
      {/* bois en feutrine */}
      {[-1, 1].map((sd) => (
        <g key={sd} transform={`translate(80 0) scale(${sd} 1)`}>
          <path d="M18 54 q4 -22 18 -34 m-10 16 q-12 -8 -14 -20 m20 8 q10 -6 12 -18" stroke="#efe0c0" strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M18 54 q4 -22 18 -34 m-10 16 q-12 -8 -14 -20 m20 8 q10 -6 12 -18" stroke="#c9b48a" strokeWidth="1" strokeDasharray="2 2" fill="none" />
        </g>
      ))}
      {/* corps de la manique + pouce */}
      <path d="M40 200 V82 q0 -38 40 -38 q40 0 40 38 V112 q22 2 22 26 q0 22 -22 24 V200Z" fill="url(#mt-fabric)" />
      <path d="M40 200 V82 q0 -38 40 -38 q40 0 40 38 V112 q22 2 22 26 q0 22 -22 24 V200Z" fill="url(#mt-quilt)" />
      <path d="M46 196 V84 q0 -34 34 -34 q34 0 34 34 V116 q20 3 20 22 q0 18 -20 20 V196" stroke="#e8c79a" strokeWidth="1.2" strokeDasharray="3 2.5" fill="none" />
      {/* oreilles */}
      <path d="M40 92 q-18 -6 -22 -22 q18 2 26 14z M120 92 q18 -6 22 -22 q-18 2 -26 14z" fill="#8a5630" />
      <path d="M38 88 q-10 -4 -14 -12 q10 2 16 8z M122 88 q10 -4 14 -12 q-10 2 -16 8z" fill="#f2b8a8" />
      {/* museau, yeux boutons, nez pompon */}
      <ellipse cx="80" cy="150" rx="28" ry="22" fill="#d9a878" />
      <ellipse cx="80" cy="150" rx="28" ry="22" fill="none" stroke="#b07a48" strokeWidth="1" strokeDasharray="2.5 2" />
      {[64, 96].map((ex) => (
        <g key={ex}>
          <circle cx={ex} cy="112" r="6.5" fill="#1a1a1a" />
          <circle cx={ex - 2} cy="110" r="2" fill="#fff" />
        </g>
      ))}
      <circle cx="80" cy="140" r="11" fill="url(#mt-nose)" />
      <circle cx="76" cy="136" r="3" fill="#fff" opacity="0.7" />
      <path d="M70 160 q10 8 20 0" stroke="#5a3418" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="56" cy="134" r="5" fill="#f2a0a0" opacity="0.6" />
      <circle cx="104" cy="134" r="5" fill="#f2a0a0" opacity="0.6" />
      {/* brin de houx */}
      <path d="M100 66 q10 -8 18 -2 q-6 2 -4 8 q-8 2 -14 -6z" fill="#1f6b45" />
      <circle cx="100" cy="68" r="3.4" fill="#d01c2a" />
      <circle cx="105" cy="71" r="3" fill="#d01c2a" />
      {/* poignet en vichy */}
      <rect x="36" y="196" width="88" height="30" rx="6" fill="url(#mt-check)" />
      <rect x="36" y="196" width="88" height="30" rx="6" fill="none" stroke="#c0161f" strokeWidth="1.5" />
      <path d="M40 200 h80 M40 222 h80" stroke="#c0161f" strokeWidth="1" strokeDasharray="3 2" opacity="0.7" />
    </svg>
  );
}

// --------------------------------------------------------------------------- cartes de vœux
const CARDS = [
  { bg: "#c0161f", ink: "#fff6d8", text: "Joyeux Noël", motif: "star" },
  { bg: "#1f6b45", ink: "#fff6d8", text: "Meilleurs vœux", motif: "tree" },
  { bg: "#f7f3ea", ink: "#2a5f9e", text: "Douce nuit", motif: "flake" },
  { bg: "#1d3266", ink: "#ffd166", text: "Bonne année 2027", motif: "bauble" },
  { bg: "#f4e6c8", ink: "#8f1d27", text: "Paix et joie", motif: "candle" },
];

function CardMotif({ motif, ink }: { motif: string; ink: string }) {
  if (motif === "star") return <polygon points="0,-20 6,-6 21,-6 9,3 13,18 0,9 -13,18 -9,3 -21,-6 -6,-6" fill="#ffd166" stroke="#e0b04a" />;
  if (motif === "tree")
    return (
      <g>
        <polygon points="0,-22 -16,6 16,6" fill="#f4f8ff" />
        <polygon points="0,-12 -12,12 12,12" fill="#f4f8ff" />
        <path d="M-10 0 q10 6 20 -2 M-8 8 q8 5 16 -1" stroke="#c0161f" strokeWidth="1.6" fill="none" />
        <polygon points="0,-28 2,-23 7,-23 3,-20 4,-15 0,-18 -4,-15 -3,-20 -7,-23 -2,-23" fill="#ffd166" />
      </g>
    );
  if (motif === "flake")
    return (
      <g stroke={ink} strokeWidth="2.4" strokeLinecap="round">
        <path d="M0 -20 V20 M-17 -10 L17 10 M-17 10 L17 -10" />
        <path d="M0 -20 l-4 4 M0 -20 l4 4 M0 20 l-4 -4 M0 20 l4 -4 M-17 -10 l1 6 M17 10 l-1 -6 M-17 10 l6 1 M17 -10 l-6 -1" />
      </g>
    );
  if (motif === "bauble")
    return (
      <g>
        <path d="M0 -26 v6" stroke="#ffd166" strokeWidth="1.5" />
        <rect x="-5" y="-21" width="10" height="5" rx="1" fill="#e0b04a" />
        <circle r="16" fill="#c0161f" />
        <path d="M-15 -2 q15 6 30 0" stroke="#ffd166" strokeWidth="2" fill="none" />
        <circle cx="-6" cy="-6" r="4" fill="#fff" opacity="0.5" />
      </g>
    );
  return (
    <g>
      <rect x="-6" y="-8" width="12" height="26" rx="2" fill="#f7f3ea" stroke="#d6cbb6" />
      <path d="M0 -10 q6 -8 0 -16 q-6 8 0 16z" fill="#ffb347" />
      <path d="M-18 18 q8 -10 18 -4 q10 -6 18 4" stroke="#1f6b45" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="-3" cy="15" r="2.6" fill="#d01c2a" />
      <circle cx="3" cy="15" r="2.6" fill="#d01c2a" />
    </g>
  );
}

export function GreetingCardsArt() {
  const n = CARDS.length;
  return (
    <svg viewBox="0 0 380 156" aria-hidden>
      <path d="M6 30 Q 190 80 374 30" stroke="#a87444" strokeWidth="1.6" fill="none" />
      {CARDS.map((c, k) => {
        const t = (k + 0.5) / n;
        const x = 6 + t * 368;
        const y = 30 + 4 * 25 * t * (1 - t);
        const rot = [-6, 4, -3, 5, -5][k];
        return (
          <g key={k} transform={`translate(${x} ${y}) rotate(${rot})`}>
            <rect x="-30" y="4" width="64" height="88" rx="2" fill="rgba(0,0,0,0.2)" />
            <rect x="-32" y="2" width="64" height="88" rx="2" fill={c.bg} stroke="#d9cfc0" strokeWidth="1" />
            <rect x="-28" y="6" width="56" height="80" rx="1.5" fill="none" stroke={c.ink} strokeWidth="0.8" opacity="0.6" />
            <g transform="translate(0 38)">
              <CardMotif motif={c.motif} ink={c.ink} />
            </g>
            <text x="0" y="78" textAnchor="middle" fontSize={c.text.length > 13 ? 7 : 8.5} fontStyle="italic" fontWeight="700" fill={c.ink}>
              {c.text}
            </text>
            {/* pince à linge en bois */}
            <rect x="-4" y="-8" width="8" height="18" rx="1.5" fill="#d8b07a" stroke="#a87444" strokeWidth="0.8" />
            <path d="M-4 1 h8" stroke="#8a8f96" strokeWidth="1.4" />
          </g>
        );
      })}
    </svg>
  );
}

// --------------------------------------------------------------------------- chaussettes
const STOCKING_SHAPE = "M26 40 H80 V128 Q80 146 96 152 Q118 160 114 182 Q110 204 84 202 H54 Q24 200 24 168 Z";

type StockingProps = { id: string; color: string; dark: string; trim: string; ink: string };

// Chaussettes de la cuisine : position x du crochet sous la hotte + couleurs
export const STOCKINGS: { x: number; art: StockingProps }[] = [
  { x: 420, art: { id: "stk-r", color: "#c0161f", dark: "#9e0f18", trim: "#f4f8ff", ink: "#c0161f" } },
  { x: 580, art: { id: "stk-g", color: "#1f6b45", dark: "#164f33", trim: "#ffd166", ink: "#1f6b45" } },
];

// Une chaussette tricotée (repère 120 × 210, boucle de suspension en (60, 2))
export function StockingArt({ id, color, dark, trim, ink }: StockingProps) {
  return (
    <svg viewBox="0 0 120 210" aria-hidden>
      <defs>
        <pattern id={`${id}-knit`} width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill={color} />
          <path d="M0 0 l2.5 5 l2.5 -5 M5 0 l2.5 5 l2.5 -5 M0 5 l2.5 5 l2.5 -5 M5 5 l2.5 5 l2.5 -5" stroke={dark} strokeWidth="1.1" fill="none" />
        </pattern>
        <clipPath id={`${id}-clip`}>
          <path d={STOCKING_SHAPE} />
        </clipPath>
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.12" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.65" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        <radialGradient id={`${id}-bell`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff3c0" />
          <stop offset="0.5" stopColor="#e6b445" />
          <stop offset="1" stopColor="#9a6c1c" />
        </radialGradient>
      </defs>
      {/* boucle de suspension */}
      <path d="M52 22 Q52 2 60 2 Q68 2 68 22" stroke="#c99532" strokeWidth="3.5" fill="none" />
      {/* tricot */}
      <path d={STOCKING_SHAPE} fill={`url(#${id}-knit)`} />
      <g clipPath={`url(#${id}-clip)`}>
        {/* talon et pointe */}
        <circle cx="110" cy="190" r="22" fill={trim} />
        <circle cx="20" cy="198" r="24" fill={trim} />
        <path d="M88 172 q12 -8 26 -4 M42 176 q-10 -2 -18 4" stroke={dark} strokeWidth="1" strokeDasharray="2 2" fill="none" opacity="0.6" />
        {/* bande jacquard avec flocons */}
        <rect x="0" y="76" width="120" height="18" fill={trim} />
        <path d="M0 78 l5 -3 l5 3 l5 -3 l5 3 l5 -3 l5 3 l5 -3 l5 3 l5 -3 l5 3 l5 -3 l5 3 l5 -3 l5 3 l5 -3 l5 3 l5 -3 l5 3" stroke={ink} strokeWidth="1.3" fill="none" />
        {[38, 53, 68].map((fx) => (
          <path key={fx} d={`M${fx} 80 v10 M${fx - 4.5} 82.5 l9 5 M${fx - 4.5} 87.5 l9 -5`} stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
        ))}
        <rect x="0" y="108" width="120" height="5" fill={trim} />
        <rect x="0" y="0" width="120" height="210" fill={`url(#${id}-shade)`} />
      </g>
      <path d={STOCKING_SHAPE} fill="none" stroke={dark} strokeWidth="1.6" />
      {/* revers en fourrure */}
      <rect x="18" y="16" width="70" height="30" rx="10" fill="#f8fbff" />
      {[22, 30, 38, 46, 54, 62, 70, 78, 85].map((cx, k) => (
        <g key={cx}>
          <circle cx={cx} cy="44" r="5" fill="#f8fbff" />
          <circle cx={cx + 2} cy={18 + (k % 2)} r="4" fill="#f8fbff" />
        </g>
      ))}
      <path d="M22 40 q32 8 64 0" stroke="#d6e0ea" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M26 24 q10 -3 20 0 M56 26 q8 -2 16 0" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* grelot doré */}
      <path d="M84 40 v8" stroke="#c0161f" strokeWidth="2" />
      <circle cx="84" cy="53" r="6.5" fill={`url(#${id}-bell)`} />
      <path d="M79 54 h10 M84 54 v4" stroke="#7a5414" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function StockingsArt() {
  return (
    <svg viewBox="0 0 280 236" aria-hidden>
      <rect x="0" y="4" width="280" height="10" rx="4" fill="#c99532" />
      {STOCKINGS.map((s, k) => (
        <svg key={s.x} x={14 + k * 132} y="12" width="120" height="210" viewBox="0 0 120 210">
          <StockingArt {...s.art} />
        </svg>
      ))}
    </svg>
  );
}

// --------------------------------------------------------------------------- nœud des chaises
// repère 140 × 130, centre du nœud en (70, 41)
export function BowArt() {
  const loopL = "M70 40 C 40 4, 4 12, 8 40 C 12 66, 44 64, 70 40Z";
  const loopR = "M70 40 C 100 4, 136 12, 132 40 C 128 66, 96 64, 70 40Z";
  return (
    <svg viewBox="0 0 140 130" aria-hidden>
      <defs>
        <radialGradient id="bw-red" cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#ff6a72" />
          <stop offset="0.45" stopColor="#d01c2a" />
          <stop offset="1" stopColor="#7e0c14" />
        </radialGradient>
        <linearGradient id="bw-tail" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d01c2a" />
          <stop offset="1" stopColor="#8f0f17" />
        </linearGradient>
      </defs>
      {/* pans du ruban, coupés en queue d'aronde */}
      <path d="M63 46 L36 116 L48 110 L54 124 L76 52Z" fill="url(#bw-tail)" />
      <path d="M77 46 L104 116 L92 110 L86 124 L64 52Z" fill="url(#bw-tail)" />
      <path d="M66 52 L44 108 M74 52 L96 108" stroke="#e0b04a" strokeWidth="1.2" strokeDasharray="3 3" />
      {/* boucles satinées */}
      <path d={loopL} fill="url(#bw-red)" />
      <path d={loopR} fill="url(#bw-red)" />
      <path d="M70 40 C 54 26, 30 24, 26 40 C 38 48, 56 46, 70 40Z M70 40 C 86 26, 110 24, 114 40 C 102 48, 84 46, 70 40Z" fill="rgba(60,0,5,0.28)" />
      <path d={loopL} fill="none" stroke="#e0b04a" strokeWidth="1.3" strokeDasharray="3 3" />
      <path d={loopR} fill="none" stroke="#e0b04a" strokeWidth="1.3" strokeDasharray="3 3" />
      <path d="M20 24 q14 -10 30 -2 M90 22 q16 -8 30 2" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.45" />
      {/* nœud central */}
      <rect x="59" y="28" width="22" height="26" rx="7" fill="url(#bw-red)" stroke="#7e0c14" strokeWidth="1" />
      <path d="M64 32 q2 9 0 18 M76 32 q-2 9 0 18" stroke="#7e0c14" strokeWidth="1.2" fill="none" opacity="0.6" />
      <path d="M63 31 q7 -3 14 0" stroke="#fff" strokeWidth="2" fill="none" opacity="0.5" strokeLinecap="round" />
      {/* brin de houx */}
      <path d="M70 26 q-16 -12 -26 -6 q8 2 8 10 q10 2 18 -4z" fill="#1f6b45" />
      <path d="M70 26 q16 -12 26 -6 q-8 2 -8 10 q-10 2 -18 -4z" fill="#2a8a5a" />
      <circle cx="66" cy="25" r="4" fill="#d01c2a" />
      <circle cx="74" cy="25" r="4" fill="#d01c2a" />
      <circle cx="70" cy="20" r="4" fill="#b3121f" />
      <circle cx="68.6" cy="18.8" r="1.2" fill="#fff" opacity="0.7" />
    </svg>
  );
}

// --------------------------------------------------------------------------- clochettes
function Bell({ x, y, rot }: { x: number; y: number; rot: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <circle cy="3" r="4" fill="none" stroke="#9a6c1c" strokeWidth="2.4" />
      <path d="M-14 14 Q-14 6 0 6 Q14 6 14 14 Q16 36 24 46 Q26 50 20 50 H-20 Q-26 50 -24 46 Q-16 36 -14 14Z" fill="url(#bl-gold)" />
      <path d="M-17 30 q17 5 34 0 M-20 40 q20 5 40 0" stroke="#9a6c1c" strokeWidth="1.3" fill="none" />
      <path d="M-8 13 q-4 16 -11 31" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6" />
      <rect x="-25" y="47" width="50" height="7" rx="3.5" fill="#c99532" />
      <circle cy="59" r="5.5" fill="#9a6c1c" />
      <circle cx="-1.5" cy="57.5" r="1.6" fill="#fff3c0" />
    </g>
  );
}

// repère 120 × 160, accroche du ruban en (60, 0)
export function BellsArt() {
  return (
    <svg viewBox="0 0 120 160" aria-hidden>
      <defs>
        <linearGradient id="bl-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff3c0" />
          <stop offset="0.35" stopColor="#f0c75a" />
          <stop offset="0.75" stopColor="#c99532" />
          <stop offset="1" stopColor="#8a5e14" />
        </linearGradient>
      </defs>
      <path d="M60 0 V40 M60 42 L38 56 M60 42 L82 56" stroke="#c0161f" strokeWidth="4" strokeLinecap="round" />
      <Bell x={36} y={54} rot={12} />
      <Bell x={84} y={54} rot={-12} />
      {/* nœud de velours rouge + houx */}
      <path d="M60 40 q-24 -16 -26 0 q2 14 26 0z M60 40 q24 -16 26 0 q-2 14 -26 0z" fill="#c0161f" />
      <path d="M60 40 q-14 -6 -18 0 M60 40 q14 -6 18 0" stroke="#8f0f17" strokeWidth="1.5" fill="none" />
      <path d="M57 42 l-8 22 l5 -2 l3 5 l5 -24z M63 42 l8 22 l-5 -2 l-3 5 l-5 -24z" fill="#a8101c" />
      <path d="M60 34 q-12 -14 -22 -10 q6 3 6 10 q8 3 16 0z" fill="#1f6b45" />
      <path d="M60 34 q12 -14 22 -10 q-6 3 -6 10 q-8 3 -16 0z" fill="#2a8a5a" />
      <rect x="54" y="34" width="12" height="12" rx="4" fill="#d01c2a" />
      <circle cx="57" cy="31" r="3.4" fill="#d01c2a" />
      <circle cx="63" cy="31" r="3.4" fill="#d01c2a" />
    </svg>
  );
}

// --------------------------------------------------------------------------- pancarte
// repère 300 × 152, clous en (70, 8) et (230, 8)
export function SignArt() {
  const planks = [
    { y: 40, fill: "#b27c46" },
    { y: 70, fill: "#a46e3a" },
    { y: 100, fill: "#b8844e" },
  ];
  const bulbs = ["#ffd166", "#d01c2a", "#4fc3f7", "#2a8a5a"];
  return (
    <svg viewBox="0 0 300 152" aria-hidden>
      <defs>
        <linearGradient id="sg-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
        <clipPath id="sg-board">
          <rect x="14" y="40" width="272" height="90" rx="6" />
        </clipPath>
      </defs>
      {/* cordes et clous */}
      <path d="M70 8 L36 44 M230 8 L264 44" stroke="#c9a46a" strokeWidth="3" strokeLinecap="round" />
      <path d="M70 8 L36 44 M230 8 L264 44" stroke="#8a6a3a" strokeWidth="3" strokeDasharray="1.5 3" />
      {[70, 230].map((nx) => (
        <g key={nx}>
          <circle cx={nx} cy="8" r="4.5" fill="#7a7f86" />
          <circle cx={nx - 1.2} cy="6.8" r="1.4" fill="#d6dde6" />
        </g>
      ))}
      {/* ombre portée */}
      <rect x="18" y="46" width="272" height="90" rx="6" fill="rgba(0,0,0,0.25)" />
      {/* planches */}
      <g clipPath="url(#sg-board)">
        {planks.map((p, k) => (
          <g key={p.y}>
            <rect x="14" y={p.y} width="272" height="30" fill={p.fill} />
            <path
              d={`M14 ${p.y + 9} q60 -4 120 1 t152 -1 M14 ${p.y + 19} q80 5 150 -1 t122 2 M40 ${p.y + 25} q40 -3 90 0`}
              stroke="#7e4c22"
              strokeWidth="1"
              fill="none"
              opacity="0.45"
            />
            <ellipse cx={k === 1 ? 220 : 90} cy={p.y + 14} rx="5" ry="2.6" fill="none" stroke="#7e4c22" strokeWidth="1" opacity="0.55" />
            <rect x="14" y={p.y} width="272" height="30" fill="url(#sg-shade)" />
            <path d={`M14 ${p.y} h272`} stroke="#5e3416" strokeWidth="2" />
            {[24, 276].map((nx) => (
              <circle key={nx} cx={nx} cy={p.y + 15} r="2" fill="#4a4f56" />
            ))}
          </g>
        ))}
      </g>
      <rect x="14" y="40" width="272" height="90" rx="6" fill="none" stroke="#5e3416" strokeWidth="3" />
      {[36, 264].map((rx) => (
        <circle key={rx} cx={rx} cy="44" r="4" fill="none" stroke="#7a7f86" strokeWidth="2" />
      ))}

      {/* inscription peinte */}
      <g fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic" fontWeight="700" textAnchor="middle">
        <text x="151.5" y="79.5" fontSize="17" fill="#4a2410" opacity="0.6">
          La cuisine
        </text>
        <text x="150" y="78" fontSize="17" fill="#fff3d6">
          La cuisine
        </text>
        <text x="152" y="115" fontSize="28" fill="#4a2410" opacity="0.6">
          du Père Noël
        </text>
        <text x="150" y="113" fontSize="28" fill="#fff3d6">
          du Père Noël
        </text>
      </g>
      {[34, 266].map((sx) => (
        <polygon
          key={sx}
          transform={`translate(${sx} 104)`}
          points="0,-8 2.4,-2.5 8,-2.5 3.5,1 5,7 0,3.5 -5,7 -3.5,1 -8,-2.5 -2.4,-2.5"
          fill="#ffd166"
        />
      ))}
      <path d="M102 84 h96" stroke="#fff3d6" strokeWidth="1.2" strokeDasharray="2 4" opacity="0.7" />

      {/* neige sur le dessus */}
      <path
        d="M10 44 C 30 30, 70 32, 100 36 C 130 28, 170 30, 200 35 C 230 28, 270 30, 290 44 Q 282 50 274 46 Q 268 56 260 47 Q 210 51 160 48 Q 150 57 140 48 Q 90 51 56 47 Q 48 55 40 47 Q 22 51 10 44Z"
        fill="#fbfdff"
      />
      <path d="M14 46 Q 60 52 140 49 M160 49 Q 230 52 286 46" stroke="#d6e2ee" strokeWidth="1.5" fill="none" />

      {/* houx dans le coin */}
      <path d="M28 46 q-12 -14 -24 -8 q8 3 8 12 q10 3 16 -4z" fill="#1f6b45" />
      <path d="M28 46 q4 -18 18 -20 q-2 8 4 12 q-10 8 -22 8z" fill="#2a8a5a" />
      <circle cx="28" cy="46" r="4" fill="#d01c2a" />
      <circle cx="34" cy="49" r="3.6" fill="#d01c2a" />
      <circle cx="26.8" cy="44.8" r="1.2" fill="#fff" opacity="0.7" />

      {/* guirlande lumineuse sous la pancarte */}
      <path d="M18 128 Q 150 146 282 128" stroke="#2a2a2a" strokeWidth="1.2" fill="none" />
      {Array.from({ length: 11 }, (_, k) => {
        const t = (k + 0.5) / 11;
        const bx = 18 + t * 264;
        const by = 128 + 4 * 9 * t * (1 - t);
        return (
          <g key={k}>
            <rect x={bx - 2} y={by} width="4" height="3" fill="#2a2a2a" />
            <ellipse cx={bx} cy={by + 7} rx="3" ry="4.5" fill={bulbs[k % 4]} className="kg-bulb" style={{ animationDelay: `${(k % 3) * 0.5}s` }} />
          </g>
        );
      })}
    </svg>
  );
}

// --------------------------------------------------------------------------- chiot qui dort
// repère 240 × 144 : panier en osier posé au sol (bas du repère = sol)
export function PuppyArt() {
  return (
    <svg viewBox="0 0 240 144" aria-hidden>
      {/* ombre au sol */}
      <ellipse cx="120" cy="134" rx="106" ry="8" fill="rgba(0,0,0,0.25)" />

      {/* fond du panier + coussin écossais */}
      <ellipse cx="120" cy="86" rx="100" ry="22" fill="#7a4a24" />
      <ellipse cx="120" cy="90" rx="90" ry="16" fill="#b3121f" />
      <path d="M50 84 q70 14 140 0 M44 94 q76 12 152 0" stroke="#f4f8ff" strokeWidth="1.2" fill="none" opacity="0.5" />
      <path d="M80 76 v26 M120 74 v30 M160 76 v26" stroke="#1f6b45" strokeWidth="2" opacity="0.6" />

      {/* chiot (le corps respire) */}
      <g className="kg-breathe">
        <path d="M182 84 q22 -2 16 -20 q-2 -6 -6 -4 q4 12 -12 16z" fill="#e9c99a" stroke="#c9a06a" strokeWidth="1" />
        <ellipse cx="134" cy="78" rx="54" ry="22" fill="#e9c99a" />
        <ellipse cx="150" cy="68" rx="20" ry="9" fill="#d4a86e" />
        <ellipse cx="170" cy="90" rx="18" ry="8" fill="#dfba86" />
      </g>

      {/* devant du panier en osier */}
      <path d="M20 86 Q20 128 120 130 Q220 128 220 86 Q220 104 120 108 Q20 104 20 86Z" fill="#b07a3e" />
      <path d="M26 100 Q120 122 214 100 M34 112 Q120 130 206 112" stroke="#7a4a24" strokeWidth="1.5" fill="none" opacity="0.7" />
      {Array.from({ length: 13 }, (_, k) => {
        const x = 32 + k * 14.7;
        return <path key={k} d={`M${x} ${98 + Math.sin((k / 12) * Math.PI) * 9} v${16 + Math.sin((k / 12) * Math.PI) * 4}`} stroke="#8a5a2b" strokeWidth="1.2" opacity="0.6" />;
      })}
      <path d="M20 86 Q120 116 220 86" stroke="#8a5a2b" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M20 86 Q120 116 220 86" stroke="#c99256" strokeWidth="7" fill="none" strokeLinecap="round" strokeDasharray="6 5" />

      {/* tête posée sur les pattes, par-dessus le bord */}
      <g className="kg-breathe">
        <ellipse cx="66" cy="102" rx="14" ry="7" fill="#e9c99a" stroke="#c9a06a" strokeWidth="1" />
        <ellipse cx="94" cy="104" rx="14" ry="7" fill="#e9c99a" stroke="#c9a06a" strokeWidth="1" />
        <path d="M58 104 v4 M64 105 v4 M86 106 v4 M92 107 v4" stroke="#c9a06a" strokeWidth="1" />
        <circle cx="80" cy="78" r="25" fill="#e9c99a" />
        <ellipse cx="62" cy="90" rx="15" ry="11" fill="#f6e2c0" />
        <ellipse cx="50" cy="87" rx="5.5" ry="4.2" fill="#3a2010" />
        <circle cx="48.5" cy="85.6" r="1.4" fill="#fff" opacity="0.7" />
        <path d="M54 95 q6 3 12 0" stroke="#5a3418" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        {/* œil fermé + joue rose */}
        <path d="M68 76 q6 5 13 0" stroke="#3a2010" strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse cx="76" cy="86" rx="5" ry="3" fill="#f2a1a1" opacity="0.6" />
        {/* oreille tombante */}
        <path d="M92 64 q18 4 14 34 q-12 -2 -16 -16z" fill="#b07a44" />
        {/* bonnet de Père Noël */}
        <path d="M58 62 Q70 30 108 22 Q102 40 102 58Z" fill="#c0161f" />
        <path d="M74 50 Q84 34 104 28" stroke="#8e0f17" strokeWidth="2" fill="none" opacity="0.5" />
        <path d="M56 64 Q80 52 104 58" stroke="#f4f8ff" strokeWidth="9" fill="none" strokeLinecap="round" />
        <circle cx="110" cy="22" r="8" fill="#f4f8ff" />
      </g>

      {/* z z z */}
      <g fontFamily="Georgia, serif" fontWeight="700" fill="#5a3418">
        <text x="34" y="62" fontSize="14" className="kg-zzz">z</text>
        <text x="24" y="44" fontSize="11" className="kg-zzz" style={{ animationDelay: "1s" }}>z</text>
        <text x="16" y="28" fontSize="9" className="kg-zzz" style={{ animationDelay: "2s" }}>z</text>
      </g>
    </svg>
  );
}

// --------------------------------------------------------------------------- lanterne de Sainte-Lucie
// repère 120 × 200 : socle posé en bas (y ≈ 176)
export function LanternArt() {
  return (
    <svg viewBox="0 0 120 200" aria-hidden>
      <defs>
        <radialGradient id="ln-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ln-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffe6a8" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff3cf" stopOpacity="0.3" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      {/* halo */}
      <circle cx="60" cy="112" r="60" fill="url(#ln-glow)" />

      {/* anneau + nœud rouge */}
      <circle cx="60" cy="12" r="8" fill="none" stroke="#2a2a2a" strokeWidth="3.5" />
      <path d="M60 24 q-16 -12 -18 2 q4 8 18 -2z M60 24 q16 -12 18 2 q-4 8 -18 -2z" fill="#c0161f" />
      <path d="M58 25 l-6 12 M62 25 l6 12" stroke="#c0161f" strokeWidth="3" strokeLinecap="round" />
      <circle cx="60" cy="24" r="3.5" fill="#8e0f17" />

      {/* toit */}
      <path d="M26 52 L60 28 L94 52Z" fill="#2a2a2a" />
      <path d="M40 46 L60 32 L80 46" stroke="#4a4a4a" strokeWidth="1.5" fill="none" />
      <rect x="22" y="50" width="76" height="8" rx="2" fill="#2a2a2a" />

      {/* vitres + bougie */}
      <rect x="28" y="58" width="64" height="106" fill="url(#ln-glass)" />
      <rect x="47" y="112" width="26" height="50" rx="3" fill="#f8f1e0" />
      <path d="M47 116 q4 -6 8 0 v10 q-3 3 -4 0z" fill="#efe4c8" />
      <ellipse cx="60" cy="112" rx="13" ry="3" fill="#fffaf0" />
      <path d="M60 112 v-6" stroke="#3a2a1a" strokeWidth="1.6" />
      <g className="kg-flame" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
        <path d="M60 80 q12 15 0 27 q-12 -12 0 -27z" fill="#ffcf6e" />
        <path d="M60 92 q5 7 0 13 q-5 -6 0 -13z" fill="#fff6d6" />
      </g>

      {/* armature */}
      <rect x="28" y="58" width="64" height="106" fill="none" stroke="#2a2a2a" strokeWidth="5" />
      <path d="M41 58 v106 M79 58 v106" stroke="#2a2a2a" strokeWidth="2.5" opacity="0.85" />
      <path d="M28 70 q13 -10 13 0 q19 -12 38 0 q0 -10 13 0" stroke="#2a2a2a" strokeWidth="2" fill="none" />
      <path d="M34 64 v94" stroke="#fff" strokeWidth="2.5" opacity="0.35" strokeLinecap="round" />

      {/* socle */}
      <rect x="20" y="162" width="80" height="12" rx="3" fill="#2a2a2a" />
      <rect x="26" y="174" width="10" height="5" rx="1.5" fill="#2a2a2a" />
      <rect x="84" y="174" width="10" height="5" rx="1.5" fill="#2a2a2a" />

      {/* brin d'airelles au pied */}
      <path d="M10 176 q14 -10 30 -6 M80 170 q16 -4 30 6" stroke="#1f6b45" strokeWidth="2" fill="none" />
      {[
        [14, 170, -30], [24, 166, 20], [34, 168, -10], [86, 166, 10], [96, 168, -20], [106, 172, 30],
      ].map(([x, y, a], k) => (
        <ellipse key={k} cx={x} cy={y} rx="6" ry="2.6" fill="#2a8a5a" transform={`rotate(${a} ${x} ${y})`} />
      ))}
      {[[20, 174], [26, 175], [92, 175], [99, 174], [40, 172]].map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r="3" fill="#d01c2a" />
      ))}
    </svg>
  );
}

// --------------------------------------------------------------------------- torchon renne
// repère 120 × 126 : la barre du four est en y 8 → 29 (même laiton que la poignée)
export function TowelArt() {
  const deer = "#b3121f";
  return (
    <svg viewBox="0 0 120 126" aria-hidden>
      {/* barre-poignée */}
      <rect x="0" y="8" width="120" height="21" rx="10" fill="#c99532" />
      <rect x="0" y="10" width="120" height="5" rx="2.5" fill="#fff" opacity="0.25" />

      {/* pan du torchon */}
      <path d="M18 22 Q15 70 20 117 L100 118 Q105 70 102 22Z" fill="#f4ecdc" />
      <path d="M40 30 q-3 45 2 86 M78 30 q4 45 -1 87" stroke="#d9ccb2" strokeWidth="2" fill="none" opacity="0.7" />
      {/* rayures du bas */}
      <path d="M19.2 98 L101.8 99 L101.6 105 L19.4 104Z" fill="#c0161f" />
      <path d="M19.6 108 L101.4 109 L101.3 112 L19.7 111Z" fill="#1f6b45" />
      {/* franges */}
      {Array.from({ length: 14 }, (_, k) => (
        <path key={k} d={`M${22 + k * 5.7} ${117.5 + k * 0.07} v6`} stroke="#e4d8c0" strokeWidth="1.6" strokeLinecap="round" />
      ))}

      {/* renne brodé */}
      <g transform="translate(6 4) scale(0.85)">
      <g stroke={deer} strokeLinecap="round" fill="none">
        <path d="M50 88 l-2 16 M56 90 v14 M68 90 v14 M74 88 l2 16" strokeWidth="3.5" />
        <path d="M45 82 L38 66" strokeWidth="6" />
        <path d="M35 57 l-5 -11 m2.5 5 l-6 -1 M39 57 l5 -11 m-2.5 5 l6 -1" strokeWidth="2" />
        <path d="M80 78 q5 -3 4 -7" strokeWidth="3" />
      </g>
      <ellipse cx="62" cy="83" rx="19" ry="10" fill={deer} />
      <ellipse cx="36" cy="61" rx="7.5" ry="5.5" fill={deer} transform="rotate(-20 36 61)" />
      <circle cx="29.5" cy="64" r="2.6" fill="#ffd166" />
      {/* flocons */}
      {[[88, 52], [26, 100], [92, 100], [62, 50]].map(([x, y], k) => (
        <path key={k} d={`M${x - 4} ${y} h8 M${x} ${y - 4} v8 M${x - 3} ${y - 3} l6 6 M${x + 3} ${y - 3} l-6 6`} stroke="#1f6b45" strokeWidth="1.3" strokeLinecap="round" />
      ))}
      </g>

      {/* pli replié par-dessus la barre */}
      <path d="M15 4 Q60 -3 105 4 L104 34 Q60 40 16 34Z" fill="#ebe1cb" />
      <path d="M16 34 Q60 40 104 34" stroke="#cbbd9f" strokeWidth="2" fill="none" />
      <path d="M17 26 Q60 32 103 26" stroke="#c0161f" strokeWidth="3" fill="none" />
    </svg>
  );
}

// --------------------------------------------------------------------------- petit train
// repère 300 × 164 (viewBox 0 -24 …) : circuit ovale posé au sol, vu de haut puis aplati
// (perspective du sol). Les wagons, dessinés de profil, suivent le circuit : ils se retournent
// sur le trajet du retour et s'affinent dans les virages (vus de face).
const TRAIN_TRACK = "M90 60 H210 A90 90 0 0 1 210 240 H90 A90 90 0 0 1 90 60Z";
const TRAIN_SQUASH = 0.45;
const TRAIN_R = 90;
const TRAIN_LEN = 2 * 120 + 2 * Math.PI * TRAIN_R; // ≈ 805
const TRAIN_LAP = 12; // secondes par tour
const TRAIN_GAP = 40; // distance entre deux wagons, le long du circuit

// point du circuit (repère vu de haut) + direction, pour une distance s parcourue
function trackPoint(s: number) {
  s = ((s % TRAIN_LEN) + TRAIN_LEN) % TRAIN_LEN;
  const arc = Math.PI * TRAIN_R;
  if (s < 120) return { x: 90 + s, y: 60, tx: 1 };
  s -= 120;
  if (s < arc) {
    const a = -Math.PI / 2 + s / TRAIN_R;
    return { x: 210 + TRAIN_R * Math.cos(a), y: 150 + TRAIN_R * Math.sin(a), tx: -Math.sin(a) };
  }
  s -= arc;
  if (s < 120) return { x: 210 - s, y: 240, tx: -1 };
  s -= 120;
  const a = Math.PI / 2 + s / TRAIN_R;
  return { x: 90 + TRAIN_R * Math.cos(a), y: 150 + TRAIN_R * Math.sin(a), tx: -Math.sin(a) };
}

// dégradés partagés par les wagons (préfixés par un id unique : le train apparaît deux fois
// dans la page, dans la cuisine et en gros plan)
const TRAIN_GRADS: [string, string[]][] = [
  ["red", ["#ef5a61", "#c0161f", "#7a0b12"]],
  ["boiler", ["#7a0b12", "#f37a80", "#c0161f", "#6a0910"]],
  ["roof", ["#b82a33", "#8e0f17", "#550810"]],
  ["green", ["#3aa772", "#1f6b45", "#0f3a25"]],
  ["blue", ["#4f86c8", "#2a5f9e", "#163762"]],
  ["gold", ["#fff0b8", "#ffd166", "#d49a2a"]],
  ["metal", ["#5a5a5a", "#2a2a2a", "#0e0e0e"]],
];

function TrainDefs({ u }: { u: string }) {
  return (
    <defs>
      {TRAIN_GRADS.map(([name, stops]) => (
        <linearGradient key={name} id={`${u}-${name}`} x1="0" y1="0" x2="0" y2="1">
          {stops.map((c, i) => (
            <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />
          ))}
        </linearGradient>
      ))}
      {/* sapin : éclairé par la gauche (cône) */}
      <linearGradient id={`${u}-tree`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#4cc185" />
        <stop offset="0.45" stopColor="#2a8a5a" />
        <stop offset="1" stopColor="#14492f" />
      </linearGradient>
      <radialGradient id={`${u}-tire`} cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#6a6a6a" />
        <stop offset="1" stopColor="#141414" />
      </radialGradient>
      <radialGradient id={`${u}-glow`}>
        <stop offset="0" stopColor="#fff6c8" stopOpacity="0.9" />
        <stop offset="1" stopColor="#ffd166" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

const Wheels = ({ xs, u }: { xs: number[]; u: string }) => (
  <>
    {xs.map((x) => (
      <g key={x}>
        <circle cx={x} cy="-3.5" r="4" fill={`url(#${u}-tire)`} />
        <circle cx={x} cy="-3.5" r="2.6" fill="none" stroke="#8d8d8d" strokeWidth="0.6" />
        <circle cx={x} cy="-3.5" r="1.4" fill="#e2b04a" />
        <circle cx={x - 0.4} cy="-3.9" r="0.5" fill="#fff3c4" />
      </g>
    ))}
  </>
);

// ombre portée au sol sous chaque wagon
const CarShadow = ({ rx }: { rx: number }) => <ellipse cx="0" cy="0.5" rx={rx} ry="3.2" fill="#000" opacity="0.22" />;
// liseré de lumière sur l'arête du haut d'une face
const Hi = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <path d={`M${x} ${y} h${w}`} stroke="#fff" strokeOpacity="0.45" strokeWidth="0.9" strokeLinecap="round" />
);

// wagons de profil, tournés vers +x, roues posées en y = 0. La caméra est un peu en hauteur :
// on voit le dessus des caisses (bandeau plus clair au-dessus de chaque face).
function trainCars(u: string) {
  const g = (n: string) => `url(#${u}-${n})`;
  return [
    // locomotive
    <g key="loco">
      <CarShadow rx={22} />
      {/* toit de la cabine : dessus visible + tranche */}
      <path d="M-21 -31 h22 l-1 3 h-20z" fill="#4a4a4a" />
      <rect x="-20" y="-28" width="20" height="4" rx="1.2" fill={g("metal")} />
      {/* cabine */}
      <rect x="-18" y="-25" width="15" height="19" rx="2" fill={g("green")} />
      <rect x="-14" y="-21" width="7" height="7" rx="1" fill={g("gold")} stroke="#0f3a25" strokeWidth="0.6" />
      <path d="M-13.5 -20.5 l3 0 l-3 3z" fill="#fff" opacity="0.6" />
      {/* chaudière cylindrique */}
      <rect x="-4" y="-18" width="22" height="12" rx="5" fill={g("boiler")} />
      <ellipse cx="17.5" cy="-12" rx="1.6" ry="6" fill="#8e0f17" />
      <path d="M3 -18 v12 M10 -18 v12" stroke={g("gold")} strokeWidth="2" />
      {/* dôme et cheminée */}
      <path d="M-1 -18 q3 -5 6 0z" fill={g("gold")} />
      <path d="M10 -18 v-7 h-2 v-2 h9 v2 h-2 v7z" fill={g("metal")} />
      <ellipse cx="12.5" cy="-27" rx="4.5" ry="1.2" fill="#555" />
      <ellipse cx="12.5" cy="-27" rx="3" ry="0.7" fill="#0a0a0a" />
      {/* lanterne + halo */}
      <circle cx="19" cy="-13" r="7" fill={g("glow")} />
      <circle cx="18" cy="-13" r="2.3" fill="#ffe08a" stroke="#7a5a1a" strokeWidth="0.5" />
      {/* chasse-neige et châssis */}
      <path d="M17 -6 l6 6 h-8z" fill={g("metal")} />
      <rect x="-19" y="-7" width="37" height="3" fill={g("metal")} />
      <Hi x={-17} y={-24.3} w={13} />
      <Hi x={-1} y={-17.2} w={16} />
      <Wheels xs={[-12, 0, 11]} u={u} />
      {/* fumée */}
      {[0, 1, 2].map((k) => (
        <circle key={k} cx="12" cy="-30" r="3" fill="#fff" opacity="0">
          <animate attributeName="cy" values="-30;-46" dur="1.5s" begin={`${k * 0.5}s`} repeatCount="indefinite" />
          <animate attributeName="cx" values="12;4" dur="1.5s" begin={`${k * 0.5}s`} repeatCount="indefinite" />
          <animate attributeName="r" values="2.5;6" dur="1.5s" begin={`${k * 0.5}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.8;0" dur="1.5s" begin={`${k * 0.5}s`} repeatCount="indefinite" />
        </circle>
      ))}
    </g>,
    // wagon cadeau
    <g key="gift">
      <CarShadow rx={18} />
      <path d="M-15 -11 h30 l-1 2 h-28z" fill="#3aa772" />
      <rect x="-15" y="-9" width="30" height="5" rx="1.5" fill={g("green")} />
      {/* paquet : dessus (plus clair, en retrait) + face */}
      <path d="M-10 -25 l2.5 -4 h15 l2.5 4z" fill="#fff0b8" />
      <path d="M0 -25 l0 -4 M-8.7 -27 h17.4" stroke="#e0454c" strokeWidth="2" />
      <rect x="-10" y="-25" width="20" height="16" rx="1.5" fill={g("gold")} />
      <path d="M0 -25 v16 M-10 -17 h20" stroke={g("red")} strokeWidth="2.6" />
      <path d="M0 -29 q-7 -6 -7 0z M0 -29 q7 -6 7 0z" fill={g("red")} />
      <circle cx="0" cy="-29" r="1.3" fill="#8e0f17" />
      <Hi x={-9} y={-24.4} w={18} />
      <Wheels xs={[-8, 8]} u={u} />
    </g>,
    // wagon sapin
    <g key="tree">
      <CarShadow rx={18} />
      <path d="M-15 -11 h30 l-1 2 h-28z" fill="#4f86c8" />
      <rect x="-15" y="-9" width="30" height="5" rx="1.5" fill={g("blue")} />
      <rect x="-2" y="-13" width="4" height="4" fill="#7a4a24" />
      <path d="M0 -36 l8 11 h-4 l7 12 h-22 l7 -12 h-4z" fill={g("tree")} />
      {/* ombre sous les étages du sapin */}
      <path d="M-4 -25 h8 l1 1.5 h-10z M-11 -13 h22 l-1 1 h-20z" fill="#0d3a24" opacity="0.5" />
      {([[-4, -17, "#d01c2a"], [4, -20, "#4fc3f7"], [-1, -26, "#ffd166"], [6, -15, "#f4f8ff"]] as const).map(([x, y, c], k) => (
        <g key={k}>
          <circle cx={x} cy={y} r="1.6" fill={c} />
          <circle cx={x - 0.5} cy={y - 0.5} r="0.5" fill="#fff" opacity="0.8" />
        </g>
      ))}
      <polygon points="0,-41 1.5,-37.5 5,-37.5 2.2,-35.5 3.2,-32 0,-34 -3.2,-32 -2.2,-35.5 -5,-37.5 -1.5,-37.5" fill={g("gold")} stroke="#c98d1f" strokeWidth="0.4" />
      <Wheels xs={[-8, 8]} u={u} />
    </g>,
    // fourgon de queue
    <g key="caboose">
      <CarShadow rx={18} />
      {/* dessus du toit et de la vigie */}
      <path d="M-15 -27 l2 -3 h26 l2 3z" fill="#c9343d" />
      <path d="M-5 -32 l1.5 -2 h7 l1.5 2z" fill="#c9343d" />
      <rect x="-5" y="-32" width="10" height="5" rx="1" fill={g("roof")} />
      <rect x="-15" y="-27" width="30" height="4" rx="1.5" fill={g("roof")} />
      <rect x="-13" y="-23" width="26" height="17" rx="2" fill={g("red")} />
      <rect x="-9" y="-19" width="6" height="6" rx="1" fill={g("gold")} stroke="#6a0910" strokeWidth="0.6" />
      <rect x="3" y="-19" width="6" height="6" rx="1" fill={g("gold")} stroke="#6a0910" strokeWidth="0.6" />
      <path d="M-8.5 -18.5 l2.5 0 l-2.5 2.5z M3.5 -18.5 l2.5 0 l-2.5 2.5z" fill="#fff" opacity="0.6" />
      <rect x="-15" y="-7" width="30" height="3" fill={g("metal")} />
      <Hi x={-12} y={-22.4} w={24} />
      <Wheels xs={[-8, 8]} u={u} />
    </g>,
  ];
}

const TRAIN_RAILS = [
  "M90 52 H210 A98 98 0 0 1 210 248 H90 A98 98 0 0 1 90 52Z",
  "M90 68 H210 A82 82 0 0 1 210 232 H90 A82 82 0 0 1 90 68Z",
];

export function TrainArt() {
  const u = "tr" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const refs = useRef<(SVGGElement | null)[]>([]);
  const layer = useRef<SVGGElement | null>(null);
  useEffect(() => {
    let raf = 0;
    let order = "";
    const t0 = performance.now();
    const tick = (now: number) => {
      const head = (((now - t0) / 1000) * TRAIN_LEN) / TRAIN_LAP;
      const depth: { el: SVGGElement; k: number; y: number }[] = [];
      refs.current.forEach((el, k) => {
        if (!el) return;
        const p = trackPoint(head - k * TRAIN_GAP);
        // de profil sur les lignes droites, vu de face (étroit) au bout des virages
        const sx = (p.tx < 0 ? -1 : 1) * Math.max(0.35, Math.abs(p.tx));
        // perspective : plus petit au fond du circuit, plus grand devant
        const sc = 0.84 + 0.16 * ((p.y - 60) / 180);
        el.setAttribute(
          "transform",
          `translate(${p.x.toFixed(2)} ${(p.y * TRAIN_SQUASH).toFixed(2)}) scale(${(sx * sc).toFixed(3)} ${sc.toFixed(3)})`,
        );
        depth.push({ el, k, y: p.y });
      });
      // ordre d'affichage : les wagons du fond passent derrière ceux de devant
      depth.sort((a, b) => a.y - b.y);
      const key = depth.map((d) => d.k).join();
      if (key !== order && layer.current) {
        order = key;
        depth.forEach((d) => layer.current!.appendChild(d.el));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    // cadre élargi (même proportions que 300 × 164) : le circuit, ombre comprise, va de x ≈ -16 à 316
    <svg viewBox="-16 -24 332 182" aria-hidden>
      <TrainDefs u={u} />
      <g transform={`scale(1 ${TRAIN_SQUASH})`}>
        {/* ombre douce du circuit */}
        <path d={TRAIN_TRACK} stroke="rgba(0,0,0,0.14)" strokeWidth="36" fill="none" transform="translate(0 4)" />
        {/* traverses : tranche sombre puis dessus */}
        <path d={TRAIN_TRACK} stroke="#4f3216" strokeWidth="26" strokeDasharray="5 9" fill="none" transform="translate(0 4)" />
        <path d={TRAIN_TRACK} stroke="#9a6833" strokeWidth="26" strokeDasharray="5 9" fill="none" />
        {/* rails : âme sombre, champignon clair, reflet */}
        {TRAIN_RAILS.map((d) => (
          <g key={d} fill="none">
            <path d={d} stroke="#4c535b" strokeWidth="3.5" transform="translate(0 4)" />
            <path d={d} stroke="#a7b0b9" strokeWidth="3.5" />
            <path d={d} stroke="#eef2f5" strokeWidth="1" transform="translate(0 -0.8)" />
          </g>
        ))}
      </g>
      <g ref={layer}>
        {trainCars(u).map((car, k) => (
          <g key={k} ref={(el) => { refs.current[k] = el; }} transform={`translate(90 ${60 * TRAIN_SQUASH})`}>
            {car}
          </g>
        ))}
      </g>
    </svg>
  );
}

// --------------------------------------------------------------------------- guirlande de canneberges
// repère 240 × 50 : accrochée sous l'étagère basse en (10, 6), (120, 6) et (230, 6).
// `backdrop` dessine le bord de l'étagère (pour le gros plan).
export function CranberryGarlandArt({ backdrop = false }: { backdrop?: boolean }) {
  const swags = [
    { x0: 10, x1: 120, sag: 22 },
    { x0: 120, x1: 230, sag: 22 },
  ];
  const berries = swags.flatMap(({ x0, x1, sag }) =>
    Array.from({ length: 17 }, (_, k) => {
      const t = (k + 0.5) / 17;
      return { x: x0 + t * (x1 - x0), y: 6 + 4 * sag * t * (1 - t) };
    }),
  );
  return (
    <svg viewBox="0 0 240 50" aria-hidden>
      {backdrop && (
        <g>
          <rect x="0" y="-6" width="240" height="10" rx="2" fill="#a87444" />
          <rect x="0" y="2" width="240" height="2" fill="#7a4a24" />
        </g>
      )}
      {swags.map(({ x0, x1, sag }) => (
        <path key={x0} d={`M${x0} 6 Q${(x0 + x1) / 2} ${6 + 2 * sag} ${x1} 6`} stroke="#d9cfc0" strokeWidth="0.8" fill="none" />
      ))}
      {berries.map((b, k) => (
        <g key={k}>
          <circle cx={b.x} cy={b.y} r={k % 4 === 1 ? 2.8 : 3.3} fill={k % 3 === 0 ? "#9c0f1c" : "#c41426"} />
          <circle cx={b.x - 1} cy={b.y - 1.1} r="0.9" fill="#fff" opacity="0.55" />
        </g>
      ))}
      {/* attaches : houx + petit nœud */}
      {[10, 120, 230].map((x) => (
        <g key={x}>
          <ellipse cx={x - 5} cy={7} rx="6" ry="2.6" fill="#1f6b45" transform={`rotate(-25 ${x - 5} 7)`} />
          <ellipse cx={x + 5} cy={7} rx="6" ry="2.6" fill="#2a8a5a" transform={`rotate(25 ${x + 5} 7)`} />
          <path d={`M${x} 6 q-6 -5 -7 1 q3 3 7 -1z M${x} 6 q6 -5 7 1 q-3 3 -7 -1z`} fill="#c0161f" />
          <circle cx={x} cy={6} r="1.8" fill="#8e0f17" />
          <path d={`M${x - 1} 7 l-3 6 M${x + 1} 7 l3 6`} stroke="#c0161f" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

// --------------------------------------------------------------------------- guirlande lumineuse de la fenêtre
// dessinée directement dans le repère de la cuisine (fenêtre x 145-325, y 190-430, appui y 428).
// `backdrop` dessine une fenêtre simplifiée derrière (pour le gros plan).
const WL_BULBS = ["#ffd166", "#d01c2a", "#4fc3f7", "#2a8a5a", "#f78fb3"];
const WL_POINTS: { x: number; y: number; a: number }[] = [
  // côté gauche, de bas en haut (ampoules vers l'extérieur)
  ...Array.from({ length: 11 }, (_, k) => ({ x: 141, y: 420 - k * 22, a: 90 })),
  // haut, de gauche à droite (ampoules qui pendent)
  ...Array.from({ length: 9 }, (_, k) => ({ x: 152 + k * 20.75, y: 193, a: 0 })),
  // côté droit, de haut en bas
  ...Array.from({ length: 11 }, (_, k) => ({ x: 329, y: 200 + k * 22, a: -90 })),
];

export function WindowLightsArt({ backdrop = false }: { backdrop?: boolean }) {
  const pts = [{ x: 141, y: 428 }, ...WL_POINTS, { x: 329, y: 428 }];
  // fil : petites courbes entre deux douilles, légèrement vers l'extérieur
  const wire = pts
    .map((p, k) => {
      if (k === 0) return `M${p.x} ${p.y}`;
      const q = pts[k - 1];
      const mx = (p.x + q.x) / 2;
      const my = (p.y + q.y) / 2;
      const vertical = Math.abs(p.x - q.x) < 1;
      const off = vertical ? (p.x < 235 ? -3 : 3) : -3;
      return vertical ? `Q${mx + off} ${my} ${p.x} ${p.y}` : `Q${mx} ${my + off} ${p.x} ${p.y}`;
    })
    .join(" ");
  return (
    <svg viewBox="128 180 214 256" aria-hidden>
      {backdrop && (
        <g>
          <rect x="145" y="190" width="180" height="240" fill="#e9dcc0" />
          <rect x="157" y="202" width="75" height="216" fill="#0f1d44" />
          <rect x="238" y="202" width="75" height="216" fill="#0f1d44" />
          <circle cx="280" cy="250" r="16" fill="#fff6d6" />
          {[[175, 230], [205, 300], [262, 330], [190, 380], [295, 395]].map(([x, y], k) => (
            <circle key={k} cx={x} cy={y} r="1.6" fill="#fff" />
          ))}
          <rect x="133" y="428" width="204" height="8" rx="3" fill="#e9dcc0" />
        </g>
      )}
      <path d={wire} stroke="#2a3a2a" strokeWidth="1.3" fill="none" />
      {WL_POINTS.map((p, k) => (
        <g key={k} transform={`translate(${p.x} ${p.y}) rotate(${p.a})`}>
          <rect x="-2" y="0" width="4" height="3" fill="#2a3a2a" />
          <ellipse
            cx="0"
            cy="7"
            rx="3"
            ry="4.5"
            fill={WL_BULBS[k % WL_BULBS.length]}
            className="kg-bulb"
            style={{ animationDelay: `${(k % 4) * 0.4}s` }}
          />
          <ellipse cx="-1" cy="5.5" rx="0.9" ry="1.6" fill="#fff" opacity="0.6" />
        </g>
      ))}
    </svg>
  );
}

// --------------------------------------------------------------------------- casse-noisette
export function NutcrackerArt() {
  return (
    <svg viewBox="0 0 120 330" aria-hidden>
      <defs>
        <linearGradient id="nc-red" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e0303c" />
          <stop offset="0.6" stopColor="#c0161f" />
          <stop offset="1" stopColor="#8f0f17" />
        </linearGradient>
        <linearGradient id="nc-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c0" />
          <stop offset="0.5" stopColor="#e6b445" />
          <stop offset="1" stopColor="#9a6c1c" />
        </linearGradient>
        <linearGradient id="nc-black" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3a3a3a" />
          <stop offset="0.5" stopColor="#1a1a1a" />
          <stop offset="1" stopColor="#0a0a0a" />
        </linearGradient>
        <linearGradient id="nc-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2a8a5a" />
          <stop offset="1" stopColor="#145a38" />
        </linearGradient>
        <linearGradient id="nc-gloss" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <ellipse cx="60" cy="322" rx="46" ry="6" fill="rgba(0,0,0,0.25)" />

      {/* socle en bois peint */}
      <rect x="14" y="296" width="92" height="24" rx="4" fill="url(#nc-wood)" />
      <rect x="14" y="300" width="92" height="4" fill="url(#nc-gold)" />
      <rect x="14" y="312" width="92" height="3" fill="url(#nc-gold)" opacity="0.8" />

      {/* levier dans le dos (pour casser les noix) */}
      <path d="M86 150 q22 30 20 120" stroke="#8a5630" strokeWidth="6" fill="none" strokeLinecap="round" />
      <circle cx="106" cy="272" r="5" fill="#6a3e1e" />

      {/* jambes : pantalon blanc à bande dorée */}
      {[38, 62].map((lx) => (
        <g key={lx}>
          <rect x={lx} y="206" width="20" height="60" fill="#f4f8ff" />
          <rect x={lx + (lx < 60 ? 2 : 15)} y="206" width="3" height="60" fill="url(#nc-gold)" />
        </g>
      ))}
      {/* bottes vernies */}
      {[36, 61].map((bx) => (
        <g key={bx}>
          <path d={`M${bx} 258 h23 v34 q0 4 -4 4 h-19 z`} fill="url(#nc-black)" />
          <rect x={bx} y="258" width="23" height="4" fill="url(#nc-gold)" />
          <path d={`M${bx + 5} 266 v24`} stroke="#fff" strokeWidth="1.5" opacity="0.35" strokeLinecap="round" />
        </g>
      ))}

      {/* bras + gants blancs */}
      {[16, 88].map((ax) => (
        <g key={ax}>
          <rect x={ax} y="124" width="16" height="66" rx="8" fill="url(#nc-red)" />
          <rect x={ax} y="176" width="16" height="6" fill="url(#nc-gold)" />
          <circle cx={ax + 8} cy="190" r="8" fill="#f4f8ff" stroke="#d6dde6" />
        </g>
      ))}
      {/* sabre dans la main gauche */}
      <path d="M24 194 L16 268" stroke="#cfd6df" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M18 194 h12" stroke="url(#nc-gold)" strokeWidth="4" strokeLinecap="round" />

      {/* veste rouge à brandebourgs dorés */}
      <path d="M32 122 h56 v84 q0 8 -8 10 h-40 q-8 -2 -8 -10z" fill="url(#nc-red)" />
      <path d="M32 122 h56 v84 q0 8 -8 10 h-40 q-8 -2 -8 -10z" fill="url(#nc-gloss)" />
      <rect x="56" y="122" width="8" height="74" fill="#f4f8ff" />
      {[136, 150, 164, 178].map((by) => (
        <g key={by}>
          <path d={`M40 ${by} h14 M66 ${by} h14`} stroke="url(#nc-gold)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy={by} r="3" fill="url(#nc-gold)" stroke="#9a6c1c" strokeWidth="0.6" />
        </g>
      ))}
      {/* ceinture noire, boucle dorée */}
      <rect x="32" y="194" width="56" height="10" fill="url(#nc-black)" />
      <rect x="53" y="193" width="14" height="12" rx="2" fill="none" stroke="url(#nc-gold)" strokeWidth="3" />
      {/* épaulettes à franges */}
      {[30, 90].map((ex) => (
        <g key={ex}>
          <ellipse cx={ex} cy="124" rx="12" ry="6" fill="url(#nc-gold)" />
          {[-8, -4, 0, 4, 8].map((d) => (
            <path key={d} d={`M${ex + d} 128 v8`} stroke="#e6b445" strokeWidth="1.8" strokeLinecap="round" />
          ))}
        </g>
      ))}
      {/* col doré */}
      <rect x="44" y="112" width="32" height="10" rx="2" fill="url(#nc-gold)" />

      {/* tête : cheveux blancs sur les côtés */}
      <path d="M38 66 q-6 24 2 44 h6 v-44z M82 66 q6 24 -2 44 h-6 v-44z" fill="#f4f8ff" />
      {/* visage */}
      <rect x="42" y="62" width="36" height="34" rx="5" fill="#f6d2ae" />
      {/* sourcils, yeux */}
      <path d="M46 72 q5 -4 10 0 M64 72 q5 -4 10 0" stroke="#1a1a1a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {[51, 69].map((ex) => (
        <g key={ex}>
          <ellipse cx={ex} cy="78" rx="4" ry="3.4" fill="#fff" />
          <circle cx={ex} cy="78.4" r="2.4" fill="#2a5f9e" />
          <circle cx={ex} cy="78.4" r="1.1" fill="#0a0a0a" />
          <circle cx={ex - 0.9} cy="77.4" r="0.7" fill="#fff" />
        </g>
      ))}
      {/* nez, joues */}
      <path d="M60 79 q4 6 0 9 q-3 0 -3 -2" fill="#eab48e" />
      <circle cx="47" cy="88" r="3.6" fill="#f08aa0" opacity="0.7" />
      <circle cx="73" cy="88" r="3.6" fill="#f08aa0" opacity="0.7" />
      {/* mâchoire articulée : bouche aux grandes dents + barbe */}
      <rect x="44" y="96" width="32" height="18" rx="3" fill="#f6d2ae" />
      <rect x="48" y="97" width="24" height="8" rx="1" fill="#5a1a14" />
      <path d="M48 97 h24 v4 h-24z" fill="#fffdf8" />
      <path d="M52 97 v4 M56 97 v4 M60 97 v4 M64 97 v4 M68 97 v4" stroke="#d6ccbf" strokeWidth="0.7" />
      <path d="M44 104 q4 14 16 14 q12 0 16 -14 v6 q-4 12 -16 12 q-12 0 -16 -12z" fill="#f4f8ff" />
      <path d="M44 96 h32" stroke="#c99a74" strokeWidth="0.8" />
      {/* moustache */}
      <path d="M60 92 q-8 -4 -14 2 q4 3 14 0 q10 3 14 0 q-6 -6 -14 -2z" fill="#f4f8ff" stroke="#d6dde6" strokeWidth="0.6" />

      {/* shako noir, bandeau doré, plumet rouge */}
      <path d="M40 22 h40 l-2 42 h-36z" fill="url(#nc-black)" />
      <path d="M40 22 h40 l-2 42 h-36z" fill="url(#nc-gloss)" />
      <rect x="41" y="52" width="38" height="8" fill="url(#nc-gold)" />
      <rect x="40" y="20" width="40" height="5" rx="2" fill="url(#nc-gold)" />
      <polygon points="60,30 63,37 70,37 64,41 66,48 60,44 54,48 56,41 50,37 57,37" fill="url(#nc-gold)" />
      <path d="M38 64 h44 q-2 6 -22 6 q-20 0 -22 -6z" fill="#111" />
      <path d="M60 20 q-6 -10 2 -18 q2 8 6 10 q-2 6 -8 8z" fill="#d01c2a" />
      <path d="M61 18 q-2 -8 2 -13" stroke="#ff6a6a" strokeWidth="1" fill="none" />
    </svg>
  );
}

// --------------------------------------------------------------------------- boule à neige (figée)
// repère 120 × 130, socle posé en y 126 : la miniature du calendrier et l'objet sur l'étagère
// (le gros plan, lui, est la boule à neige animée sur un canvas)
const MSG_FLAKES = [
  [40, 30, 1.8], [70, 22, 1.4], [58, 46, 1.6], [30, 54, 1.4], [86, 50, 1.8], [48, 18, 1.2],
  [90, 32, 1.4], [24, 40, 1.2], [76, 38, 1.1], [62, 30, 1.2], [36, 68, 1], [94, 66, 1],
];

export function MiniSnowGlobeArt() {
  return (
    <svg viewBox="0 0 120 130" aria-hidden>
      <defs>
        <radialGradient id="msg-sky" cx="0.5" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#4a74c4" />
          <stop offset="0.6" stopColor="#24408a" />
          <stop offset="1" stopColor="#101d44" />
        </radialGradient>
        <radialGradient id="msg-glass" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.75" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#dfefff" stopOpacity="0.45" />
        </radialGradient>
        <linearGradient id="msg-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a3418" />
          <stop offset="0.35" stopColor="#a8703c" />
          <stop offset="0.65" stopColor="#8a5a2e" />
          <stop offset="1" stopColor="#4a2a12" />
        </linearGradient>
        <linearGradient id="msg-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc95" />
          <stop offset="1" stopColor="#b08424" />
        </linearGradient>
        <clipPath id="msg-in">
          <circle cx="60" cy="54" r="45" />
        </clipPath>
      </defs>

      <ellipse cx="60" cy="127" rx="50" ry="3" fill="rgba(0,0,0,0.25)" />

      {/* intérieur : ciel, collines enneigées, sapins, maisonnette éclairée */}
      <circle cx="60" cy="54" r="46" fill="url(#msg-sky)" />
      <g clipPath="url(#msg-in)">
        <circle cx="86" cy="26" r="7" fill="#fff8e1" opacity="0.9" />
        <path d="M10 76 Q 40 60 70 70 Q 92 62 112 72 V110 H10Z" fill="#dfe9fb" />
        <path d="M10 84 Q 60 70 112 84 V110 H10Z" fill="#f4f8ff" />
        {/* maisonnette */}
        <rect x="62" y="60" width="24" height="16" fill="#b3242f" />
        <path d="M59 61 L74 48 L89 61Z" fill="#f4f8ff" />
        <path d="M60 62 L74 50 L88 62" stroke="#7a1620" strokeWidth="1.5" fill="none" />
        <rect x="80" y="50" width="4" height="7" fill="#7a1620" />
        <rect x="66" y="64" width="6" height="6" fill="#ffd166" />
        <rect x="76" y="66" width="6" height="10" fill="#5a2e14" />
        <circle cx="69" cy="67" r="6" fill="#ffd166" opacity="0.25" />
        {/* sapins */}
        {[
          [40, 76, 1.25], [24, 80, 0.8], [96, 80, 0.75],
        ].map(([x, y, s], k) => (
          <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
            <path d="M0 -36 L-12 -14 H-6 L-15 2 H15 L6 -14 H12Z" fill="#1f6b45" />
            <path d="M0 -36 L0 2 H15 L6 -14 H12Z" fill="#16553a" />
            <path d="M-11 -14 q11 4 22 0 M-14 1 q14 4 28 0" stroke="#fff" strokeWidth="2" fill="none" opacity="0.85" />
            <rect x="-2" y="2" width="4" height="4" fill="#5a3418" />
          </g>
        ))}
        <polygon points="40,28 42,32.5 47,33 43,36 44,41 40,38.5 36,41 37,36 33,33 38,32.5" fill="#ffd166" />
        {/* flocons en suspension */}
        {MSG_FLAKES.map(([x, y, r], k) => (
          <circle key={k} cx={x} cy={y} r={r} fill="#fff" opacity={0.75 + (k % 3) * 0.1} />
        ))}
      </g>

      {/* verre : bord, reflets */}
      <circle cx="60" cy="54" r="46" fill="url(#msg-glass)" />
      <circle cx="60" cy="54" r="46" fill="none" stroke="rgba(235,245,255,0.75)" strokeWidth="2" />
      <path d="M26 30 A40 40 0 0 1 50 13" stroke="rgba(255,255,255,0.75)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="40" r="2.4" fill="rgba(255,255,255,0.7)" />
      <path d="M94 74 A40 40 0 0 1 78 90" stroke="rgba(255,255,255,0.3)" strokeWidth="2.5" fill="none" strokeLinecap="round" />

      {/* socle en bois tourné, bague et plaque dorées */}
      <path d="M28 96 H92 L100 124 Q60 130 20 124Z" fill="url(#msg-wood)" />
      <rect x="24" y="94" width="72" height="7" rx="3" fill="url(#msg-gold)" />
      <path d="M26 95.5 H94" stroke="#fff6d6" strokeWidth="0.9" opacity="0.8" />
      <rect x="18" y="120" width="84" height="6" rx="3" fill="#4a2a12" />
      <rect x="44" y="106" width="32" height="10" rx="2" fill="url(#msg-gold)" stroke="#8a6520" strokeWidth="0.8" />
      <text x="60" y="113.6" textAnchor="middle" fontSize="6.2" fontWeight="700" fill="#5a3a10" fontFamily="Georgia, serif">
        Noël
      </text>
      {/* brin de houx sur le socle */}
      <path d="M86 104 q-8 -6 -12 -1 q5 4 12 1z M86 104 q4 -8 10 -6 q-3 6 -10 6z" fill="#1f6b45" />
      <circle cx="86" cy="103.5" r="2" fill="#d01c2a" />
      <circle cx="89" cy="105.5" r="2" fill="#d01c2a" />
    </svg>
  );
}

// --------------------------------------------------------------------------- pot de sucres d'orge
// repère 100 × 150 : bocal en verre posé en y 148 (étagère haute), cannes qui dépassent
const CANES = [
  { x: 30, top: 22, dir: 1, tilt: -9, c: "#d01c2a" },
  { x: 42, top: 8, dir: -1, tilt: -3, c: "#1f8a4f" },
  { x: 54, top: 14, dir: 1, tilt: 4, c: "#d01c2a" },
  { x: 64, top: 4, dir: -1, tilt: 8, c: "#d01c2a" },
  { x: 74, top: 20, dir: -1, tilt: 13, c: "#1f8a4f" },
];

function Peppermint({ x, y, r = 7, rot = 0 }: { x: number; y: number; r?: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <circle r={r} fill="#fbfbfb" stroke="#e6dada" strokeWidth="0.6" />
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d={`M0 0 Q${r * 0.2} ${-r * 0.6} ${r * 0.1} ${-r} A${r} ${r} 0 0 1 ${r * 0.75} ${-r * 0.66} Q${r * 0.4} ${-r * 0.4} 0 0Z`} fill="#d01c2a" transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.22} fill="#fbfbfb" />
      <ellipse cx={-r * 0.4} cy={-r * 0.45} rx={r * 0.28} ry={r * 0.14} fill="#fff" opacity="0.8" transform="rotate(-35)" />
    </g>
  );
}

export function CandyJarArt() {
  return (
    <svg viewBox="0 0 100 150" aria-hidden>
      <defs>
        <linearGradient id="cj-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#cfe8ff" stopOpacity="0.55" />
          <stop offset="0.25" stopColor="#ffffff" stopOpacity="0.12" />
          <stop offset="0.75" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#a9cbe8" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="147" rx="38" ry="3" fill="rgba(0,0,0,0.25)" />

      {/* cannes (derrière la paroi avant du bocal) */}
      {CANES.map((k, i) => {
        const d = `M${k.x} 140 V${k.top + 10} q0 -10 ${k.dir * 9} -10 q${k.dir * 9} 0 ${k.dir * 9} 10`;
        return (
          <g key={i} transform={`rotate(${k.tilt} ${k.x} 140)`}>
            <path d={d} stroke="rgba(0,0,0,0.2)" strokeWidth="7.5" fill="none" strokeLinecap="round" />
            <path d={d} stroke="#fdfdfd" strokeWidth="6" fill="none" strokeLinecap="round" />
            <path d={d} stroke={k.c} strokeWidth="6" fill="none" strokeDasharray="3.2 4.2" />
            <path d={d} stroke={k.c} strokeWidth="1.4" fill="none" strokeDasharray="1 6.4" strokeDashoffset="-4.6" opacity="0.8" />
            <path d={`M${k.x - 1.4} 140 V${k.top + 10}`} stroke="#fff" strokeWidth="1.2" opacity="0.6" />
          </g>
        );
      })}

      {/* bonbons à la menthe au fond */}
      <Peppermint x={24} y={134} rot={10} />
      <Peppermint x={40} y={138} rot={-20} />
      <Peppermint x={60} y={137} rot={30} />
      <Peppermint x={76} y={133} rot={-5} />
      <Peppermint x={50} y={126} r={6} rot={45} />
      <Peppermint x={32} y={124} r={5.5} rot={0} />
      <Peppermint x={68} y={123} r={5.5} rot={60} />

      {/* bocal : col, épaule, corps */}
      <path d="M26 46 V40 H74 V46 Q88 50 88 62 V132 Q88 146 74 146 H26 Q12 146 12 132 V62 Q12 50 26 46Z" fill="url(#cj-glass)" stroke="#dcefff" strokeWidth="2.2" />
      <ellipse cx="50" cy="40" rx="24" ry="3.5" fill="rgba(255,255,255,0.25)" stroke="#e8f5ff" strokeWidth="1.8" />
      <path d="M19 64 V128" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
      <path d="M26 58 V70" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <path d="M82 74 V124" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
      <path d="M14 140 Q50 150 86 140" stroke="rgba(120,160,200,0.45)" strokeWidth="1.5" fill="none" />

      {/* ruban rouge noué autour du col */}
      <rect x="24" y="44" width="52" height="7" rx="2" fill="#c0161f" />
      <path d="M26 46 H74" stroke="#ff6b6b" strokeWidth="1" opacity="0.7" />
      <path d="M50 48 q-18 -14 -20 0 q4 9 20 0z M50 48 q18 -14 20 0 q-4 9 -20 0z" fill="#d01c2a" stroke="#8e0f17" strokeWidth="1" />
      <path d="M48 50 l-6 16 l4 -2 l2 4z M52 50 l6 16 l-4 -2 l-2 4z" fill="#b0121c" />
      <circle cx="50" cy="48" r="3.6" fill="#8e0f17" />

      {/* étiquette en kraft */}
      <path d="M56 54 Q60 62 62 70" stroke="#8a6440" strokeWidth="0.8" fill="none" />
      <g transform="rotate(-8 64 80)">
        <path d="M54 72 h22 v16 h-22 l-4 -8z" fill="#e8d2a6" stroke="#b08a5a" strokeWidth="0.8" />
        <circle cx="54.5" cy="80" r="1.2" fill="#8a6440" />
        <text x="65" y="79" textAnchor="middle" fontSize="5.4" fontWeight="700" fill="#8e0f17">
          Sucres
        </text>
        <text x="65" y="85.5" textAnchor="middle" fontSize="5.4" fontWeight="700" fill="#8e0f17">
          d&apos;orge
        </text>
      </g>
    </svg>
  );
}

// --------------------------------------------------------------------------- maison en pain d'épices
// repère 160 × 140 : la planche est en y 128 → 136 (posée sur le plan de travail)
const GB_GUMDROPS = ["#d01c2a", "#2a8a5a", "#ffd166", "#4fc3f7", "#f78fb3"];

export function GingerbreadHouseArt() {
  // rangées de glaçage sur le pan de toit : du faîtage (62..130, y 32) à la gouttière (100..156, y 76)
  const rows = [0.25, 0.5, 0.75].map((t) => ({
    x1: 62 + 38 * t,
    x2: 130 + 26 * t,
    y: 32 + 44 * t,
  }));
  return (
    <svg viewBox="0 0 160 140" aria-hidden>
      <defs>
        <linearGradient id="gb-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c98544" />
          <stop offset="1" stopColor="#a8652e" />
        </linearGradient>
        <linearGradient id="gb-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9a5a28" />
          <stop offset="1" stopColor="#7d4720" />
        </linearGradient>
        <linearGradient id="gb-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a4f24" />
          <stop offset="1" stopColor="#6e3c1a" />
        </linearGradient>
        <radialGradient id="gb-light" cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#fff3c2" />
          <stop offset="1" stopColor="#ffb347" />
        </radialGradient>
      </defs>

      {/* planche + sucre glace en neige */}
      <ellipse cx="80" cy="137" rx="76" ry="3" fill="rgba(0,0,0,0.25)" />
      <rect x="4" y="128" width="152" height="8" rx="3" fill="#a87444" />
      <rect x="4" y="128" width="152" height="2" rx="1" fill="#c99566" />
      <path d="M6 129 q10 -6 22 -2 q14 -6 30 -1 q20 -5 44 -1 q16 -5 30 0 q12 -4 20 1 v2 H6z" fill="#fbfbff" />

      {/* sapin en meringue à gauche */}
      <g>
        <path d="M14 128 L22 104 L30 128Z" fill="#2a8a5a" />
        <path d="M16 118 L22 96 L28 118Z" fill="#33a066" />
        <path d="M18 108 L22 90 L26 108Z" fill="#3cb371" />
        <path d="M15 126 q7 -4 14 0 M17 116 q5 -3 10 0 M19 106 q3 -2 6 0" stroke="#fff" strokeWidth="1.4" fill="none" />
        <circle cx="22" cy="89" r="2" fill="#ffd166" />
        {[
          [19, 122, "#d01c2a"], [26, 120, "#ffd166"], [21, 112, "#4fc3f7"], [24, 103, "#d01c2a"],
        ].map(([x, y, c], k) => (
          <circle key={k} cx={x as number} cy={y as number} r="1.4" fill={c as string} />
        ))}
      </g>

      {/* mur latéral (dans l'ombre) */}
      <path d="M104 76 H150 V128 H104Z" fill="url(#gb-side)" />
      {[118, 138].map((wx) => (
        <g key={wx}>
          <rect x={wx - 7} y="88" width="14" height="14" rx="1.5" fill="url(#gb-light)" stroke="#fff" strokeWidth="2" />
          <path d={`M${wx} 88 V102 M${wx - 7} 95 H${wx + 7}`} stroke="#fff" strokeWidth="1.4" />
          <path d={`M${wx - 9} 104 q9 4 18 0`} stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <Peppermint x={112} y={116} r={4.5} />
      <Peppermint x={142} y={116} r={4.5} rot={40} />
      <path d="M127 128 V112 q0 -5 5 -5 q5 0 5 5" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M127 128 V112 q0 -5 5 -5 q5 0 5 5" stroke="#d01c2a" strokeWidth="3" fill="none" strokeDasharray="2 2.4" />

      {/* pan de toit en tuiles de chocolat */}
      <path d="M62 32 H130 L156 76 H100Z" fill="url(#gb-roof)" />
      {rows.map((r, k) => (
        <path key={k} d={`M${r.x1} ${r.y} H${r.x2}`} stroke="#fff" strokeWidth="3.2" strokeDasharray="0.1 6" strokeLinecap="round" />
      ))}
      {rows.map((r, k) => (
        <path key={`s${k}`} d={`M${r.x1 + 2} ${r.y + 3} H${r.x2 - 2}`} stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      ))}
      {/* cheminée */}
      <rect x="116" y="18" width="13" height="24" fill="#9a5a28" />
      <rect x="114" y="14" width="17" height="6" rx="2" fill="#fbfbff" />
      <path d="M116 26 h13 M116 34 h13 M122 20 v6 M119 26 v8 M125 26 v8" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
      {/* neige en glaçage qui coule de la gouttière */}
      <path
        d="M98 74 H158 V78 q-3 0 -3 6 q-2 3 -4 0 q0 -6 -5 -5 q-3 0 -3 8 q-2 3 -4 0 q0 -8 -5 -7 q-4 0 -4 5 q-2 3 -4 0 q0 -5 -5 -5 q-3 0 -3 9 q-2 3 -4 0 q0 -9 -5 -8 q-4 0 -4 4 q-2 3 -4 0 q0 -4 -4 -4 H98Z"
        fill="#fbfbff"
      />
      <path d="M62 32 H130" stroke="#fbfbff" strokeWidth="5" strokeLinecap="round" />
      {[72, 86, 100, 114].map((x, k) => (
        <path key={x} d={`M${x - 4} 31 q4 -9 8 0z`} fill={GB_GUMDROPS[k]} />
      ))}

      {/* pignon avant */}
      <path d="M28 76 L66 38 L104 76 V128 H28Z" fill="url(#gb-front)" />
      {/* texture pain d'épices */}
      {[
        [38, 90], [46, 112], [92, 92], [88, 116], [56, 70], [76, 70], [40, 122], [96, 104],
      ].map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r="0.9" fill="#7d4720" opacity="0.6" />
      ))}
      {/* bord du toit + guirlande de glaçage sous le pignon */}
      <path d="M22 80 L66 34 L110 80" stroke="#fbfbff" strokeWidth="6" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M32 80 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0" stroke="#fbfbff" strokeWidth="2" fill="none" />
      {/* œil-de-bœuf */}
      <circle cx="66" cy="60" r="8" fill="url(#gb-light)" stroke="#fbfbff" strokeWidth="2.4" />
      <path d="M66 52 V68 M58 60 H74" stroke="#fbfbff" strokeWidth="1.4" />
      {/* fenêtres avant */}
      {[44, 88].map((wx) => (
        <g key={wx}>
          <rect x={wx - 8} y="88" width="16" height="16" rx="2" fill="url(#gb-light)" stroke="#fbfbff" strokeWidth="2.2" />
          <path d={`M${wx} 88 V104 M${wx - 8} 96 H${wx + 8}`} stroke="#fbfbff" strokeWidth="1.4" />
          <path d={`M${wx - 11} 107 q11 5 22 0`} stroke="#fbfbff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <circle cx={wx - 11} cy={107} r="2" fill="#d01c2a" />
          <circle cx={wx + 11} cy={107} r="2" fill="#2a8a5a" />
        </g>
      ))}
      {/* porte cintrée en chocolat + couronne */}
      <path d="M56 128 V108 a10 10 0 0 1 20 0 V128Z" fill="#5a2e14" stroke="#fbfbff" strokeWidth="2.2" />
      <path d="M66 99 V128" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
      <circle cx="71" cy="118" r="1.6" fill="#ffd166" />
      <circle cx="66" cy="107" r="4" fill="none" stroke="#2a8a5a" strokeWidth="2.2" />
      <circle cx="66" cy="111" r="1.2" fill="#d01c2a" />
      {/* sucres d'orge de part et d'autre de la porte */}
      {[50, 82].map((x) => (
        <g key={x}>
          <path d={`M${x} 128 V112 q0 -5 ${x < 66 ? -5 : 5} -5`} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d={`M${x} 128 V112 q0 -5 ${x < 66 ? -5 : 5} -5`} stroke="#d01c2a" strokeWidth="3" fill="none" strokeDasharray="2 2.4" />
        </g>
      ))}
      {/* bonbons gélifiés au pied des murs */}
      {[32, 40, 92, 100, 108, 120, 132, 146].map((x, k) => (
        <path key={x} d={`M${x - 3.5} 128 q3.5 -9 7 0z`} fill={GB_GUMDROPS[k % GB_GUMDROPS.length]} />
      ))}
    </svg>
  );
}

// --------------------------------------------------------------------------- liste d'idées cadeaux
// feuille de bloc-notes (texte HTML pour rester lisible et défilable), une rubrique par participant
export type SaveIdeas = (participantId: string, ideas: [string, string, string]) => Promise<void>;

// C'est ici (et plus dans la barre de navigation) que chacun note ses idées : ✎ à côté
// de son prénom ouvre trois lignes à remplir directement sur la feuille.
// Tout le monde lit la liste ; seule la personne connectée peut modifier SES idées.
function GiftListArt({
  ideas,
  onSave,
  meId,
  onLogin,
}: {
  ideas: GiftIdeaRow[];
  onSave?: SaveIdeas;
  meId?: string | null;
  onLogin?: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<[string, string, string]>(["", "", ""]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const start = (p: GiftIdeaRow) => {
    setEditing(p.id);
    setDraft([p.giftIdea1 ?? "", p.giftIdea2 ?? "", p.giftIdea3 ?? ""]);
    setFailed(false);
  };
  const save = async () => {
    if (!editing || !onSave) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(editing, draft.map((s) => s.trim()) as [string, string, string]);
      setEditing(null);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="ki-list-sheet">
      <span className="ki-list-tape" aria-hidden />
      <div className="ki-list-paper">
        <h3>Idées cadeaux</h3>
        {ideas.length === 0 && <p className="ki-list-empty">La liste est encore vide…</p>}
        <ul>
          {ideas.map((p) => {
            const list = ideasOf(p);
            if (editing === p.id)
              return (
                <li key={p.id}>
                  <strong>{capName(p.name)}</strong>
                  {draft.map((v, i) => (
                    <input
                      key={i}
                      className="ki-list-input"
                      value={v}
                      maxLength={120}
                      autoFocus={i === 0}
                      placeholder={`idée n° ${i + 1}…`}
                      aria-label={`Idée cadeau ${i + 1} de ${capName(p.name)}`}
                      onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? e.target.value : x)) as [string, string, string])}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") save();
                        if (e.key === "Escape") setEditing(null);
                      }}
                    />
                  ))}
                  <div className="ki-list-actions">
                    {failed && <span className="ki-list-error">oups, pas enregistré</span>}
                    <button type="button" onClick={() => setEditing(null)} disabled={saving}>
                      Annuler
                    </button>
                    <button type="button" className="is-main" onClick={save} disabled={saving}>
                      {saving ? "…" : "Enregistrer"}
                    </button>
                  </div>
                </li>
              );
            return (
              <li key={p.id}>
                <strong>
                  {capName(p.name)}
                  {onSave && p.id === meId && (
                    <button type="button" className="ki-list-edit" aria-label={`Modifier les idées de ${capName(p.name)}`} onClick={() => start(p)}>
                      ✎
                    </button>
                  )}
                </strong>
                {list.length ? (
                  <ul>
                    {list.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="ki-list-empty">pas encore d&apos;idée</p>
                )}
              </li>
            );
          })}
        </ul>
        {!meId && onLogin && (
          <button type="button" className="ki-list-login" onClick={onLogin}>
            Tu participes ? Connecte-toi pour noter tes idées
          </button>
        )}
      </div>
    </div>
  );
}

export default function KitchenCloseup({
  day,
  onClose,
  ideas = [],
  onSaveIdeas,
  meId = null,
  onLogin,
}: {
  day: number;
  onClose: () => void;
  ideas?: GiftIdeaRow[];
  onSaveIdeas?: SaveIdeas;
  meId?: string | null;
  onLogin?: () => void;
}) {
  const info = CLOSEUPS[day];
  if (!info) return null;
  return (
    <div className="ki-zoom" onClick={onClose}>
      {/* toucher l'objet ne ferme pas (la boule à neige se manipule) : on ferme autour ou avec ✕ */}
      <figure className="ki-zoom-card" onClick={(e) => e.stopPropagation()}>
        <div className={`ki-zoom-art ${day === 8 ? "is-dark" : ""} ${[9, 13, 14, 17, 18].includes(day) ? "is-wide" : ""} ${[10, 15, 19, 20].includes(day) ? "is-tall" : ""} ${day === GIFT_LIST ? "is-paper" : ""}`}>
          {day === GIFT_LIST && <GiftListArt ideas={ideas} onSave={onSaveIdeas} meId={meId} onLogin={onLogin} />}
          {day === 4 && <StockingsArt />}
          {day === 5 && <PlushSnowmanArt />}
          {day === 6 && <SaintNicolasArt />}
          {day === 7 && <MittArt />}
          {day === 8 && <SnowGlobe width="min(62vw, 40dvh, 320px)" />}
          {day === 9 && <GreetingCardsArt />}
          {day === 10 && <NutcrackerArt />}
          {day === 11 && <BowArt />}
          {day === 12 && <BellsArt />}
          {day === 13 && <SignArt />}
          {day === 14 && <PuppyArt />}
          {day === 15 && <LanternArt />}
          {day === 16 && <TowelArt />}
          {day === 17 && <TrainArt />}
          {day === 18 && <CranberryGarlandArt backdrop />}
          {day === 19 && <WindowLightsArt backdrop />}
          {day === 20 && <CandyJarArt />}
          {day === 21 && <GingerbreadHouseArt />}
        </div>
        <figcaption className="ki-plaque">
          <strong>{info.title}</strong>
          <span>{info.subtitle}</span>
        </figcaption>
      </figure>
      <button className="ki-zoom-close" aria-label="Fermer" onClick={onClose}>
        ✕
      </button>
      <style jsx global>{`
        .ki-zoom {
          position: absolute;
          inset: 0;
          z-index: 10;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: calc(var(--header-height) + 1rem) 1rem 1.5rem;
          background: radial-gradient(circle at 50% 45%, rgba(90, 50, 20, 0.75), rgba(20, 10, 4, 0.92));
          backdrop-filter: blur(3px);
          cursor: zoom-out;
          animation: ki-zoom-fade 0.3s ease-out;
        }
        .ki-zoom-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          animation: ki-zoom-in 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.05);
        }
        .ki-zoom-art {
          width: min(72vw, 360px, calc((100dvh - var(--header-height) - 9rem) * 0.72));
          padding: 1.2rem;
          border-radius: 1.4rem;
          background: radial-gradient(circle at 50% 35%, #fffaf0, #f1e2c0 70%, #e5cfa2);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5), inset 0 0 0 4px #c99532, inset 0 0 30px rgba(160, 110, 40, 0.25);
        }
        .ki-zoom-art.is-dark {
          background: radial-gradient(circle at 50% 50%, #2a1a3a, #120a1f);
          width: auto;
          padding: 1.6rem 1.6rem 1rem;
        }
        .ki-zoom-art.is-wide {
          width: min(92vw, 640px);
        }
        .ki-zoom-art.is-tall {
          width: min(46vw, 200px, calc((100dvh - var(--header-height) - 9rem) * 0.36));
        }
        .ki-zoom-art.is-paper {
          width: min(88vw, 420px);
          padding: 0;
          background: none;
          box-shadow: none;
          cursor: auto;
        }
        .ki-list-sheet {
          position: relative;
          transform: rotate(-1.2deg);
          box-shadow: 0 18px 32px rgba(0, 0, 0, 0.5), 0 2px 4px rgba(0, 0, 0, 0.3);
          border-radius: 2px;
        }
        .ki-list-tape {
          position: absolute;
          z-index: 1;
          top: -0.7rem;
          left: 50%;
          width: 5.5rem;
          height: 1.5rem;
          transform: translateX(-50%) rotate(3deg);
          background: rgba(238, 222, 176, 0.75);
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
        }
        .ki-list-paper {
          --line: 1.75rem;
          max-height: calc(100dvh - var(--header-height) - 10rem);
          overflow: auto;
          padding: var(--line) 1.2rem var(--line) 2.8rem;
          text-align: left;
          color: #24345f;
          font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive;
          font-size: 1rem;
          line-height: var(--line);
          background-color: #fffdf3;
          background-image:
            linear-gradient(90deg, transparent 2.1rem, rgba(208, 28, 42, 0.45) 2.1rem, rgba(208, 28, 42, 0.45) calc(2.1rem + 2px), transparent 0),
            repeating-linear-gradient(180deg, transparent 0 calc(var(--line) - 1px), rgba(60, 110, 170, 0.28) calc(var(--line) - 1px) var(--line));
          background-attachment: local;
        }
        .ki-list-paper h3 {
          margin: 0;
          font-size: 1.35rem;
          line-height: var(--line);
          color: #c0161f;
        }
        .ki-list-paper ul {
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .ki-list-paper strong {
          display: block;
          color: #1f6b45;
        }
        .ki-list-paper li li::before {
          content: "☐";
          margin-right: 0.45rem;
          color: #8a6520;
        }
        .ki-list-paper li li {
          padding-left: 0.6rem;
        }
        .ki-list-paper button {
          font: inherit;
          cursor: pointer;
        }
        .ki-list-edit {
          margin-left: 0.5rem;
          padding: 0 0.35rem;
          border-radius: 999px;
          color: #8a6520;
          font-size: 0.95rem;
          line-height: 1.3rem;
          vertical-align: middle;
        }
        .ki-list-edit:hover,
        .ki-list-edit:focus-visible {
          background: rgba(201, 149, 50, 0.2);
        }
        .ki-list-input {
          display: block;
          width: 100%;
          height: var(--line);
          padding: 0 0 0 0.6rem;
          border: 0;
          outline: none;
          background: transparent;
          font: inherit;
          color: #24345f;
        }
        .ki-list-input:focus {
          background: rgba(255, 209, 102, 0.22);
        }
        .ki-list-input::placeholder {
          color: #b3aec0;
          font-style: italic;
        }
        .ki-list-actions {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: 0.5rem;
          height: var(--line);
          font-size: 0.85rem;
        }
        .ki-list-actions button {
          padding: 0 0.7rem;
          line-height: 1.4rem;
          border-radius: 4px;
          border: 1px solid #c9bfa8;
          background: #fffaf0;
          color: #5a4a30;
        }
        .ki-list-actions button.is-main {
          border-color: #9e0f18;
          background: #c0161f;
          color: #fff;
        }
        .ki-list-actions button:disabled {
          opacity: 0.6;
          cursor: wait;
        }
        .ki-list-error {
          color: #c0161f;
          font-style: italic;
        }
        .ki-list-login {
          display: block;
          margin-top: 0;
          padding: 0;
          color: #c0161f;
          text-align: left;
          text-decoration: underline wavy rgba(192, 22, 31, 0.5);
          text-underline-offset: 4px;
          background: none;
          border: 0;
        }
        .ki-list-empty {
          margin: 0;
          padding-left: 0.6rem;
          color: #9a95a8;
          font-style: italic;
        }
        .ki-zoom-art svg {
          width: 100%;
          height: auto;
          display: block;
        }
        .ki-plaque {
          margin-top: 0.9rem;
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
        .ki-plaque strong {
          font-size: 0.95rem;
          font-style: italic;
        }
        .ki-zoom-close {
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
        @keyframes ki-zoom-fade {
          from { opacity: 0; }
        }
        @keyframes ki-zoom-in {
          from { transform: translateY(-10%) scale(0.3); opacity: 0.4; }
          to { transform: none; opacity: 1; }
        }
      `}</style>
    </div>
  );
}
