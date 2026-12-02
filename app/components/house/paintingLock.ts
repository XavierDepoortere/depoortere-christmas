"use client";

import { useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { PAINTING_OPEN_ITEM, PAINTING_OPEN_STORAGE, SAFE_OPEN_ITEM, SAFE_OPEN_STORAGE } from "../session/items";

// Tableau du salon (mur à gauche de la porte du bureau). Il est monté sur charnières, côté gauche :
// les deux petits ronds dorés de droite sont des verrous à tête carrée, qu'on tourne avec la clé en
// laiton (glissée depuis la poche, en gros plan seulement). Les deux ronds de gauche sont décoratifs.
// Les deux verrous ouverts, le tableau pivote comme une porte et laisse voir un coffre-fort.
// En quittant le gros plan, il se referme et se reverrouille : il faut la clé à chaque visite.
// La première ouverture est mémorisée (objet "tableau-ouvert", appareil + compte) mais ne change pas
// l'affichage.

export type ScrewCorner = "tl" | "tr" | "bl" | "br";
export const LOCK_SCREWS: ScrewCorner[] = ["tr", "br"];

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

let unlocked: ScrewCorner[] = [];


/** la clé tourne un verrou ; le second ouvert, le tableau s'ouvre */
export function unlockScrew(corner: ScrewCorner) {
  if (!LOCK_SCREWS.includes(corner) || unlocked.includes(corner)) return;
  unlocked = [...unlocked, corner];
  if (isPaintingOpen()) {
    try {
      localStorage.setItem(PAINTING_OPEN_STORAGE, "1");
    } catch {}
    pushProgress({ items: [PAINTING_OPEN_ITEM] });
  }
  notify();
}

export function isScrewUnlocked(corner: ScrewCorner) {
  return unlocked.includes(corner);
}

function isPaintingOpen() {
  return LOCK_SCREWS.every((c) => unlocked.includes(c));
}

/** en quittant le gros plan : le tableau se referme et ses verrous se referment */
export function relockPainting() {
  moves = [];
  if (!unlocked.length && !safeOpenNow && !dial) return;
  unlocked = [];
  safeOpenNow = false; // le coffre se referme aussi : il faudra refaire la combinaison
  dial = 0; // et sa molette est brouillée : on repart de 0
  notify();
}

function subscribe(f: () => void) {
  listeners.add(f);
  // à la connexion / déconnexion, l'état peut changer
  window.addEventListener(PROGRESS_EVENT, f);
  return () => {
    listeners.delete(f);
    window.removeEventListener(PROGRESS_EVENT, f);
  };
}

/** le tableau est ouvert (les deux verrous tournés pendant ce gros plan) */
export function usePaintingOpen() {
  return useSyncExternalStore(subscribe, isPaintingOpen, () => false);
}

// Molette du coffre (0 à 99, nombre lu sous le repère rouge) : garde sa position pendant la visite, revient à 0 en partant
let dial = 0;
export function setDial(v: number) {
  dial = ((v % 100) + 100) % 100;
  notify();
}
export function getDial() {
  return dial;
}

// Combinaison du coffre, comme sur un vrai coffre : on tourne à gauche jusqu'à 16, puis à droite jusqu'à 4,
// à gauche jusqu'à 13, à droite jusqu'à 5, à gauche jusqu'à 17. « G » = vers la gauche (sens inverse des
// aiguilles d'une montre : le nombre lu sous le repère augmente), « D » = vers la droite (il diminue).
// Les nombres viennent des tableaux du couloir (personnes + animaux, du côté où chacun est accroché).
export const SAFE_COMBINATION: ["G" | "D", number][] = [
  ["G", 16],
  ["D", 4],
  ["G", 13],
  ["D", 5],
  ["G", 17],
];
// Mouvements de la molette depuis l'ouverture du tableau, découpés à chaque changement de sens et à chaque
// fois qu'on lève le doigt (`lift` : on s'est arrêté là). Course parcourue et position d'arrivée.
type DialMove = { dir: "G" | "D"; travel: number; end: number; lift: boolean };
const read = (v: number) => ((Math.round(v) % 100) + 100) % 100; // nombre lu sous le repère
let moves: DialMove[] = [];

/** tourne la molette jusqu'à `to` (non ramené dans 0-99) en retenant le sens et l'arrêt de chaque tour */
export function turnDial(to: number) {
  const delta = to - dial;
  if (!delta) return;
  const dir = delta > 0 ? "G" : "D";
  const last = moves[moves.length - 1];
  if (last && last.dir === dir && !last.lift) {
    last.travel += Math.abs(delta);
    last.end = to;
  } else moves = [...moves.slice(-40), { dir, travel: Math.abs(delta), end: to, lift: false }];
  setDial(to);
}

/** remise à zéro : on oublie les tours faits (la molette est ramenée à 0 par le gros plan) */
export function clearDialMoves() {
  moves = [];
}

/** on lève le doigt : la position actuelle est un arrêt */
export function markDialStop() {
  const last = moves[moves.length - 1];
  if (last) last.lift = true;
}

// un retour en arrière de moins de CORRECTION crans (le doigt tremble, ou on a dépassé le chiffre et on revient
// dessus) ne change pas de tour : c'est une correction. Aucun tour de la combinaison n'est aussi court.
const CORRECTION = 3;

/** les derniers tours forment-ils la combinaison ? */
function combinationOk() {
  // tours : sens, nombres où l'on s'est arrêté en dernier (dernier arrêt du tour + arrêts pendant une
  // correction), position finale
  type Turn = { dir: "G" | "D"; stops: number[]; end: number };
  const turns: Turn[] = [];
  let back = 0; // course à rebours accumulée depuis le dernier mouvement dans le sens du tour en cours
  for (const m of moves) {
    const cur = turns[turns.length - 1];
    if (cur && m.dir === cur.dir) {
      back = 0;
      cur.end = m.end;
      if (m.lift) cur.stops = [m.end];
      continue;
    }
    if (cur) {
      back += m.travel;
      if (back < CORRECTION) {
        if (m.lift) cur.stops.push(m.end);
        continue;
      }
    }
    back = 0;
    turns.push({ dir: m.dir, stops: m.lift ? [m.end] : [], end: m.end });
  }
  const tail = turns.slice(-SAFE_COMBINATION.length);
  return (
    tail.length === SAFE_COMBINATION.length &&
    tail.every((t, i) => t.dir === SAFE_COMBINATION[i][0] && [...t.stops, t.end].some((v) => read(v) === SAFE_COMBINATION[i][1]))
  );
}

// coffre ouvert pendant cette visite du gros plan (il se referme en partant, comme le tableau) ;
// la première ouverture est mémorisée sur l'appareil et le compte (objet "coffre-ouvert")
let safeOpenNow = false;

/** à chaque arrêt de la molette : bonne combinaison → le coffre s'ouvre ; renvoie true s'il vient de s'ouvrir */
export function trySafe() {
  if (safeOpenNow || !combinationOk()) return false;
  safeOpenNow = true;
  try {
    localStorage.setItem(SAFE_OPEN_STORAGE, "1");
  } catch {}
  pushProgress({ items: [SAFE_OPEN_ITEM] });
  moves = [];
  notify();
  return true;
}

/** le coffre est ouvert (pendant cette visite) */
export function useSafeOpen() {
  return useSyncExternalStore(
    subscribe,
    () => safeOpenNow,
    () => false,
  );
}
export function useDial() {
  return useSyncExternalStore(subscribe, getDial, getDial);
}

/** verrous tournés pendant ce gros plan */
export function useUnlockedScrews() {
  return useSyncExternalStore(subscribe, () => unlocked, () => unlocked);
}
