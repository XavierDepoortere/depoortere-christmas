import { normalize } from "./christmas";

// Panneau caché des statistiques (triple-tape sur la porte de la maison tout à droite du village) :
// en production, réservé à Xavier (compte de la famille, pas un invité). En développement, ouvert.
// Vérifié côté serveur (/api/stats) ; côté client, ça sert seulement à ne pas ouvrir le panneau.
// Fichier partagé navigateur / serveur.
const STATS_ADMIN = "xavier";

export function canSeeStats(p: { name: string; isGuest?: boolean | null } | null | undefined) {
  if (process.env.NODE_ENV !== "production") return true;
  return !!p && !p.isGuest && normalize(p.name) === STATS_ADMIN;
}
