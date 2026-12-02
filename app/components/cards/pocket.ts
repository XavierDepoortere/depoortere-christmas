"use client";

import { useMemo, useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { FILED_STORAGE, filedItem } from "../session/items";
import { CARD_IDS, firstUid, readCollection, validCopy, type Copy } from "./collection";

// Exemplaires de cartes du joueur, et lesquels sont rangés dans l'album.
//  - Un exemplaire trouvé hors de l'album (Furie dans une boîte, cartes d'un sachet…) va d'abord dans
//    la poche (en haut à gauche de l'écran) ; on le fait glisser sur l'album ouvert pour le ranger,
//    sur la page de sa rareté (communes, rares, super rares).
//  - La carte posée de dos sur la page de titre de l'album (un renne au hasard) y est rangée d'office.
// Mémorisé sur l'appareil et, si on est connecté, sur le compte (exemplaires : colonne copies ;
// rangés : objets "rangee:<exemplaire>").

export const COPIES_STORAGE = "cartes-exemplaires";
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

// doublons stockés (les premiers exemplaires viennent de readCollection)
export function readStoredCopies(): Copy[] {
  try {
    const v = JSON.parse(localStorage.getItem(COPIES_STORAGE) || "[]");
    return Array.isArray(v) ? v.filter(validCopy).filter((c) => !c.u.startsWith("first-")) : [];
  } catch {
    return [];
  }
}

// exemplaires partis (déposés sur laBonneCarte : annonce ou offre) : plus dans la collection, même le
// premier exemplaire d'une carte (la carte reste « découverte »). Liste du compte (useSession) + ceux
// retirés à l'instant sur cet appareil (markGone).
export const GONE_STORAGE = "cartes-parties";
export function readGone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(GONE_STORAGE) || "[]");
    return Array.isArray(v) ? v.filter((u) => typeof u === "string") : [];
  } catch {
    return [];
  }
}
/** retire tout de suite ces exemplaires de la poche et de l'album (le serveur les a déjà pris) */
export function markGone(uids: string[]) {
  try {
    localStorage.setItem(GONE_STORAGE, JSON.stringify([...new Set([...readGone(), ...uids])]));
  } catch {}
  notify();
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

// tous les exemplaires : le premier de chaque carte trouvée + les doublons, sauf ceux partis
export function readCopies(): Copy[] {
  const gone = new Set(readGone());
  const firsts = Object.entries(readCollection()).map(([id, r]) => ({ u: firstUid(id), id, r }));
  return [...firsts, ...readStoredCopies()].filter((c) => !gone.has(c.u));
}

/** ajoute des doublons (les premiers exemplaires passent par la collection) */
export function addCopies(list: Copy[]) {
  const stored = readStoredCopies();
  const known = new Set(stored.map((c) => c.u));
  const add = list.filter((c) => !c.u.startsWith("first-") && !known.has(c.u));
  if (add.length) {
    try {
      localStorage.setItem(COPIES_STORAGE, JSON.stringify([...stored, ...add]));
    } catch {}
    pushProgress({ copies: add });
  }
  notify();
}

// exemplaires rangés (identifiants) ; ancien format (identifiants de cartes) converti
export function readFiled(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(FILED_STORAGE) || "[]");
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is string => typeof x === "string").map((x) => (CARD_IDS.includes(x) ? firstUid(x) : x));
  } catch {
    return [];
  }
}

export function fileCopy(u: string) {
  const filed = readFiled();
  if (!filed.includes(u)) {
    try {
      localStorage.setItem(FILED_STORAGE, JSON.stringify([...filed, u]));
    } catch {}
  }
  pushProgress({ items: [filedItem(u)] });
  notify();
}

/** l'exemplaire est-il dans l'album ? */
export function copyInAlbum(c: Copy, filed: string[]) {
  return filed.includes(c.u);
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  window.addEventListener(PROGRESS_EVENT, f);
  return () => {
    listeners.delete(f);
    window.removeEventListener(PROGRESS_EVENT, f);
  };
};

// instantanés en texte (stables tant que rien ne change), décodés dans les hooks
const snapshot = (inAlbum: boolean) => () => {
  const filed = readFiled();
  return JSON.stringify(readCopies().filter((c) => copyInAlbum(c, filed) === inAlbum));
};
const pocketSnap = snapshot(false);
const albumSnap = snapshot(true);

function useCopies(snap: () => string): Copy[] {
  const s = useSyncExternalStore(subscribe, snap, () => "[]");
  return useMemo(() => JSON.parse(s) as Copy[], [s]);
}

/** exemplaires dans la poche (pas encore rangés) */
export const usePocketCopies = () => useCopies(pocketSnap);
/** exemplaires rangés dans l'album */
export const useAlbumCopies = () => useCopies(albumSnap);
