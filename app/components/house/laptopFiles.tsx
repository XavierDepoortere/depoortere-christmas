"use client";

// Fichiers de l'ordinateur du bureau (explorateur : LaptopExplorer.tsx) et leurs visionneuses : bloc-notes
// (.txt), traitement de texte (.docx), lecteur PDF (.pdf), visionneuse de photos (.jpg). Les photos sont
// celles de la maison (cadres du bureau et photo de la bibliothèque, public/frames et public/paintings).
// Tailles en --u (conteneur .dk-screen, voir LaptopBrowser.tsx).

export type FileKind = "txt" | "doc" | "pdf" | "photo" | "app";
export type PcFile = { id: string; name: string; kind: FileKind; src?: string };

export const DOCUMENT_FILES: PcFile[] = [
  { id: "liste", name: "Liste des cadeaux.txt", kind: "txt" },
  { id: "buche", name: "Recette de la bûche.docx", kind: "doc" },
  { id: "menu", name: "Menu du réveillon.pdf", kind: "pdf" },
];

/** dossier Jeux : un jeu de décor qui plante à l'ouverture (le jeu caché restauré s'y ajoute) ; il porte la
 *  bonne extension de l'appareil (.exe à l'ordinateur, .apk à la tablette) : c'est l'indice de l'extension */
export const gameFiles = (ext: string): PcFile[] => [{ id: "luge", name: `Descente en luge.${ext}`, kind: "app" }];

/** fichiers de rebut dans la corbeille (à côté du jeu sans nom) : partent quand on la vide */
export const BIN_FILES: PcFile[] = [
  { id: "brouillon", name: "Brouillon de lettre.txt", kind: "txt" },
  { id: "vieille-liste", name: "Liste des cadeaux (2025).txt", kind: "txt" },
];

export const PHOTO_FILES: PcFile[] = [
  { id: "mariage", name: "Le mariage (1905).jpg", kind: "photo", src: "/frames/photo-mariage.jpg" },
  { id: "studio", name: "La famille réunie (1920).jpg", kind: "photo", src: "/frames/photo-famille-studio.jpg" },
  { id: "biblio", name: "Vieille photo de famille.jpg", kind: "photo", src: "/paintings/biblio-photo.jpg" },
  { id: "diplome", name: "Le jeune diplômé.jpg", kind: "photo", src: "/frames/photo-diplome.jpg" },
  { id: "neige", name: "La luge.jpg", kind: "photo", src: "/frames/photo-neige.jpg" },
  { id: "maison", name: "Devant la maison.jpg", kind: "photo", src: "/frames/photo-maison.jpg" },
  { id: "plage", name: "À la plage.jpg", kind: "photo", src: "/frames/photo-plage.jpg" },
  { id: "sapin", name: "Noël autour du sapin.jpg", kind: "photo", src: "/frames/photo-sapin.jpg" },
];

const TEXTS: Record<string, string> = {
  liste: `LISTE DES CADEAUX — Noël 2026
==============================

[x] Écharpe en laine rouge (tricotée main !)
[x] Puzzle 1000 pièces « Village sous la neige »
[ ] Boîte de chocolats (NE PAS la manger avant)
[ ] Faire relier le vieux cahier de recettes
[ ] Nouvelle guirlande : l'ancienne clignote toute seule…
[ ] Papier cadeau (encore !)
[ ] Piles, piles, piles

À NE PAS OUBLIER : cacher les cadeaux AILLEURS que
dans le placard de l'entrée. Tout le monde le connaît.`,
  brouillon: `Cher Père Noël,

Cette année j'ai été très sa

(raté — trop de ratures, à recommencer au propre)`,
  "vieille-liste": `LISTE DES CADEAUX — Noël 2025

[x] Gants
[x] Livre de cuisine
[x] Jeu de société

(tout est fait, on peut jeter)`,
};

