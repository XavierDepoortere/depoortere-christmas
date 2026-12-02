// Constantes du jeu « Les Rennes » (cahier des charges : docs/prompt-rennes.md).
// Tout ce qui se règle (barème, taille des grilles, couleurs) est ici.

/** points gagnés pour chaque renne bien placé */
export const POINTS_GAIN = 10;
/** points perdus pour chaque erreur (renne sur une case qui n'est pas la solution) : autant qu'un bon renne,
 *  pour que deviner au hasard ne rapporte rien */
export const POINTS_LOSS = 10;

/** bonus « sans faute » : par renne de la grille, quand un niveau est fini sans aucune erreur */
export const POINTS_PERFECT = 5;

/** niveau d'essai (la toute première partie) : on joue, mais les points ne comptent pas */
export const PRACTICE_LEVEL = 1;

/** jusqu'à ce niveau (inclus), un renne est posé d'office au début du niveau, en aide (sans points) */
export const HINT_MAX_LEVEL = 5;

/** deux clics sur la même case en moins de ce délai (ms) = double clic → renne */
export const DOUBLE_CLICK_MS = 300;

/** graine de la séquence de niveaux : le niveau n vient de `${LEVEL_SEED_PREFIX}${n}` */
export const LEVEL_SEED_PREFIX = "rennes-";

/** clé localStorage de la partie en cours (niveau, score, rennes posés, croix) */
export const SAVE_KEY = "rennes-save";

/** clé localStorage des niveaux finis pas encore envoyés au serveur (classement) */
export const PENDING_KEY = "rennes-a-envoyer";

/** taille de la grille (N × N) selon le numéro de niveau (1 = premier niveau) */
export const SIZE_TABLE: ReadonlyArray<{ from: number; size: number }> = [
  { from: 1, size: 5 },
  { from: 4, size: 6 },
  { from: 8, size: 7 },
  { from: 13, size: 8 },
  { from: 19, size: 9 },
  { from: 26, size: 10 },
];

export function sizeForLevel(level: number): number {
  let size = SIZE_TABLE[0].size;
  for (const row of SIZE_TABLE) if (level >= row.from) size = row.size;
  return size;
}

/** 10 couleurs d'enclos, relevées sur le modèle (game.jpg) : pastel, une par enclos (ordre 0..9) */
export const REGION_COLORS: readonly string[] = [
  "#b2dbd2", // menthe
  "#e6825f", // corail
  "#efd053", // jaune
  "#f2b8b0", // rose pâle
  "#5793cf", // bleu
  "#b5dc65", // vert citron
  "#df688a", // framboise
  "#5eb9ab", // sarcelle
  "#eeaeee", // lilas
  "#eeaf55", // abricot
];
