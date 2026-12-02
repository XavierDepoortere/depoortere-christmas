"use client";

import { useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { BIN_EMPTIED_ITEM, BIN_EMPTIED_STORAGE, GAME_DELETED_ITEM, GAME_DELETED_STORAGE, GAME_NAMED_ITEM, GAME_NAMED_STORAGE, GAME_RESTORED_ITEM, GAME_RESTORED_STORAGE } from "../session/items";

// Le jeu caché de l'ordinateur du bureau : un programme SANS NOM, à la MAUVAISE extension (« .apk » à
// l'ordinateur, « .exe » à la tablette), jeté à la corbeille. Le joueur le
// restaure (il passe dans le dossier Jeux), puis le renomme avec le vrai nom ET la bonne extension (celle du
// jeu de décor du dossier Jeux) ; indice du nom : « Enclos »
// est cité parmi les mini-jeux dans le courrier d'info du Père Noël, village/MailLetter.tsx) ; l'icône du renne apparaît
// et le jeu se lance. Vider la corbeille avant de l'avoir restauré le supprime POUR DE BON (voulu).
// Tout est mémorisé sur l'appareil et sur le compte (propre au joueur).

/** vrai nom du jeu (sans extension) ; la saisie ne tient pas compte de la casse */
export const GAME_FILE_NAME = "Enclos";

/** extension des programmes de l'appareil : .exe sur l'ordinateur (mode portable), .apk sur la tablette
 *  (écran tactile). Le jeu sans nom porte toujours l'AUTRE extension : il faut aussi la corriger. */
export const appExt = (tablet: boolean) => (tablet ? "apk" : "exe");
export const wrongExt = (tablet: boolean) => (tablet ? "exe" : "apk");

/** nom de fichier saisi coupé en nom + extension (« Enclos.apk » → ["Enclos", "apk"]) */
export function splitFileName(typed: string): [string, string] {
  const t = typed.trim();
  const dot = t.lastIndexOf(".");
  return dot < 0 ? [t, ""] : [t.slice(0, dot).trim(), t.slice(dot + 1).trim()];
}

/** le nom saisi est-il le bon, extension comprise ? (casse et espaces autour ignorés) */
export function isGameFileName(typed: string, tablet: boolean) {
  const [base, ext] = splitFileName(typed);
  return base.toLocaleLowerCase("fr") === GAME_FILE_NAME.toLocaleLowerCase("fr") && ext.toLowerCase() === appExt(tablet);
}

const listeners = new Set<() => void>();
const read = (key: string) => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};
const subscribe = (f: () => void) => {
  listeners.add(f);
  // à la connexion / déconnexion, l'état peut changer
  window.addEventListener(PROGRESS_EVENT, f);
  return () => {
    listeners.delete(f);
    window.removeEventListener(PROGRESS_EVENT, f);
  };
};
const mark = (key: string, item: string) => {
  try {
    localStorage.setItem(key, "1");
  } catch {}
  pushProgress({ items: [item] });
  listeners.forEach((f) => f());
};

export const restoreGameFile = () => mark(GAME_RESTORED_STORAGE, GAME_RESTORED_ITEM);
export const nameGameFile = () => mark(GAME_NAMED_STORAGE, GAME_NAMED_ITEM);
/** vide la corbeille ; si le jeu y est encore, il est perdu */
export function emptyBin() {
  if (!read(GAME_RESTORED_STORAGE) && !read(GAME_NAMED_STORAGE)) mark(GAME_DELETED_STORAGE, GAME_DELETED_ITEM);
  mark(BIN_EMPTIED_STORAGE, BIN_EMPTIED_ITEM);
}

/** restored : sorti de la corbeille (dans le dossier Jeux) ; named : bien renommé (icône du renne, jeu lançable) ;
 *  binEmptied : corbeille vidée ; deleted : le jeu a été vidé avec elle (perdu) */
export function useGameFile() {
  const restored = useSyncExternalStore(subscribe, () => read(GAME_RESTORED_STORAGE), () => false);
  const named = useSyncExternalStore(subscribe, () => read(GAME_NAMED_STORAGE), () => false);
  const binEmptied = useSyncExternalStore(subscribe, () => read(BIN_EMPTIED_STORAGE), () => false);
  const deleted = useSyncExternalStore(subscribe, () => read(GAME_DELETED_STORAGE), () => false);
  // bien nommé implique restauré (au cas où une seule des deux marques aurait été synchronisée) ;
  // restauré l'emporte sur supprimé (deux appareils en désaccord : on garde le jeu)
  return { restored: restored || named, named, binEmptied, deleted: deleted && !restored && !named };
}
