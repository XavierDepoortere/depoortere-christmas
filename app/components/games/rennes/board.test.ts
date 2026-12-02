// Tests de l'état de partie (clics, score, passage de niveau). Lancer : node --test app/components/games/rennes/
import { test } from "node:test";
import assert from "node:assert/strict";
import { POINTS_GAIN, POINTS_LOSS, POINTS_PERFECT } from "./constants.ts";
import { levelPuzzle } from "./generator.ts";
import { applyClick, clearCrosses, newBoard, nextLevel, paintCrosses, puzzleFor, replayLevel, withHint } from "./board.ts";

const puzzle = levelPuzzle(1);
const { n, solution } = puzzle;
const good = (row: number) => row * n + solution[row];
// une case de la ligne qui n'est pas la solution
const bad = (row: number) => row * n + ((solution[row] + 1) % n);

test("clic simple : pose puis enlève une croix, sans score", () => {
  let b = newBoard(1);
  b = applyClick(b, puzzle, 0, "single").board;
  assert.deepEqual(b.crosses, [0]);
  b = applyClick(b, puzzle, 0, "single").board;
  assert.deepEqual(b.crosses, []);
  assert.equal(b.score.total, 0);
});

test("double clic juste : renne verrouillé, +10, la croix disparaît", () => {
  const b = applyClick(newBoard(2), puzzle, good(0), "single").board;
  const r = applyClick(b, puzzle, good(0), "double");
  assert.equal(r.event, "renne-ok");
  assert.deepEqual(r.board.locked, [good(0)]);
  assert.deepEqual(r.board.crosses, []);
  assert.equal(r.board.score.total, POINTS_GAIN);
});

test("double clic faux : −10, la case redevient une croix", () => {
  const r = applyClick(newBoard(2), puzzle, bad(0), "double");
  assert.equal(r.event, "renne-error");
  assert.deepEqual(r.board.locked, []);
  assert.deepEqual(r.board.crosses, [bad(0)]);
  assert.equal(r.board.score.total, 0, "le total ne descend pas sous 0");
  assert.equal(r.board.score.levelDelta, -POINTS_LOSS);
});

test("un renne verrouillé ne réagit plus aux clics", () => {
  const b = applyClick(newBoard(1), puzzle, good(0), "double").board;
  const r = applyClick(b, puzzle, good(0), "single");
  assert.equal(r.event, "none");
  assert.deepEqual(r.board, b);
});

test("niveau gagné sans faute après N rennes (+ bonus), puis niveau suivant : total conservé, gain remis à zéro", () => {
  let b = newBoard(2);
  for (let row = 0; row < n; row++) {
    const res = applyClick(b, puzzle, good(row), "double");
    b = res.board;
    if (row < n - 1) assert.equal(res.event, "renne-ok");
    else assert.equal(res.event, "level-won");
  }
  assert.equal(b.won, true);
  assert.equal(b.score.total, (POINTS_GAIN + POINTS_PERFECT) * n);
  // une fois gagné, plus aucun clic n'agit
  assert.equal(applyClick(b, puzzle, bad(0), "double").event, "none");

  const next = nextLevel(b);
  assert.equal(next.level, 3);
  assert.equal(next.score.total, (POINTS_GAIN + POINTS_PERFECT) * n);
  assert.equal(next.score.levelDelta, 0);
  assert.equal(next.won, false);
});

test("glisser : pose une ligne de croix d'un coup, sans toucher aux rennes ni au score", () => {
  const row = Array.from({ length: n }, (_, c) => c); // toute la ligne 0
  const b = applyClick(newBoard(1), puzzle, good(0), "double").board;
  const painted = paintCrosses(b, row, "add");
  assert.deepEqual(painted.crosses.sort((x, y) => x - y), row.filter((i) => !b.locked.includes(i)));
  assert.deepEqual(painted.locked, b.locked);
  assert.equal(painted.score.total, b.score.total);
  // enlever : retire les croix de la ligne
  const removed = paintCrosses(painted, row, "remove");
  assert.deepEqual(removed.crosses, []);
});

