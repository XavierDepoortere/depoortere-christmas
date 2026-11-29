"use client";

import { useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { SACHETS_OPENED_STORAGE, SACHETS_STORAGE, sachetItem, sachetOpenedItem } from "../session/items";
import { REINDEER_IDS, CARDS_KEY, firstUid, newUid, readCollection, rollRarity, type Copy } from "./collection";
import { addCopies, readCopies } from "./pocket";

// Sachets de cartes neufs : déposés dans la boîte aux lettres du village, ouverts en la touchant.
// Chaque sachet a un nom (le moment où on l'a reçu) et ne se reçoit / ne s'ouvre qu'une fois.
//  - "album" : quand on trouve l'album de collection (première ouverture).
// Pour en offrir un autre plus tard : grantSachet("<nom>") au bon moment du jeu.

export const SACHET_SIZE = 3;
const listeners = new Set<() => void>();

function readList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** dépose un sachet dans la boîte aux lettres (une seule fois par nom) */
export function grantSachet(name: string) {
  const got = readList(SACHETS_STORAGE);
  if (got.includes(name)) return;
  try {
    localStorage.setItem(SACHETS_STORAGE, JSON.stringify([...got, name]));
  } catch {}
  pushProgress({ items: [sachetItem(name)] });
  listeners.forEach((f) => f());
}

/** premier sachet reçu et pas encore ouvert (null : boîte aux lettres vide) */
export function pendingSachet(): string | null {
  const opened = readList(SACHETS_OPENED_STORAGE);
  return readList(SACHETS_STORAGE).find((n) => !opened.includes(n)) ?? null;
}

export type Pulled = Copy & { isNew: boolean };

/**
 * Ouvre le sachet : tire les cartes (carte au hasard parmi celles qui existent, rareté habituelle),
 * les ajoute aux exemplaires du joueur (elles vont dans la poche) et marque le sachet comme ouvert.
 * Tout est enregistré tout de suite (recharger la page pendant l'ouverture ne retire pas les cartes).
 */
export function openSachet(name: string): Pulled[] {
  const collection = readCollection();
  const owned = readCopies();
  const pulled: Pulled[] = [];
  const firsts: Record<string, string> = {};
  for (let k = 0; k < SACHET_SIZE; k++) {
    const id = REINDEER_IDS[Math.floor(Math.random() * REINDEER_IDS.length)]; // jamais la carte spéciale
    const r = rollRarity();
    // carte jamais trouvée : cet exemplaire devient son premier (rareté fixée)
    const first = !collection[id] && !firsts[id];
    if (first) firsts[id] = r;
    const isNew = ![...owned, ...pulled].some((c) => c.id === id && c.r === r);
    pulled.push({ u: first ? firstUid(id) : newUid(), id, r, isNew });
  }
  if (Object.keys(firsts).length) {
    try {
      localStorage.setItem(CARDS_KEY, JSON.stringify({ ...collection, ...firsts }));
    } catch {}
    pushProgress({ cards: firsts });
  }
  addCopies(pulled.map(({ u, id, r }) => ({ u, id, r })));
  try {
    localStorage.setItem(SACHETS_OPENED_STORAGE, JSON.stringify([...readList(SACHETS_OPENED_STORAGE), name]));
  } catch {}
  pushProgress({ items: [sachetOpenedItem(name)] });
  listeners.forEach((f) => f());
  window.dispatchEvent(new Event(PROGRESS_EVENT));
  return pulled;
}

export function usePendingSachet(): string | null {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      window.addEventListener(PROGRESS_EVENT, f);
      return () => {
        listeners.delete(f);
        window.removeEventListener(PROGRESS_EVENT, f);
      };
    },
    pendingSachet,
    () => null,
  );
}
