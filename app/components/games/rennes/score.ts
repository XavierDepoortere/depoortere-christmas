// Score du jeu, pur (sans interface). Pas de temps : seulement des gains et des pertes.
import { POINTS_GAIN, POINTS_LOSS, POINTS_PERFECT } from "./constants.ts";

export interface Score {
  /** score total, tous niveaux confondus ; ne descend jamais sous 0 */
  total: number;
  /** gain ou perte net sur le niveau en cours (peut être négatif) */
  levelDelta: number;
}

export const ZERO_SCORE: Score = { total: 0, levelDelta: 0 };

/** un renne bien placé */
export function gain(score: Score): Score {
  return { total: score.total + POINTS_GAIN, levelDelta: score.levelDelta + POINTS_GAIN };
}

/** une erreur */
export function loss(score: Score): Score {
  return { total: Math.max(0, score.total - POINTS_LOSS), levelDelta: score.levelDelta - POINTS_LOSS };
}

/** bonus « sans faute » d'un niveau de n rennes */
export function perfectBonus(score: Score, n: number): Score {
  const b = POINTS_PERFECT * n;
  return { total: score.total + b, levelDelta: score.levelDelta + b };
}
