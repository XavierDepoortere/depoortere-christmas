"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { playEffect } from "@/lib/sound";
import XmasCard, { CARD_DEFS, CardBack, CardMini } from "../cards/XmasCard";
import { SPECIAL_CARD, isSpecialCard, ALBUM, RARITY_LABEL, RARITY_ORDER, RARITY_PAGE, RARITY_SYMBOL, type CardRarity } from "../cards/collection";
import { takeAlbumGift, takeBoxCard, useAlbumGiftTaken, useBoxCardTaken } from "../cards/boxCard";
import { rng } from "@/lib/rng";
import { takeDoorKey, useDoorKey } from "./doorKey";
import { useAlbumCopies } from "../cards/pocket";
import { grantSachet } from "../cards/sachets";

// Bibliothèque du salon : un seul dessin, deux projections.
//  - dans la pièce : plaquée en perspective sur le mur de côté (HouseInterior) ;
//  - en gros plan : vue de face (BookcaseArt).
// Repère commun : u ∈ [0, 1] le long d'une étagère (0 = côté fond / gauche), Y = hauteur
// comme sur le mur du fond (0 en haut, 600 au sol).

export type Project = (u: number, Y: number) => [number, number];
type Props = {
  P: Project;
  /** échelle apparente à la position u (1 = taille du mur du fond) */
  f: (u: number) => number;
  id: string;
  /** index (dans ITEMS) du livre soulevé sous le doigt */
  lifted?: number | null;
};

export const BOOKCASE = { top: 205, rows: [205, 292, 379, 466, 555], base: 600 };

const BOOK_COLORS = ["#7a1c1c", "#1f4d3a", "#2a3f6b", "#8a5a1e", "#5a2a4a", "#3a5a2a", "#a8322a", "#24242a", "#6b4a2a", "#b8862e", "#2f5f5a", "#8e3a52"];

type Item =
  | { kind: "book"; u0: number; u1: number; Yt: number; Yb: number; c: string; band: number; lean: number; album?: boolean }
  // petite boîte couchée, j-ième de la pile (0 = en bas) ; Yb = planche sur laquelle repose la pile
  | { kind: "box"; u0: number; u1: number; Yb: number; j: number; c: string }
  | { kind: "deco"; type: "photo" | "pinecones" | "bauble"; u: number; Yb: number };

// rangement de chaque étagère : livres, avec quelques objets et une pile couchée
// album de collection : le livre violet sans liseré doré, 3e étagère (index 2)
// (même violet, même taille que les livres ordinaires : seule l'absence de liseré le distingue)
const ALBUM_BOOK = { row: 2, at: 0.3, w: 0.034, color: "#5a2a4a", height: 0.78 };
// violet des livres ordinaires : sur l'étagère de l'album, ils ont toujours un liseré
const PLAIN_VIOLETS = ["#5a2a4a", "#8e3a52"];

const LAYOUT: { from: number; to: number; deco?: { type: "photo" | "pinecones" | "bauble"; at: number; w: number }; stack?: [number, number]; lean?: boolean }[] = [
  { from: 0.02, to: 0.98 },
  { from: 0.02, to: 0.98, stack: [0.02, 0.2], deco: { type: "photo", at: 0.84, w: 0.2 } },
  { from: 0.02, to: 0.98, deco: { type: "pinecones", at: 0.62, w: 0.2 } },
  { from: 0.02, to: 0.98, deco: { type: "bauble", at: 0.3, w: 0.14 } },
];

function layout(): Item[] {
  const r = rng(77);
  const items: Item[] = [];
  LAYOUT.forEach((row, k) => {
    const Yb = BOOKCASE.rows[k + 1] - 5; // posé sur la planche
    const room = BOOKCASE.rows[k + 1] - BOOKCASE.rows[k] - 12;
    const busy: [number, number][] = [];
    if (row.deco) {
      const { at, w, type } = row.deco;
      busy.push([at - w / 2, at + w / 2]);
      items.push({ kind: "deco", type, u: at, Yb });
    }
    if (k === ALBUM_BOOK.row) {
      const { at, w, color } = ALBUM_BOOK;
      busy.push([at, at + w]);
      items.push({ kind: "book", u0: at, u1: at + w, Yt: Yb - room * ALBUM_BOOK.height, Yb, c: color, band: 0.95, lean: 0, album: true });
    }
    if (row.stack) {
      busy.push(row.stack);
      const [u0, u1] = row.stack;
      [0, 1, 2].forEach((j) => items.push({ kind: "box", u0, u1, Yb, j, c: BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)] }));
    }
    let u = row.from;
    let leaned = false;
    while (u < row.to) {
      const hit = busy.find(([a, b]) => u + 0.01 > a && u < b);
      if (hit) {
        // livre penché contre l'objet (une fois par étagère qui en veut un)
        if (row.lean && !leaned) {
          leaned = true;
          const w = 0.03;
          items.push({ kind: "book", u0: hit[0] - w - 0.004, u1: hit[0] - 0.004, Yt: Yb - room * 0.85, Yb, c: "#8e3a52", band: 0.6, lean: 0.05 });
        }
        u = hit[1] + 0.012;
        continue;
      }
      let w = 0.022 + r() * 0.024;
      // ne pas déborder sur l'emplacement suivant (album, objet, pile) : on raccourcit le livre,
      // ou s'il ne reste pas la place d'un livre, on saute après l'emplacement
      const next = busy.filter(([a]) => a >= u).sort((x, y) => x[0] - y[0])[0];
      if (next && u + w > next[0] - 0.003) {
        w = next[0] - 0.003 - u;
        if (w < 0.018) {
          u = next[1] + 0.012;
          continue;
        }
      }
      if (u + w > row.to) break;
      // de temps en temps un petit vide (serre-livres implicite)
      if (r() < 0.05) {
        u += 0.02;
        continue;
      }
      const c = BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)];
      let band = r();
      // sur l'étagère de l'album, aucun autre livre violet sans liseré : l'album reste unique
      if (k === ALBUM_BOOK.row && PLAIN_VIOLETS.includes(c) && band >= 0.65) band *= 0.6;
      items.push({
        kind: "book",
        u0: u,
        u1: u + w,
        Yt: Yb - room * (0.6 + r() * 0.36),
        Yb,
        c,
        band,
        lean: 0,
      });
      u += w + 0.003;
    }
  });
  return items;
}

// rangement fixe (même tirage pseudo-aléatoire partout) : calculé une fois
const ITEMS = layout();

// Titres des livres (couverture vue en gros plan), attribués dans l'ordre des livres
const TITLES = [
  "Contes de Noël",
  "Un chant de Noël",
  "Casse-Noisette",
  "La Reine des neiges",
  "Le Sapin",
  "La Petite Fille aux allumettes",
  "Recettes de Noël",
  "Nuit d'hiver",
  "Les Lutins du Père Noël",
  "Voyage au pôle Nord",
  "Poèmes d'hiver",
  "Album de famille",
  "Les Rennes du Père Noël",
  "Le Grand Livre des jouets",
  "Histoires au coin du feu",
  "La Veillée",
];
const ORNAMENTS = ["star", "flake", "holly", "tree", "bell"] as const;
type OrnamentType = (typeof ORNAMENTS)[number];
const BOOK_INFO = new Map<number, { title: string; ornament: OrnamentType }>();
{
  let n = 0;
  ITEMS.forEach((it, k) => {
    if (it.kind !== "book") return;
    if (it.album) {
      BOOK_INFO.set(k, { title: "Album de collection", ornament: "star" });
      return;
    }
    BOOK_INFO.set(k, { title: TITLES[n % TITLES.length], ornament: ORNAMENTS[(n * 3) % ORNAMENTS.length] });
    n++;
  });
}

