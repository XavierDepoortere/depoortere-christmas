// Tests du jeu « Les Rennes » (logique pure). Lancer : node --test app/components/games/rennes/rennes.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { POINTS_GAIN, POINTS_LOSS, sizeForLevel } from "./constants.ts";
import { createRng } from "./rng.ts";
import { countSolutions } from "./solver.ts";
import { generatePuzzle, levelPuzzle, type Puzzle } from "./generator.ts";
import { gain, loss, ZERO_SCORE } from "./score.ts";

/** vérifie les 4 règles et la cohérence des enclos d'une grille */
function assertValid(p: Puzzle) {
  const { n, regions, solution } = p;
  assert.equal(solution.length, n);
  assert.equal(new Set(solution).size, n, "une colonne par ligne (colonnes distinctes)");
  assert.equal(new Set(regions).size, n, "exactement N enclos");
  const regionOfRennes = solution.map((c, r) => regions[r * n + c]);
  assert.equal(new Set(regionOfRennes).size, n, "un renne par enclos");
  for (let r = 1; r < n; r++) {
    assert.ok(Math.abs(solution[r] - solution[r - 1]) > 1, "pas de rennes voisins (diagonale comprise)");
  }
}

/** chaque enclos est d'un seul tenant (parcours en largeur) */
function assertRegionsConnected(p: Puzzle) {
  const { n, regions } = p;
  for (let g = 0; g < n; g++) {
    const cells = regions.map((v, i) => (v === g ? i : -1)).filter((i) => i >= 0);
    const seen = new Set<number>([cells[0]]);
    const queue = [cells[0]];
    while (queue.length) {
      const idx = queue.shift()!;
      const r = Math.floor(idx / n);
      const c = idx % n;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
        const j = rr * n + cc;
        if (regions[j] === g && !seen.has(j)) {
          seen.add(j);
          queue.push(j);
        }
      }
    }
    assert.equal(seen.size, cells.length, `enclos ${g} d'un seul tenant`);
  }
}

test("même graine = même grille (déterminisme)", () => {
  const a = levelPuzzle(12);
  const b = levelPuzzle(12);
  assert.deepEqual(a, b);
  assert.deepEqual(generatePuzzle(7, createRng("x")), generatePuzzle(7, createRng("x")));
});

test("la solution respecte les 4 règles, et chaque enclos est d'un seul tenant", () => {
  for (let level = 1; level <= 30; level++) {
    const p = levelPuzzle(level);
    assert.equal(p.n, sizeForLevel(level));
    assertValid(p);
    assertRegionsConnected(p);
  }
});

test("le solveur trouve exactement 1 solution pour chaque niveau", () => {
  for (let level = 1; level <= 30; level++) {
    const p = levelPuzzle(level);
    assert.equal(countSolutions(p.n, p.regions, 5), 1, `niveau ${level}`);
  }
});

test("le solveur compte bien les grilles ambiguës", () => {
  // 2 × 2 : deux enclos horizontaux → aucune solution valable (voisins), 0 solution
  assert.equal(countSolutions(2, [0, 0, 1, 1]), 0);
  // grille 5 × 5 où chaque ligne est son enclos : solutions multiples (les 3 colonnes sans voisins)
  const rows = Array.from({ length: 25 }, (_, i) => Math.floor(i / 5));
  assert.ok(countSolutions(5, rows, 2) === 2);
});

test("taille de grille selon le niveau, plafonnée à 10", () => {
  assert.equal(sizeForLevel(1), 5);
  assert.equal(sizeForLevel(3), 5);
  assert.equal(sizeForLevel(4), 6);
  assert.equal(sizeForLevel(12), 7);
  assert.equal(sizeForLevel(18), 8);
  assert.equal(sizeForLevel(25), 9);
  assert.equal(sizeForLevel(26), 10);
  assert.equal(sizeForLevel(500), 10);
});

test("une grille 10 × 10 se génère vite", () => {
  const start = performance.now();
  levelPuzzle(26);
  const ms = performance.now() - start;
  assert.ok(ms < 1000, `génération lente : ${ms.toFixed(0)} ms`);
});

test("score : +10 par bon renne, −10 par erreur, jamais sous 0 au total", () => {
  let s = ZERO_SCORE;
  s = gain(s);
  assert.equal(s.total, POINTS_GAIN);
  s = loss(s);
  assert.equal(s.total, POINTS_GAIN - POINTS_LOSS);
  assert.equal(s.levelDelta, POINTS_GAIN - POINTS_LOSS);
  const floored = loss(ZERO_SCORE);
  assert.equal(floored.total, 0);
  assert.equal(floored.levelDelta, -POINTS_LOSS);
});
