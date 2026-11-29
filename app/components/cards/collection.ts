// Collection de cartes à collectionner (les 9 rennes + la carte spéciale) : quelles cartes existent, tirage de
// la rareté, mémorisation sur l'appareil et envoi au compte.
// Fichier partagé navigateur / serveur : pas de "use client", pas d'accès au DOM au chargement.

export type CardRarity = "normale" | "faisceaux" | "radiant";
export const RARITIES: string[] = ["normale", "faisceaux", "radiant"];

// Les 9 rennes : ce sont les seules cartes tirées au hasard (sachets, boîte, page de titre de l'album)
export const REINDEER_IDS: string[] = ["rudolph", "tornade", "danseur", "furie", "fringant", "comete", "cupidon", "tonnerre", "eclair"];
// Carte spéciale 010 (le Père Noël, type Temps) : jamais tirée au hasard, cachée dans l'horloge de la
// cuisine (cards/boxCard.ts), toujours en Super rare ; rangée à part, sur la page de titre de l'album
export const SPECIAL_CARD = "perenoel";
export const SPECIAL_RARITY: CardRarity = "radiant";
export const isSpecialCard = (id: string) => id === SPECIAL_CARD;
// Cartes qui existent (validation : appareil, compte)
export const CARD_IDS: string[] = [...REINDEER_IDS, SPECIAL_CARD];
// Pochettes de l'album : numéro 1 à 9 → id de la carte (null : pas encore créée)
export const ALBUM: (string | null)[] = ["rudolph", "tornade", "danseur", "furie", "fringant", "comete", "cupidon", "tonnerre", "eclair"];
// Noms affichés (les mêmes que sur les cartes, CARD_DEFS de XmasCard.tsx)
export const CARD_NAMES: Record<string, string> = {
  rudolph: "Rudolph",
  tornade: "Tornade",
  danseur: "Danseur",
  furie: "Furie",
  fringant: "Fringant",
  comete: "Comète",
  cupidon: "Cupidon",
  tonnerre: "Tonnerre",
  eclair: "Éclair",
  perenoel: "Père Noël",
};

export const RARITY_LABEL: Record<CardRarity, string> = {
  normale: "Commune",
  faisceaux: "Rare",
  radiant: "Super rare",
};

// Cartes trouvées sur cet appareil : { id: rareté }
export const CARDS_KEY = "cartes-collection";

export function readCollection(): Record<string, CardRarity> {
  try {
    const v = JSON.parse(localStorage.getItem(CARDS_KEY) || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: Record<string, CardRarity> = {};
    for (const [id, r] of Object.entries(v)) if (CARD_IDS.includes(id) && typeof r === "string" && RARITIES.includes(r)) out[id] = r as CardRarity;
    return out;
  } catch {
    return {};
  }
}

// Hasard pur : 60 % commune, 30 % rare, 10 % super rare
export function rollRarity(rand = Math.random()): CardRarity {
  if (rand < 0.1) return "radiant";
  if (rand < 0.4) return "faisceaux";
  return "normale";
}

// --------------------------------------------------------------------------- exemplaires
// On peut avoir plusieurs exemplaires d'une même carte (sachets de cartes, plus tard échanges entre
// joueurs). Chaque exemplaire a son identifiant unique (u), ce qui permet de fusionner sans compter
// deux fois (union par identifiant) et, plus tard, de transférer un exemplaire précis.
//  - le premier exemplaire d'une carte est celui de { id: rareté } ci-dessus (rareté fixée une fois
//    pour toutes) : son identifiant est toujours firstUid(id), il n'est pas stocké à part ;
//  - les suivants (doublons) : "c" + caractères aléatoires.
export type Copy = { u: string; id: string; r: CardRarity };

export const firstUid = (id: string) => `first-${id}`;
const UID = /^(first-[a-z]+|c[a-z0-9]{6,20})$/;
export const validUid = (u: unknown): u is string => typeof u === "string" && UID.test(u);

export function validCopy(x: unknown): x is Copy {
  if (!x || typeof x !== "object") return false;
  const c = x as Record<string, unknown>;
  return validUid(c.u) && typeof c.id === "string" && CARD_IDS.includes(c.id) && typeof c.r === "string" && RARITIES.includes(c.r);
}

export function newUid() {
  let s = "c";
  for (let k = 0; k < 12; k++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)];
  return s;
}

// pages de l'album : une par rareté
export const RARITY_ORDER: CardRarity[] = ["normale", "faisceaux", "radiant"];
export const RARITY_PAGE: Record<CardRarity, string> = { normale: "Communes", faisceaux: "Rares", radiant: "Super rares" };
export const RARITY_SYMBOL: Record<CardRarity, string> = { normale: "●", faisceaux: "★", radiant: "★★" };
