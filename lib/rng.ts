// Générateur pseudo-aléatoire déterministe (mulberry32).
// Utilisé pour que le rendu serveur et le rendu client produisent
// exactement les mêmes positions d'étoiles / flocons (pas d'erreur d'hydratation).
export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