test("partie d'essai (niveau 1) : on pose les rennes, mais les points ne comptent pas", () => {
  const ok = applyClick(newBoard(1), puzzle, good(0), "double");
  assert.equal(ok.event, "renne-ok");
  assert.equal(ok.board.locked.length, 1);
  assert.equal(ok.board.score.total, 0);
  assert.equal(ok.board.score.levelDelta, 0);
  const ko = applyClick(newBoard(1), puzzle, bad(0), "double");
  assert.equal(ko.board.score.total, 0);
  assert.equal(ko.board.score.levelDelta, 0);
  // hors partie d'essai, les points comptent
  assert.equal(applyClick(newBoard(2), puzzle, good(0), "double").board.score.total, POINTS_GAIN);
});

test("aide : un renne posé d'office sur les niveaux 1 à 5, sans points, jamais après", () => {
  for (const level of [1, 5]) {
    const p = levelPuzzle(level);
    const b = withHint(newBoard(level), p);
    assert.equal(b.locked.length, 1);
    const row = Math.floor(p.n / 2);
    assert.deepEqual(b.locked, [row * p.n + p.solution[row]]);
    assert.equal(b.score.total, 0);
    // la case d'aide ne réagit plus aux clics
    assert.equal(applyClick(b, p, b.locked[0], "double").event, "none");
  }
  // déjà un renne posé : pas de second renne d'office
  const placed = withHint(newBoard(2), levelPuzzle(2));
  assert.equal(withHint(placed, levelPuzzle(2)).locked.length, 1);
  // niveau 6 : rien
  assert.deepEqual(withHint(newBoard(6), levelPuzzle(6)).locked, []);
});

test("effacer les croix ne touche ni aux rennes ni au score", () => {
  let b = applyClick(newBoard(1), puzzle, 0, "single").board;
  b = applyClick(b, puzzle, good(0), "double").board;
  b = applyClick(b, puzzle, bad(1), "double").board;
  const cleared = clearCrosses(b);
  assert.deepEqual(cleared.crosses, []);
  assert.deepEqual(cleared.locked, b.locked);
  assert.deepEqual(cleared.score, b.score);
});

test("une erreur dans le niveau : pas de bonus sans faute", () => {
  let b = newBoard(2, { total: 100, levelDelta: 0 });
  b = applyClick(b, puzzle, bad(0), "double").board;
  for (let row = 0; row < n; row++) b = applyClick(b, puzzle, good(row), "double").board;
  assert.equal(b.won, true);
  assert.equal(b.errors, 1);
  assert.equal(b.score.total, 100 - POINTS_LOSS + POINTS_GAIN * n);
});

test("serveur : replayLevel recalcule le score à partir des coups, refuse un niveau pas fini ou truqué", () => {
  const p = puzzleFor(2);
  const g = (row: number) => row * p.n + p.solution[row];
  const b0 = (row: number) => row * p.n + ((p.solution[row] + 1) % p.n);
  // le renne d'aide (ligne du milieu) est déjà posé : on ne l'envoie pas
  const mid = Math.floor(p.n / 2);
  const rows = Array.from({ length: p.n }, (_, r) => r).filter((r) => r !== mid);
  const perfect = replayLevel(2, 30, rows.map(g));
  assert.ok(perfect);
  assert.equal(perfect.score.total, 30 + POINTS_GAIN * rows.length + POINTS_PERFECT * p.n);
  const withError = replayLevel(2, 30, [b0(0), ...rows.map(g)]);
  assert.equal(withError?.score.total, 30 - POINTS_LOSS + POINTS_GAIN * rows.length);
  assert.equal(replayLevel(2, 0, rows.slice(1).map(g)), null, "niveau pas fini");
  assert.equal(replayLevel(1, 0, rows.map(g)), null, "la partie d'essai ne compte pas");
  assert.equal(replayLevel(2, 0, ["x"]), null, "coup invalide");
  assert.equal(replayLevel(2, 0, [...rows.map(g), g(0)]), null, "coup après la fin");
});