/** icône d'un fichier ordinaire (page, lignes de texte, bandeau de couleur selon le type) */
export function FileIcon({ file }: { file: PcFile }) {
  if (file.kind === "photo" && file.src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="ex-thumb" src={file.src} alt="" draggable={false} />;
  }
  if (file.kind === "app") {
    // icône d'application ordinaire : luge sur une pente enneigée, sur tuile bleue
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <rect x="1" y="1" width="22" height="22" rx="5" fill="#2f6fe0" />
        <path d="M1 16 Q10 10 23 13 V18 Q23 23 18 23 H6 Q1 23 1 18 Z" fill="#eef3fa" />
        <path d="M7 13.5 h8 l1.5 -1.5" stroke="#c0161f" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M6.5 15.5 h9.5 q1.5 0 2 -1.2" stroke="#7a4a1c" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <circle cx="17.5" cy="6" r="2" fill="#ffd166" />
      </svg>
    );
  }
  const band = file.kind === "doc" ? "#2f6fe0" : file.kind === "pdf" ? "#d8322f" : "#8a93a3";
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 2 h10 l4 4 v16 h-14z" fill="#fff" stroke="#9aa3b2" strokeWidth="0.6" />
      <path d="M15 2 v4 h4" fill="#e8ebf0" stroke="#9aa3b2" strokeWidth="0.6" />
      {[9, 11.5, 14, 16.5].map((y) => (
        <rect key={y} x="7.5" y={y} width={y === 16.5 ? 5 : 9} height="0.9" fill="#b8bfcc" />
      ))}
      <rect x="3.5" y="18" width="9" height="3.6" rx="0.6" fill={band} />
    </svg>
  );
}

const APP_NAME: Record<FileKind, string> = { txt: "Bloc-notes", doc: "Traitement de texte", pdf: "Lecteur PDF", photo: "Photos", app: "" };

