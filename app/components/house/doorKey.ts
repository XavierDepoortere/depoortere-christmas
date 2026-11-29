"use client";

import { useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { DOOR_KEY_ITEM, DOOR_KEY_STORAGE } from "../session/items";

// Clé de remontoir (horloge) : trouvée dans la première petite boîte de la bibliothèque.
// Elle garde son ancien nom d'objet ("cle-porte") pour ne pas perdre les sauvegardes existantes ;
// ce n'est pas la clé du bureau (porte du salon).
// Une fois prise, elle reste dans la poche (mémorisée sur l'appareil, et sur le compte si on est
// connecté : elle suit la personne d'un appareil à l'autre).

const KEY = DOOR_KEY_STORAGE;
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function takeDoorKey() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {}
  pushProgress({ items: [DOOR_KEY_ITEM] });
  listeners.forEach((f) => f());
}

export function useDoorKey() {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      // à la connexion / déconnexion, la clé peut apparaître ou disparaître
      window.addEventListener(PROGRESS_EVENT, f);
      return () => {
        listeners.delete(f);
        window.removeEventListener(PROGRESS_EVENT, f);
      };
    },
    read,
    () => false,
  );
}
