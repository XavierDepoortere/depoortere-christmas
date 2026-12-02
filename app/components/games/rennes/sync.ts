// Enclos ↔ serveur (classement par compte, voir app/api/enclos/route.ts). Chaque niveau fini (hors essai)
// est mis en file d'attente sur l'appareil puis envoyé dans l'ordre : le serveur rejoue les coups et tient
// le score qui fait foi. Sans compte, la file attend la prochaine connexion. Navigateur seulement.
import { PENDING_KEY } from "./constants.ts";
import { newBoard, puzzleFor, withHint, type Board } from "./board.ts";

export type ServerMe = { level: number; total: number };
type Pending = { level: number; moves: number[] };

/** plus de niveaux en attente que ça : on garde les plus récents (sécurité, ne devrait jamais arriver) */
const MAX_PENDING = 200;

function readPending(): Pending[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PENDING_KEY) || "[]");
    return Array.isArray(v) ? v.filter((p): p is Pending => Number.isInteger(p?.level) && Array.isArray(p?.moves)) : [];
  } catch {
    return [];
  }
}
function writePending(list: Pending[]) {
  try {
    if (list.length) localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-MAX_PENDING)));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    // stockage indisponible : tant pis, le niveau ne sera pas classé
  }
}

/** un niveau vient d'être fini : à envoyer */
export function queueLevel(board: Board) {
  const list = readPending().filter((p) => p.level !== board.level);
  writePending([...list, { level: board.level, moves: board.moves }]);
}

export type SyncResult = {
  /** null : pas connecté (ou serveur injoignable : voir `offline`) */
  me: ServerMe | null;
  closed: boolean;
  offline: boolean;
  /** des niveaux attendent encore d'être envoyés */
  pending: boolean;
};

/** relit le compte et envoie dans l'ordre les niveaux en attente */
export async function syncEnclos(): Promise<SyncResult> {
  let me: ServerMe | null = null;
  let closed = false;
  try {
    const res = await fetch("/api/enclos", { cache: "no-store" });
    const data = await res.json();
    me = data?.me ?? null;
    closed = !!data?.closed;
  } catch {
    return { me: null, closed: false, offline: true, pending: readPending().length > 0 };
  }
  if (!me || closed) return { me, closed, offline: false, pending: readPending().length > 0 };

  let list = readPending().sort((a, b) => a.level - b.level);
  while (list.length) {
    const p = list[0];
    // déjà compté (ou joué sur un autre appareil) : on l'oublie
    if (p.level <= me.level) {
      list = list.slice(1);
      continue;
    }
    // trou dans la suite (niveau perdu) : le reste ne peut plus être accepté
    if (p.level > me.level + 1) {
      list = [];
      break;
    }
    let res: Response;
    try {
      res = await fetch("/api/enclos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(p),
      });
    } catch {
      writePending(list);
      return { me, closed, offline: true, pending: true };
    }
    const data = await res.json().catch(() => null);
    if (data?.me) me = data.me as ServerMe;
    if (res.status === 403) {
      closed = true;
      break;
    }
    if (res.status === 401) break;
    // accepté, refusé (400) ou plus attendu (409) : dans tous les cas, au suivant
    list = list.slice(1);
  }
  writePending(list);
  return { me, closed, offline: false, pending: list.length > 0 };
}

/**
 * Accorde la partie de l'appareil avec le compte : le compte fait foi pour les niveaux finis et le total ;
 * un niveau en cours sur l'appareil est gardé s'il est bien le suivant.
 */
export function reconcile(board: Board, me: ServerMe): Board {
  // partie d'essai pas encore finie, compte vierge : on la laisse se jouer
  if (board.level === 1 && me.level <= 1) return board;
  const next = me.level + 1;
  if (board.level === next) {
    const total = Math.max(0, me.total + board.score.levelDelta);
    return total === board.score.total ? board : { ...board, score: { ...board.score, total } };
  }
  // en retard (autre appareil) ou en avance sans pouvoir le prouver : on repart du niveau suivant du compte
  return withHint(newBoard(next, { total: me.total, levelDelta: 0 }), puzzleFor(next));
}