/** fenêtre d'une application ouverte sur un fichier (par-dessus l'explorateur) ; photos : ‹ › pour défiler */
export function FileViewer({ file, list, onPick, onClose }: { file: PcFile; list?: PcFile[]; onPick?: (f: PcFile) => void; onClose: () => void }) {
  const idx = list ? list.findIndex((f) => f.id === file.id) : -1;
  const step = (d: number) => list && onPick && onPick(list[(idx + d + list.length) % list.length]);
  return (
    <div className={`fv fv-${file.kind}`} onClick={(e) => e.stopPropagation()}>
      <div className="ex-titlebar">
        <span className="ex-title">
          {file.name} — {APP_NAME[file.kind]}
        </span>
        <button type="button" className="ex-close" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>
      <div className="fv-body">
        {file.kind === "txt" && <pre className="fv-txt">{TEXTS[file.id] ?? ""}</pre>}
        {file.kind === "doc" && <Recipe />}
        {file.kind === "pdf" && <Menu />}
        {file.kind === "photo" && (
          <div className="fv-pic">
            {list && list.length > 1 && (
              <button type="button" className="fv-nav" onClick={() => step(-1)} aria-label="Photo précédente">
                ‹
              </button>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={file.src} alt={file.name} draggable={false} />
            {list && list.length > 1 && (
              <button type="button" className="fv-nav is-next" onClick={() => step(1)} aria-label="Photo suivante">
                ›
              </button>
            )}
            {list && <span className="fv-count">{`${idx + 1} / ${list.length}`}</span>}
          </div>
        )}
      </div>
      <style jsx global>{`
        .fv {
          position: absolute;
          inset: 0;
          z-index: 2;
          display: flex;
          flex-direction: column;
          background: #fff;
          animation: bw-open 0.2s ease-out;
        }
        .fv-body {
          flex: 1;
          min-height: 0;
          overflow: auto;
        }
        .fv-txt {
          margin: 0;
          padding: calc(1.4 * var(--u)) calc(2 * var(--u));
          font: calc(1.5 * var(--u)) / 1.45 Consolas, "Courier New", monospace;
          white-space: pre-wrap;
          color: #1d2330;
        }
        .fv-doc .fv-body {
          background: #e9ecf1;
          padding: calc(1.6 * var(--u));
        }
        .fv-page {
          max-width: calc(70 * var(--u));
          margin: 0 auto;
          padding: calc(2.4 * var(--u)) calc(3.4 * var(--u));
          background: #fff;
          box-shadow: 0 calc(0.3 * var(--u)) calc(1.2 * var(--u)) rgba(0, 0, 0, 0.18);
          font-family: Georgia, "Times New Roman", serif;
          font-size: calc(1.5 * var(--u));
          line-height: 1.45;
          color: #222;
        }
        .fv-page h1 {
          margin: 0;
          font-size: calc(2.6 * var(--u));
          color: #7a1f14;
        }
        .fv-page h2 {
          margin: calc(1.4 * var(--u)) 0 calc(0.3 * var(--u));
          font-size: calc(1.8 * var(--u));
          color: #2f4d2a;
        }
        .fv-page ul,
        .fv-page ol {
          margin: 0;
          padding-left: calc(2.6 * var(--u));
        }
        .fv-sub {
          margin: calc(0.4 * var(--u)) 0 0;
          color: #6b6b6b;
          font-style: italic;
        }
        .fv-note {
          margin-top: calc(1.4 * var(--u));
          font-style: italic;
          color: #7a1f14;
        }
        .fv-pdf .fv-body {
          background: #525659;
          padding: calc(1.6 * var(--u));
        }
        .fv-sheet {
          max-width: calc(56 * var(--u));
          margin: 0 auto;
          padding: calc(2.6 * var(--u)) calc(3 * var(--u));
          background: #fffaf0;
          border: calc(0.5 * var(--u)) double #b8862a;
          text-align: center;
          font-family: Georgia, "Times New Roman", serif;
          font-size: calc(1.5 * var(--u));
          color: #2a2a2a;
        }
        .fv-sheet h1 {
          margin: calc(0.4 * var(--u)) 0 0;
          font-size: calc(3.4 * var(--u));
          font-style: italic;
          color: #9b1c1c;
        }
        .fv-sheet h2 {
          margin: calc(1.2 * var(--u)) 0 calc(0.2 * var(--u));
          font-size: calc(1.3 * var(--u));
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: #2f5d3a;
        }
        .fv-sheet p {
          margin: 0;
        }
        .fv-date,
        .fv-foot {
          font-style: italic;
          color: #6b5a3a;
        }
        .fv-star {
          margin: calc(0.8 * var(--u)) 0;
          color: #b8862a;
        }
        .fv-photo .fv-body {
          background: #1b1b1f;
        }
        .fv-pic {
          position: relative;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .fv-pic img {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
          display: block;
        }
        .fv-nav {
          position: absolute;
          top: 50%;
          left: calc(1 * var(--u));
          transform: translateY(-50%);
          width: calc(4 * var(--u));
          height: calc(4 * var(--u));
          border: none;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.18);
          color: #fff;
          font-size: calc(2.6 * var(--u));
          line-height: 1;
        }
        .fv-nav.is-next {
          left: auto;
          right: calc(1 * var(--u));
        }
        .fv-count {
          position: absolute;
          bottom: calc(0.8 * var(--u));
          left: 50%;
          transform: translateX(-50%);
          padding: calc(0.2 * var(--u)) calc(1 * var(--u));
          border-radius: calc(1 * var(--u));
          background: rgba(0, 0, 0, 0.5);
          color: #fff;
          font-size: calc(1.3 * var(--u));
        }
      `}</style>
    </div>
  );
}

function Recipe() {
  return (
    <div className="fv-page">
      <h1>Bûche de Noël au chocolat</h1>
      <p className="fv-sub">Pour 8 personnes · préparation 45 min · cuisson 10 min · repos 2 h</p>
      <h2>Le biscuit roulé</h2>
      <ul>
        <li>4 œufs</li>
        <li>100 g de sucre</li>
        <li>80 g de farine</li>
        <li>20 g de cacao en poudre</li>
      </ul>
      <h2>La crème au chocolat</h2>
      <ul>
        <li>200 g de chocolat noir</li>
        <li>25 cl de crème liquide entière</li>
        <li>30 g de beurre</li>
      </ul>
      <h2>Préparation</h2>
      <ol>
        <li>Fouetter les jaunes avec le sucre jusqu&apos;à ce que le mélange blanchisse.</li>
        <li>Ajouter la farine et le cacao, puis les blancs montés en neige, délicatement.</li>
        <li>Étaler sur une plaque couverte de papier cuisson et cuire 10 min à 180 °C.</li>
        <li>Rouler aussitôt le biscuit dans un torchon humide et laisser tiédir.</li>
        <li>Faire fondre le chocolat dans la crème chaude, ajouter le beurre, laisser épaissir.</li>
        <li>Dérouler, garnir d&apos;un tiers de la crème, rouler, couvrir du reste.</li>
        <li>Strier à la fourchette pour imiter l&apos;écorce. Au frais 2 h.</li>
      </ol>
      <p className="fv-note">Ne pas oublier les petits champignons en meringue et le lutin en plastique !</p>
    </div>
  );
}

function Menu() {
  return (
    <div className="fv-pdf">
      <div className="fv-sheet">
        <p className="fv-date">Réveillon du 24 décembre 2026</p>
        <h1>Menu</h1>
        <div className="fv-star">✦</div>
        <h2>Pour commencer</h2>
        <p>Velouté de châtaignes, éclats de noisettes</p>
        <h2>Entrée</h2>
        <p>Saumon fumé, blinis et crème citronnée</p>
        <h2>Plat</h2>
        <p>Chapon rôti aux marrons, gratin dauphinois</p>
        <h2>Fromages</h2>
        <p>Plateau de la fromagerie du village</p>
        <h2>Dessert</h2>
        <p>Bûche au chocolat de la maison</p>
        <div className="fv-star">✦</div>
        <p className="fv-foot">Chocolats et clémentines au coin du feu</p>
      </div>
    </div>
  );
}
