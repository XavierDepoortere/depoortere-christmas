"use client";

import { useCallback, useEffect, useState } from "react";
import { OPENED_KEY } from "../advent/gifts";
import { CLUE_KEY, DISCOVERY_KEY } from "../games/discovery";
import { PROGRESS_EVENT, pushProgress, setProgressLoggedIn } from "./progressPush";

export type Me = { id: string; name: string; openedDays: number[]; discoveredGames: string[]; clueFound: boolean };

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);

function readArr<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// Fusionne la progression du compte et celle de l'appareil (union), dans les deux sens :
// le calendrier et les jeux continuent de lire le localStorage, et le serveur apprend ce
// qui avait été débloqué ici avant la connexion.
function mergeProgress(me: Me) {
  const days = [...new Set([...readArr<number>(OPENED_KEY), ...me.openedDays])];
  const games = [...new Set([...readArr<string>(DISCOVERY_KEY), ...me.discoveredGames])];
  const clue = me.clueFound || localStorage.getItem(CLUE_KEY) === "1";
  localStorage.setItem(OPENED_KEY, JSON.stringify(days));
  localStorage.setItem(DISCOVERY_KEY, JSON.stringify(games));
  if (clue) localStorage.setItem(CLUE_KEY, "1");
  if (!localStorage.getItem("pseudo")) localStorage.setItem("pseudo", cap(me.name));
  pushProgress({ openedDays: days, discoveredGames: games, clueFound: clue });
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

// À la déconnexion, l'appareil oublie la progression (elle est gardée sur le compte) :
// la personne suivante sur ce téléphone ne récupère pas les jeux débloqués par la précédente.
function clearLocalProgress() {
  [OPENED_KEY, DISCOVERY_KEY, CLUE_KEY].forEach((k) => localStorage.removeItem(k));
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

export function useSession() {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const apply = useCallback((next: Me | null) => {
    setMe(next);
    setProgressLoggedIn(!!next);
    if (next) mergeProgress(next);
  }, []);

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((d) => apply(d.me ?? null))
      .catch(() => {})
      .finally(() => setReady(true));
  }, [apply]);

  /** renvoie null si la connexion a réussi, sinon le message d'erreur */
  const login = useCallback(
    async (name: string, code: string): Promise<string | null> => {
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, code }),
        });
        const d = await res.json();
        if (!res.ok || !d.me) return d.error || "Connexion impossible";
        apply(d.me);
        return null;
      } catch {
        return "Connexion impossible, réessaie";
      }
    },
    [apply],
  );

  const logout = useCallback(async () => {
    await fetch("/api/session", { method: "DELETE" }).catch(() => {});
    setMe(null);
    setProgressLoggedIn(false);
    clearLocalProgress();
  }, []);

  return { me, ready, login, logout };
}
