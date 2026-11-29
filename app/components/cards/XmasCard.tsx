"use client";

import { useEffect, useId, useRef } from "react";
import { FOIL, GLITTER } from "./holoTextures";

// Carte à collectionner de Noël (mise en page inspirée des cartes récentes), trois raretés,
// même illustration :
//  - normale (commune) : inclinaison 3D + reflet de lumière ;
//  - faisceaux (rare) : effet « regular holo » sur l'illustration ;
//  - radiant (super rare) : effet « radiant » sur toute la carte.
// La logique d'inclinaison et les effets faisceaux / radiant sont adaptés de
// « pokemon-cards-css » (Simon Goellner, GPL-3.0) : voir plus bas et NOTICE.md.

export type Rarity = "normale" | "faisceaux" | "radiant";

// --------------------------------------------------------------------------- illustration
// Repère 222 × 142 (fenêtre de l'illustration). Chaque carte a son illustration fournie (générée par une
// IA d'image, style commun : aplats vectoriels, nuit d'hiver) dans public/cards/<carte>.jpg, allégée
// (800 × 512 environ, ~30 Ko) et recadrée pour remplir la fenêtre, avec un léger vignettage.
//  - rudolph (001) : jeune renne roux au nez rouge, fier, une patte levée, montagnes enneigées ;
//  - tornade (002) : renne gris argenté au grand galop dans la toundra, rubans de vent ;
//  - danseur (003) : renne beige aux bois en lyre, cabré en pirouette sur un lac gelé, aurore verte, spirale sur la glace
//    en arrière, aurore verte qui se reflète (image retournée en miroir : il regarde vers la gauche) ;
//  - furie (004) : mâle massif presque noir qui frappe la neige au bord d'une falaise, étincelles ;
//  - fringant (005) : renne « renard » (pelage orange, pattes et oreilles noires, plastron blanc), de face
//    dans une clairière de sapins, grande lune violette derrière ses bois ;
//  - comete (006) : renne blanc argenté au pelage pailleté d'étoiles, en plein bond vers la gauche, vers une
//    comète bleue, traînée de poussière d'étoiles, village éclairé tout en bas sous les nuages ;
//  - cupidon (007) : renne caramel, cœur blanc au front, en plein bond au-dessus d'un ruisseau gelé ;
//  - tonnerre (008) : mâle brun à crinière blanche qui se cabre sur un plateau dans la tempête, éclair
//    jaune qui frappe un rocher tout près ;
//  - eclair (009) : grand renne doré à crinière blanche, de trois-quarts vers la gauche au bord d'une
//    crête enneigée, face au soleil qui se lève (rayons dorés venant de la gauche).
export function ReindeerArt({ id, card = "rudolph" }: { id: string; card?: string }) {
  const src = `/cards/${card in CARD_DEFS ? card : "rudolph"}.jpg`;
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-vig`} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </radialGradient>
      </defs>
      <image href={src} x="0" y="0" width="222" height="142" preserveAspectRatio="xMidYMid slice" />
      <rect x="0" y="0" width="222" height="142" fill={`url(#${id}-vig)`} />
    </g>
  );
}

// --------------------------------------------------------------------------- face de la carte
// Repère 250 × 350. Mise en page « récente » : bordure argentée fine, nom et PV en tête, grande
// illustration (x 14→236, y 34→176), ligne d'infos en pastille, attaques sur le fond de la carte,
// bande faiblesse / résistance / retraite, pied de carte (illustrateur, numéro, rareté).
const WIN = { x: 14, y: 34, w: 222, h: 142 };

type CardType = "lumiere" | "vent" | "grace" | "ruse" | "etoile" | "force" | "amour" | "foudre" | "temps";
type Attack = { cost: number; name: string; dmg: string; text: [string, string] };
type CardDef = {
  name: string;
  hp: number;
  num: string;
  type: CardType;
  info: string;
  /** fond de la carte (haut → bas), la couleur du type */
  body: [string, string, string];
  /** attaque 1 : coût = 1 énergie du type ; attaque 2 : 1 du type + (cost - 1) incolores */
  attacks: [Attack, Attack];
  retreat: number;
  flavor: [string, string];
  /** carte spéciale : bordure et liserés dorés, numéro hors série */
  special?: boolean;
};

