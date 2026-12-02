"use client";

import { useEffect, useState } from "react";
import { CLUE_KEY, DISCOVERY_KEY, GAMES, GameId } from "./discovery";
import { OPENED_KEY } from "../advent/gifts";
import { CARDS_KEY } from "../cards/collection";
import { PENDING_KEY, SAVE_KEY } from "./rennes/constants.ts";

type Entry = { pseudo: string; score: number };

// PROVISOIRE (tests) : bouton de remise à zéro, seulement en développement
// (et si NEXT_PUBLIC_ENABLE_TEST_RESET=true) : jamais affiché en production.
const TEST_RESET = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ENABLE_TEST_RESET === "true";

// Écran « Scores » : accessible dès qu'au moins un mini-jeu a été découvert.
export default function ScoresBoard({
  discovered,
  onPlay,
  onClose,
}: {
  discovered: GameId[];
  onPlay: (id: GameId) => void;
  onClose?: () => void;
}) {
  // jeux classés (voir discovery.ts) ; Enclos : top 3 des comptes sur leur score total (même affichage)
  const ids = (Object.keys(GAMES) as GameId[]).filter((id) => GAMES[id].ranked !== false);
  const [tops, setTops] = useState<Partial<Record<GameId, Entry[]>>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    ids.forEach((id) =>
      fetch(`/api/christmas-high-score?game=${id}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((data: Entry[]) => setTops((t) => ({ ...t, [id]: Array.isArray(data) ? data : [] })))
        .catch(() => setTops((t) => ({ ...t, [id]: [] })))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setResetting(true);
    await fetch("/api/christmas-high-score", { method: "DELETE" }).catch(() => {});
    // et la progression enregistrée sur le compte connecté (sinon elle revient à la reconnexion)
    await fetch("/api/progress", { method: "DELETE" }).catch(() => {});
    [DISCOVERY_KEY, CLUE_KEY, OPENED_KEY, CARDS_KEY, SAVE_KEY, PENDING_KEY, "pseudo", ...ids.map((id) => `record-${id}`)].forEach((k) => localStorage.removeItem(k));
    window.location.reload();
  };

  return (
    <div className="flex min-h-dvh items-center justify-center p-4 pt-20">
      <div className="w-full max-w-sm rounded-3xl border-4 border-[#ffd166] bg-[#0b1430]/90 p-5 text-white shadow-2xl">
        <h2 className="mb-4 text-center text-2xl font-extrabold text-[#ffd166]">🏆 Tableau des scores</h2>

        <div className="flex flex-col gap-3">
          {ids.map((id) => {
            const g = GAMES[id];
            if (!discovered.includes(id)) {
              return (
                <div key={id} className="flex items-center gap-3 rounded-2xl border border-dashed border-white/20 p-4">
                  <span className="text-4xl opacity-40">❓</span>
                  <span className="flex flex-col">
                    <span className="font-semibold text-white/60">???</span>
                    {g.hint && <span className="text-sm italic text-white/50">{g.hint}</span>}
                  </span>
                </div>
              );
            }
            const top = tops[id];
            return (
              <div key={id} className="rounded-2xl bg-white/10 p-4">
                <div className="mb-2 flex items-center gap-3">
                  <span className="text-3xl">{g.emoji}</span>
                  <span className="flex-1 font-semibold">{g.title}</span>
                  <button
                    onClick={() => onPlay(id)}
                    className="rounded-full bg-[#c0161f] px-3 py-1 text-sm font-bold active:scale-95"
                  >
                    Jouer
                  </button>
                </div>
                {top === undefined ? (
                  <p className="text-sm text-white/60">Chargement…</p>
                ) : top.length === 0 ? (
                  <p className="text-sm italic text-white/60">Aucun score pour l&apos;instant</p>
                ) : (
                  <ol className="space-y-1">
                    {top.map((e, i) => (
                      <li key={i} className="flex justify-between">
                        <span>
                          {["🥇", "🥈", "🥉"][i]} {e.pseudo}
                        </span>
                        <span className="font-bold tabular-nums">{e.score}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>

        {onClose && (
          <button onClick={onClose} className="mt-5 w-full rounded-xl border border-white/25 py-3 font-semibold">
            Fermer
          </button>
        )}

        {TEST_RESET && (
          <button
            onClick={reset}
            disabled={resetting}
            className={`mt-5 w-full rounded-xl border border-dashed py-2 text-sm ${
              confirmReset ? "border-red-400 bg-red-500/20 text-red-200" : "border-white/30 text-white/60"
            }`}
          >
            {resetting
              ? "Réinitialisation…"
              : confirmReset
                ? "Appuie encore pour tout effacer (scores + découvertes)"
                : "🧪 Réinitialiser (tests)"}
          </button>
        )}
      </div>
    </div>
  );
}
