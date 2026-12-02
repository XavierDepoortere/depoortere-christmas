"use client";

import { useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { OFFICE_KEY_ITEM, OFFICE_KEY_STORAGE, OFFICE_OPEN_ITEM, OFFICE_OPEN_STORAGE } from "../session/items";

// Clé du bureau (dorée) : rangée sur l'étagère du coffre-fort derrière le tableau du salon. Une fois prise,
// elle reste dans la poche (mémorisée sur l'appareil, et sur le compte si on est connecté).

const KEY = OFFICE_KEY_STORAGE;
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function takeOfficeKey() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {}
  pushProgress({ items: [OFFICE_KEY_ITEM] });
  listeners.forEach((f) => f());
}

export function useOfficeKey() {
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

// Porte du bureau : déverrouillée avec la clé dorée (glissée de la poche sur la serrure). La clé reste
// alors dans la serrure (elle quitte la poche) ; la porte s'ouvre ensuite d'un toucher sur la poignée.
const OPEN_KEY = OFFICE_OPEN_STORAGE;
const openListeners = new Set<() => void>();

function readOpen() {
  try {
    return localStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function unlockOffice() {
  try {
    localStorage.setItem(OPEN_KEY, "1");
  } catch {}
  pushProgress({ items: [OFFICE_OPEN_ITEM] });
  openListeners.forEach((f) => f());
}

export function useOfficeOpen() {
  return useSyncExternalStore(
    (f) => {
      openListeners.add(f);
      window.addEventListener(PROGRESS_EVENT, f);
      return () => {
        openListeners.delete(f);
        window.removeEventListener(PROGRESS_EVENT, f);
      };
    },
    readOpen,
    () => false,
  );
}
