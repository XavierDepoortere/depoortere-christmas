"use client";

// « Les Rennes » : puzzle de logique en solo, plein écran par-dessus la maison (cahier des charges :
// docs/prompt-rennes.md). Clic simple = croix ; double clic = renne (juste → verrouillé +10, faux → −10 ;
// niveau sans faute : bonus). Chaque niveau fini est envoyé au serveur (classement par compte, rennes/sync.ts).
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { playEffect } from "@/lib/sound";
import { ReindeerHead, ReindeerSilhouette } from "../shared/reindeer";
import { DOUBLE_CLICK_MS, POINTS_GAIN, POINTS_LOSS, POINTS_PERFECT, REGION_COLORS } from "./rennes/constants.ts";
import { queueLevel, reconcile, syncEnclos } from "./rennes/sync.ts";
import { applyClick, clearCrosses, isPractice, loadBoard, newBoard, nextLevel, paintCrosses, puzzleFor, saveBoard, withHint, type Board, type ClickEvent } from "./rennes/board.ts";
import { PRACTICE_LEVEL } from "./rennes/constants.ts";
import type { Puzzle } from "./rennes/generator.ts";

/** son de la croix posée (effet existant : interrupteur, clic sec) */
const CROSS_SOUND = "interrupteur";
/** délai minimum entre deux sons de croix pendant un glissé (ms) */
const CROSS_SOUND_GAP_MS = 60;

/** durée de l'animation d'erreur (le renne rouge tremble, puis disparaît) */
const ERROR_MS = 3000;
/** durée du clignotement du nez d'un renne bien posé */
const FRESH_MS = 3000;

/** neige de fin de niveau : positions fixes (pas d'aléatoire, rendu stable) */
const SNOW = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 0.37) % 2.5).toFixed(2),
  duration: (3.5 + ((i * 0.61) % 2)).toFixed(2),
  size: 4 + (i % 4),
}));

