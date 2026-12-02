// GÃ©nÃ©ration d'une grille Ã  solution unique, dÃ©terministe pour une graine donnÃ©e.
// Ã‰tapes (cahier des charges) : 1) tirer les rennes (une permutation sans voisins) ; 2) faire pousser les
// enclos Ã  partir des rennes ; 3) vÃ©rifier l'unicitÃ© avec le solveur, et recommencer si besoin (la suite
// du mÃªme gÃ©nÃ©rateur : toujours la mÃªme grille pour la mÃªme graine).

import { LEVEL_SEED_PREFIX, sizeForLevel } from "./constants.ts";
import { createRng, type Rng } from "./rng.ts";
import { findSolutions, hasUniqueSolution } from "./solver.ts";

export interface Puzzle {
  /** taille N : grille N Ã— N, N enclos, N rennes */
  n: number;
  /** enclos (0..n-1) de chaque case, index = r * n + c */
  regions: number[];
  /** colonne du renne de chaque ligne (la solution unique) */
  solution: number[];
}

const MAX_ATTEMPTS = 50;
/** essais de retouche des frontiÃ¨res par grille avant de recommencer depuis les rennes */
const TIGHTEN_STEPS = 150;

/** permutation p de 0..n-1 avec |p[i] âˆ’ p[i+1]| > 1 (backtracking Ã  ordre alÃ©atoire) */
function randomRennes(n: number, rng: Rng): number[] {
  const cols: number[] = [];
  const used = new Array<boolean>(n).fill(false);
  const place = (r: number): boolean => {
    if (r === n) return true;
    for (const c of rng.shuffle(Array.from({ length: n }, (_, i) => i))) {
      if (used[c]) continue;
      if (r > 0 && Math.abs(c - cols[r - 1]) <= 1) continue;
      used[c] = true;
      cols[r] = c;
      if (place(r + 1)) return true;
      used[c] = false;
    }
    return false;
  };
  place(0);
  return cols;
}

/** enclos qui poussent Ã  partir des rennes : chaque case libre voisine d'un enclos peut s'y rattacher */
function growRegions(n: number, solution: number[], rng: Rng): number[] {
  const regions = new Array<number>(n * n).fill(-1);
  solution.forEach((c, r) => (regions[r * n + c] = r));
  const neighbours = (idx: number): number[] => {
    const r = Math.floor(idx / n);
    const c = idx % n;
    const out: number[] = [];
    if (r > 0) out.push(idx - n);
    if (r < n - 1) out.push(idx + n);
    if (c > 0) out.push(idx - 1);
    if (c < n - 1) out.push(idx + 1);
    return out;
  };
  let free = n * n - n;
  while (free > 0) {
    // cases libres touchant au moins un enclos
    const frontier: number[] = [];
    for (let idx = 0; idx < n * n; idx++) {
      if (regions[idx] === -1 && neighbours(idx).some((j) => regions[j] !== -1)) frontier.push(idx);
    }
    const idx = frontier[rng.int(frontier.length)];
    const owners = neighbours(idx).map((j) => regions[j]).filter((g) => g !== -1);
    regions[idx] = owners[rng.int(owners.length)];
    free--;
  }
  return regions;
}

const neighbourIdx = (n: number, idx: number): number[] => {
  const r = Math.floor(idx / n);
  const c = idx % n;
  const out: number[] = [];
  if (r > 0) out.push(idx - n);
  if (r < n - 1) out.push(idx + n);
  if (c > 0) out.push(idx - 1);
  if (c < n - 1) out.push(idx + 1);
  return out;
};

/** l'enclos g reste-t-il d'un seul tenant si on retire la case idx ? */
function staysConnected(n: number, regions: number[], g: number, idx: number): boolean {
  const cells = regions.map((v, i) => (v === g && i !== idx ? i : -1)).filter((i) => i >= 0);
  if (cells.length === 0) return false;
  const seen = new Set<number>([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const j of neighbourIdx(n, cur)) {
      if (regions[j] === g && j !== idx && !seen.has(j)) {
        seen.add(j);
        stack.push(j);
      }
    }
  }
  return seen.size === cells.length;
}

/**
 * Casse les solutions parasites en retouchant les frontiÃ¨res : une case non-renne passe Ã  un enclos voisin,
 * si l'enclos d'origine reste d'un seul tenant. Les rennes ne bougent pas, donc la solution de dÃ©part reste
 * valable. S'arrÃªte dÃ¨s que la grille a une solution unique (ou au bout de `maxSteps` essais).
 */
/**
 * CiblÃ©e : on prend une solution parasite S2 (â‰  solution de dÃ©part S1) et on dÃ©place l'une de ses cases-rennes
 * (hors rennes de S1) dans un enclos voisin qui contient dÃ©jÃ  un renne de S2 : S2 n'est plus valable.
 * CoÃ»t : une recherche de solutions par essai.
 */
function tightenBorders(n: number, solution: readonly number[], regions: number[], rng: Rng, maxSteps: number): boolean {
  const fixed = new Set(solution.map((c, r) => r * n + c));
  for (let step = 0; step < maxSteps; step++) {
    const sols = findSolutions(n, regions, 2);
    if (sols.length <= 1) return sols.length === 1;
    const alt = sols.find((s) => s.some((c, r) => c !== solution[r])) ?? sols[1];
    const rows = alt.map((_, r) => r).filter((r) => alt[r] !== solution[r]);
    if (rows.length === 0) continue;
    const r = rows[rng.int(rows.length)];
    const x = r * n + alt[r];
    const altCells = alt.map((c, row) => row * n + c);
    if (fixed.has(x)) continue;
    const from = regions[x];
    const targets = neighbourIdx(n, x).filter(
      (y) => regions[y] !== from && altCells.some((z) => z !== x && regions[z] === regions[y]),
    );
    if (targets.length === 0 || !staysConnected(n, regions, from, x)) continue;
    regions[x] = regions[targets[rng.int(targets.length)]];
  }
  return hasUniqueSolution(n, regions);
}

/** une grille de taille n, Ã  solution unique (ou null si la gÃ©nÃ©ration Ã©choue, trÃ¨s improbable) */
export function generatePuzzle(n: number, rng: Rng): Puzzle | null {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const solution = randomRennes(n, rng);
    const regions = growRegions(n, solution, rng);
    if (tightenBorders(n, solution, regions, rng, TIGHTEN_STEPS)) {
      return { n, regions, solution };
    }
  }
  return null;
}

/** grille du niveau `level` (mÃªme numÃ©ro = mÃªme grille, pour toute la famille) */
export function levelPuzzle(level: number): Puzzle {
  const n = sizeForLevel(level);
  const puzzle = generatePuzzle(n, createRng(`${LEVEL_SEED_PREFIX}${level}`));
  if (!puzzle) throw new Error(`GÃ©nÃ©ration impossible pour le niveau ${level}`);
  return puzzle;
}


