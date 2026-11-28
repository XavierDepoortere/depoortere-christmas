// Cadeaux du calendrier de l'Avent : chaque case ouverte ajoute un élément de décor
// dans la cuisine de Noël. Les cases sont définies au fur et à mesure.

// Cases déjà définies (les autres affichent seulement leur message du jour)
export const READY_GIFT_DAYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

export const ADVENT_GIFTS: Record<number, string> = {
  1: "un sapin (à décorer !)",
  2: "les décorations du sapin",
  3: "l'étoile du sapin",
  4: "deux chaussettes de Noël",
  5: "un bonhomme de neige en peluche",
  6: "un Saint Nicolas en pain d'épices",
  7: "une manique en forme de renne",
  8: "une boule à neige",
  9: "des cartes de vœux",
  10: "un casse-noisette",
  11: "de gros nœuds rouges pour les chaises",
  12: "des clochettes dorées",
  13: "une pancarte en bois",
  14: "un chiot qui dort dans son panier",
  15: "une lanterne de Sainte-Lucie",
  16: "un torchon de Noël",
  17: "un petit train de Noël",
  18: "une guirlande de canneberges",
  19: "une guirlande lumineuse pour la fenêtre",
  20: "un pot de sucres d'orge",
  21: "une maison en pain d'épices",
};

// Cases ouvertes (mémorisées sur l'appareil par le calendrier)
export const OPENED_KEY = "avent-2026-ouvertes";

export function readOpenedDays(): number[] {
  try {
    const saved = JSON.parse(localStorage.getItem(OPENED_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((d): d is number => typeof d === "number") : [];
  } catch {
    return [];
  }
}