export default function RennesGame({ onClose }: { onClose: () => void }) {
  const [board, setBoard] = useState<Board>(() => {
    const saved = loadBoard();
    return withHint(saved, puzzleFor(saved.level));
  });
  const boardRef = useRef(board);
  const puzzle: Puzzle = useMemo(() => puzzleFor(board.level), [board.level]);
  // rennes qui viennent de se tromper (animation), par case
  const [errors, setErrors] = useState<number[]>([]);
  // rennes bien posés depuis moins de FRESH_MS : leur nez rouge clignote
  const [fresh, setFresh] = useState<number[]>([]);
  // croix posées à tort : elles restent rouges (jusqu'à ce qu'on les enlève)
  const [wrong, setWrong] = useState<Set<number>>(() => new Set());
  const [helpOpen, setHelpOpen] = useState(false);
  // dernier clic, pour reconnaître un double clic sur la même case
  const lastClick = useRef<{ idx: number; at: number } | null>(null);
  // classement : "guest" sans compte, "closed" après le 24/12, "offline" serveur injoignable, "ok" à jour
  const [net, setNet] = useState<"unknown" | "sending" | "ok" | "guest" | "closed" | "offline">("unknown");

  // relit le compte, envoie les niveaux finis en attente, puis accorde la partie avec le compte
  const applySync = (r: Awaited<ReturnType<typeof syncEnclos>>) => {
    if (r.offline) return setNet("offline");
    if (!r.me) return setNet("guest");
    if (r.closed) return setNet("closed");
    if (!r.pending) {
      const cur = boardRef.current;
      const next = reconcile(cur, r.me);
      if (next !== cur) {
        boardRef.current = next;
        setBoard(next);
        saveBoard(next);
      }
    }
    setNet(r.pending ? "offline" : "ok");
  };
  const sync = () => syncEnclos().then(applySync);
  useEffect(() => {
    syncEnclos().then(applySync);
  }, []);

  const commit = (next: Board, event: ClickEvent, idx?: number) => {
    boardRef.current = next;
    setBoard(next);
    saveBoard(next);
    // une erreur marque la case ; une croix enlevée (ou un niveau suivant) efface la marque
    setWrong((prev) => {
      const s = new Set(prev);
      if (event === "renne-error" && idx !== undefined) s.add(idx);
      for (const i of s) if (!next.crosses.includes(i)) s.delete(i);
      return s;
    });
    if ((event === "renne-ok" || event === "level-won") && idx !== undefined) {
      const placed = idx;
      setFresh((prev) => [...prev, placed]);
      window.setTimeout(() => setFresh((prev) => prev.filter((i) => i !== placed)), FRESH_MS);
    }
    if (event === "renne-ok") {
      playEffect("molette");
      navigator.vibrate?.(15);
    } else if (event === "renne-error" && idx !== undefined) {
      playEffect("cle-refus");
      navigator.vibrate?.([40, 30, 40]);
      setErrors((prev) => [...prev, idx]);
      window.setTimeout(() => setErrors((prev) => prev.filter((i) => i !== idx)), ERROR_MS);
    } else if (event === "level-won") {
      playEffect("etoile-tourne");
      navigator.vibrate?.([20, 40, 20, 40, 60]);
      // niveau compté : en file d'attente, puis envoyé au serveur qui le rejoue
      if (!isPractice(next)) {
        queueLevel(next);
        setNet("sending");
        sync();
      }
    }
  };

  // `at` : horodatage de l'événement (e.timeStamp, en ms) ; deux clics sur la même case en moins de
  // DOUBLE_CLICK_MS forment un double clic
  const press = (idx: number, at: number) => {
    const last = lastClick.current;
    const double = !!last && last.idx === idx && at - last.at <= DOUBLE_CLICK_MS;
    // après un double clic, le prochain clic repart de zéro (un triple clic ne fait pas deux rennes)
    lastClick.current = double ? null : { idx, at };
    const { board: next, event } = applyClick(boardRef.current, puzzle, idx, double ? "double" : "single");
    // son « croix posée » seulement quand une croix apparaît (pas quand on en enlève une)
    if (next.crosses.length > boardRef.current.crosses.length) playEffect(CROSS_SOUND);
    if (next !== boardRef.current) commit(next, event, idx);
  };

  // glisser : état pendant un appui sur le plateau. Sans mouvement, c'est un clic (simple ou double) ;
  // avec mouvement, les croix suivent la ligne ou la colonne choisie jusqu'au relâchement.
  const drag = useRef<{
    start: number;
    at: number;
    base: Board;
    mode: "add" | "remove";
    axis: "row" | "col" | null;
    moved: boolean;
  } | null>(null);
  // horodatage du dernier son de croix (ms), pour espacer les sons pendant un glissé
  const lastCrossSound = useRef(-Infinity);

  const cellAt = (e: ReactPointerEvent<HTMLDivElement>): number | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    const n = puzzle.n;
    const c = Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * n)));
    const r = Math.min(n - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * n)));
    // hors du plateau (ou au-delà) : on ignore
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return null;
    return r * n + c;
  };

  const onBoardDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const idx = cellAt(e);
    if (idx === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      start: idx,
      at: e.timeStamp,
      base: boardRef.current,
      mode: boardRef.current.crosses.includes(idx) ? "remove" : "add",
      axis: null,
      moved: false,
    };
  };

  const onBoardMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const idx = cellAt(e);
    if (idx === null) return;
    const n = puzzle.n;
    const sr = Math.floor(d.start / n);
    const sc = d.start % n;
    const r = Math.floor(idx / n);
    const c = idx % n;
    if (d.axis === null) {
      if (r === sr && c === sc) return;
      // l'axe suit le plus grand déplacement depuis la case de départ, puis reste verrouillé
      d.axis = Math.abs(c - sc) >= Math.abs(r - sr) ? "row" : "col";
    }
    d.moved = true;
    const cells: number[] = [];
    if (d.axis === "row") {
      const [a, b] = [sc, c].sort((x, y) => x - y);
      for (let k = a; k <= b; k++) cells.push(sr * n + k);
    } else {
      const [a, b] = [sr, r].sort((x, y) => x - y);
      for (let k = a; k <= b; k++) cells.push(k * n + sc);
    }
    const next = paintCrosses(d.base, cells, d.mode);
    // un son par croix posée pendant le glissé, espacés d'au moins CROSS_SOUND_GAP_MS (pas de rafale)
    if (next.crosses.length > boardRef.current.crosses.length && e.timeStamp - lastCrossSound.current >= CROSS_SOUND_GAP_MS) {
      playEffect(CROSS_SOUND);
      lastCrossSound.current = e.timeStamp;
    }
    if (next !== boardRef.current) {
      boardRef.current = next;
      setBoard(next);
    }
  };

  const onBoardUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      commit(boardRef.current, "none");
    } else {
      press(d.start, d.at);
    }
  };

  const onBoardCancel = () => {
    const d = drag.current;
    drag.current = null;
    if (d && d.moved) {
      boardRef.current = d.base;
      setBoard(d.base);
    }
  };

  const n = puzzle.n;
  const lockedSet = new Set(board.locked);
  // enclos dont le renne est trouvé (pour les ronds au-dessus de la grille)
  const foundRegions = new Set(board.locked.map((idx) => puzzle.regions[idx]));
  const crossSet = new Set(board.crosses);
  const delta = board.score.levelDelta;

  return (
    <div className="rn-root">
      <header className="rn-hud">
        <button className="rn-btn rn-close" onClick={onClose} aria-label="Quitter le jeu">
          ✕
        </button>
        <div className="rn-title">
          <span>Niveau {board.level}</span>
          <span className="rn-sub">{isPractice(board) ? "partie d'essai : points non comptés" : `${n} × ${n}`}</span>
        </div>
        <div className="rn-score" aria-live="polite">
          <span className="rn-total">🦌 {board.score.total}</span>
          <span className={`rn-delta ${delta > 0 ? "is-up" : delta < 0 ? "is-down" : ""}`}>
            {delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : "0"}
          </span>
        </div>
        <button className="rn-btn" onClick={() => setHelpOpen(true)} aria-label="Aide : les règles">
          ?
        </button>
      </header>

      <div className="rn-stage">
        {/* cadre blanc : rangée des silhouettes (un renne par enclos) au-dessus de la grille */}
        <div className="rn-frame">
        <div className="rn-legend" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-label="Enclos, rennes trouvés">
          {Array.from({ length: n }, (_, g) => {
            const found = foundRegions.has(g);
            return (
              <span key={g} className="rn-dot">
                {found ? (
                  <ReindeerHead className="rn-dot-head" />
                ) : (
                  <ReindeerSilhouette color={REGION_COLORS[g]} className="rn-dot-head" />
                )}
              </span>
            );
          })}
        </div>

        <div
          className="rn-board"
          style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
          onPointerDown={onBoardDown}
          onPointerMove={onBoardMove}
          onPointerUp={onBoardUp}
          onPointerCancel={onBoardCancel}
          onContextMenu={(e) => e.preventDefault()}
        >
          {Array.from({ length: n * n }, (_, idx) => {
            const r = Math.floor(idx / n);
            const c = idx % n;
            const g = puzzle.regions[idx];
            const locked = lockedSet.has(idx);
            const cross = crossSet.has(idx);
            const err = errors.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                className={`rn-cell ${locked ? "is-locked" : ""}`}
                style={{ background: REGION_COLORS[g] }}
                aria-label={`Ligne ${r + 1}, colonne ${c + 1}${locked ? ", renne posé" : cross ? ", croix" : ""}`}
              >
                {/* la croix n'apparaît qu'après l'animation du renne (pendant : pas de croix) */}
                {cross && !locked && !err && (
                  <svg className={`rn-cross ${wrong.has(idx) ? "is-wrong" : ""}`} viewBox="0 0 10 10" aria-hidden>
                    <path d="M2.5 2.5 L7.5 7.5 M7.5 2.5 L2.5 7.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
                  </svg>
                )}
                {locked && <ReindeerHead className={`rn-renne ${board.won ? "rn-jump" : ""} ${fresh.includes(idx) ? "rn-fresh" : ""}`} />}
                {err && <ReindeerHead className="rn-renne rn-err" />}
              </button>
            );
          })}
        </div>
        </div>

        {board.won && (
          <div className="rn-win" role="status">
            <p className="rn-win-title">Niveau {board.level} réussi !</p>
            {isPractice(board) ? (
              <>
                <p>Partie d&apos;essai terminée. Tu peux la refaire, ou commencer la vraie partie.</p>
                <div className="rn-choices">
                  <button className="rn-btn" onClick={() => commit(withHint(newBoard(PRACTICE_LEVEL, board.score), puzzleFor(PRACTICE_LEVEL)), "none")}>
                    Refaire une partie d&apos;essai
                  </button>
                  <button className="rn-btn rn-next" onClick={() => commit(withHint(nextLevel(board), puzzleFor(board.level + 1)), "none")}>
                    Commencer pour de vrai →
                  </button>
                </div>
              </>
            ) : (
              <>
                {board.errors === 0 && <p className="rn-perfect">Sans faute ! Bonus +{POINTS_PERFECT * n}</p>}
                <p>
                  {board.score.levelDelta >= 0 ? "+" : "−"}
                  {Math.abs(board.score.levelDelta)} points sur ce niveau. Total : {board.score.total}
                </p>
                <p className="rn-net">
                  {net === "sending"
                    ? "Envoi de ton score…"
                    : net === "ok"
                      ? "Score enregistré au classement ✓"
                      : net === "guest"
                        ? "Connecte-toi (bouton 👤 du village) pour que tes points comptent au classement."
                        : net === "closed"
                          ? "Les records sont figés : tes points ne comptent plus au classement."
                          : net === "offline"
                            ? "Score pas encore envoyé : il le sera à la prochaine connexion."
                            : ""}
                </p>
                <button className="rn-btn rn-next" onClick={() => commit(withHint(nextLevel(board), puzzleFor(board.level + 1)), "none")}>
                  Niveau suivant →
                </button>
              </>
            )}
            <div className="rn-snow" aria-hidden>
              {SNOW.map((f, i) => (
                <span
                  key={i}
                  style={{
                    left: `${f.left}%`,
                    width: f.size,
                    height: f.size,
                    animationDelay: `${f.delay}s`,
                    animationDuration: `${f.duration}s`,
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <footer className="rn-foot">
        <button className="rn-btn" onClick={() => commit(clearCrosses(board), "none")} disabled={board.crosses.length === 0}>
          Effacer les croix
        </button>
        <span className="rn-hint">Clic : croix · double clic : renne</span>
      </footer>

      {helpOpen && <Help onClose={() => setHelpOpen(false)} />}

      <style jsx global>{`
        .rn-root {
          position: fixed;
          inset: 0;
          z-index: 200;
          display: flex;
          flex-direction: column;
          color: #2a1a10;
          background: radial-gradient(ellipse at 50% 0%, #f7efe0 0%, #e8dcc4 70%, #d9c9a8 100%);
          user-select: none;
          -webkit-user-select: none;
          touch-action: manipulation;
          overscroll-behavior: none;
        }
        .rn-hud {
          display: flex;
          align-items: center;
          gap: 0.8rem;
          padding: max(0.7rem, env(safe-area-inset-top)) 1rem 0.5rem;
        }
        .rn-title {
          display: flex;
          flex-direction: column;
          flex: 1;
          font-weight: 800;
          font-size: 1.1rem;
        }
        .rn-sub {
          font-size: 0.75rem;
          font-weight: 500;
          opacity: 0.7;
        }
        .rn-score {
          display: flex;
          align-items: baseline;
          gap: 0.5rem;
          font-weight: 800;
        }
        .rn-delta {
          font-size: 0.9rem;
          opacity: 0.8;
        }
        .rn-delta.is-up {
          color: #2f6b4a;
        }
        .rn-delta.is-down {
          color: #a32a2a;
        }
        .rn-btn {
          min-width: 2.4rem;
          min-height: 2.4rem;
          padding: 0.3rem 0.7rem;
          border-radius: 0.6rem;
          border: 2px solid #5a3a22;
          background: #fff8ec;
          color: #2a1a10;
          font-weight: 700;
          cursor: pointer;
        }
        .rn-btn:disabled {
          opacity: 0.4;
          cursor: default;
        }
        .rn-stage {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          padding: 0.5rem;
          min-height: 0;
          position: relative;
        }
        /* cadre blanc commun : silhouettes en haut, grille dessous */
        .rn-frame {
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          gap: 4px;
          width: min(92vw, 70dvh, 560px);
          padding: 6px;
          background: #ffffff;
          border-radius: 8px;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
        }
        .rn-legend {
          display: grid;
          gap: 1.25px;
          width: 100%;
        }
        /* un indicateur par enclos : silhouette de renne à la couleur de l'enclos, tête complète une fois trouvé */
        .rn-dot {
          justify-self: center;
          width: 95%;
          aspect-ratio: 1;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .rn-dot-head {
          width: 100%;
          height: 100%;
          filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.25));
        }
        /* plateau : fond blanc, tuiles arrondies séparées par un petit espace (modèle game.jpg) */
        .rn-board {
          box-sizing: border-box;
          touch-action: none;
          display: grid;
          gap: 2.5px;
          width: 100%;
          aspect-ratio: 1;
          overflow: hidden;
        }
        .rn-cell {
          position: relative;
          padding: 0;
          border: none;
          border-radius: 5px;
          cursor: pointer;
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
        }
        /* croix : 20 % plus grande que la version précédente (67,2 % → 80,64 % de la case), toujours centrée */
        .rn-cross {
          position: absolute;
          inset: 9.68%;
          width: 80.64%;
          height: 80.64%;
          opacity: 0.85;
        }
        .rn-cross.is-wrong path {
          stroke: #e0282e;
        }
        /* renne posé : 5 % plus grand que précédemment (92,4 % → 97,02 % de la case), centré, puis 2 px plus bas
           (top seulement : transform reste aux animations) */
        .rn-renne {
          position: absolute;
          top: calc(1.49% + 2px);
          left: 1.49%;
          width: 97.02%;
          height: 97.02%;
          filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.35));
          pointer-events: none;
        }
        /* erreur (3 s) : tremble, puis le nez rouge clignote, puis le renne disparaît */
        .rn-err {
          filter: drop-shadow(0 0 5px #ff2a2a) saturate(3) hue-rotate(-25deg);
          animation: rn-tremble 0.45s linear 2, rn-vanish 0.1s ease-in 2.9s forwards;
        }
        .rn-err .rn-nose {
          animation: rn-nose-blink 0.4s linear 0.9s 5;
        }
        /* renne bien posé : nez rouge qui clignote pendant FRESH_MS (3 s) */
        .rn-fresh .rn-nose {
          animation: rn-nose-blink 0.43s linear 0s 7;
        }
        @keyframes rn-nose-blink {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.1;
          }
        }
        .rn-jump {
          animation: rn-hop 0.7s ease-in-out infinite;
        }
        @keyframes rn-tremble {
          0%,
          100% {
            transform: translateX(0);
          }
          25% {
            transform: translateX(-4px) rotate(-4deg);
          }
          75% {
            transform: translateX(4px) rotate(4deg);
          }
        }
        @keyframes rn-vanish {
          to {
            opacity: 0;
            transform: scale(0.6);
          }
        }
        @keyframes rn-hop {
          0%,
          100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-14%);
          }
        }
        .rn-win {
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          padding: 1.2rem 1.6rem;
          border-radius: 1rem;
          background: #fff8ec;
          border: 3px solid #b3202b;
          text-align: center;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
          overflow: hidden;
          min-width: 16rem;
        }
        .rn-win-title {
          font-size: 1.3rem;
          font-weight: 800;
          color: #b3202b;
        }
        .rn-perfect {
          margin: 0.2rem 0;
          font-weight: 800;
          color: #1f6b45;
        }
        .rn-net {
          max-width: 18rem;
          margin: 0.3rem auto 0;
          font-size: 0.8rem;
          color: #6b5a46;
        }
        .rn-net:empty {
          display: none;
        }
        .rn-choices {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          justify-content: center;
          margin-top: 0.6rem;
        }
        .rn-next {
          margin-top: 0.6rem;
          background: #2f6b4a;
          color: #fff;
          border-color: #2f6b4a;
        }
        .rn-snow {
          position: absolute;
          inset: 0;
          pointer-events: none;
          overflow: hidden;
        }
        .rn-snow span {
          position: absolute;
          top: -10px;
          border-radius: 50%;
          background: #fff;
          box-shadow: 0 0 3px rgba(0, 0, 0, 0.2);
          animation-name: rn-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        @keyframes rn-fall {
          to {
            transform: translateY(260px);
          }
        }
        .rn-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.8rem;
          padding: 0.5rem 1rem max(0.8rem, env(safe-area-inset-bottom));
          flex-wrap: wrap;
        }
        .rn-hint {
          font-size: 0.8rem;
          opacity: 0.7;
        }
        .rn-help {
          position: absolute;
          inset: 0;
          z-index: 210;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(20, 12, 6, 0.55);
          padding: 1rem;
        }
        .rn-help-card {
          max-width: 30rem;
          max-height: 90dvh;
          overflow: auto;
          padding: 1.2rem 1.4rem;
          border-radius: 1rem;
          background: #fff8ec;
          border: 3px solid #5a3a22;
          line-height: 1.45;
        }
        .rn-help-card ol {
          padding-left: 1.2rem;
        }
        .rn-help-card li + li {
          margin-top: 0.3rem;
        }
        .rn-help-example {
          display: block;
          width: 11rem;
          margin: 0.8rem auto 0.4rem;
        }
      `}</style>
    </div>
  );
}


/** aide : les 4 règles, avec un petit exemple (grille 5 × 5 fictive, non liée à un niveau) */
function Help({ onClose }: { onClose: () => void }) {
  return (
    <div className="rn-help" onClick={onClose}>
      <div className="rn-help-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Règles du jeu">
        <p>
          <strong>Un renne par ligne, par colonne et par enclos</strong>, et deux rennes ne se touchent jamais, pas même en diagonale.
        </p>
        <ol>
          <li>Une case par ligne.</li>
          <li>Une case par colonne.</li>
          <li>Une case par enclos (couleur).</li>
          <li>Les 8 cases autour d&apos;un renne restent vides.</li>
        </ol>
        <p>Clic simple : une croix (une simple note). Double clic : un renne.</p>
        <p>
          <strong>Points :</strong> bon renne +{POINTS_GAIN}, erreur −{POINTS_LOSS}. Niveau fini sans aucune erreur : bonus de +{POINTS_PERFECT} par
          renne de la grille. Le niveau 1 est une partie d&apos;essai : ses points ne comptent pas.
        </p>
        <p>
          <strong>Classement :</strong> ton score total s&apos;additionne de niveau en niveau. Connecte-toi pour qu&apos;il compte au tableau des
          scores (top 3), jusqu&apos;au 24 décembre à minuit.
        </p>
        <HelpExample />
        <button className="rn-btn" onClick={onClose} style={{ marginTop: "0.8rem" }}>
          J&apos;ai compris
        </button>
      </div>
    </div>
  );
}

/** exemple fictif 5 × 5 : enclos A..E (couleurs 0..4), rennes aux cases (ligne, colonne) : (0,0) (1,2) (2,4) (3,1) (4,3) */
const EXAMPLE_REGIONS = [
  [0, 0, 1, 1, 2],
  [0, 1, 1, 2, 2],
  [3, 1, 2, 2, 2],
  [3, 3, 3, 4, 4],
  [3, 3, 4, 4, 4],
];
const EXAMPLE_RENNES = [
  [0, 0],
  [1, 2],
  [2, 4],
  [3, 1],
  [4, 3],
];

function HelpExample() {
  const size = 5;
  const cell = 20;
  return (
    <svg className="rn-help-example" viewBox={`0 0 ${size * cell} ${size * cell}`} role="img" aria-label="Exemple de grille 5 par 5 avec un renne par ligne, colonne et enclos">
      {EXAMPLE_REGIONS.map((row, r) =>
        row.map((g, c) => (
          <rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell} height={cell} fill={REGION_COLORS[g]} stroke="rgba(0,0,0,0.15)" strokeWidth={0.5} />
        )),
      )}
      {EXAMPLE_RENNES.map(([r, c]) => (
        <g key={`${r}-${c}`} transform={`translate(${c * cell + 2} ${r * cell + 2})`}>
          <ReindeerHead size={cell - 4} />
        </g>
      ))}
    </svg>
  );
}

