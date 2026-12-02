"use client";

import { useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { MAGNIFIER_ITEM, MAGNIFIER_STORAGE } from "../session/items";

// Loupe : trouvée sur l'étagère du haut du meuble d'angle, au bout du couloir. Une fois prise, elle reste
// dans la poche (mémorisée sur l'appareil, et sur le compte si on est connecté). Glissée sur un gros plan,
// elle le grossit (Magnifier.tsx).

const KEY = MAGNIFIER_STORAGE;
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function takeMagnifier() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {}
  pushProgress({ items: [MAGNIFIER_ITEM] });
  listeners.forEach((f) => f());
}

export function useMagnifier() {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      // à la connexion / déconnexion, la loupe peut apparaître ou disparaître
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