const quad = (P: Project, u0: number, u1: number, Y0: number, Y1: number, du = 0) => {
  const pts = [P(u0 + du, Y0), P(u1 + du, Y0), P(u1, Y1), P(u0, Y1)];
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
};

// --------------------------------------------------------------------------- objets décoratifs
// dessinés de face dans un petit repère (origine = milieu du bas, y vers le haut négatif)
function Deco({ type }: { type: "photo" | "pinecones" | "bauble" }) {
  switch (type) {
    case "photo":
      return (
        <g>
          <path d="M6 0 l6 -14" stroke="#7d5a1c" strokeWidth="1.6" />
          <rect x="-13" y="-34" width="26" height="32" rx="1.5" fill="#c99532" />
          {/* vieille photo de famille, sépia (public/paintings/biblio-photo.jpg) */}
          <image href="/paintings/biblio-photo.jpg" x="-10" y="-31" width="20" height="26" preserveAspectRatio="xMidYMid slice" />
          <path d="M-13 -34 h26" stroke="#f6dc95" strokeWidth="1" />
        </g>
      );
    case "pinecones":
      return (
        <g>
          {/* coupelle en bois */}
          <path d="M-18 -7 Q0 5 18 -7 Z" fill="#6b3a18" />
          <ellipse cx="0" cy="-7" rx="18" ry="2.6" fill="#8a5228" />
          {[
            [-8, -8, -28, 0.9],
            [8, -8, 26, 0.9],
            [0, -9, 0, 1],
          ].map(([x, y, a, sc], k) => (
            <g key={k} transform={`translate(${x} ${y}) rotate(${a}) scale(${sc})`}>
              {/* silhouette en goutte, pointe en haut */}
              <path d="M0 -22 Q7 -14 6.5 -6 Q6 0 0 1 Q-6 0 -6.5 -6 Q-7 -14 0 -22Z" fill="#6b3f1c" />
              {/* écailles en quinconce, bouts dorés (pomme de pin dorée) */}
              {[
                [0, -18, 2.2], [-2.6, -14.5, 2.6], [2.6, -14.5, 2.6], [-4, -10.5, 2.8], [0, -11, 2.8], [4, -10.5, 2.8],
                [-3, -6.5, 3], [3, -6.5, 3], [-5, -3, 2.6], [0, -3, 3], [5, -3, 2.6],
              ].map(([sx, sy, r], j) => (
                <g key={j}>
                  <path d={`M${sx - r} ${sy} Q${sx} ${sy + r * 1.3} ${sx + r} ${sy} Q${sx} ${sy + r * 0.4} ${sx - r} ${sy}Z`} fill="#c99532" />
                  <path d={`M${sx - r * 0.6} ${sy + r * 0.35} Q${sx} ${sy + r * 0.95} ${sx + r * 0.6} ${sy + r * 0.35}`} stroke="#f6dc95" strokeWidth="0.5" fill="none" />
                </g>
              ))}
            </g>
          ))}
        </g>
      );
    case "bauble":
      return (
        <g>
          <path d="M-7 0 L-4 -5 H4 L7 0Z" fill="#c99532" />
          <circle cy="-16" r="11" fill="#b3121f" />
          <circle cy="-16" r="11" fill="none" stroke="#7a0c14" strokeWidth="0.8" />
          <path d="M-10 -14 Q0 -10 10 -14" stroke="#f6dc95" strokeWidth="1.4" fill="none" />
          <rect x="-2.5" y="-30" width="5" height="4" rx="1" fill="#c99532" />
          <ellipse cx="-4" cy="-21" rx="3" ry="2" fill="#fff" opacity="0.55" transform="rotate(-30 -4 -21)" />
        </g>
      );
  }
}

// --------------------------------------------------------------------------- guirlande de sapin
// deux festons sur le dessus, pans qui retombent aux deux bouts, aiguilles, lumières, boules, nœuds
function Garland({ P, f, id }: Props) {
  const parts = useMemo(() => {
    const r = rng(19);
    const Y0 = BOOKCASE.top - 30;
    // point du feston à t ∈ [0, 1]
    const along = (t: number): [number, number] => [-0.04 + 1.08 * t, Y0 + 15 * Math.abs(Math.sin(2 * Math.PI * t))];
    const pts: [number, number][] = [];
    for (let k = 0; k <= 70; k++) pts.push(along(k / 70));
    // pans qui retombent le long des montants
    const tails: [number, number][] = [];
    for (let k = 1; k <= 12; k++) {
      tails.push([-0.05 - k * 0.0015, Y0 + k * 5]);
      tails.push([1.05 + k * 0.0015, Y0 + k * 5]);
    }
    const all = [...pts, ...tails];
    const needles = all.flatMap(([u, Y]) =>
      Array.from({ length: 7 }, () => ({ u, Y, a: r() * Math.PI * 2, l: 5 + r() * 5, c: ["#174f33", "#1f6b45", "#2a8a5a", "#2f7a4a"][Math.floor(r() * 4)] })),
    );
    const lights = pts.filter((_, k) => k % 5 === 2).map(([u, Y], k) => ({ u, Y: Y + 3, c: ["#ffd166", "#ff8a5a", "#fff3c2"][k % 3], d: (k * 0.37) % 2 }));
    const balls = pts.filter((_, k) => k % 12 === 6).map(([u, Y], k) => ({ u, Y: Y + 9, c: ["#c0161f", "#e0b04a", "#c0161f", "#2a5f9e", "#e0b04a", "#c0161f"][k % 6] }));
    const bows = [along(0), along(0.5), along(1)];
    return { needles, lights, balls, bows };
  }, []);
  return (
    <g>
      {parts.needles.map((n, k) => {
        const [x, y] = P(n.u, n.Y);
        const s = f(n.u);
        return (
          <path
            key={k}
            d={`M${x.toFixed(1)} ${y.toFixed(1)} l${(Math.cos(n.a) * n.l * s).toFixed(1)} ${(Math.sin(n.a) * n.l * 0.7 * s).toFixed(1)}`}
            stroke={n.c}
            strokeWidth={2.2 * s}
            strokeLinecap="round"
          />
        );
      })}
      {parts.balls.map((b, k) => {
        const [x, y] = P(b.u, b.Y);
        const s = f(b.u);
        return (
          <g key={k}>
            <circle cx={x} cy={y} r={4.5 * s} fill={b.c} />
            <circle cx={x - 1.4 * s} cy={y - 1.5 * s} r={1.4 * s} fill="#fff" opacity="0.6" />
          </g>
        );
      })}
      {parts.lights.map((l, k) => {
        const [x, y] = P(l.u, l.Y);
        const s = f(l.u);
        return (
          <g key={k} className="bk-light" style={{ animationDelay: `${l.d}s` }}>
            <circle cx={x} cy={y} r={5 * s} fill={l.c} opacity="0.3" filter={`url(#${id}-glow)`} />
            <circle cx={x} cy={y} r={2 * s} fill={l.c} />
          </g>
        );
      })}
      {parts.bows.map(([u, Y], k) => {
        const [x, y] = P(u, Y);
        const s = f(u);
        return (
          <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
            <path d="M0 0 q-10 -8 -11 1 q2 5 11 -1z M0 0 q10 -8 11 1 q-2 5 -11 -1z" fill="#c0161f" stroke="#8e0f17" strokeWidth="0.7" />
            <path d="M-1 1 l-4 11 l3 -1 l1 3z M1 1 l4 11 l-3 -1 l-1 3z" fill="#a8101c" />
            <circle r="2.2" fill="#8e0f17" />
          </g>
        );
      })}
    </g>
  );
}

