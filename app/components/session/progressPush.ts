// Envoi de la progression au serveur (sans import : utilisable partout sans dépendance
// circulaire). Ne fait rien pour un invité : sa progression reste sur l'appareil.

export const PROGRESS_EVENT = "xmas-progress";

let loggedIn = false;
export const setProgressLoggedIn = (v: boolean) => {
  loggedIn = v;
};

export function pushProgress(p: {
  openedDays?: number[];
  discoveredGames?: string[];
  clueFound?: boolean;
  cards?: Record<string, string>;
  items?: string[];
  copies?: { u: string; id: string; r: string }[];
}) {
  if (!loggedIn) return;
  fetch("/api/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(p),
    keepalive: true,
  }).catch(() => {});
}
