// État d'une partie des Rennes et ses actions, sans interface (testable). L'interface (RennesGame.tsx)
// traduit les clics en « simple » ou « double », et affiche le résultat renvoyé ici.
import { HINT_MAX_LEVEL, PRACTICE_LEVEL, SAVE_KEY } from "./constants.ts";
import { levelPuzzle, type Puzzle } from "./generator.ts";
import { gain, loss, perfectBonus, ZERO_SCORE, type Score } from "./score.ts";

/** la partie d'essai (niveau 1) : on joue sans que les points comptent */
export function isPractice(board: Board): boolean {
  return board.level === PRACTICE_LEVEL;
}

/** le score après un changement, sauf en partie d'essai (où il reste tel quel) */
function scored(board: Board, change: (s: Score) => Score): Score {
  return isPractice(board) ? board.score : change(board.score);
}

export interface Board {
  level: number;
  score: Score;
  /** cases des rennes bien placés (verrouillés) : index = r * n + c */
  locked: number[];
  /** cases marquées d'une croix (simple note du joueur) */
  crosses: number[];
  /** niveau terminé : tous les rennes sont posés */
  won: boolean;
  /** erreurs commises sur ce niveau (0 à la fin : bonus « sans faute ») */
  errors: number;
  /** cases des doubles clics du niveau, dans l'ordre (envoyées au serveur, qui rejoue le niveau) */
  moves: number[];
}

export type ClickKind = "single" | "double";

/** ce qui vient de se passer, pour le son et l'animation */
export type ClickEvent = "none" | "cross" | "renne-ok" | "renne-error" | "level-won";

export function newBoard(level = 1, score: Score = ZERO_SCORE): Board {
  return { level, score, locked: [], crosses: [], won: false, errors: 0, moves: [] };
}

/**
 * Un clic sur la case `idx`.
 *  - simple : pose ou enlève une croix ;
 *  - double : pose un renne (la croix est remplacée). Juste → verrouillé, +10. Faux → −10, et la case
 *    redevient une croix (l'animation du renne rouge est gérée par l'interface). Niveau fini sans aucune
 *    erreur : bonus « sans faute » (+5 par renne). Rien ne compte en partie d'essai.
 */
export function applyClick(board: Board, puzzle: Puzzle, idx: number, kind: ClickKind): { board: Board; event: ClickEvent } {
  if (board.won || board.locked.includes(idx)) return { board, event: "none" };

  if (kind === "single") {
    const crosses = board.crosses.includes(idx)
      ? board.crosses.filter((i) => i !== idx)
      : [...board.crosses, idx];
    return { board: { ...board, crosses }, event: "cross" };
  }

  const row = Math.floor(idx / puzzle.n);
  const col = idx % puzzle.n;
  const crosses = board.crosses.filter((i) => i !== idx);
  const moves = [...board.moves, idx];

  if (puzzle.solution[row] === col) {
    const locked = [...board.locked, idx];
    const won = locked.length === puzzle.n;
    let score = scored(board, gain);
    if (won && board.errors === 0) score = scored({ ...board, score }, (s) => perfectBonus(s, puzzle.n));
    return {
      board: { ...board, locked, crosses, moves, score, won },
      event: won ? "level-won" : "renne-ok",
    };
  }
  // erreur : la case reste (ou redevient) une croix
  return {
    board: { ...board, crosses: [...crosses, idx], moves, errors: board.errors + 1, score: scored(board, loss) },
    event: "renne-error",
  };
}

/**
 * Glisser sur une ligne ou une colonne : pose (`add`) ou enlève (`remove`) les croix de toutes les cases
 * `cells`, sauf les rennes déjà posés. Pas de score ni de rennes ici.
 */
export function paintCrosses(board: Board, cells: readonly number[], mode: "add" | "remove"): Board {
  if (board.won) return board;
  let crosses = board.crosses;
  for (const idx of cells) {
    if (board.locked.includes(idx)) continue;
    const has = crosses.includes(idx);
    if (mode === "add" && !has) crosses = [...crosses, idx];
    if (mode === "remove" && has) crosses = crosses.filter((i) => i !== idx);
  }
  return crosses === board.crosses ? board : { ...board, crosses };
}

/** efface toutes les croix du niveau en cours */
export function clearCrosses(board: Board): Board {
  return board.crosses.length === 0 ? board : { ...board, crosses: [] };
}

/**
 * Aide des premiers niveaux : un renne bien placé (ligne du milieu) est posé d'office, sans points.
 * Ne fait rien au-delà de HINT_MAX_LEVEL, ni si un renne est déjà posé, ni si le niveau est fini.
 */
export function withHint(board: Board, puzzle: Puzzle): Board {
  if (board.level > HINT_MAX_LEVEL || board.locked.length > 0 || board.won) return board;
  const row = Math.floor(puzzle.n / 2);
  return { ...board, locked: [row * puzzle.n + puzzle.solution[row]] };
}

/** niveau suivant : le score total est conservé, le gain du niveau repart à zéro */
export function nextLevel(board: Board): Board {
  return newBoard(board.level + 1, { total: board.score.total, levelDelta: 0 });
}

/** plus de coups qu'il n'y a de cases : refusé (personne ne joue ainsi) */
const MAX_MOVES = (n: number) => n * n;

/**
 * Rejoue un niveau fini à partir du total de départ et des doubles clics (côté serveur : le classement ne
 * croit pas le score envoyé, il le recalcule). null si les coups ne terminent pas le niveau, ou sont invalides.
 */
export function replayLevel(level: number, startTotal: number, moves: unknown): Board | null {
  if (!Number.isInteger(level) || level <= PRACTICE_LEVEL || !Array.isArray(moves)) return null;
  const puzzle = puzzleFor(level);
  const n = puzzle.n;
  if (moves.length > MAX_MOVES(n)) return null;
  let board = withHint(newBoard(level, { total: Math.max(0, startTotal), levelDelta: 0 }), puzzle);
  for (const idx of moves) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= n * n || board.won) return null;
    board = applyClick(board, puzzle, idx as number, "double").board;
  }
  return board.won ? board : null;
}

// ---------------------------------------------------------------- sauvegarde (localStorage)

// On garde l'état du plateau : la grille se regénère à partir du numéro de niveau.
function isBoard(value: unknown): value is Board {
  if (!value || typeof value !== "object") return false;
  const b = value as Board;
  return (
    Number.isInteger(b.level) &&
    b.level >= 1 &&
    typeof b.score?.total === "number" &&
    typeof b.score?.levelDelta === "number" &&
    Array.isArray(b.locked) &&
    Array.isArray(b.crosses) &&
    typeof b.won === "boolean"
  );
}

/** sauvegardes d'avant le classement : sans erreurs ni coups (on repart de zéro pour ce niveau) */
function upgrade(b: Board): Board {
  return { ...b, errors: Number.isInteger(b.errors) ? b.errors : 0, moves: Array.isArray(b.moves) ? b.moves : [] };
}

export function loadBoard(): Board {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (isBoard(saved)) return upgrade(saved);
  } catch {
    // sauvegarde illisible : on repart du premier niveau
  }
  return newBoard();
}

export function saveBoard(board: Board) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(board));
  } catch {
    // stockage plein ou désactivé : le jeu continue sans sauvegarde
  }
}

/** grille du niveau d'une partie chargée (cache par numéro de niveau) */
const puzzleCache = new Map<number, Puzzle>();
export function puzzleFor(level: number): Puzzle {
  let puzzle = puzzleCache.get(level);
  if (!puzzle) {
    puzzle = levelPuzzle(level);
    puzzleCache.set(level, puzzle);
  }
  return puzzle;
}
