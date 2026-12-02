// Fermeture des tableaux des records des mini-jeux : dans la nuit du 24 au 25 décembre, à minuit
// (heure de Paris, le serveur tourne en UTC). Passé cette date, aucun score n'est plus enregistré :
// le top 3 de chaque jeu est figé (les 3 premiers reçoivent une récompense, voir le courrier du
// village, MailLetter.tsx). On peut toujours jouer et voir le top 3.
// Test en local : NEXT_PUBLIC_SCORES_CLOSE_AT=2026-11-01T00:00:00+01:00 dans .env.local (puis relancer).
export const SCORES_CLOSE_AT = new Date(process.env.NEXT_PUBLIC_SCORES_CLOSE_AT || "2026-12-25T00:00:00+01:00");

export function scoresClosed(now = Date.now()) {
  return now >= SCORES_CLOSE_AT.getTime();
}