// --------------------------------------------------------------------------- bibliothèque
export function Bookcase({ P, f, id, lifted = null }: Props) {
  const items = ITEMS;
  const { rows, top, base } = BOOKCASE;
  const L = -0.07; // montant gauche (côté fond)
  const R = 1.07; // montant droit (côté pièce)
  return (
    <g>
      <defs>
        <filter id={`${id}-glow`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>
      {/* ombre portée sur le mur */}
      <polygon points={quad(P, L - 0.02, R + 0.02, top - 30, base + 2)} fill="rgba(0,0,0,0.3)" />
      {/* fond des casiers + ombre sous chaque planche */}
      <polygon points={quad(P, 0, 1, top, rows[rows.length - 1])} fill="#24120a" />
      {rows.slice(0, -1).map((Y) => (
        <g key={Y}>
          <polygon points={quad(P, 0, 1, Y, Y + 14)} fill="rgba(0,0,0,0.35)" />
          <polygon points={quad(P, 0, 1, Y + 14, Y + 30)} fill="rgba(0,0,0,0.15)" />
        </g>
      ))}

      {/* livres, piles, objets */}
      {items.map((it, k) => {
        if (it.kind === "book") {
          const h = it.Yb - it.Yt;
          return (
            <g key={k} className={k === lifted ? "bk-lifted" : undefined}>
              <polygon points={quad(P, it.u0, it.u1, it.Yt, it.Yb, it.lean)} fill={it.c} />
              {!it.lean && it.band < 0.65 && (
                <>
                  <polygon points={quad(P, it.u0, it.u1, it.Yt + 6, it.Yt + 8)} fill="#e0b04a" opacity="0.85" />
                  <polygon points={quad(P, it.u0, it.u1, it.Yb - 9, it.Yb - 7)} fill="#e0b04a" opacity="0.85" />
                </>
              )}
              {!it.lean && it.band >= 0.65 && it.band < 0.85 && (
                <polygon points={quad(P, it.u0 + 0.004, it.u1 - 0.004, it.Yt + h * 0.3, it.Yt + h * 0.45)} fill="#f4ead6" opacity="0.8" />
              )}
              {/* arrondi du dos : reflet à gauche, ombre à droite */}
              <polygon points={quad(P, it.u0, it.u0 + (it.u1 - it.u0) * 0.25, it.Yt + 1, it.Yb, it.lean)} fill="rgba(255,255,255,0.13)" />
              <polygon points={quad(P, it.u1 - (it.u1 - it.u0) * 0.2, it.u1, it.Yt + 1, it.Yb, it.lean)} fill="rgba(0,0,0,0.25)" />
            </g>
          );
        }
        if (it.kind === "box") {
          const Y1 = it.Yb - it.j * 9;
          const inset = it.j * 0.012;
          return (
            // la boîte sous le doigt glisse sur le côté (hors de la pile)
            <g key={k} className={k === lifted ? "bk-slid" : undefined}>
              <polygon points={quad(P, it.u0 + inset, it.u1 - inset * 0.5, Y1 - 9, Y1)} fill={it.c} />
              <polygon points={quad(P, it.u0 + inset, it.u1 - inset * 0.5, Y1 - 6, Y1 - 5)} fill="#e0b04a" opacity="0.7" />
              <polygon points={quad(P, it.u0 + inset, it.u1 - inset * 0.5, Y1 - 9, Y1 - 8)} fill="rgba(255,255,255,0.18)" />
            </g>
          );
        }
        const [x, y] = P(it.u, it.Yb);
        return (
          <g key={k} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${f(it.u).toFixed(3)})`}>
            <Deco type={it.type} />
          </g>
        );
      })}

      {/* planches : épaisseur + chant clair */}
      {rows.map((Y, k) => (
        <g key={Y}>
          <polygon points={quad(P, L + 0.02, R - 0.02, Y - (k === 0 ? 12 : 6), Y + 2)} fill="#6b3a18" />
          <polygon points={quad(P, L + 0.02, R - 0.02, Y - (k === 0 ? 12 : 6), Y - (k === 0 ? 10 : 4.5))} fill="#9a5a2a" />
        </g>
      ))}
      {/* socle avec moulure */}
      <polygon points={quad(P, L + 0.02, R - 0.02, rows[rows.length - 1], base)} fill="#5a3014" />
      <polygon points={quad(P, L + 0.05, R - 0.05, rows[rows.length - 1] + 12, base - 10)} fill="#4a2410" />
      <polygon points={quad(P, L + 0.05, R - 0.05, rows[rows.length - 1] + 12, rows[rows.length - 1] + 14)} fill="#8a5228" />
      {/* montants, avec reflet */}
      <polygon points={quad(P, L, 0, top - 12, base)} fill="#6b3a18" />
      <polygon points={quad(P, 1, R, top - 12, base)} fill="#7a4420" />
      <polygon points={quad(P, 1.005, 1.02, top - 12, base)} fill="rgba(255,220,170,0.25)" />
      <polygon points={quad(P, L + 0.005, L + 0.015, top - 12, base)} fill="rgba(255,220,170,0.15)" />
      {/* corniche à deux étages */}
      <polygon points={quad(P, L - 0.03, R + 0.03, top - 26, top - 16)} fill="#7a4420" />
      <polygon points={quad(P, L - 0.03, R + 0.03, top - 26, top - 24)} fill="#a8703c" />
      <polygon points={quad(P, L - 0.01, R + 0.01, top - 16, top - 11)} fill="#5a3014" />

      <Garland P={P} f={f} id={id} />
    </g>
  );
}

// Gros plan : la même bibliothèque, de face. Sur le mur de côté, u = 0 est au fond, donc à
// droite à l'écran : on garde le même sens (u = 0 à droite) pour que les deux vues se ressemblent.
const FRONT = { x0: 40, w: 220 };
const frontP: Project = (u, Y) => [FRONT.x0 + (1 - u) * FRONT.w, Y];
// livre (ou petite boîte) sous le point (x, Y) du gros plan : rangée d'après Y, puis le plus proche en x ;
// les boîtes étant empilées au même endroit, on prend celle dont la hauteur est la plus proche de Y
function bookAt(x: number, Y: number): number | null {
  const { rows } = BOOKCASE;
  const row = rows.findIndex((r, k) => k < rows.length - 1 && Y >= r - 8 && Y < rows[k + 1]);
  if (row < 0) return null;
  const Yb = rows[row + 1] - 5;
  let best: number | null = null;
  let bestD = 14; // tolérance (unités du gros plan) : un doigt entre deux livres prend le plus proche
  ITEMS.forEach((it, k) => {
    if ((it.kind !== "book" && it.kind !== "box") || it.Yb !== Yb) return;
    const [xa] = frontP(it.u0, Yb);
    const [xb] = frontP(it.u1, Yb);
    const lo = Math.min(xa, xb);
    const hi = Math.max(xa, xb);
    let d = x < lo ? lo - x : x > hi ? x - hi : 0;
    if (it.kind === "box") {
      const mid = it.Yb - it.j * 9 - 4.5; // milieu de la boîte en hauteur
      if (Y < mid - 60) return; // bien au-dessus de la pile : pas une boîte
      // boîte du haut : prend aussi tout ce qui est au-dessus d'elle
      const dy = it.j === 2 && Y < mid ? 0 : Math.abs(Y - mid);
      d += dy;
    }
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  });
  return best;
}

// Motif doré de la couverture
function Ornament({ type, color }: { type: OrnamentType; color: string }) {
  switch (type) {
    case "star":
      return <polygon points="0,-18 5,-6 18,-6 7,2 11,15 0,7 -11,15 -7,2 -18,-6 -5,-6" fill={color} />;
    case "flake":
      return (
        <g stroke={color} strokeWidth="2.4" strokeLinecap="round">
          <path d="M0 -18 V18 M-15.6 -9 L15.6 9 M-15.6 9 L15.6 -9" />
          <path d="M0 -18 l-4 4 M0 -18 l4 4 M0 18 l-4 -4 M0 18 l4 -4 M-15.6 -9 l5.5 -1 M-15.6 -9 l1.5 5 M15.6 9 l-5.5 1 M15.6 9 l-1.5 -5 M-15.6 9 l1.5 -5 M-15.6 9 l5.5 1 M15.6 -9 l-1.5 5 M15.6 -9 l-5.5 -1" />
        </g>
      );
    case "holly":
      return (
        <g>
          <path d="M0 2 q-16 -14 -20 -2 q8 8 20 2z M0 2 q16 -14 20 -2 q-8 8 -20 2z" fill={color} />
          <circle cx="-3" cy="-1" r="4" fill="#d01c2a" />
          <circle cx="3" cy="0" r="4" fill="#d01c2a" />
          <circle cx="0" cy="-5" r="4" fill="#d01c2a" />
        </g>
      );
    case "tree":
      return (
        <g fill={color}>
          <path d="M0 -20 L-9 -6 H-4 L-13 8 H13 L4 -6 H9Z" />
          <rect x="-2.5" y="8" width="5" height="6" />
        </g>
      );
    case "bell":
      return (
        <g fill={color}>
          <path d="M0 -16 q-11 0 -11 14 q0 6 -4 9 h30 q-4 -3 -4 -9 q0 -14 -11 -14z" />
          <circle cx="0" cy="11" r="3.5" />
          <circle cx="0" cy="-17" r="2.5" />
        </g>
      );
  }
}

// Couverture d'un livre fermé, vu de face (dans le repère du gros plan)
function BookCover({ k }: { k: number }) {
  const it = ITEMS[k];
  const info = BOOK_INFO.get(k);
  if (!it || it.kind !== "book" || !info) return null;
  const words = info.title.split(" ");
  const half = Math.ceil(words.length / 2);
  const lines = words.length > 2 ? [words.slice(0, half).join(" "), words.slice(half).join(" ")] : [info.title];
  const gold = "#e6c16a";
  return (
    <g className="bk-cover">
      {/* ombre */}
      <rect x="83" y="282" width="150" height="206" rx="5" fill="rgba(0,0,0,0.45)" />
      {/* tranche des pages (à droite et en bas) */}
      <path d="M222 276 h9 a3 3 0 0 1 3 3 v196 a3 3 0 0 1 -3 3 h-9z" fill="#efe4c8" />
      {Array.from({ length: 8 }, (_, j) => (
        <path key={j} d={`M226 ${282 + j * 25} v20`} stroke="#d3c3a0" strokeWidth="0.6" />
      ))}
      <path d="M78 478 h150 v4 h-150z" fill="#e6dab8" />
      {/* couverture en cuir */}
      <rect x="72" y="270" width="154" height="210" rx="4" fill={it.c} />
      <rect x="72" y="270" width="154" height="210" rx="4" fill="url(#bk-leather)" />
      {/* dos arrondi à gauche, nervures */}
      <rect x="72" y="270" width="16" height="210" rx="4" fill="rgba(0,0,0,0.25)" />
      {[300, 340, 410, 450].map((y) => (
        <rect key={y} x="72" y={y} width="16" height="3" fill="rgba(255,255,255,0.18)" />
      ))}
      {/* double filet doré */}
      <rect x="96" y="282" width="118" height="186" rx="3" fill="none" stroke={gold} strokeWidth="2" />
      <rect x="101" y="287" width="108" height="176" rx="2" fill="none" stroke={gold} strokeWidth="0.8" />
      {/* motif + titre */}
      <g transform="translate(155 335)">
        <Ornament type={info.ornament} color={gold} />
      </g>
      {lines.map((l, j) => (
        <text
          key={j}
          x="155"
          y={392 + j * 17 - (lines.length - 1) * 8}
          textAnchor="middle"
          fontSize={l.length > 14 ? 11.5 : 13.5}
          fontWeight="700"
          fontFamily="Georgia, serif"
          fill={gold}
        >
          {l}
        </text>
      ))}
      <path d="M130 432 h50 M140 438 h30" stroke={gold} strokeWidth="1" />
      <circle cx="155" cy="435" r="2" fill={gold} />
      {/* reflet */}
      <path d="M98 276 Q150 270 220 280" stroke="rgba(255,255,255,0.25)" strokeWidth="3" fill="none" />
    </g>
  );
}

// Gros plan sur une des trois petites boîtes (2e étagère), vue de face, de la couleur qu'elle a sur l'étagère
function BoxCloseup({ k }: { k: number }) {
  const it = ITEMS[k];
  if (!it || it.kind !== "box") return null;
  const gold = "#e0b04a";
  // un peu plus petite en montant dans la pile, comme sur l'étagère
  const w = 200 - it.j * 12;
  const h = 84 - it.j * 4;
  const boxes = [{ c: it.c, w, h, x: 150 - w / 2, y: 400 - h / 2 }];
  return (
    <g className="bk-cover">
      {/* ombre portée */}
      <ellipse cx="150" cy={400 + h / 2 + 6} rx={w / 2 + 10} ry="9" fill="rgba(0,0,0,0.45)" />
      {boxes.map((b, j) => {
        const lid = 22;
        return (
          <g key={j}>
            {/* corps */}
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="3" fill={b.c} />
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="3" fill="url(#bk-leather)" />
            {/* couvercle qui déborde un peu */}
            <rect x={b.x - 3} y={b.y - 2} width={b.w + 6} height={lid} rx="3" fill={b.c} />
            <rect x={b.x - 3} y={b.y - 2} width={b.w + 6} height={lid} rx="3" fill="rgba(255,255,255,0.12)" />
            <path d={`M${b.x - 3} ${b.y + lid - 2} h${b.w + 6}`} stroke="rgba(0,0,0,0.35)" strokeWidth="1.5" />
            <path d={`M${b.x} ${b.y} h${b.w}`} stroke="rgba(255,255,255,0.25)" strokeWidth="1.2" />
            {/* filets dorés */}
            <path d={`M${b.x + 6} ${b.y + lid + 5} h${b.w - 12} M${b.x + 6} ${b.y + b.h - 6} h${b.w - 12}`} stroke={gold} strokeWidth="1.4" opacity="0.85" />
            {/* petit fermoir en laiton */}
            <rect x={b.x + b.w / 2 - 9} y={b.y + lid - 5} width="18" height="18" rx="3" fill="#c99532" />
            <rect x={b.x + b.w / 2 - 7} y={b.y + lid - 3} width="14" height="2" rx="1" fill="#f6dc95" opacity="0.7" />
            <circle cx={b.x + b.w / 2} cy={b.y + lid + 5} r="2.6" fill="#5a3a10" />
          </g>
        );
      })}
    </g>
  );
}

// Clé du bureau (porte fermée à clé du salon) : clé ancienne dorée, du même laiton que la poignée de cette
// porte (#a8792a, #e0b04a, reflet #fff3c2) ; anneau en trèfle à gauche, panneton à droite, centrée sur
// l'origine, ~74 de long. Rangée dans le coffre-fort derrière le tableau du salon.
export function DoorKeyArt() {
  const dark = "#7a5414";
  const gold = "#e0b04a";
  const shade = "#a8792a";
  return (
    <g>
      <path d="M-26 0 H34 M34 0 V9 H28 V5 H24 V10 H19 V0" stroke={dark} strokeWidth="6.5" fill="none" strokeLinejoin="round" />
      <path d="M-26 0 H34 M34 0 V9 H28 V5 H24 V10 H19 V0" stroke={gold} strokeWidth="4" fill="none" strokeLinejoin="round" />
      <path d="M-24 -1 H32" stroke="#fff3c2" strokeWidth="1" opacity="0.8" />
      {/* bagues sur la tige */}
      <rect x="-16" y="-4" width="4" height="8" rx="1.5" fill={shade} stroke={dark} strokeWidth="0.8" />
      <rect x="8" y="-3.5" width="3" height="7" rx="1.2" fill={shade} stroke={dark} strokeWidth="0.8" />
      {/* anneau en trèfle */}
      <circle cx="-34" cy="0" r="11" fill={gold} stroke={dark} strokeWidth="1.5" />
      <circle cx="-38" cy="-4" r="3.2" fill="#2a160a" />
      <circle cx="-38" cy="4" r="3.2" fill="#2a160a" />
      <circle cx="-31" cy="0" r="3.2" fill="#2a160a" />
      <path d="M-42 -6 A10 10 0 0 1 -30 -10" stroke="#fff3c2" strokeWidth="1.2" fill="none" opacity="0.8" />
    </g>
  );
}

// Clé de remontoir d'horloge en laiton (celle de la boîte du bas) : poignée « papillon » à gauche,
// tige courte, canon creux à droite (embout carré qui se glisse sur l'axe du cadran).
// Même repère que DoorKeyArt (centrée sur l'origine, bout du canon vers x = 32).
export function ClockKeyArt() {
  const dark = "#6e4a14";
  const brass = "#d9a441";
  return (
    <g>
      {/* tige */}
      <path d="M-22 0 H20" stroke={dark} strokeWidth="6" strokeLinecap="round" />
      <path d="M-22 0 H20" stroke={brass} strokeWidth="3.6" strokeLinecap="round" />
      <path d="M-20 -0.9 H18" stroke="#fff0b8" strokeWidth="0.9" opacity="0.75" />
      {/* bague au pied de la poignée */}
      <rect x="-23" y="-4.5" width="5" height="9" rx="1.6" fill={brass} stroke={dark} strokeWidth="1" />
      {/* canon : tube plus large, embout carré creux */}
      <rect x="17" y="-5" width="16" height="10" rx="1.5" fill={brass} stroke={dark} strokeWidth="1.2" />
      <path d="M18.5 -3 H31.5" stroke="#fff0b8" strokeWidth="1" opacity="0.7" />
      <path d="M21 -5 V5" stroke={dark} strokeWidth="0.8" opacity="0.6" />
      <rect x="30.4" y="-2.4" width="2.6" height="4.8" fill="#2a160a" />
      {/* poignée papillon : deux ailes arrondies de part et d'autre de la tige, percées */}
      <path
        d="M-22 -3 C-23 -10 -29 -15.5 -36 -15 C-42 -14.5 -43 -8 -39.5 -4 L-37.5 0 L-39.5 4 C-43 8 -42 14.5 -36 15 C-29 15.5 -23 10 -22 3 Z"
        fill={brass}
        stroke={dark}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="-31" cy="-8" r="2.8" fill="#2a160a" />
      <circle cx="-31" cy="8" r="2.8" fill="#2a160a" />
      <path d="M-39 -11 C-36 -14 -30 -14 -26 -10" stroke="#fff0b8" strokeWidth="1.2" fill="none" opacity="0.75" />
      <path d="M-29 0 H-24" stroke={dark} strokeWidth="1" opacity="0.6" />
    </g>
  );
}

// Boîte ouverte, inclinée à 45° vers nous : on voit le fond (doublure de velours) en raccourci,
// la paroi du fond et les côtés à l'intérieur, le couvercle relevé derrière, et la face avant en bas.
// carte cachée dans la boîte du haut de la pile (j = 2) : une carte au hasard (boxCard.ts)
function BoxOpen({ k, cardFound, onCard }: { k: number; cardFound: boolean; onCard: () => void }) {
  const it = ITEMS[k];
  const hasKey = useDoorKey();
  if (!it || it.kind !== "box") return null;
  const gold = "#e0b04a";
  const velvet = "#7a1420";
  // ouverture (bord intérieur du rebord) : bord proche en bas, large ; bord du fond en haut, plus étroit
  const near = { y: 462, x0: 48, x1: 252 };
  const far = { y: 340, x0: 68, x1: 232 };
  // fond de la boîte : en retrait (profondeur des parois), visible en raccourci
  const bot = { yn: near.y, xn0: near.x0 + 14, xn1: near.x1 - 14, yf: far.y + 38, xf0: far.x0 + 12, xf1: far.x1 - 12 };
  const pts = (a: [number, number][]) => a.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <g className="bk-openbook">
      {/* ombre portée */}
      <ellipse cx="150" cy="506" rx="118" ry="10" fill="rgba(0,0,0,0.45)" />
      {/* couvercle relevé derrière (face intérieure doublée) */}
      <polygon points={pts([[far.x0 - 6, far.y], [far.x1 + 6, far.y], [far.x1 + 14, far.y - 118], [far.x0 - 14, far.y - 118]])} fill={it.c} />
      <polygon points={pts([[far.x0 + 2, far.y - 4], [far.x1 - 2, far.y - 4], [far.x1 + 6, far.y - 110], [far.x0 - 6, far.y - 110]])} fill={velvet} />
      <polygon points={pts([[far.x0 + 2, far.y - 4], [far.x1 - 2, far.y - 4], [far.x1 + 6, far.y - 110], [far.x0 - 6, far.y - 110]])} fill="url(#bk-leather)" opacity="0.7" />
      <path d={`M${far.x0 + 8} ${far.y - 98} H${far.x1 - 8}`} stroke={gold} strokeWidth="1.2" opacity="0.7" />

      {/* rebord extérieur de la boîte (épaisseur des parois vue de dessus) */}
      <polygon points={pts([[near.x0 - 8, near.y + 6], [near.x1 + 8, near.y + 6], [far.x1 + 6, far.y - 4], [far.x0 - 6, far.y - 4]])} fill={it.c} />
      <polygon points={pts([[near.x0 - 8, near.y + 6], [near.x1 + 8, near.y + 6], [far.x1 + 6, far.y - 4], [far.x0 - 6, far.y - 4]])} fill="rgba(255,255,255,0.14)" />
      {/* parois intérieures : fond (éclairée), côtés, avant (dans l'ombre) */}
      <polygon points={pts([[far.x0, far.y], [far.x1, far.y], [bot.xf1, bot.yf], [bot.xf0, bot.yf]])} fill={velvet} />
      <polygon points={pts([[far.x0, far.y], [far.x0, far.y], [bot.xf0, bot.yf], [bot.xn0, bot.yn], [near.x0, near.y]])} fill="#5e0f19" />
      <polygon points={pts([[far.x1, far.y], [bot.xf1, bot.yf], [bot.xn1, bot.yn], [near.x1, near.y]])} fill="#6a111c" />
      {/* fond de la boîte, incliné vers nous : velours capitonné */}
      <polygon points={pts([[bot.xf0, bot.yf], [bot.xf1, bot.yf], [bot.xn1, bot.yn], [bot.xn0, bot.yn]])} fill="#8e1b2a" />
      {[0.25, 0.5, 0.75].map((t) => {
        const y = bot.yf + (bot.yn - bot.yf) * t;
        const x0 = bot.xf0 + (bot.xn0 - bot.xf0) * t;
        const x1 = bot.xf1 + (bot.xn1 - bot.xf1) * t;
        return <path key={`h${t}`} d={`M${x0} ${y} H${x1}`} stroke="#6a111c" strokeWidth="1" opacity="0.7" />;
      })}
      {[0.2, 0.4, 0.6, 0.8].map((t) => (
        <path
          key={`v${t}`}
          d={`M${bot.xf0 + (bot.xf1 - bot.xf0) * t} ${bot.yf} L${bot.xn0 + (bot.xn1 - bot.xn0) * t} ${bot.yn}`}
          stroke="#6a111c"
          strokeWidth="1"
          opacity="0.7"
        />
      ))}
      {/* lumière douce sur le velours */}
      <polygon points={pts([[bot.xf0, bot.yf], [bot.xf1, bot.yf], [bot.xn1, bot.yn], [bot.xn0, bot.yn]])} fill="url(#bk-leather)" opacity="0.6" />
      {/* première boîte : la clé de remontoir (horloge), posée sur le velours (un toucher la met dans la poche) */}
      {it.j === 0 && !hasKey && (
        <g
          className="bk-key"
          style={{ cursor: "pointer" }}
          onClick={(e) => {
            e.stopPropagation();
            playEffect("cle");
            takeDoorKey();
          }}
          role="button"
          aria-label="Prendre la clé"
        >
          <g transform="translate(152 424) rotate(-10) scale(1.5 1.05)">
            <g transform="translate(3 5)" opacity="0.4">
              <path d="M-22 0 H32" stroke="#2a0508" strokeWidth="9" fill="none" />
              <ellipse cx="-32" cy="0" rx="9" ry="15" fill="#2a0508" />
            </g>
            <ClockKeyArt />
          </g>
          {/* zone de toucher plus large que la clé */}
          <rect x="80" y="396" width="144" height="58" fill="transparent" />
        </g>
      )}
      {/* boîte du haut : une carte à collectionner, posée de dos sur le velours (rareté inconnue) */}
      {it.j === 2 && !cardFound && (
        <g
          className="bk-key"
          style={{ cursor: "pointer" }}
          onClick={(e) => {
            e.stopPropagation();
            onCard();
          }}
          role="button"
          aria-label="Prendre la carte"
        >
          {/* couchée sur le fond incliné : vue en raccourci (hauteur × 0,7), légèrement tournée */}
          <g transform="translate(150 420) rotate(-6) scale(1 0.7)">
            <rect x="-33" y="-44" width="70" height="98" rx="4" fill="rgba(30,0,4,0.45)" />
            <CardBack x={-36} y={-50} w={70} id="box-cb" />
          </g>
        </g>
      )}
      {/* arête du rebord intérieur */}
      <polygon points={pts([[near.x0, near.y], [near.x1, near.y], [far.x1, far.y], [far.x0, far.y]])} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="1.5" />

      {/* face avant, vue en raccourci, avec filet doré et fermoir ouvert */}
      <polygon points={pts([[near.x0 - 8, near.y + 6], [near.x1 + 8, near.y + 6], [near.x1 + 4, near.y + 40], [near.x0 - 4, near.y + 40]])} fill={it.c} />
      <polygon points={pts([[near.x0 - 8, near.y + 6], [near.x1 + 8, near.y + 6], [near.x1 + 4, near.y + 40], [near.x0 - 4, near.y + 40]])} fill="rgba(0,0,0,0.18)" />
      <path d={`M${near.x0} ${near.y + 30} H${near.x1}`} stroke={gold} strokeWidth="1.4" opacity="0.85" />
      <rect x="141" y={near.y + 6} width="18" height="14" rx="3" fill="#c99532" />
      <circle cx="150" cy={near.y + 13} r="2.4" fill="#5a3a10" />
    </g>
  );
}

// Gros plan interactif : on glisse le doigt sur les livres (celui sous le doigt se soulève),
// on lâche → le livre apparaît fermé, de face ; un toucher le repose.
// Livre ouvert au milieu : double page (page de titre à gauche, texte à droite)
function OpenBook({ k }: { k: number }) {
  const it = ITEMS[k];
  const info = BOOK_INFO.get(k);
  if (!it || it.kind !== "book" || !info) return null;
  const gold = "#b8862e";
  const ink = "#5a4632";
  // lignes de texte (longueurs variées, dernière ligne de paragraphe plus courte)
  const lines = (x: number, y0: number, n: number, seed: number, w = 98) =>
    Array.from({ length: n }, (_, j) => {
      const end = j % 6 === 5 ? 0.45 + ((seed + j) % 3) * 0.1 : 0.92 + ((seed * 7 + j * 3) % 5) * 0.016;
      return <path key={j} d={`M${x} ${y0 + j * 8.4} h${(w * end).toFixed(1)}`} stroke={ink} strokeWidth="1.6" opacity="0.38" strokeLinecap="round" />;
    });
  return (
    <g className="bk-openbook">
      {/* ombre + couverture qui dépasse */}
      <path d="M22 318 Q150 304 278 318 V488 Q150 474 22 488Z" fill="rgba(0,0,0,0.45)" transform="translate(5 8)" />
      <path d="M18 312 Q150 300 282 312 V486 Q150 474 18 486Z" fill={it.c} />
      {/* pages (légèrement bombées vers la reliure) */}
      <path d="M26 314 Q90 306 150 316 V478 Q90 468 26 478Z" fill="#f7efdc" />
      <path d="M150 316 Q210 306 274 314 V478 Q210 468 150 478Z" fill="#f4ebd6" />
      {/* épaisseur des pages sur les bords */}
      <path d="M26 314 V478 M23 316 V480 M274 314 V478 M277 316 V480" stroke="#e2d5b6" strokeWidth="1.4" />
      {/* ombre de la reliure */}
      <path d="M136 314 Q150 318 164 314 V478 Q150 482 136 478Z" fill="url(#bk-gutter)" />
      {/* page de gauche : page de titre */}
      <g transform="translate(88 348) scale(0.75)">
        <Ornament type={info.ornament} color={gold} />
      </g>
      <text x="88" y="384" textAnchor="middle" fontSize={info.title.length > 16 ? 9 : 10.5} fontWeight="700" fontFamily="Georgia, serif" fill={ink}>
        {info.title}
      </text>
      <path d="M68 392 h40" stroke={gold} strokeWidth="0.9" />
      <text x="88" y="410" textAnchor="middle" fontSize="7" fontStyle="italic" fontFamily="Georgia, serif" fill={ink} opacity="0.8">
        Chapitre premier
      </text>
      {lines(39, 428, 5, k)}
      <text x="88" y="470" textAnchor="middle" fontSize="6" fontFamily="Georgia, serif" fill={ink} opacity="0.6">
        1
      </text>
      {/* page de droite : lettrine + texte */}
      <rect x="163" y="324" width="16" height="17" fill={gold} opacity="0.9" />
      <text x="171" y="337.5" textAnchor="middle" fontSize="13" fontWeight="700" fontFamily="Georgia, serif" fill="#f7efdc">
        {info.title.replace(/^(Le |La |Les |Un |Une )/, "").charAt(0)}
      </text>
      {lines(183, 329, 2, k + 1, 78)}
      {lines(163, 346, 14, k + 2)}
      <text x="212" y="470" textAnchor="middle" fontSize="6" fontFamily="Georgia, serif" fill={ink} opacity="0.6">
        2
      </text>
      {/* signet en ruban */}
      <path d="M200 312 v34 l4 -5 l4 5 v-34z" fill="#c0161f" />
    </g>
  );
}

// Album ouvert : page de titre à gauche, 9 pochettes à droite (une par renne)
const POCKET = { x0: 156, y0: 319, w: 34, gx: 5, gy: 4 };
// Album ouvert : page de titre à gauche (avec la page en cours et ses onglets), 9 pochettes à droite.
// Trois pages, une par rareté (communes, rares, super rares) : chaque exemplaire rangé va dans la
// pochette de son renne, sur la page de sa rareté ; un doublon exact s'empile (« ×2 »).
function AlbumSpread({
  gift,
  onGift,
  onView,
  page,
  onPage,
}: {
  /** carte de dos sur la page de titre (un renne au hasard), pas encore prise */
  gift: boolean;
  onGift: () => void;
  /** toucher une carte rangée : la revoir en grand */
  onView: (id: string, r: CardRarity) => void;
  page: number;
  onPage: (p: number) => void;
}) {
  const copies = useAlbumCopies();
  const rarity = RARITY_ORDER[page];
  const count = (id: string, r: CardRarity) => copies.filter((c) => c.id === id && c.r === r).length;
  const found = ALBUM.filter((id) => id && count(id, rarity) > 0).length;
  // carte spéciale rangée (quelle que soit la page)
  const specialCopy = copies.find((c) => isSpecialCard(c.id));
  // trouver l'album : un sachet de cartes neuf arrive dans la boîte aux lettres (une seule fois)
  useEffect(() => grantSachet("album"), []);
  const gold = "#e6c16a";
  const h = (POCKET.w * 350) / 250;
  return (
    <g className="bk-openbook bk-albumspread">
      {/* ombre + couverture violette */}
      <path d="M22 318 Q150 304 278 318 V488 Q150 474 22 488Z" fill="rgba(0,0,0,0.45)" transform="translate(5 8)" />
      <path d="M18 312 Q150 300 282 312 V486 Q150 474 18 486Z" fill={ALBUM_BOOK.color} />
      {/* pages noires d'album */}
      <path d="M26 314 Q90 306 148 314 V478 Q90 468 26 478Z" fill="#17131f" />
      <path d="M152 314 Q210 306 274 314 V478 Q210 468 152 478Z" fill="#15111c" />
      {/* reliure à anneaux */}
      <rect x="146" y="312" width="8" height="168" fill="#0c0a12" />
      {[332, 372, 412, 452].map((y) => (
        <ellipse key={y} cx="150" cy={y} rx="5.5" ry="2.6" fill="none" stroke="#c8ccd6" strokeWidth="1.6" />
      ))}
      {/* page de titre : en haut, la pochette dorée de la carte spéciale (le Père Noël, trouvé dans
          l'horloge de la cuisine) ; vide, une étoile dorée attend */}
      {specialCopy ? (
        <g
          style={{ cursor: "pointer" }}
          onClick={(e) => {
            e.stopPropagation();
            onView(SPECIAL_CARD, specialCopy.r);
          }}
          role="button"
          aria-label="Carte spéciale"
        >
          <CardMini rarity={specialCopy.r} x={78} y={326} w={20} id="alb-special" card={SPECIAL_CARD} />
          <rect x={77} y={325} width={22} height={30} rx="2" fill="none" stroke={gold} strokeWidth="0.9" />
        </g>
      ) : (
        <>
          <rect x={77} y={325} width={22} height={30} rx="2" fill="none" stroke={gold} strokeWidth="0.7" strokeDasharray="1.6 1.4" opacity="0.7" />
          <polygon points="88,334 91,342 100,342 93,347 95.5,356 88,351 80.5,356 83,347 76,342 85,342" fill={gold} transform="translate(88 345) scale(0.6) translate(-88 -345)" />
        </>
      )}
      <text x="88" y="376" textAnchor="middle" fontSize="11.5" fontWeight="700" fontFamily="Georgia, serif" fill={gold}>
        Les rennes
      </text>
      <text x="88" y="390" textAnchor="middle" fontSize="11.5" fontWeight="700" fontFamily="Georgia, serif" fill={gold}>
        du Père Noël
      </text>
      <path d="M64 398 h48" stroke={gold} strokeWidth="0.8" opacity="0.7" />
      <text x="88" y="412" textAnchor="middle" fontSize="7" fontStyle="italic" fontFamily="Georgia, serif" fill="#cdbfa0">
        Collection · Noël 2026
      </text>
      {/* page en cours, compteur, onglets des trois pages */}
      <text x="88" y="429" textAnchor="middle" fontSize="8.5" fontWeight="700" fontFamily="Georgia, serif" fill={gold}>
        {RARITY_PAGE[rarity]} {RARITY_SYMBOL[rarity]}
      </text>
      <text x="88" y="447" textAnchor="middle" fontSize="14" fontWeight="800" fill={gold}>
        {found} / 9
      </text>
      {/* carte offerte : posée de dos en bas à gauche de la page de titre, tant qu'on ne l'a pas prise */}
      {gift && (
        <g
          className="bk-cardback"
          style={{ cursor: "pointer" }}
          transform="rotate(-8 42 442)"
          onClick={(e) => {
            e.stopPropagation();
            onGift();
          }}
          role="button"
          aria-label="Carte à prendre"
        >
          <CardBack x={29} y={424} w={26} id="albb-gift" />
        </g>
      )}
      {RARITY_ORDER.map((r, k) => {
        const tx = 57 + k * 21;
        const on = k === page;
        return (
          <g
            key={r}
            style={{ cursor: "pointer" }}
            onClick={(e) => {
              e.stopPropagation();
              if (!on) playEffect("page");
              onPage(k);
            }}
            role="button"
            aria-label={`Page ${RARITY_PAGE[r]}`}
          >
            <rect x={tx} y="455" width="19" height="11" rx="3" fill={on ? gold : "rgba(230,193,106,0.15)"} stroke={gold} strokeWidth="0.6" />
            <text x={tx + 9.5} y="463" textAnchor="middle" fontSize={k === 2 ? 5.5 : 6.5} fontWeight="700" fill={on ? "#2a1a08" : gold}>
              {RARITY_SYMBOL[r]}
            </text>
          </g>
        );
      })}
      {/* 9 pochettes */}
      {ALBUM.map((id, i) => {
        const x = POCKET.x0 + (i % 3) * (POCKET.w + POCKET.gx);
        const y = POCKET.y0 + Math.floor(i / 3) * (h + POCKET.gy);
        const num = String(i + 1).padStart(3, "0");
        // exemplaires de ce renne rangés sur cette page
        const n = id ? count(id, rarity) : 0;
        const empty = n === 0;
        return (
          <g
            key={i}
            style={n > 0 ? { cursor: "pointer" } : undefined}
            onClick={
              id && n > 0
                ? (e) => {
                    // carte rangée : on la ressort en grand pour la regarder
                    e.stopPropagation();
                    onView(id, rarity);
                  }
                : undefined
            }
          >
            {id && n > 0 && <CardMini rarity={rarity} x={x} y={y} w={POCKET.w} id={`alb-${id}-${rarity}`} card={id} />}
            {n > 1 && (
              <g>
                <rect x={x + POCKET.w - 14} y={y + h - 10} width="13" height="8.5" rx="4" fill={gold} stroke="#2a1a08" strokeWidth="0.5" />
                <text x={x + POCKET.w - 7.5} y={y + h - 3.6} textAnchor="middle" fontSize="5.6" fontWeight="800" fill="#2a1a08">
                  ×{n}
                </text>
              </g>
            )}
            {empty && (
              <>
                <rect x={x + 1} y={y + 1} width={POCKET.w - 2} height={h - 2} rx="2" fill="none" stroke="#5a5466" strokeWidth="0.8" strokeDasharray="2 2" />
                <text x={x + POCKET.w / 2} y={y + h / 2 + 2} textAnchor="middle" fontSize="9" fontWeight="700" fill="#5a5466">
                  ?
                </text>
                <text x={x + POCKET.w / 2} y={y + h - 5} textAnchor="middle" fontSize="4.6" fill="#5a5466">
                  {num}
                </text>
              </>
            )}
            {/* pochette plastique : reflet */}
            <rect x={x} y={y} width={POCKET.w} height={h} rx="2" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.8" />
            <path d={`M${x + 3} ${y + 2} L${x + 10} ${y + 2} L${x + 3} ${y + 14}Z`} fill="rgba(255,255,255,0.08)" />
          </g>
        );
      })}
    </g>
  );
}

// Carte sortie de l'album (ou trouvée ailleurs : boîte, horloge de la cuisine…), en grand et inclinable
// (au-dessus de tout, hors du dessin SVG). Ses styles viennent avec elle : elle sert dans plusieurs pièces.
export function CardView({ card, rarity, isNew, filed, onClose }: { card: string; rarity: CardRarity; isNew: boolean; filed?: boolean; onClose: () => void }) {
  const symbol = rarity === "normale" ? "●" : rarity === "faisceaux" ? "★" : "★★";
  return createPortal(
    <div
      className="bk-cardview"
      onClick={(e) => {
        e.stopPropagation(); // ne referme pas le gros plan de la bibliothèque
        onClose();
      }}
    >
      <div className="bk-cardview-card" onClick={(e) => e.stopPropagation()}>
        <XmasCard rarity={rarity} card={card} />
      </div>
      <p className="bk-cardview-cap">
        <strong>{CARD_DEFS[card]?.name}</strong> · {isSpecialCard(card) ? "Carte spéciale ✦" : `${RARITY_LABEL[rarity]} ${symbol}`}
      </p>
      {filed ? (
        <p className="bk-cardview-new">{isNew ? "Nouvelle carte dans ta collection !" : "Un doublon, rangé dans ton album !"}</p>
      ) : (
        isNew && <p className="bk-cardview-new">Nouvelle carte ! Elle est dans ta poche, en haut à gauche : trouve où la ranger.</p>
      )}
      <style jsx global>{`
        .bk-cardview {
          position: fixed;
          inset: 0;
          z-index: 200;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.9rem;
          background: rgba(6, 6, 16, 0.86);
          animation: bk-fade 0.3s ease-out;
        }
        .bk-cardview-card {
          animation: bk-cardpop 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.15);
        }
        /* la carte tient dans l'écran, même en paysage sur téléphone */
        .bk-cardview .xc {
          width: min(78vw, 320px, calc((100dvh - 7rem) * 0.714));
        }
        .bk-cardview-cap {
          color: #fff;
          font-size: 1rem;
        }
        .bk-cardview-new {
          color: #e6c16a;
          font-weight: 700;
          font-size: 0.95rem;
        }
        @keyframes bk-fade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes bk-cardpop {
          from { transform: scale(0.3) rotateY(180deg); opacity: 0; }
          to { transform: none; opacity: 1; }
        }
      `}</style>
    </div>,
    document.body,
  );
}

export function BookcaseArt() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [lifted, setLifted] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [spread, setSpread] = useState(false); // couverture → ouvert au milieu
  const [albumPage, setAlbumPage] = useState(0); // 0 communes, 1 rares, 2 super rares
  const [shown, setShown] = useState<{ card: string; rarity: CardRarity; isNew: boolean; filed?: boolean } | null>(null);
  // carte de dos sur la page de titre de l'album : un renne au hasard, rangé d'office ;
  // l'album montre ensuite la page de sa rareté
  const giftTaken = useAlbumGiftTaken();
  const pickAlbumGift = () => {
    const { card, rarity, isNew } = takeAlbumGift();
    playEffect("carte", isNew);
    setShown({ card, rarity, isNew, filed: true });
    setAlbumPage(RARITY_ORDER.indexOf(rarity));
  };
  // carte de la boîte du haut : tirée au hasard au moment où on la prend
  const boxTaken = useBoxCardTaken();
  const pickBoxCard = () => {
    const { card, rarity, isNew } = takeBoxCard();
    playEffect("carte", isNew);
    setShown({ card, rarity, isNew });
  };
  const isAlbum = open !== null && ITEMS[open]?.kind === "book" && !!(ITEMS[open] as { album?: boolean }).album;
  const pressing = useRef(false);
  const liftedRef = useRef<number | null>(null);

  const pick = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return bookAt(pt.x, pt.y);
  };
  const hover = (k: number | null) => {
    if (k === liftedRef.current) return;
    if (k !== null) playEffect("page");
    liftedRef.current = k;
    setLifted(k);
  };

  return (
    <>
    <svg
      ref={svgRef}
      viewBox="12 158 276 448"
      aria-label="La bibliothèque"
      className="bk-art"
      onPointerDown={(e) => {
        if (open !== null) return;
        pressing.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId); // le glissé continue même hors du dessin
        } catch {}
        hover(pick(e));
      }}
      onPointerMove={(e) => {
        if (open !== null) return;
        // souris : le livre survolé se soulève même sans appuyer ; doigt : en glissant
        if (pressing.current || e.pointerType === "mouse") hover(pick(e));
      }}
      onPointerUp={() => {
        if (!pressing.current) return;
        pressing.current = false;
        const k = liftedRef.current;
        if (k !== null) {
          playEffect("livre-sort");
          setSpread(false);
          setOpen(k);
          hover(null);
        }
      }}
      onPointerCancel={() => {
        pressing.current = false;
        hover(null);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && !pressing.current) hover(null);
      }}
      onClick={(e) => {
        // toucher dans la bibliothèque ne ferme pas le gros plan
        e.stopPropagation();
      }}
    >
      <defs>
        <pattern id="bk-paper" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect x="0" width="3" height="20" fill="#5a2020" />
        </pattern>
        <linearGradient id="bk-gutter" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.5" stopColor="#000" stopOpacity="0.22" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bk-leather" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <rect x="0" y="150" width="300" height="460" fill="#4a1818" />
      <rect x="0" y="150" width="300" height="460" fill="url(#bk-paper)" opacity="0.5" />
      <rect x="0" y="600" width="300" height="10" fill="#4a2a16" />
      <Bookcase P={frontP} f={() => 1} id="bkz" lifted={lifted} />
      {open !== null && (
        <g onPointerDown={(e) => e.stopPropagation()}>
          {/* toucher en dehors du livre : retour à la bibliothèque */}
          <rect x="0" y="150" width="300" height="460" fill="rgba(10,5,2,0.6)" onClick={() => setOpen(null)} />
          {ITEMS[open]?.kind === "box" ? (
            spread ? (
              <BoxOpen k={open} cardFound={boxTaken} onCard={pickBoxCard} />
            ) : (
              // toucher la boîte : elle s'ouvre
              <g
                style={{ cursor: "pointer" }}
                onClick={() => {
                  playEffect("livre-ouvre");
                  setSpread(true);
                }}
              >
                <BoxCloseup k={open} />
              </g>
            )
          ) : spread && isAlbum ? (
            <AlbumSpread
              page={albumPage}
              onPage={setAlbumPage}
              gift={!giftTaken}
              onGift={pickAlbumGift}
              onView={(id, r) => {
                playEffect("carte", false);
                setShown({ card: id, rarity: r, isNew: false });
              }}
            />
          ) : spread ? (
            <OpenBook k={open} />
          ) : (
            // toucher la couverture : le livre s'ouvre au milieu
            <g
              style={{ cursor: "pointer" }}
              onClick={() => {
                playEffect("livre-ouvre");
                setSpread(true);
              }}
            >
              <BookCover k={open} />
            </g>
          )}
        </g>
      )}
    </svg>
    {shown && <CardView card={shown.card} rarity={shown.rarity} isNew={shown.isNew} filed={shown.filed} onClose={() => setShown(null)} />}
    </>
  );
}
