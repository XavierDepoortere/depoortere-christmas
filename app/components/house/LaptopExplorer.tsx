"use client";

import { useEffect, useRef, useState } from "react";
import type { GameId } from "../games/discovery";
import { ReindeerHeadParts } from "../shared/reindeer";
import { GAME_FILE_NAME, appExt, emptyBin, isGameFileName, nameGameFile, restoreGameFile, splitFileName, useGameFile, wrongExt } from "./gameFile";
import { BIN_FILES, DOCUMENT_FILES, gameFiles, FileIcon, FileViewer, PHOTO_FILES, type PcFile } from "./laptopFiles";

// Explorateur de fichiers de l'ordinateur du bureau (dossiers « Documents », « Photos », « Jeux » et « Corbeille »),
// façon explorateur Windows : barre de titre, barre de commandes (Restaurer / Vider la corbeille /
// Renommer / Ouvrir), chemin, grille d'icônes, barre d'état ; les fichiers s'ouvrent dans leur
// visionneuse (laptopFiles.tsx). Sert au jeu caché (gameFile.ts) : le programme sans nom (mauvaise extension) est dans la
// corbeille ; restauré, il passe dans le dossier Jeux avec une icône bizarre ; renommé avec le vrai nom du jeu,
// l'icône du renne apparaît et « Ouvrir » (ou un double clic) lance la partie. Vider la corbeille avec le jeu
// dedans le supprime pour de bon (après confirmation).
// Tailles en --u (conteneur .dk-screen, voir LaptopBrowser.tsx).

export type Folder = "documents" | "photos" | "jeux" | "corbeille";

const GAME_ID = "game";
type Item = PcFile | { id: typeof GAME_ID; name: string; kind: "game" };

type Dialog = { title: string; text: string; confirm?: { label: string; run: () => void } };

/** icône du programme abîmé : page blanche brouillée de pixels, point d'interrogation */
function BrokenExeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 2 h10 l4 4 v16 h-14z" fill="#f2f2f2" stroke="#9aa3b2" strokeWidth="0.6" />
      <path d="M15 2 v4 h4" fill="#d9dde5" stroke="#9aa3b2" strokeWidth="0.6" />
      <rect x="6.5" y="8" width="3" height="2" fill="#d63fd0" />
      <rect x="11" y="9.5" width="4" height="1.6" fill="#3fd66b" />
      <rect x="7.5" y="12" width="2" height="3" fill="#2f6fe0" opacity="0.8" />
      <rect x="13.5" y="15.5" width="3" height="1.4" fill="#e0c22f" />
      <rect x="6" y="18" width="5" height="1.2" fill="#555" opacity="0.6" />
      <text x="12.6" y="16.4" textAnchor="middle" fontSize="7" fontWeight="700" fill="#d8322f" fontFamily="Georgia, serif">
        ?
      </text>
    </svg>
  );
}

/** icône du jeu une fois bien nommé : tête de renne (module partagé) sur une tuile verte */
function GameIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="1" y="1" width="22" height="22" rx="5" fill="#1f6b45" />
      <rect x="1" y="1" width="22" height="11" rx="5" fill="#2f8a5a" opacity="0.5" />
      <svg x="2" y="2" width="20" height="20" viewBox="0 0 24 24">
        <ReindeerHeadParts />
      </svg>
    </svg>
  );
}

const TITLES: Record<Folder, string> = { documents: "Documents", photos: "Photos", jeux: "Jeux", corbeille: "Corbeille" };