// Textes et couleurs de chaque carte (le dessin est dans ReindeerArt). Voir docs/cartes-rennes.md.
export const CARD_DEFS: Record<string, CardDef> = {
  rudolph: {
    name: "Rudolph",
    hp: 120,
    num: "001",
    type: "lumiere",
    info: "N° 001 · Renne de Laponie · Taille : 1,2 m · Poids : 95 kg",
    body: ["#9d1420", "#7a0e18", "#4e0910"],
    attacks: [
      { cost: 1, name: "Nez lumineux", dmg: "30", text: ["Pendant le prochain tour de ton adversaire, ses attaques", "ne peuvent pas te faire perdre ta carte Lumière."] },
      { cost: 2, name: "Envol de minuit", dmg: "90", text: ["Lance une pièce. Si c'est face, cette attaque inflige", "30 dégâts supplémentaires."] },
    ],
    retreat: 1,
    flavor: ["Par une nuit de brouillard, son nez rouge", "a guidé tout l'attelage jusqu'au matin."],
  },
  tornade: {
    name: "Tornade",
    hp: 100,
    num: "002",
    type: "vent",
    info: "N° 002 · Renne de Laponie · Taille : 1,2 m · Poids : 90 kg",
    body: ["#5f7891", "#465c73", "#28384a"],
    attacks: [
      { cost: 1, name: "Rafale", dmg: "20", text: ["Lance une pièce. Si c'est face, cette attaque", "frappe encore une fois."] },
      { cost: 2, name: "Course du vent", dmg: "70", text: ["Après cette attaque, tu peux échanger ce renne", "avec un de tes rennes de banc."] },
    ],
    retreat: 1,
    flavor: ["Il fait le tour de la Terre en une nuit", "et rentre avant que la neige retombe."],
  },
  danseur: {
    name: "Danseur",
    hp: 110,
    num: "003",
    type: "grace",
    info: "N° 003 · Renne de Laponie · Taille : 1,2 m · Poids : 88 kg",
    body: ["#2f6b4a", "#1f5136", "#0f2c1d"],
    attacks: [
      { cost: 1, name: "Pas glissé", dmg: "20", text: ["Pendant le prochain tour de ton adversaire,", "ce renne subit 20 dégâts de moins."] },
      { cost: 2, name: "Valse boréale", dmg: "60", text: ["Soigne 20 dégâts à chacun de tes rennes.", "Les aurores dansent avec lui."] },
    ],
    retreat: 1,
    flavor: ["Sur le lac gelé, il danse si légèrement", "que la glace ne craque jamais."],
  },
  furie: {
    name: "Furie",
    hp: 150,
    num: "004",
    type: "force",
    info: "N° 004 · Renne de Laponie · Taille : 1,4 m · Poids : 140 kg",
    body: ["#9a6324", "#74461a", "#43260c"],
    attacks: [
      { cost: 1, name: "Coup de bois", dmg: "40", text: ["Si le renne de ton adversaire a déjà des dégâts,", "cette attaque inflige 20 dégâts supplémentaires."] },
      { cost: 3, name: "Charge furieuse", dmg: "130", text: ["Ce renne s'inflige aussi 30 dégâts.", "Aucune congère ne l'arrête."] },
    ],
    retreat: 2,
    flavor: ["Quand le traîneau s'enlise dans la neige,", "c'est lui qui le sort de la congère."],
  },
  fringant: {
    name: "Fringant",
    hp: 110,
    num: "005",
    type: "ruse",
    info: "N° 005 · Renne de Laponie · Taille : 1,2 m · Poids : 90 kg",
    body: ["#6c4192", "#502d70", "#2c1640"],
    attacks: [
      { cost: 1, name: "Feinte", dmg: "20", text: ["Regarde la main de ton adversaire et", "choisis une carte qu'il défausse."] },
      { cost: 2, name: "Coup de charme", dmg: "70", text: ["Pendant son prochain tour, le renne de ton", "adversaire, charmé, ne peut pas battre en retraite."] },
    ],
    retreat: 1,
    flavor: ["Il sait toujours où sont cachés les cadeaux,", "mais il ne dit jamais rien."],
  },
  comete: {
    name: "Comète",
    hp: 110,
    num: "006",
    type: "etoile",
    info: "N° 006 · Renne de Laponie · Taille : 1,2 m · Poids : 92 kg",
    body: ["#2c4380", "#1d2f60", "#0f1838"],
    attacks: [
      { cost: 1, name: "Poussière d'étoiles", dmg: "20", text: ["Pioche une carte. Un vœu, peut-être,", "va se réaliser."] },
      { cost: 2, name: "Queue de comète", dmg: "80", text: ["Lance une pièce. Si c'est pile, cette", "attaque ne fait rien."] },
    ],
    retreat: 1,
    flavor: ["Celui qui l'aperçoit la nuit de Noël", "a du bonheur toute l'année."],
  },
  cupidon: {
    name: "Cupidon",
    hp: 110,
    num: "007",
    type: "amour",
    info: "N° 007 · Renne de Laponie · Taille : 1,1 m · Poids : 85 kg",
    body: ["#c94a78", "#9c2c58", "#5c1433"],
    attacks: [
      { cost: 1, name: "Flèche tendre", dmg: "20", text: ["Pendant son prochain tour, le renne de ton", "adversaire ne peut pas attaquer."] },
      { cost: 2, name: "Cœur d'hiver", dmg: "70", text: ["Soigne 30 dégâts à l'un de tes rennes.", "Personne n'est oublié à Noël."] },
    ],
    retreat: 1,
    flavor: ["Il retrouve les lettres d'amour égarées", "et les glisse dans la hotte du Père Noël."],
  },
  tonnerre: {
    name: "Tonnerre",
    hp: 140,
    num: "008",
    type: "foudre",
    info: "N° 008 · Renne de Laponie · Taille : 1,3 m · Poids : 125 kg",
    body: ["#c99a1c", "#9c700f", "#5e4006"],
    attacks: [
      { cost: 1, name: "Coup de tonnerre", dmg: "30", text: ["Lance une pièce. Si c'est face, le renne", "de ton adversaire est paralysé."] },
      { cost: 3, name: "Orage de neige", dmg: "120", text: ["Défausse une énergie Foudre attachée", "à ce renne."] },
    ],
    retreat: 2,
    flavor: ["Quand il frappe du sabot, les montagnes", "lui répondent par un grondement."],
  },
  eclair: {
    name: "Éclair",
    hp: 130,
    num: "009",
    type: "lumiere",
    info: "N° 009 · Renne de Laponie · Taille : 1,4 m · Poids : 120 kg",
    body: ["#cdb27a", "#a88d55", "#6e5a30"],
    attacks: [
      { cost: 1, name: "Rayon d'aube", dmg: "30", text: ["Soigne 20 dégâts à ce renne.", "La lumière revient toujours."] },
      { cost: 3, name: "Éclat solaire", dmg: "110", text: ["Pendant son prochain tour, le renne de ton", "adversaire, ébloui, inflige 30 dégâts de moins."] },
    ],
    retreat: 2,
    flavor: ["Au matin de Noël, c'est lui qui rallume", "le soleil derrière les montagnes."],
  },
  // carte spéciale 010 : cachée dans l'horloge de la cuisine (jamais dans les sachets)
  perenoel: {
    name: "Père Noël",
    hp: 200,
    num: "010",
    type: "temps",
    info: "N° 010 · Gardien de la nuit de Noël · Âge : un secret bien gardé",
    body: ["#a3343a", "#6e1c22", "#3a0c12"],
    attacks: [
      { cost: 1, name: "Temps suspendu", dmg: "20", text: ["Arrête le temps : ton adversaire", "passe son prochain tour."] },
      { cost: 3, name: "Tournée éclair", dmg: "150", text: ["Livre tous les cadeaux en une seule", "nuit. Pioche 3 cartes."] },
    ],
    retreat: 3,
    flavor: ["Une nuit par an, toutes les horloges", "du monde s'arrêtent… le temps qu'il passe."],
    special: true,
  },
};

