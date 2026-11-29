"use client";

import { useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { CLOCK_CARD_STORAGE, CLOCK_WOUND_ITEM, CLOCK_WOUND_STORAGE } from "../session/items";

// Horloge de la cuisine. Elle marche jusqu'au 12 décembre ; ce jour-là elle s'arrête pour tout le
// monde (balancier immobile, plus de tic-tac). Chacun peut alors la remonter avec la clé en laiton
// (glissée depuis la poche sur le cadran) : la clé tourne, l'horloge repart, une carte tombe au fond
// du coffre du balancier et la porte vitrée s'ouvre. Tant qu'elle marche, la clé est refusée.
// Une fois la carte prise, la porte se referme et la clé disparaît (du cadran comme de la poche).
// « Remontée » est mémorisé sur l'appareil, et sur le compte si on est connecté.

/** jour où l'horloge s'arrête (date de l'appareil) */
export const CLOCK_STOP_DATE = new Date(2026, 11, 12);
// PROVISOIRE (tests, en développement) : arrête l'horloge sans attendre le 12
const TEST_STOP_STORAGE = "test-horloge-arretee";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

// juste après avoir glissé la clé (dans cette page) : la clé tourne, puis la carte tombe, puis la
// porte s'ouvre ; ouverte plus tard (ou après rechargement), l'horloge est directement ouverte
export type WindPhase = "idle" | "turning" | "dropping";
const TURN_MS = 2000;
const DROP_MS = 900;
let phase: WindPhase = "idle";
const timers: ReturnType<typeof setTimeout>[] = [];

function readWound() {
  try {
    return localStorage.getItem(CLOCK_WOUND_STORAGE) === "1";
  } catch {
    return false;
  }
}

function readStopped() {
  try {
    if (localStorage.getItem(TEST_STOP_STORAGE) === "1") return true;
  } catch {}
  return Date.now() >= CLOCK_STOP_DATE.getTime();
}

export function windClock() {
  try {
    localStorage.setItem(CLOCK_WOUND_STORAGE, "1");
  } catch {}
  pushProgress({ items: [CLOCK_WOUND_ITEM] });
  timers.forEach(clearTimeout);
  const step = (p: WindPhase) => {
    phase = p;
    notify();
  };
  step("turning");
  timers.push(setTimeout(() => step("dropping"), TURN_MS));
  timers.push(setTimeout(() => step("idle"), TURN_MS + DROP_MS));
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

/** la personne a remonté l'horloge (la clé est plantée dans le cadran) */
export function useClockWound() {
  return useSyncExternalStore(subscribe, readWound, () => false);
}

/** l'horloge est arrêtée pour tout le monde (à partir du 12, ou pour un test) */
export function useClockStopDay() {
  return useSyncExternalStore(subscribe, readStopped, () => false);
}

export function useWindPhase() {
  return useSyncExternalStore(
    subscribe,
    () => phase,
    () => "idle" as WindPhase,
  );
}

// PROVISOIRE (tests, en développement) : bouton de la cuisine. Arrête l'horloge (comme le 12) ou la
// remet en marche, et à chaque fois la remet à zéro pour la personne (clé rendue à la poche, carte de
// l'horloge à reprendre), sur l'appareil et sur le compte.
export async function setTestClockStop(stop: boolean) {
  try {
    if (stop) localStorage.setItem(TEST_STOP_STORAGE, "1");
    else localStorage.removeItem(TEST_STOP_STORAGE);
    localStorage.removeItem(CLOCK_WOUND_STORAGE);
    localStorage.removeItem(CLOCK_CARD_STORAGE);
  } catch {}
  await fetch("/api/progress?only=horloge", { method: "DELETE" }).catch(() => {});
  notify();
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

export function useTestClockStop() {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(TEST_STOP_STORAGE) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );
}