export function Explorer({
  folder,
  tablet,
  onClose,
  onGame,
  bottom,
}: {
  folder: Folder;
  /** tablette (écran tactile) : programmes en .apk ; ordinateur : en .exe */
  tablet: boolean;
  onClose: () => void;
  onGame?: (id: GameId) => void;
  bottom: number;
}) {
  const { restored, named, binEmptied, deleted } = useGameFile();
  // nom complet (faux) donné au fichier pendant cette visite ; au départ, aucun nom et la mauvaise extension
  // (.apk à l'ordinateur, .exe à la tablette) ; le bon nom, lui, est mémorisé (named)
  const [wrongName, setWrongName] = useState(`.${wrongExt(tablet)}`);
  const [selected, setSelected] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [viewing, setViewing] = useState<PcFile | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const gameName = named ? `${GAME_FILE_NAME}.${appExt(tablet)}` : wrongName;
  const game: Item = { id: GAME_ID, name: gameName, kind: "game" };
  const gameInBin = !restored && !deleted && !binEmptied;
  const items: Item[] =
    folder === "corbeille"
      ? binEmptied
        ? []
        : [...(gameInBin ? [game] : []), ...BIN_FILES]
      : folder === "photos"
        ? PHOTO_FILES
        : folder === "jeux"
          ? [...(restored ? [game] : []), ...gameFiles(appExt(tablet))]
          : DOCUMENT_FILES;
  const sel = items.find((it) => it.id === selected) ?? null;

  useEffect(() => {
    if (renaming && input.current) {
      // comme l'explorateur Windows : seul le nom est sélectionné, pas l'extension
      const el = input.current;
      el.focus();
      const dot = el.value.lastIndexOf(".");
      el.setSelectionRange(0, dot < 0 ? el.value.length : dot);
    }
  }, [renaming]);

  const restore = () => {
    if (!sel) return;
    if (sel.id !== GAME_ID) {
      setDialog({ title: "Restaurer", text: "Ce fichier est endommagé : impossible de le restaurer." });
      return;
    }
    restoreGameFile();
    setSelected(null);
  };

  const askEmpty = () => {
    const n = items.length;
    setDialog({
      title: "Supprimer définitivement",
      text: `Voulez-vous vraiment supprimer définitivement ${n > 1 ? `ces ${n} éléments` : "cet élément"} ? Cette action est irréversible.`,
      confirm: {
        label: "Oui",
        run: () => {
          emptyBin();
          setSelected(null);
        },
      },
    });
  };

  const startRename = () => {
    if (!sel) return;
    if (sel.id !== GAME_ID) {
      setDialog({ title: "Renommer", text: "Ce fichier est en lecture seule : impossible de le renommer." });
      return;
    }
    if (named) return;
    setDraft(wrongName);
    setRenaming(true);
  };

  const commitRename = () => {
    if (!renaming) return;
    setRenaming(false);
    if (isGameFileName(draft, tablet)) {
      nameGameFile();
    } else if (draft.trim()) setWrongName(draft.trim());
  };

  const open = (it: Item | null = sel) => {
    if (!it) return;
    if (folder === "corbeille") {
      setDialog({ title: "Corbeille", text: "Restaurez d'abord ce fichier pour pouvoir l'ouvrir." });
      return;
    }
    if (it.kind === "game") {
      if (named) onGame?.("rennes");
      else {
        const [, ext] = splitFileName(gameName);
        setDialog({
          title: gameName,
          text:
            ext.toLowerCase() !== appExt(tablet)
              ? `« ${gameName} » ne peut pas s'exécuter sur ${tablet ? "cette tablette" : "cet ordinateur"} : ce type de fichier n'est pas pris en charge.`
              : `« ${gameName} » ne peut pas démarrer : ce programme ne reconnaît pas son nom. Renommez-le avec son vrai nom.`,
        });
      }
      return;
    }
    if (it.kind === "app") {
      // jeu de décor du dossier Jeux : il plante à chaque fois
      setDialog({
        title: it.name,
        text: `« ${it.name} » a cessé de fonctionner. Un problème a empêché le programme de démarrer correctement.`,
      });
      return;
    }
    setViewing(it);
  };

  const title = TITLES[folder];
  const count = items.length;
  return (
    <div className="ex" style={{ height: `${100 - bottom}%` }} onClick={(e) => e.stopPropagation()}>
      <div className="ex-titlebar">
        <span className="ex-title">
          <span className={`ex-ticon ${folder === "corbeille" ? "is-bin" : ""}`} aria-hidden />
          {title}
        </span>
        <button type="button" className="ex-close" onClick={onClose} aria-label={`Fermer ${title}`}>
          ✕
        </button>
      </div>
      <div className="ex-cmds">
        {folder === "corbeille" && (
          <>
            <button type="button" onClick={restore} disabled={!sel}>
              ↺ Restaurer
            </button>
            <button type="button" onClick={askEmpty} disabled={count === 0}>
              🗑 Vider la corbeille
            </button>
          </>
        )}
        {(folder === "documents" || folder === "jeux") && (
          <button type="button" onClick={startRename} disabled={!sel || (sel.id === GAME_ID && named)}>
            ✎ Renommer
          </button>
        )}
        {folder !== "corbeille" && (
          <button type="button" onClick={() => open()} disabled={!sel}>
            ▶ Ouvrir
          </button>
        )}
      </div>
      <div className="ex-path">
        Ce PC <span>›</span> {title}
      </div>
      <div
        className="ex-view"
        onClick={() => {
          if (!renaming) setSelected(null);
        }}
      >
        {count === 0 && <p className="ex-empty">{folder === "corbeille" ? "La corbeille est vide." : "Ce dossier est vide."}</p>}
        {items.map((it) => {
          const isSel = it.id === selected;
          return (
            <div
              key={it.id}
              className={`ex-item ${isSel ? "is-sel" : ""}`}
              role="button"
              tabIndex={0}
              aria-label={it.name}
              onClick={(e) => {
                e.stopPropagation();
                setSelected(it.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (!renaming) open(it);
              }}
              onKeyDown={(e) => {
                if (renaming) return;
                if (e.key === "Enter") open(it);
                if (e.key === "F2" && (folder === "documents" || folder === "jeux") && isSel) startRename();
              }}
            >
              <span className="ex-icon">{it.kind === "game" ? named ? <GameIcon /> : <BrokenExeIcon /> : <FileIcon file={it} />}</span>
              {renaming && isSel ? (
                <span className="ex-rename">
                  <input
                    ref={input}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === "Enter") commitRename();
                      if (e.key === "Escape") setRenaming(false);
                    }}
                    onBlur={commitRename}
                    maxLength={30}
                    spellCheck={false}
                    autoComplete="off"
                    autoCapitalize="off"
                    aria-label="Nouveau nom"
                  />
                </span>
              ) : (
                <span className="ex-name">{it.name}</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="ex-status">
        {count} élément{count > 1 ? "s" : ""}
        {sel ? " · 1 élément sélectionné" : ""}
      </div>
      {viewing && <FileViewer file={viewing} list={viewing.kind === "photo" ? PHOTO_FILES : undefined} onPick={setViewing} onClose={() => setViewing(null)} />}
      {dialog && (
        <div className="ex-dialog-back" onClick={() => setDialog(null)}>
          <div className="ex-dialog" role="alertdialog" aria-label={dialog.title} onClick={(e) => e.stopPropagation()}>
            <div className="ex-dialog-title">{dialog.title}</div>
            <p>
              <span className="ex-warn" aria-hidden>
                !
              </span>
              {dialog.text}
            </p>
            <div className="ex-dialog-btns">
              {dialog.confirm && (
                <button
                  type="button"
                  onClick={() => {
                    dialog.confirm?.run();
                    setDialog(null);
                  }}
                >
                  {dialog.confirm.label}
                </button>
              )}
              <button type="button" className={dialog.confirm ? "is-secondary" : ""} onClick={() => setDialog(null)}>
                {dialog.confirm ? "Non" : "OK"}
              </button>
            </div>
          </div>
        </div>
      )}
      <style jsx global>{`
        .ex {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          display: flex;
          flex-direction: column;
          background: #fff;
          color: #1d2330;
          font-size: calc(1.7 * var(--u));
          box-shadow: 0 0 calc(2 * var(--u)) rgba(0, 0, 0, 0.5);
          animation: bw-open 0.25s ease-out;
        }
        .ex button {
          font: inherit;
          cursor: pointer;
        }
        .ex-titlebar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #eef1f6;
          padding: calc(0.5 * var(--u)) calc(0.6 * var(--u)) calc(0.5 * var(--u)) calc(1.2 * var(--u));
        }
        .ex-title {
          display: flex;
          align-items: center;
          gap: calc(0.8 * var(--u));
        }
        .ex-ticon {
          width: calc(2 * var(--u));
          height: calc(1.5 * var(--u));
          background: #e8b84a;
          border-radius: calc(0.2 * var(--u));
        }
        .ex-ticon.is-bin {
          width: calc(1.4 * var(--u));
          height: calc(1.7 * var(--u));
          background: #9fb0ca;
          clip-path: polygon(0 0, 100% 0, 88% 100%, 12% 100%);
        }
        .ex-close {
          border: none;
          background: none;
          padding: calc(0.4 * var(--u)) calc(1 * var(--u));
          border-radius: calc(0.4 * var(--u));
        }
        .ex-close:hover {
          background: #e0525a;
          color: #fff;
        }
        .ex-cmds {
          display: flex;
          gap: calc(0.6 * var(--u));
          padding: calc(0.6 * var(--u)) calc(1 * var(--u));
          border-bottom: 1px solid #e1e5ee;
        }
        .ex-cmds button {
          border: none;
          background: none;
          padding: calc(0.5 * var(--u)) calc(1.2 * var(--u));
          border-radius: calc(0.5 * var(--u));
          color: #1d2330;
        }
        .ex-cmds button:hover:not(:disabled) {
          background: #e8edf5;
        }
        .ex-cmds button:disabled {
          color: #b3b9c6;
          cursor: default;
        }
        .ex-path {
          padding: calc(0.5 * var(--u)) calc(1.4 * var(--u));
          color: #4a5266;
          border-bottom: 1px solid #e1e5ee;
        }
        .ex-path span {
          margin: 0 calc(0.5 * var(--u));
          color: #8a93a3;
        }
        .ex-view {
          position: relative;
          flex: 1;
          overflow-y: auto;
          display: flex;
          flex-wrap: wrap;
          align-content: flex-start;
          gap: calc(1 * var(--u));
          padding: calc(1.4 * var(--u));
        }
        .ex-empty {
          margin: calc(2 * var(--u)) auto;
          color: #8a93a3;
        }
        .ex-item {
          width: calc(13 * var(--u));
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: calc(0.4 * var(--u));
          padding: calc(0.6 * var(--u));
          border: 1px solid transparent;
          border-radius: calc(0.5 * var(--u));
          cursor: default;
          outline: none;
          -webkit-tap-highlight-color: transparent;
        }
        .ex-item:hover {
          background: #eef4fc;
        }
        .ex-item.is-sel {
          background: #d8e8fb;
          border-color: #9cc3f0;
        }
        .ex-icon {
          width: calc(6.5 * var(--u));
          height: calc(6.5 * var(--u));
        }
        .ex-icon svg {
          width: 100%;
          height: 100%;
          display: block;
        }
        .ex-name {
          max-width: 100%;
          text-align: center;
          font-size: calc(1.5 * var(--u));
          line-height: 1.2;
          word-break: break-word;
        }
        .ex-rename {
          display: flex;
          align-items: center;
          max-width: 100%;
          font-size: calc(1.5 * var(--u));
        }
        .ex-rename input {
          width: calc(11 * var(--u));
          min-width: 0;
          font: inherit;
          padding: calc(0.2 * var(--u)) calc(0.4 * var(--u));
          border: 1px solid #3d8be0;
          border-radius: calc(0.3 * var(--u));
          outline: none;
          color: #1d2330;
          background: #fff;
        }
        .ex-status {
          padding: calc(0.4 * var(--u)) calc(1.4 * var(--u));
          font-size: calc(1.4 * var(--u));
          color: #4a5266;
          border-top: 1px solid #e1e5ee;
        }
        .ex-dialog-back {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(10, 18, 38, 0.25);
        }
        .ex-dialog {
          width: 78%;
          background: #fff;
          border-radius: calc(0.8 * var(--u));
          box-shadow: 0 calc(1 * var(--u)) calc(3 * var(--u)) rgba(0, 0, 0, 0.35);
          overflow: hidden;
          animation: bw-open 0.2s ease-out;
        }
        .ex-dialog-title {
          padding: calc(0.6 * var(--u)) calc(1.2 * var(--u));
          background: #eef1f6;
          font-weight: 600;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .ex-dialog p {
          display: flex;
          gap: calc(1 * var(--u));
          align-items: flex-start;
          margin: 0;
          padding: calc(1.4 * var(--u)) calc(1.4 * var(--u)) calc(0.6 * var(--u));
          line-height: 1.35;
        }
        .ex-warn {
          flex: none;
          width: calc(2.6 * var(--u));
          height: calc(2.6 * var(--u));
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #e8b84a;
          color: #fff;
          font-weight: 800;
        }
        .ex-dialog-btns {
          display: flex;
          justify-content: flex-end;
          gap: calc(0.8 * var(--u));
          padding: calc(0.4 * var(--u)) calc(1.4 * var(--u)) calc(1.2 * var(--u));
        }
        .ex-dialog-btns button.is-secondary {
          background: #e3e7ee;
          color: #1d2330;
        }
        .ex-dialog button {
          padding: calc(0.4 * var(--u)) calc(2.4 * var(--u));
          border: none;
          border-radius: calc(0.4 * var(--u));
          background: #3d8be0;
          color: #fff;
        }
        .ex-thumb {
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: calc(0.3 * var(--u));
          box-shadow: 0 0 0 1px #d0d5de;
          display: block;
        }
      `}</style>
    </div>
  );
}
