// Générateur pseudo-aléatoire déterministe : même graine = même suite (niveaux identiques pour toute la famille).

/** hachage FNV-1a 32 bits d'une chaîne */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface Rng {
  /** réel dans [0, 1) */
  next(): number;
  /** entier dans [0, n) */
  int(n: number): number;
  /** permutation aléatoire (Fisher-Yates) d'un tableau, sur place */
  shuffle<T>(items: T[]): T[];
}

/** PRNG mulberry32 initialisé par la graine */
export function createRng(seed: string): Rng {
  let state = hashSeed(seed);
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    shuffle<T>(items: T[]) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items;
    },
  };
}
