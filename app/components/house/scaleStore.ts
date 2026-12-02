import { useSyncExternalStore } from "react";
import type { CardRarity } from "../cards/collection";

// Objet de la poche posé sur le pèse-personne (gros plan de la salle de bain). Rien n'est mémorisé :
// l'objet n'a pas quitté la poche pour de bon, il y revient en quittant le gros plan (clearScale) ou si
// on le reprend sur le plateau ; en poser un autre renvoie le précédent dans la poche.

export type ScaleItem =
  | { kind: "key" }
  | { kind: "officeKey" }
  | { kind: "loupe" }
  | { kind: "card"; u: string; id: string; rarity: CardRarity };

// poids affiché (kg) : de quoi faire à peine frémir l'aiguille
export const SCALE_WEIGHT: Record<ScaleItem["kind"], number> = { key: 0.06, officeKey: 0.08, loupe: 0.25, card: 0.005 };

let current: ScaleItem | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function putOnScale(item: ScaleItem) {
  current = item;
  emit();
}

export function clearScale() {
  if (!current) return;
  current = null;
  emit();
}

export function useOnScale() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}

// classe du plateau (gros plan seulement) : la cible des objets de la poche
export const SCALE_DROP_CLASS = "sc-drop";
