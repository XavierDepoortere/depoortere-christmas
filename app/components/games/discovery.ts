"use client";

import { useCallback, useEffect, useState } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";

export type GameId = "traineau" | "boules";

export const GAMES: Record<GameId, { title: string; emoji: string; hint: string }> = {
  traineau: { title: "Traîneau volant", emoji: "🛷", hint: "Éteins toutes les lumières du salon…" },
  boules: { title: "Bataille de boules de neige", emoji: "❄️", hint: "Ramasse un peu de neige… et vise une maison." },
};

export const DISCOVERY_KEY = "jeux-decouverts";

function readDiscovered(): GameId[] {
  try {
    const saved = JSON.parse(localStorage.getItem(DISCOVERY_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((g): g is GameId => g in GAMES) : [];
  } catch {
    return [];
  }
}

// Mémorise les jeux que la personne a déjà trouvés : sur l'appareil, et sur son compte
// quand elle est connectée (relu quand la session fusionne la progression).
export function useDiscoveredGames() {
  const [discovered, setDiscovered] = useState<GameId[]>([]);

  useEffect(() => {
    const reload = () => setDiscovered(readDiscovered());
    reload();
    window.addEventListener(PROGRESS_EVENT, reload);
    return () => window.removeEventListener(PROGRESS_EVENT, reload);
  }, []);

  const discover = useCallback((id: GameId) => {
    const saved = readDiscovered();
    if (!saved.includes(id)) localStorage.setItem(DISCOVERY_KEY, JSON.stringify([...saved, id]));
    setDiscovered((prev) => (prev.includes(id) ? prev : [...prev, id]));
    pushProgress({ discoveredGames: [id] });
  }, []);

  return { discovered, discover };
}

export const CLUE_KEY = "indice-cassiopee";

// Indice du traîneau (vu dans le salon plongé dans le noir) : tant qu'il n'a pas été
// découvert, les étoiles de Cassiopée du ciel du village ne réagissent pas.
export function useClue() {
  const [clueFound, setClueFound] = useState(false);

  useEffect(() => {
    const reload = () => setClueFound(localStorage.getItem(CLUE_KEY) === "1");
    reload();
    window.addEventListener(PROGRESS_EVENT, reload);
    return () => window.removeEventListener(PROGRESS_EVENT, reload);
  }, []);

  const findClue = useCallback(() => {
    localStorage.setItem(CLUE_KEY, "1");
    setClueFound(true);
    pushProgress({ clueFound: true });
  }, []);

  return { clueFound, findClue };
}
