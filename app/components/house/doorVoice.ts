"use client";

import { useEffect, useRef } from "react";

// Voix derrière une porte fermée (« Occupé ! », « Ohhhh tu fais quoi là !!!!!! »…) : n'importe quel
// composant (la poche, quand on y glisse un objet) fait parler une porte ; la pièce qui la dessine
// (Corridor.tsx) l'écoute et affiche la réplique sur le battant.
// La réplique peut tenir sur plusieurs lignes (« \n »).

export type DoorId = "wc";
type Listener = (door: DoorId, text: string) => void;
const listeners = new Set<Listener>();

export function doorSay(door: DoorId, text: string) {
  listeners.forEach((f) => f(door, text));
}

export function useDoorVoice(cb: Listener) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => {
    const f: Listener = (d, t) => ref.current(d, t);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
}