function TypeIcon({ x, y, r = 6.5, type = "lumiere" }: { x: number; y: number; r?: number; type?: CardType }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 6.5})`}>
      {type === "ruse" ? (
        // type « Ruse » : croissant de lune blanc sur disque violet
        <>
          <circle r="6.5" fill="#8a55b8" stroke="#f0e4fa" strokeWidth="0.9" />
          <path d="M1.2 -4.3 A4.4 4.4 0 1 0 3.9 2.4 A3.5 3.5 0 1 1 1.2 -4.3Z" fill="#fff" />
        </>
      ) : type === "etoile" ? (
        // type « Étoile » : étoile filante blanche sur disque bleu nuit
        <>
          <circle r="6.5" fill="#3a5bb0" stroke="#e2e9ff" strokeWidth="0.9" />
          <g stroke="#fff" strokeLinecap="round" fill="none">
            <path d="M-4.4 3.6 L-0.6 0.4" strokeWidth="0.9" opacity="0.6" />
            <path d="M-3.6 1.4 L-1 -0.4" strokeWidth="0.7" opacity="0.45" />
            <path d="M-2.2 4.4 L0.2 1.8" strokeWidth="0.7" opacity="0.45" />
          </g>
          <polygon transform="translate(1.6 -1.4) scale(0.7)" points="0,-4 1.1,-1.2 4,-1.2 1.7,0.6 2.5,3.6 0,1.9 -2.5,3.6 -1.7,0.6 -4,-1.2 -1.1,-1.2" fill="#fff" />
        </>
      ) : type === "grace" ? (
        // type « Grâce » : flocon blanc sur disque vert sapin
        <>
          <circle r="6.5" fill="#3f8a5f" stroke="#e4f4ea" strokeWidth="0.9" />
          <g stroke="#fff" strokeWidth="0.9" strokeLinecap="round">
            {[0, 60, 120].map((a) => (
              <g key={a} transform={`rotate(${a})`}>
                <path d="M0 -4.3 V4.3" />
                <path d="M-1.2 -3.4 L0 -2.3 L1.2 -3.4 M-1.2 3.4 L0 2.3 L1.2 3.4" fill="none" />
              </g>
            ))}
          </g>
        </>
      ) : type === "vent" ? (
        // type « Vent » : tourbillon blanc sur disque gris-bleu
        <>
          <circle r="6.5" fill="#6f8fae" stroke="#e6eef6" strokeWidth="0.9" />
          <g fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round">
            <path d="M-4 -1.6 H1.6 A1.6 1.6 0 1 0 0 -3.2" />
            <path d="M-4.2 0.6 H3 A1.7 1.7 0 1 1 1.3 2.3" />
            <path d="M-3 2.8 H-0.6" />
          </g>
        </>
      ) : type === "temps" ? (
        // type « Temps » : cadran de montre blanc (aiguilles) sur disque bleu nuit
        <>
          <circle r="6.5" fill="#2f4f8f" stroke="#e8eeff" strokeWidth="0.9" />
          <circle r="4.1" fill="none" stroke="#fff" strokeWidth="1" />
          <path d="M0 -4.1 V-5.4 M-1 -5.6 H1" stroke="#fff" strokeWidth="0.8" strokeLinecap="round" />
          <path d="M0 0.3 V-2.8 M0 0 L2 1.2" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" fill="none" />
        </>
      ) : type === "foudre" ? (
        // type « Foudre » : éclair blanc sur disque jaune
        <>
          <circle r="6.5" fill="#f2c418" stroke="#fff6cc" strokeWidth="0.9" />
          <polygon points="1.2,-4.4 -2.6,0.6 -0.2,0.6 -1.4,4.4 2.6,-0.9 0.2,-0.9" fill="#fff" />
        </>
      ) : type === "amour" ? (
        // type « Amour » : cœur blanc sur disque rose
        <>
          <circle r="6.5" fill="#e8578a" stroke="#ffe3ee" strokeWidth="0.9" />
          <path d="M0 3.6 C -1 2.6, -4 0.6, -4 -1.4 C -4 -3.2, -2.2 -4.1, -0.9 -3.3 C -0.5 -3.05, -0.2 -2.7, 0 -2.3 C 0.2 -2.7, 0.5 -3.05, 0.9 -3.3 C 2.2 -4.1, 4 -3.2, 4 -1.4 C 4 0.6, 1 2.6, 0 3.6Z" fill="#fff" />
        </>
      ) : type === "force" ? (
        // type « Force » : éclat d'impact blanc sur disque ocre
        <>
          <circle r="6.5" fill="#c0702a" stroke="#fff1dc" strokeWidth="0.9" />
          <polygon
            points={Array.from({ length: 16 }, (_, k) => {
              const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
              const rr = k % 2 ? 1.8 : k % 4 ? 3.4 : 4.4;
              return `${(Math.cos(a) * rr).toFixed(2)},${(Math.sin(a) * rr).toFixed(2)}`;
            }).join(" ")}
            fill="#fff"
          />
        </>
      ) : (
        // type « Lumière » : étoile blanche sur disque ambré
        <>
          <circle r="6.5" fill="#f2a71b" stroke="#fff6dc" strokeWidth="0.9" />
          <polygon points="0,-4 1.1,-1.2 4,-1.2 1.7,0.6 2.5,3.6 0,1.9 -2.5,3.6 -1.7,0.6 -4,-1.2 -1.1,-1.2" fill="#fff" />
        </>
      )}
    </g>
  );
}
function ColorlessIcon({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="5.2" fill="#e8e6e0" stroke="#fff" strokeWidth="0.7" />
      <polygon points="0,-3 0.8,-0.9 3,-0.9 1.3,0.4 1.9,2.7 0,1.4 -1.9,2.7 -1.3,0.4 -3,-0.9 -0.8,-0.9" fill="#8a8578" />
    </g>
  );
}
function WaterIcon({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="5.2" fill="#2f8fd6" stroke="#fff" strokeWidth="0.7" />
      <path d="M0 -3 C 2 -0.5, 2.6 1, 0 3 C -2.6 1, -2 -0.5, 0 -3Z" fill="#fff" />
    </g>
  );
}

function CardFace({ rarity, id, card = "rudolph" }: { rarity: Rarity; id: string; card?: string }) {
  const def = CARD_DEFS[card] ?? CARD_DEFS.rudolph;
  const [a1, a2] = def.attacks;
  const ink = "#fff6ea";
  const dim = "rgba(255,240,225,0.78)";
  // commune ●, rare ★, super rare ★★
  const symbol = rarity === "normale" ? "●" : rarity === "faisceaux" ? "★" : "★★";
  return (
    <svg viewBox="0 0 250 350" className="xc-face" aria-hidden>
      <defs>
        {/* bordure et liserés : argent, ou or pour la carte spéciale */}
        <linearGradient id={`${id}-silver`} x1="0" y1="0" x2="1" y2="1">
          {(def.special ? ["#fff0b8", "#c9932e", "#ffe48a", "#8a5c10"] : ["#e9ecf1", "#b8bfca", "#f4f6f9", "#9aa2ae"]).map((c, k) => (
            <stop key={k} offset={[0, 0.45, 0.6, 1][k]} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={def.body[0]} />
          <stop offset="0.55" stopColor={def.body[1]} />
          <stop offset="1" stopColor={def.body[2]} />
        </linearGradient>
        <pattern id={`${id}-tex`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width="6" height="3" fill="rgba(255,255,255,0.025)" />
        </pattern>
        <clipPath id={`${id}-win`}>
          <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} rx="3" />
        </clipPath>
      </defs>

      {/* bordure argentée + corps texturé (couleur du type) */}
      <rect width="250" height="350" rx="12" fill={`url(#${id}-silver)`} />
      <rect x="6" y="6" width="238" height="338" rx="8" fill={`url(#${id}-body)`} />
      <rect x="6" y="6" width="238" height="338" rx="8" fill={`url(#${id}-tex)`} />

      {/* en-tête : nom, PV, type */}
      <text x="15" y="27" fontSize="16" fontWeight="800" fill={ink} style={{ fontFamily: "system-ui, 'Segoe UI', sans-serif" }}>
        {def.name}
      </text>
      <text x="215" y="27" textAnchor="end" fontSize="7" fontWeight="800" fill={ink}>
        PV <tspan fontSize="15">{def.hp}</tspan>
      </text>
      <TypeIcon x={227} y={22.5} type={def.type} />

      {/* illustration, liseré */}
      <rect x={WIN.x - 1.5} y={WIN.y - 1.5} width={WIN.w + 3} height={WIN.h + 3} rx="4" fill={`url(#${id}-silver)`} />
      <g clipPath={`url(#${id}-win)`}>
        <svg x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} viewBox="0 0 222 142" preserveAspectRatio="xMidYMid slice">
          <ReindeerArt id={`${id}-a`} card={card} />
        </svg>
      </g>

      {/* ligne d'infos en pastille */}
      <rect x="30" y="180" width="190" height="10" rx="5" fill={`url(#${id}-silver)`} />
      <text x="125" y="187.2" textAnchor="middle" fontSize="5.6" fontWeight="600" fill="#2a2e38">
        {def.info}
      </text>

      {/* attaques : coût (1 énergie du type + incolores), nom, dégâts, texte */}
      {[a1, a2].map((a, i) => {
        const y = i === 0 ? 206 : 248;
        return (
          <g key={i}>
            <TypeIcon x={20} y={y} r={5.2} type={def.type} />
            {Array.from({ length: a.cost - 1 }, (_, j) => (
              <ColorlessIcon key={j} x={32 + j * 12} y={y} />
            ))}
            <text x={30 + (a.cost - 1) * 12} y={y + 3.5} fontSize="10.5" fontWeight="800" fill={ink}>
              {a.name}
            </text>
            <text x={236} y={y + 4} textAnchor="end" fontSize="13" fontWeight="800" fill={ink}>
              {a.dmg}
            </text>
            <text x="16" y={y + 15} fontSize="6.2" fill={dim}>
              {a.text[0]}
            </text>
            <text x="16" y={y + 22.5} fontSize="6.2" fill={dim}>
              {a.text[1]}
            </text>
          </g>
        );
      })}
      <path d="M16 236 H234" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />

      {/* faiblesse / résistance / retraite */}
      <rect x="12" y="280" width="226" height="17" rx="3" fill="rgba(0,0,0,0.25)" />
      <text x="18" y="290.5" fontSize="5.4" fontWeight="700" fill={dim}>
        faiblesse
      </text>
      <WaterIcon x={52} y={288.5} />
      <text x="59" y="291" fontSize="7" fontWeight="800" fill={ink}>
        ×2
      </text>
      <text x="88" y="290.5" fontSize="5.4" fontWeight="700" fill={dim}>
        résistance
      </text>
      <text x="124" y="291" fontSize="7" fontWeight="800" fill={ink}>
        —
      </text>
      <text x="160" y="290.5" fontSize="5.4" fontWeight="700" fill={dim}>
        retraite
      </text>
      {Array.from({ length: def.retreat }, (_, j) => (
        <ColorlessIcon key={j} x={190 + j * 12} y={288.5} />
      ))}

      {/* texte d'ambiance (encadré à droite) + pied de carte */}
      <rect x="110" y="302" width="128" height="24" rx="3" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.6" />
      <text x="115" y="311" fontSize="5.2" fontStyle="italic" fill={dim}>
        {def.flavor[0]}
      </text>
      <text x="115" y="318" fontSize="5.2" fontStyle="italic" fill={dim}>
        {def.flavor[1]}
      </text>
      <text x="14" y="309" fontSize="5" fontWeight="700" fill={dim}>
        Illus. Famille Depoortere
      </text>
      <rect x="14" y="320" width="8" height="8" rx="1.5" fill="none" stroke={ink} strokeWidth="0.7" />
      <text x="18" y="326.3" textAnchor="middle" fontSize="5.5" fontWeight="800" fill={ink}>
        N
      </text>
      <text x="26" y="326.3" fontSize="5.4" fontWeight="700" fill={ink}>
        {def.special ? `${def.num} ✦ Carte spéciale` : `${def.num}/009 ${symbol}`}
      </text>
      <text x="236" y="338" textAnchor="end" fontSize="4.6" fill="rgba(255,240,225,0.55)">
        ©2026 Famille Depoortere · Noël
      </text>
    </svg>
  );
}

