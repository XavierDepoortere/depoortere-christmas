"use client";

import type { GameId } from "./discovery";

// Ticket de la partie en cours, demandé au serveur dès qu'elle commence : le score de fin
// de partie n'est accepté qu'avec lui (voir /api/christmas-high-score).
const runs: Partial<Record<GameId, Promise<string | null>>> = {};

export function beginRun(game: GameId) {
  runs[game] = fetch("/api/christmas-high-score/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ game }),
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d?.runId as string) ?? null)
    .catch(() => null);
}

/** ticket de la dernière partie (une seule utilisation) */
export async function takeRun(game: GameId) {
  const run = runs[game];
  delete runs[game];
  return run ? await run : null;
}
