"use client";

import { useSyncExternalStore } from "react";
import type { CardRarity } from "./collection";
import { readGone } from "./pocket";
import { SESSION_REFRESH_EVENT } from "../session/useSession";

// Colis de la boîte aux lettres du village : cartes reçues d'un échange accepté sur laBonneCarte.
// Ils sont sur le serveur (app/api/parcels) : relus à l'ouverture du
// jeu, toutes les minutes, au retour sur l'onglet, et après chaque action sur laBonneCarte (refreshParcels).

export type Parcel = { id: string; kind: "echange" | "retour"; fromName: string; cards: { id: string; r: CardRarity }[] };

let parcels: Parcel[] = [];
let snap = "[]";
const listeners = new Set<() => void>();

export function refreshParcels() {
  fetch("/api/parcels")
    .then((r) => (r.ok ? r.json() : { parcels: [] }))
    .then((d) => {
      // une carte mise de côté a été rendue (offre refusée…) ou prise ailleurs : on relit le compte
      if (Array.isArray(d.gone)) {
        const local = new Set(readGone());
        if (d.gone.length !== local.size || d.gone.some((u: string) => !local.has(u))) window.dispatchEvent(new Event(SESSION_REFRESH_EVENT));
      }
      const next = JSON.stringify(Array.isArray(d.parcels) ? d.parcels : []);
      if (next === snap) return;
      snap = next;
      parcels = JSON.parse(next);
      listeners.forEach((f) => f());
    })
    .catch(() => {});
}

let timer: ReturnType<typeof setInterval> | null = null;
function subscribe(f: () => void) {
  listeners.add(f);
  if (listeners.size === 1) {
    refreshParcels();
    timer = setInterval(refreshParcels, 60_000);
    window.addEventListener("focus", refreshParcels);
  }
  return () => {
    listeners.delete(f);
    if (listeners.size) return;
    if (timer) clearInterval(timer);
    window.removeEventListener("focus", refreshParcels);
  };
}

/** colis pas encore ouverts (le plus ancien d'abord) */
export function useParcels(): Parcel[] {
  useSyncExternalStore(subscribe, () => snap, () => "[]");
  return parcels;
}

/** ouvre un colis sur le serveur (ses cartes entrent dans la collection) ; faux en cas d'échec */
export async function openParcelOnServer(id: string) {
  try {
    const r = await fetch("/api/parcels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    return r.ok;
  } catch {
    return false;
  } finally {
    refreshParcels();
  }
}