// Petite carte figée (pochette de l'album), placée dans un dessin SVG
export function CardMini({ rarity, x, y, w, id, card = "rudolph" }: { rarity: Rarity; x: number; y: number; w: number; id: string; card?: string }) {
  return (
    <svg x={x} y={y} width={w} height={(w * 350) / 250} viewBox="0 0 250 350">
      <CardFace rarity={rarity} id={id} card={card} />
    </svg>
  );
}

// Dos de carte (carte pas encore prise : on ne connaît pas sa rareté)
export function CardBack({ x, y, w, id }: { x: number; y: number; w: number; id: string }) {
  return (
    <svg x={x} y={y} width={w} height={(w * 350) / 250} viewBox="0 0 250 350">
      <defs>
        <linearGradient id={`${id}-bs`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e9ecf1" />
          <stop offset="0.5" stopColor="#b8bfca" />
          <stop offset="1" stopColor="#9aa2ae" />
        </linearGradient>
        <radialGradient id={`${id}-bg`} cx="0.5" cy="0.45" r="0.7">
          <stop offset="0" stopColor="#2a4a7a" />
          <stop offset="1" stopColor="#0a1530" />
        </radialGradient>
        <pattern id={`${id}-bp`} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="18" height="18" fill="none" stroke="rgba(230,193,106,0.18)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="250" height="350" rx="12" fill={`url(#${id}-bs)`} />
      <rect x="6" y="6" width="238" height="338" rx="8" fill={`url(#${id}-bg)`} />
      <rect x="6" y="6" width="238" height="338" rx="8" fill={`url(#${id}-bp)`} />
      <rect x="18" y="18" width="214" height="314" rx="6" fill="none" stroke="#e6c16a" strokeWidth="2" opacity="0.8" />
      {/* seulement le logo (étoile dans son cercle), centré : aucun texte */}
      <g transform="translate(0 15)">
        <circle cx="125" cy="160" r="52" fill="none" stroke="#e6c16a" strokeWidth="2.5" />
        <polygon points="125,118 136,148 168,148 142,167 152,198 125,180 98,198 108,167 82,148 114,148" fill="#e6c16a" />
      </g>
    </svg>
  );
}

// --------------------------------------------------------------------------- carte interactive
// Logique d'inclinaison et effets « faisceaux » et « radiant » adaptés de pokemon-cards-css de
// Simon Goellner (@simeydotme), sous licence GPL-3.0 :
// https://github.com/simeydotme/pokemon-cards-css
// Modifications (novembre 2026) : portage de Svelte vers React, ressorts réécrits sans
// dépendance, sélecteurs et zones (clip-path) adaptés à notre carte, textures d'images
// remplacées par des textures générées (holoTextures.ts).

// ressort façon svelte/motion (raideur, amortissement)
type Spring = { v: number; last: number; target: number };
const SPRING = { stiffness: 0.066, damping: 0.25 };
const SNAP = { stiffness: 0.01, damping: 0.06 }; // retour au repos, plus mou
const clamp = (v: number, a = 0, b = 100) => Math.min(Math.max(v, a), b);
const adjust = (v: number, fromMin: number, fromMax: number, toMin: number, toMax: number) =>
  toMin + ((toMax - toMin) * (v - fromMin)) / (fromMax - fromMin);

export default function XmasCard({ rarity, card = "rudolph" }: { rarity: Rarity; card?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const mk = (v: number): Spring => ({ v, last: v, target: v });
    const s = {
      rx: mk(0), // rotation (degrés)
      ry: mk(0),
      gx: mk(50), // reflet (%)
      gy: mk(50),
      go: mk(0), // opacité des effets
      bx: mk(50), // fond holographique (%)
      by: mk(50),
    };
    let params = SPRING;
    let raf = 0;
    let lastT = 0;
    let endTimer = 0;

    const write = () => {
      const gx = s.gx.v;
      const gy = s.gy.v;
      const st = el.style;
      st.setProperty("--pointer-x", `${gx}%`);
      st.setProperty("--pointer-y", `${gy}%`);
      st.setProperty("--pointer-from-center", `${clamp(Math.sqrt((gy - 50) ** 2 + (gx - 50) ** 2) / 50, 0, 1)}`);
      st.setProperty("--pointer-from-top", `${gy / 100}`);
      st.setProperty("--pointer-from-left", `${gx / 100}`);
      st.setProperty("--card-opacity", `${s.go.v}`);
      st.setProperty("--rotate-x", `${s.rx.v}deg`);
      st.setProperty("--rotate-y", `${s.ry.v}deg`);
      st.setProperty("--background-x", `${s.bx.v}%`);
      st.setProperty("--background-y", `${s.by.v}%`);
    };

    const tick = (t: number) => {
      const dt = lastT ? Math.min(((t - lastT) * 60) / 1000, 3) : 1;
      lastT = t;
      let moving = false;
      for (const sp of Object.values(s)) {
        const velocity = (sp.v - sp.last) / (dt || 1 / 60);
        const spring = params.stiffness * (sp.target - sp.v);
        const damper = params.damping * velocity;
        const d = (velocity + (spring - damper)) * dt;
        sp.last = sp.v;
        sp.v += d;
        if (Math.abs(d) > 0.001 || Math.abs(sp.target - sp.v) > 0.001) moving = true;
        else sp.v = sp.target;
      }
      write();
      raf = moving ? requestAnimationFrame(tick) : 0;
      if (!moving) lastT = 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const interact = (e: PointerEvent) => {
      clearTimeout(endTimer);
      params = SPRING;
      const r = el.getBoundingClientRect();
      const px = clamp(Math.round((100 / r.width) * (e.clientX - r.left)));
      const py = clamp(Math.round((100 / r.height) * (e.clientY - r.top)));
      const cx = px - 50;
      const cy = py - 50;
      s.bx.target = adjust(px, 0, 100, 37, 63);
      s.by.target = adjust(py, 0, 100, 33, 67);
      s.rx.target = Math.round(-(cx / 3.5));
      s.ry.target = Math.round(cy / 3.5);
      s.gx.target = px;
      s.gy.target = py;
      s.go.target = 1;
      kick();
    };
    const interactEnd = (delay = 500) => {
      clearTimeout(endTimer);
      endTimer = window.setTimeout(() => {
        params = SNAP;
        s.rx.target = 0;
        s.ry.target = 0;
        s.gx.target = 50;
        s.gy.target = 50;
        s.go.target = 0;
        s.bx.target = 50;
        s.by.target = 50;
        kick();
      }, delay);
    };
    const down = (e: PointerEvent) => {
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      interact(e);
    };
    const up = () => interactEnd();
    const leave = () => interactEnd();
    el.addEventListener("pointermove", interact);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    write();
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(endTimer);
      el.removeEventListener("pointermove", interact);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  const textures = { "--glitter": GLITTER, "--foil": FOIL } as React.CSSProperties;

  return (
    <div ref={ref} className="xc" data-rarity={rarity} style={textures}>
      <div className="xc-card">
        <CardFace rarity={rarity} id={id} card={card} />
        {rarity !== "normale" && <div className="xc-shine" />}
        <div className="xc-glare" />
      </div>

      <style jsx global>{`
        .xc {
          --pointer-x: 50%;
          --pointer-y: 50%;
          --pointer-from-center: 0;
          --pointer-from-top: 0.5;
          --pointer-from-left: 0.5;
          --card-opacity: 0;
          --rotate-x: 0deg;
          --rotate-y: 0deg;
          --background-x: 50%;
          --background-y: 50%;
          --card-glow: hsl(175, 100%, 90%);
          --red: #f80e35;
          --yellow: #eedf10;
          --green: #21e985;
          --blue: #0dbde9;
          --violet: #c929f1;
          /* fenêtre de l'illustration (x 14→236, y 34→176 sur 250 × 350) et intérieur du cadre */
          --clip: inset(9.71% 5.6% 49.71% 5.6%);
          --clip-borders: inset(1.71% 2.4% round 3.4% / 2.4%);
          width: min(78vw, 300px);
          aspect-ratio: 250 / 350;
          perspective: 600px;
          touch-action: none;
          -webkit-user-select: none;
          user-select: none;
          cursor: grab;
        }
        .xc-card {
          position: relative;
          width: 100%;
          height: 100%;
          border-radius: 4.8% / 3.4%;
          overflow: hidden;
          transform: rotateY(var(--rotate-x)) rotateX(var(--rotate-y));
          transform-style: preserve-3d;
          box-shadow:
            0px 10px 20px -5px black,
            0 2px 15px -5px black,
            0 0 calc(var(--card-opacity) * 12px) calc(var(--card-opacity) * 2px) var(--card-glow);
          will-change: transform;
        }
        .xc-face {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }
        .xc-glare,
        .xc-shine,
        .xc-shine::before,
        .xc-shine::after,
        .xc-glare::after {
          position: absolute;
          inset: 0;
          pointer-events: none;
          border-radius: inherit;
        }
        .xc-shine::before,
        .xc-shine::after,
        .xc-glare::after {
          content: none;
        }

        /* ---------------------------------------------------------- base (reflet commun) */
        .xc-shine {
          overflow: hidden;
          background: transparent;
          background-size: cover;
          background-position: center;
          filter: brightness(0.85) contrast(2.75) saturate(0.65);
          mix-blend-mode: color-dodge;
          opacity: var(--card-opacity);
        }
        .xc-glare {
          background-image: radial-gradient(
            farthest-corner circle at var(--pointer-x) var(--pointer-y),
            hsla(0, 0%, 100%, 0.8) 10%,
            hsla(0, 0%, 100%, 0.65) 20%,
            hsla(0, 0%, 0%, 0.5) 90%
          );
          opacity: var(--card-opacity);
          mix-blend-mode: overlay;
        }

        /* ---------------------------------------------------------- faisceaux (« rare holo ») */
        .xc[data-rarity="faisceaux"] .xc-shine {
          --scanlines-space: 1px;
          --scanlines-light: #666;
          --scanlines-dark: black;
          --bars: 3%;
          --bar-color: hsla(0, 0%, 70%, 1);
          --bar-bg: hsla(0, 0%, 0%, 1);
          clip-path: var(--clip);
          background-image:
            repeating-linear-gradient(
              110deg,
              var(--violet), var(--blue), var(--green), var(--yellow), var(--red),
              var(--violet), var(--blue), var(--green), var(--yellow), var(--red),
              var(--violet), var(--blue), var(--green), var(--yellow), var(--red)
            ),
            repeating-linear-gradient(
              90deg,
              var(--scanlines-dark) calc(var(--scanlines-space) * 0), var(--scanlines-dark) calc(var(--scanlines-space) * 2),
              var(--scanlines-light) calc(var(--scanlines-space) * 2), var(--scanlines-light) calc(var(--scanlines-space) * 4)
            );
          background-position:
            calc(((50% - var(--background-x)) * 2.6) + 50%) calc(((50% - var(--background-y)) * 3.5) + 50%),
            center center;
          background-size: 400% 400%, cover;
          background-blend-mode: overlay;
          filter: brightness(1.1) contrast(1.1) saturate(1.2);
          mix-blend-mode: color-dodge;
        }
        .xc[data-rarity="faisceaux"] .xc-shine::before {
          content: "";
          background-image:
            repeating-linear-gradient(
              90deg,
              var(--bar-bg) calc(var(--bars) * 2),
              var(--bar-color) calc(var(--bars) * 3),
              var(--bar-bg) calc(var(--bars) * 3.5),
              var(--bar-color) calc(var(--bars) * 4),
              var(--bar-bg) calc(var(--bars) * 5),
              var(--bar-bg) calc(var(--bars) * 14)
            ),
            repeating-linear-gradient(
              90deg,
              var(--bar-bg) calc(var(--bars) * 2),
              var(--bar-color) calc(var(--bars) * 3),
              var(--bar-bg) calc(var(--bars) * 3.5),
              var(--bar-color) calc(var(--bars) * 4),
              var(--bar-bg) calc(var(--bars) * 5),
              var(--bar-bg) calc(var(--bars) * 10)
            );
          background-position:
            calc((((50% - var(--background-x)) * 1.65) + 50%) + (var(--background-y) * 0.5)) var(--background-x),
            calc((((50% - var(--background-x)) * -0.9) + 50%) - (var(--background-y) * 0.75)) var(--background-y);
          background-size: 200% 200%, 200% 200%;
          background-blend-mode: screen;
          filter: brightness(1.15) contrast(1.1);
          mix-blend-mode: hard-light;
        }
        .xc[data-rarity="faisceaux"] .xc-shine::after {
          content: "";
          background-image: radial-gradient(
            farthest-corner circle at var(--pointer-x) var(--pointer-y),
            hsla(0, 0%, 90%, 0.8) 0%,
            hsla(0, 0%, 78%, 0.1) 25%,
            hsl(0, 0%, 0%) 90%
          );
          background-position: center center;
          background-size: cover;
          mix-blend-mode: luminosity;
          filter: brightness(0.6) contrast(4);
        }
        @media screen and (max-width: 900px) {
          .xc[data-rarity="faisceaux"] .xc-shine {
            --scanlines-space: 0.5px;
          }
        }
        .xc[data-rarity="faisceaux"] .xc-glare {
          opacity: calc(var(--card-opacity) * 0.8);
          filter: brightness(0.8) contrast(1.5);
          mix-blend-mode: overlay;
        }
        .xc[data-rarity="faisceaux"] .xc-glare::after {
          content: "";
          clip-path: var(--clip);
          background-image: radial-gradient(
            farthest-corner circle at var(--pointer-x) var(--pointer-y),
            hsl(180, 100%, 95%) 5%,
            hsla(0, 0%, 39%, 0.25) 55%,
            hsla(0, 0%, 0%, 0.36) 110%
          );
          mix-blend-mode: overlay;
          filter: brightness(0.6) contrast(3);
        }

        /* ---------------------------------------------------------- radiant (« radiant rare ») */
        .xc[data-rarity="radiant"] .xc-shine {
          --barwidth: 1.2%;
          --space: 200px;
          --imgsize: 25% auto;
          clip-path: var(--clip-borders);
          background-image:
            radial-gradient(
              farthest-corner ellipse at calc(((var(--pointer-x)) * 0.5) + 25%) calc(((var(--pointer-y)) * 0.5) + 25%),
              hsl(0, 0%, 95%) 20%,
              var(--card-glow) 130%
            ),
            repeating-linear-gradient(
              45deg,
              hsl(0, 0%, 10%) 0%,
              hsl(0, 0%, 10%) 1%,
              hsl(0, 0%, 10%) var(--barwidth),
              hsl(0, 0%, 20%) calc(var(--barwidth) + 0.01%),
              hsl(0, 0%, 20%) calc(var(--barwidth) * 2),
              hsl(0, 0%, 35%) calc(var(--barwidth) * 2 + 0.01%),
              hsl(0, 0%, 35%) calc(var(--barwidth) * 3),
              hsl(0, 0%, 42.5%) calc(var(--barwidth) * 3 + 0.01%),
              hsl(0, 0%, 42.5%) calc(var(--barwidth) * 4),
              hsl(0, 0%, 50%) calc(var(--barwidth) * 4 + 0.01%),
              hsl(0, 0%, 50%) calc(var(--barwidth) * 5),
              hsl(0, 0%, 42.5%) calc(var(--barwidth) * 5 + 0.01%),
              hsl(0, 0%, 42.5%) calc(var(--barwidth) * 6),
              hsl(0, 0%, 35%) calc(var(--barwidth) * 6 + 0.01%),
              hsl(0, 0%, 35%) calc(var(--barwidth) * 7),
              hsl(0, 0%, 20%) calc(var(--barwidth) * 7 + 0.01%),
              hsl(0, 0%, 20%) calc(var(--barwidth) * 8),
              hsl(0, 0%, 10%) calc(var(--barwidth) * 8 + 0.01%),
              hsl(0, 0%, 10%) calc(var(--barwidth) * 9),
              hsl(0, 0%, 0%) calc(var(--barwidth) * 9 + 0.01%),
              hsl(0, 0%, 0%) calc(var(--barwidth) * 10)
            ),
            repeating-linear-gradient(
              -45deg,
              hsl(0, 0%, 10%) 0%,
              hsl(0, 0%, 10%) 1%,
              hsl(0, 0%, 10%) var(--barwidth),
              hsl(0, 0%, 20%) calc(var(--barwidth) + 0.01%),
              hsl(0, 0%, 20%) calc(var(--barwidth) * 2),
              hsl(0, 0%, 35%) calc(var(--barwidth) * 2 + 0.01%),
              hsl(0, 0%, 35%) calc(var(--barwidth) * 3),
              hsl(0, 0%, 42.5%) calc(var(--barwidth) * 3 + 0.01%),
              hsl(0, 0%, 42.5%) calc(var(--barwidth) * 4),
              hsl(0, 0%, 50%) calc(var(--barwidth) * 4 + 0.01%),
              hsl(0, 0%, 50%) calc(var(--barwidth) * 5),
              hsl(0, 0%, 42.5%) calc(var(--barwidth) * 5 + 0.01%),
              hsl(0, 0%, 42.5%) calc(var(--barwidth) * 6),
              hsl(0, 0%, 35%) calc(var(--barwidth) * 6 + 0.01%),
              hsl(0, 0%, 35%) calc(var(--barwidth) * 7),
              hsl(0, 0%, 20%) calc(var(--barwidth) * 7 + 0.01%),
              hsl(0, 0%, 20%) calc(var(--barwidth) * 8),
              hsl(0, 0%, 10%) calc(var(--barwidth) * 8 + 0.01%),
              hsl(0, 0%, 10%) calc(var(--barwidth) * 9),
              hsl(0, 0%, 0%) calc(var(--barwidth) * 9 + 0.01%),
              hsl(0, 0%, 0%) calc(var(--barwidth) * 10)
            );
          background-size: cover, 210% 210%, 210% 210%;
          background-position:
            center,
            calc(((var(--background-x) - 50%) * 1.5) + 50%) calc(((var(--background-y) - 50%) * 1.5) + 50%),
            calc(((var(--background-x) - 50%) * 1.5) + 50%) calc(((var(--background-y) - 50%) * 1.5) + 50%);
          background-blend-mode: exclusion, darken, color-dodge;
          filter: brightness(0.5) contrast(2) saturate(1.75);
          mix-blend-mode: color-dodge;
        }
        .xc[data-rarity="radiant"] .xc-shine::after {
          content: "";
          clip-path: var(--clip);
          background-image:
            var(--foil),
            repeating-linear-gradient(
              55deg,
              hsl(3, 95%, 85%) calc(var(--space) * 1),
              hsl(207, 100%, 84%) calc(var(--space) * 2),
              hsl(29, 100%, 85%) calc(var(--space) * 3),
              hsl(160, 100%, 86%) calc(var(--space) * 4),
              hsl(309, 94%, 87%) calc(var(--space) * 5),
              hsl(188, 95%, 85%) calc(var(--space) * 6),
              hsl(3, 95%, 85%) calc(var(--space) * 7)
            );
          background-size: var(--imgsize), 400% 100%;
          background-position:
            center,
            calc(((var(--background-x) - 50%) * -2.5) + 50%) calc(((var(--background-y) - 50%) * -2.5) + 50%);
          filter: brightness(0.6) contrast(3) saturate(2);
          mix-blend-mode: color-dodge;
          background-blend-mode: difference;
        }
        .xc[data-rarity="radiant"] .xc-shine::before {
          content: "";
          z-index: 2;
          background-image:
            var(--glitter),
            radial-gradient(
              farthest-corner ellipse at calc(((var(--pointer-x)) * 0.5) + 25%) calc(((var(--pointer-y)) * 0.5) + 25%),
              hsla(0, 0%, 58%, 0.8) 10%,
              hsla(0, 0%, 20%, 0.9) 20%,
              hsla(0, 0%, 20%, 0.5) 50%
            );
          background-position: center;
          background-size: 15% 15%, 350% 350%;
          background-blend-mode: color-dodge;
          mix-blend-mode: overlay;
          filter: brightness(0.66) contrast(2) saturate(0.5);
        }
        .xc[data-rarity="radiant"] .xc-glare {
          background-image: radial-gradient(
            farthest-corner circle at var(--pointer-x) var(--pointer-y),
            hsla(0, 0%, 100%, 0.33) 0%,
            hsl(0, 0%, 25%) 110%
          );
          filter: brightness(1) contrast(1.5);
          mix-blend-mode: hard-light;
        }

        .xc-noseglow {
          animation: xc-nose 2.4s ease-in-out infinite alternate;
        }
        @keyframes xc-nose {
          from { opacity: 0.75; }
          to { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
