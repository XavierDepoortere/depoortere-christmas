"use client";

import { memo, useEffect, useRef, useState } from "react";
import { playEffect } from "@/lib/sound";
import { GoldFrame } from "./Painting";
import { PLATE, PLATE_FONT, brassPlateParts } from "./brassPlate";
import { SCREW_COLORS, screwParts } from "./screw";
import type { Pt } from "./shapes";
import { useDoorVoice, type DoorId } from "./doorVoice";
import { HANDLE, LOCK, doorHandleParts, useDoorOpening, leverRattleAngle, useBlip, type HandleShape, type LockIndicator } from "./doorHandle";
import RoomViewport from "./RoomViewport";
import { takeMagnifier, useMagnifier } from "./loupeStore";

// Long couloir, derrière la porte sans serrure du salon (vue du pot de fleurs). Vue en perspective dans
// l'axe du couloir : parquet et tapis de couloir qui filent au loin, murs tapissés (même papier peint et
// boiserie que le salon), deux portes fermées sur le mur de droite, tableaux, suspensions allumées ; le
// couloir s'arrête juste après la 2e porte, sur une fenêtre donnant sur la nuit enneigée.
//
// Déplacements (toujours au milieu du tapis) :
//   1er toucher → on avance à mi-chemin entre l'entrée et la 1re porte ;
//   2e toucher  → on avance jusqu'à hauteur de la 1re porte (elle est alors juste à notre droite) ;
//   puis toucher à droite de l'écran → on pivote de 90° vers la droite : on est face à la porte ;
//   face à la porte, toucher à gauche → on pivote de nouveau vers le fond du couloir ;
//   à hauteur de la 1re porte, toucher à gauche → on repart : mi-chemin, puis à hauteur de la 2e porte,
//   où l'on fait pareil (toucher à droite → face à elle).
//   Tout au bout, toucher à gauche → demi-tour ; le retour se fait pareil, mêmes arrêts à rebours (les
//   portes sont alors à gauche : toucher à gauche → face à elles), jusqu'au mur de l'entrée et la porte
//   du salon ; là, toucher la porte → retour au salon (ailleurs → demi-tour).
//   Une fois entré, les chevrons ‹ › tournent la tête par crans de 45° pour explorer ; toucher l'écran
//   n'avance (ou ne recule) que lorsqu'on regarde dans l'axe du couloir.
//
// Repère : un point (X, Y, d) — X latéral, Y vertical (positif vers le bas, 0 à hauteur des yeux), en
// « pixels vus à la distance 1 », d profondeur depuis l'entrée du couloir. Une unité de profondeur vaut U
// unités de X / Y. La caméra est en (0, 0, cam) et tourne la tête de `yaw` (0 = vers le fond, π/2 = vers
// le mur de droite). Dans l'axe, (X, Y, d) se projette en (VP.x + X/(d−cam), VP.y + Y/(d−cam)).
export const VP = { x: 500, y: 380 };
export const U = 500;
export const SIDE = 421; // murs : X = ±SIDE (couloir rétréci deux fois de 10 %)
export const CEIL = -400; // plafond
export const FLOOR = 440; // sol
export const RAIL = 250; // cimaise (haut de la boiserie)
// mur du fond : reculé d'un mètre après la 2e porte (échelle : une porte, chambranle compris ≈ 0,9 m
// = 0,6 unité de profondeur, donc 1 m ≈ 0,67)
const FAR = 6.4 + 0.67;
const ZN = 0.03; // plan de coupe juste devant les yeux : ce qui est derrière n'est pas dessiné

// portes (mur de droite) : [côté, profondeur avant, profondeur arrière]
const DOORS: [-1 | 1, number, number][] = [
  [1, 2.9, 3.5],
  [1, 5.6, 6.2], // même largeur que la 1re, pour la voir pareil quand on lui fait face
];
// plaques en laiton des portes (même modèle que « Bureau »), dans l'ordre de DOORS
const DOOR_PLATES = ["W.C.", "Salle de bain"];
// verrous (petit rond à tête carrée sur la plaque de la poignée) : W.C. occupés (la toucher, face à elle,
// secoue la poignée : « Occupé ! ») ; salle de bain libre (la toucher, face à elle, l'ouvre : Bathroom.tsx)
const DOOR_LOCKS: (LockIndicator | undefined)[] = ["occupe", "libre"];
const BATH_DOOR = 1;
// porte -> DoorId de doorVoice.ts (on y fait parler la personne enfermée depuis la poche)
const DOOR_IDS: (DoorId | undefined)[] = ["wc", undefined];
const VOICE_MS = 2000;
const DOOR_TOP = -190;
// arrêts : à mi-chemin, pile en face du milieu de la 1re porte, à mi-chemin, en face de la 2e
const DOOR_MID = DOORS.map(([, d1, d2]) => (d1 + d2) / 2);
const STOPS = [DOOR_MID[0] / 2, DOOR_MID[0], (DOOR_MID[0] + DOOR_MID[1]) / 2, DOOR_MID[1]];
const AT_DOOR = (p: number) => p === 2 || p === 4;
// en revenant, on s'arrête un peu avant la porte du salon (pas dans son plan, sinon on « passe à travers ») :
// assez loin pour la voir en entier, seuil compris
const ENTRY_BACK = 1.1;
const WALK_MS = 1500;
const TURN_MS = 900;
// face à la porte, on « recule l'objectif » un peu et on baisse le regard pour la voir en entier, seuil compris
const TURNED_F = 420;
const TURNED_VPY = 330;

// tableaux : [côté, profondeur du milieu], chacun centré sur un arrêt, pour l'avoir bien en face quand
// on se tourne vers lui : mi-chemin (STOPS[0]) des deux côtés, en face de la 1re porte (STOPS[1]) à
// gauche, entre les deux portes (STOPS[2]) des deux côtés
const FRAMES: [-1 | 1, number][] = [
  [1, STOPS[0]],
  [1, STOPS[2]],
  [-1, STOPS[0]],
  [-1, STOPS[1]],
  [-1, STOPS[2]],
];
// toiles peintes (images dans public/paintings, recadrées au format de la toile : 240 × 170 ≈ 1,41),
// par tableau « côté:d1 » ; les autres gardent leur aplat en attendant leur image (docs/prompt-tableaux.md)
// `secret` : inscription minuscule peinte en bas à gauche de la toile, lisible seulement à la loupe en gros plan ;
// texte simple, ou morceaux dont certains sont « effacés » (`erased` : délavés en taches d'aquarelle, illisibles).
// Énigme du coffre-fort du salon : le nombre de personnes et d'animaux de chaque tableau, du côté où il est
// accroché, en descendant le couloir (1er arrêt : gauche puis droite ; 2e : gauche ; 3e : droite puis gauche) :
// patineurs 16 G, forêt 4 D, réveillon 13 G, rennes 5 D, marché 17 G → combinaison 16 G – 4 D – 13 G – 5 D – 17 G
// (house/paintingLock.ts). Placement choisi pour qu'aucun tour de molette ne soit minuscule ni presque complet.
type SecretPart = { text: string; erased?: boolean };
type PaintingInfo = { src: string; title: string; secret?: string | SecretPart[] };
// les nombres de la combinaison du coffre griffonnés sur « Le retour de la forêt », sans les sens : tous
// effacés (taches d'aquarelle) sauf le 5
const ERASED_COMBINATION: SecretPart[] = [
  { text: "16", erased: true },
  { text: " – " },
  { text: "4", erased: true },
  { text: " – " },
  { text: "13", erased: true },
  { text: " – " },
  { text: "5" },
  { text: " – " },
  { text: "17", erased: true },
];
const PAINTINGS: Record<string, PaintingInfo> = {
  [`-1:${STOPS[0]}`]: { src: "/paintings/couloir-patineurs.jpg", title: "Les patineurs" }, // 16 personnes
  [`1:${STOPS[0]}`]: { src: "/paintings/couloir-sapin.jpg", title: "Le retour de la forêt", secret: ERASED_COMBINATION }, // 3 personnes + 1 chien
  [`-1:${STOPS[1]}`]: { src: "/paintings/couloir-reveillon.jpg", title: "Le réveillon" }, // 12 personnes + 1 chien
  [`1:${STOPS[2]}`]: { src: "/paintings/couloir-rennes.jpg", title: "Rennes au clair de lune" }, // 5 rennes
  [`-1:${STOPS[2]}`]: { src: "/paintings/couloir-marche.jpg", title: "Le marché de Noël" }, // 17 personnes
};
const LAMPS = [1.8, 3.4, 5.2];

// meuble d'angle (encoignure) dans le coin gauche du fond : façade en quart de cercle centrée sur le coin,
// plateau de rayon r (≈ 45 cm), caisson un peu en retrait, plateau à hauteur de guéridon (≈ 75 cm du sol) ;
// reste à gauche du rideau (X < −272) pour ne pas le cacher
const CT = { r: 148, body: 136, top: 190 };
// arc du quart de cercle à la hauteur y, de l'angle a1 (0 = le long du mur du fond) à a2 (π/2 = le long du mur de gauche)
const cornerArc = (r: number, y: number, a1 = 0, a2 = Math.PI / 2, n = 10): [number, number, number][] =>
  Array.from({ length: n + 1 }, (_, k) => {
    const a = a1 + (k / n) * (a2 - a1);
    return [-SIDE + r * Math.cos(a), y, FAR - (r / U) * Math.sin(a)];
  });
// bougeoir posé au milieu du plateau, sur la diagonale du coin
const CANDLE: [number, number, number] = cornerArc(72, CT.top, Math.PI / 4, Math.PI / 4, 1)[0];

export type Pt3 = readonly [number, number, number];
export type Viewer = {
  // polygone 3D → points SVG (coupé au plan ZN), ou null s'il est entièrement derrière nous
  poly: (pts: Pt3[]) => string | null;
  seg: (a: Pt3, b: Pt3) => { x1: number; y1: number; x2: number; y2: number } | null;
  // point 3D → position à l'écran + échelle (pixels par unité X à cette distance), ou null si derrière
  point: (p: Pt3) => { x: number; y: number; s: number; z: number } | null;
};

export function makeViewer(cam: number, yaw: number, F: number, vpy: number): Viewer {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const toCam = ([X, Y, d]: Pt3): [number, number, number] => {
    const dx = X / U;
    const dz = d - cam;
    return [dx * c - dz * s, Y / U, dx * s + dz * c];
  };
  const proj = ([x, y, z]: [number, number, number]) => [VP.x + (F * x) / z, vpy + (F * y) / z];
  const r = (v: number) => Math.round(v * 10) / 10;
  const cut = (a: [number, number, number], b: [number, number, number]): [number, number, number] => {
    const t = (ZN - a[2]) / (b[2] - a[2]);
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), ZN];
  };
  return {
    poly(pts) {
      const cs = pts.map(toCam);
      const out: [number, number, number][] = [];
      cs.forEach((a, i) => {
        const b = cs[(i + 1) % cs.length];
        const ain = a[2] >= ZN;
        if (ain) out.push(a);
        if (ain !== b[2] >= ZN) out.push(cut(a, b));
      });
      if (out.length < 3) return null;
      return out
        .map(proj)
        .map(([x, y]) => `${r(x)},${r(y)}`)
        .join(" ");
    },
    seg(a, b) {
      let ca = toCam(a);
      let cb = toCam(b);
      if (ca[2] < ZN && cb[2] < ZN) return null;
      if (ca[2] < ZN) ca = cut(ca, cb);
      else if (cb[2] < ZN) cb = cut(cb, ca);
      const [x1, y1] = proj(ca);
      const [x2, y2] = proj(cb);
      return { x1, y1, x2, y2 };
    },
    point(p) {
      const q = toCam(p);
      if (q[2] < ZN) return null;
      const [x, y] = proj(q);
      return { x, y, s: F / (U * q[2]), z: q[2] };
    },
  };
}

// dehors, derrière la fenêtre (coordonnées du mur du fond) : flocons (x, vitesse de chute, balancement,
// décalage, rayon) et nuages (hauteur, vitesse, décalage, boules qui les composent)
const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  x: -152 + ((i * 89) % 304),
  speed: 28 + ((i * 37) % 26),
  sway: 4 + ((i * 13) % 9),
  phase: (i * 151) % 492,
  r: 1.6 + ((i * 7) % 5) * 0.35,
}));
const CLOUDS: { y: number; speed: number; off: number; parts: [number, number, number][] }[] = [
  { y: -215, speed: 7, off: 120, parts: [[0, 0, 26], [28, -8, 30], [56, 2, 22], [-24, 6, 18]] },
  { y: -120, speed: 4.5, off: 400, parts: [[0, 0, 20], [24, -6, 24], [46, 2, 16]] },
];

export default function Corridor({ onExit, onBathroom }: { onExit: () => void; onBathroom?: () => void }) {
  const [view, setView] = useState({ cam: 0, yaw: 0 });
  const viewRef = useRef(view);
  // où l'on est (0 entrée, 1 mi-chemin, 2 à hauteur de la 1re porte, 3 mi-chemin, 4 à hauteur de la 2e)
  // et où l'on regarde, par crans de 45° (modulo 8) : 0 fond, 2 mur de droite (face à la porte en 2 et 4),
  // 4 vers l'entrée, 6 mur de gauche
  const pos = useRef(0);
  const look = useRef(0);
  const [shown, setShown] = useState({ pos: 0, look: 0 });
  const [zoom, setZoom] = useState<PaintingInfo | null>(null);
  // à chaque déplacement, le décor défilable (téléphone) revient au centre : on regarde droit devant
  const [moves, setMoves] = useState(0);
  const busy = useRef(false);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // anime la position / l'orientation de la caméra (démarre et s'arrête en douceur)
  const move = (to: { pos?: number; look?: number }, ms: number) => {
    busy.current = true;
    setMoves((m) => m + 1);
    const from = viewRef.current;
    const target = { cam: to.pos != null ? (to.pos ? STOPS[to.pos - 1] : ENTRY_BACK) : from.cam, yaw: to.look != null ? (to.look * Math.PI) / 4 : from.yaw };
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const v = { cam: from.cam + (target.cam - from.cam) * e, yaw: from.yaw + (target.yaw - from.yaw) * e };
      viewRef.current = v;
      setView(v);
      if (k < 1) raf.current = requestAnimationFrame(step);
      else {
        busy.current = false;
        if (to.pos != null) pos.current = to.pos;
        if (to.look != null) {
          // on ramène l'orientation dans ]-4, 4] (même angle, rien ne bouge à l'écran)
          const l = ((((to.look + 3) % 8) + 8) % 8) - 3;
          look.current = l;
          viewRef.current = { ...viewRef.current, yaw: (l * Math.PI) / 4 };
          setView(viewRef.current);
        }
        setShown({ pos: pos.current, look: look.current });
      }
    };
    raf.current = requestAnimationFrame(step);
  };

  // toucher l'écran :
  //  - vers le fond : on avance ; à hauteur d'une porte, toucher la porte elle-même → face à elle (ailleurs,
  //    on continue) ; tout au bout, ailleurs que sur la porte → demi-tour ;
  //  - vers l'entrée : on revient, mêmes arrêts, même chose pour les portes ; à l'entrée, demi-tour ;
  //  - face à une porte : moitié gauche → vers le fond, moitié droite → vers l'entrée.
  // porte occupée qu'on vient d'essayer d'ouvrir, et depuis combien de temps (ms)
  // (ou dans la serrure de laquelle on vient de glisser une clé : doorVoice.ts) : réplique + poignée secouée
  const [voice, setVoice] = useState({ door: -1, text: "", rattle: false });
  const [voiceT, startVoice] = useBlip(VOICE_MS);
  const knock = (door: number, text = "Occupé !", rattle = true) => {
    setVoice({ door, text, rattle });
    startVoice();
  };
  useDoorVoice((id, text) => {
    const i = DOOR_IDS.indexOf(id);
    if (i >= 0) knock(i, text, false);
  });
  const onTap = (e: React.MouseEvent<SVGGElement>) => {
    if (busy.current) return;
    const box = e.currentTarget.closest(".rv-root")?.getBoundingClientRect();
    const right = box ? e.clientX > box.left + box.width / 2 : true;
    const p = pos.current;
    const l = look.current;
    const facing = ((l % 8) + 8) % 8;
    const last = STOPS.length;
    // a-t-on touché la porte à la hauteur de laquelle on est arrêté ?
    const door = (e.target as Element).closest?.("[data-door]")?.getAttribute("data-door");
    const onDoor = AT_DOOR(p) && door === String(p / 2 - 1);
    if (facing === 0) {
      if (onDoor) move({ look: l + 2 }, TURN_MS);
      else if (p < last) move({ pos: p + 1 }, WALK_MS);
      else move({ look: l - 4 }, TURN_MS * 1.4);
    } else if (facing === 4) {
      if (onDoor) move({ look: l - 2 }, TURN_MS);
      else if (p > 0) move({ pos: p - 1 }, WALK_MS);
      else move({ look: l + 4 }, TURN_MS * 1.4);
    } else if (facing === 2 && AT_DOOR(p)) {
      if (onDoor && DOOR_LOCKS[p / 2 - 1] === "occupe") {
        playEffect("porte-fermee");
        knock(p / 2 - 1);
        return;
      }
      move({ look: right ? l + 2 : l - 2 }, TURN_MS);
    }
  };
  // chevrons : on tourne la tête de 45°, sans limite (tour complet possible), une fois entré dans le couloir
  const turn = (dir: -1 | 1) => {
    if (!busy.current) move({ look: look.current + dir }, TURN_MS * 0.6);
  };
  const leave = () => {
    // le son et la poignée : CorridorDoor (useDoorOpening)
    if (busy.current) return;
    onExit();
  };
  const arrows = shown.pos === 0 ? {} : { left: () => turn(-1), right: () => turn(1) };

  // au bout du couloir, en regardant vers le fond ou vers le coin gauche, on peut toucher le meuble d'angle
  // (ouvrir / fermer ses portes), sa bougie (l'éteindre / la rallumer) et les rideaux (les fermer / ouvrir) ;
  // ailleurs, le toucher garde son rôle de déplacement
  const atEnd = shown.pos === STOPS.length && [0, 7].includes(((shown.look % 8) + 8) % 8);
  // s'ouvre en freinant, se referme en accélérant (la porte claque)
  const [cabinet, toggleCabinetAnim] = useToggleTween(900, (on, p) => (on ? 1 - (1 - p) ** 3 : p * p));
  const toggleCabinet = () => {
    if (!busy.current) playEffect("placard", toggleCabinetAnim());
  };
  const [curtains, toggleCurtainsAnim] = useToggleTween(1300, (_, p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2));
  const toggleCurtains = () => {
    if (busy.current) return;
    toggleCurtainsAnim();
    playEffect("rideau");
  };
  // bougie : allumée au départ ; soufflée, elle laisse monter un filet de fumée quelques secondes
  const [candle, setCandle] = useState({ lit: true, outAt: -99 });
  // loupe sur l'étagère du haut : on la prend (portes ouvertes) → elle file dans la poche
  const loupeTaken = useMagnifier();

  // horloge de l'animation de la fenêtre (secondes), avancée seulement quand on voit la fenêtre
  const [time, setTime] = useState(0);
  const { cam, yaw } = view;
  const t = Math.abs(Math.sin(yaw)); // 0 dans l'axe du couloir (vers le fond ou l'entrée) → 1 face à un mur
  const F = 500 + (TURNED_F - 500) * t;
  const vpy = VP.y + (TURNED_VPY - VP.y) * t;
  const V = makeViewer(cam, yaw, F, vpy);
  // on peut toucher un tableau pour le voir en gros plan quand on est tourné vers son mur
  const facing = ((shown.look % 8) + 8) % 8;
  const facesWall = (side: -1 | 1) => (side > 0 ? facing >= 1 && facing <= 3 : facing >= 5 && facing <= 7);
  const shape = (key: string, pts: Pt3[], props: React.SVGProps<SVGPolygonElement>) => {
    const p = V.poly(pts);
    return p ? <polygon key={key} points={p} {...props} /> : null;
  };
  const wall = (X: number, d1: number, d2: number, y1: number, y2: number): Pt3[] => [
    [X, y1, d1],
    [X, y1, d2],
    [X, y2, d2],
    [X, y2, d1],
  ];
  const flat = (Y: number, x1: number, x2: number, d1: number, d2: number): Pt3[] => [
    [x1, Y, d1],
    [x2, Y, d1],
    [x2, Y, d2],
    [x1, Y, d2],
  ];
  const front = (d: number, x1: number, y1: number, x2: number, y2: number): Pt3[] => [
    [x1, y1, d],
    [x2, y1, d],
    [x2, y2, d],
    [x1, y2, d],
  ];
  const back = (x1: number, y1: number, x2: number, y2: number) => front(FAR, x1, y1, x2, y2);
  const B = (x: number, y: number): Pt3 => [x, y, FAR]; // point du mur du fond
  const winC = V.point(B(0, 0));
  const glass = V.poly(back(-160, -290, 160, 192));
  // l'animation (neige, nuages, flamme, fumée) tourne quand on voit la fenêtre ou la bougie
  const windowSeen = glass != null || V.point(CANDLE) != null;
  useEffect(() => {
    if (!windowSeen) return;
    let id = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last > 33) {
        last = t;
        setTime(t / 1000);
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [windowSeen]);
  const dot = (key: string, x: number, y: number, r: number, props: React.SVGProps<SVGCircleElement>) => {
    const p = V.point(B(x, y));
    return p ? <circle key={key} cx={p.x} cy={p.y} r={r * p.s} {...props} /> : null;
  };

  return (
    <RoomViewport viewX0={0} viewW={1000} focusX={500} focusPoints={[0, 500, 1000]} background="#1a0909" onExit={onExit} exitLabel="← Salon"
      arrows={zoom ? {} : arrows}
      recenter={moves}
      overlay={
        zoom && (
          <div className="hi-zoom" onClick={() => setZoom(null)}>
            <figure className="hi-zoom-card">
              <svg viewBox="0 0 440 328" aria-label={zoom.title}>
                <GoldFrame x={6} y={4} w={428} h={318} b={24} image={zoom.src} />
                {/* toile : x 30 → 410, y 28 → 298 ; inscription minuscule dans le coin bas-gauche */}
                {zoom.secret && <SecretInscription secret={zoom.secret} x={37} y={289} />}
              </svg>
              <figcaption className="hi-plaque">
                <strong>{zoom.title}</strong>
                <span>Huile sur toile</span>
              </figcaption>
            </figure>
            <button className="hi-zoom-close" aria-label="Fermer">
              ✕
            </button>
          </div>
        )
      }
    >
      <g onClick={onTap} style={{ cursor: "pointer" }}>
        <defs>
          <pattern id="co-paper" width="40" height="40" patternUnits="userSpaceOnUse">
            <rect width="40" height="40" fill="#5b1f1f" />
            <rect x="0" width="6" height="40" fill="#652424" />
            <circle cx="20" cy="20" r="3" fill="#7a3030" opacity="0.6" />
          </pattern>
          <linearGradient id="co-ceil" gradientUnits="userSpaceOnUse" x1="0" y1="-114" x2="0" y2="318">
            <stop offset="0" stopColor="#1a0909" />
            <stop offset="1" stopColor="#2e1210" />
          </linearGradient>
          <linearGradient id="co-floor" gradientUnits="userSpaceOnUse" x1="0" y1="923" x2="0" y2="449">
            <stop offset="0" stopColor="#6b4020" />
            <stop offset="1" stopColor="#3a2010" />
          </linearGradient>
          <radialGradient id="co-depth" cx="0.5" cy="0.475" r="0.5">
            {/* assombrissement doux (sans cassure dans la courbe : sinon un anneau, comme un halo, se voit) */}
            <stop offset="0" stopColor="#000" stopOpacity="0.55" />
            <stop offset="0.1" stopColor="#000" stopOpacity="0.5" />
            <stop offset="0.2" stopColor="#000" stopOpacity="0.4" />
            <stop offset="0.3" stopColor="#000" stopOpacity="0.3" />
            <stop offset="0.4" stopColor="#000" stopOpacity="0.21" />
            <stop offset="0.5" stopColor="#000" stopOpacity="0.14" />
            <stop offset="0.6" stopColor="#000" stopOpacity="0.085" />
            <stop offset="0.7" stopColor="#000" stopOpacity="0.045" />
            <stop offset="0.8" stopColor="#000" stopOpacity="0.02" />
            <stop offset="0.9" stopColor="#000" stopOpacity="0.006" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="co-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd98a" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
          </radialGradient>
          {/* or des cadres, comme GoldFrame (salon) */}
          <linearGradient id="co-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f7d98a" />
            <stop offset="0.35" stopColor="#c9952f" />
            <stop offset="0.6" stopColor="#ffe9a8" />
            <stop offset="1" stopColor="#9a6c1c" />
          </linearGradient>
          <radialGradient id="co-moon" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#f4efd8" stopOpacity="0.35" />
            <stop offset="1" stopColor="#f4efd8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="co-night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0e1830" />
            <stop offset="1" stopColor="#2a3a62" />
          </linearGradient>
          {glass && (
            <clipPath id="co-glass">
              <polygon points={glass} />
            </clipPath>
          )}
        </defs>
        {/* fond touchable partout */}
        <rect x="-3000" y="-400" width="7000" height="1600" fill="transparent" />

        {/* plafond, sol, murs */}
        {shape("ceil", flat(CEIL, -SIDE, SIDE, 0, FAR), { fill: "url(#co-ceil)" })}
        {shape("floor", flat(FLOOR, -SIDE, SIDE, 0, FAR), { fill: "url(#co-floor)" })}
        {[-1, 1].map((s) => (
          <g key={s}>
            {shape("paper", wall(s * SIDE, 0, FAR, CEIL, RAIL), { fill: "url(#co-paper)" })}
            {shape("wood", wall(s * SIDE, 0, FAR, RAIL, FLOOR), { fill: "#3d1515" })}
            {shape("rail", wall(s * SIDE, 0, FAR, RAIL - 10, RAIL), { fill: "#6b3a1f" })}
            {shape("plinth", wall(s * SIDE, 0, FAR, FLOOR - 26, FLOOR), { fill: "#4a2a16" })}
            {/* le mur qui tourne le dos à la lumière est un peu plus sombre */}
            {shape("shade", wall(s * SIDE, 0, FAR, CEIL, FLOOR), { fill: "#000", opacity: s < 0 ? 0.12 : 0.22 })}
          </g>
        ))}

        {/* lames du parquet qui filent vers le fond */}
        {Array.from({ length: 19 }, (_, k) => -SIDE + (k * 2 * SIDE) / 18).map((X) => {
          const l = V.seg([X, FLOOR, 0], [X, FLOOR, FAR]);
          return l && <line key={X} {...l} stroke="#2a1608" strokeWidth="1.2" opacity="0.6" />;
        })}
        {/* tapis de couloir : rouge, bordure dorée */}
        {shape("runner", flat(FLOOR, -162, 162, 0, FAR - 0.4), { fill: "#7a1a1a" })}
        {shape("runL", flat(FLOOR, -162, -142, 0, FAR - 0.4), { fill: "#c99532", opacity: 0.85 })}
        {shape("runR", flat(FLOOR, 142, 162, 0, FAR - 0.4), { fill: "#c99532", opacity: 0.85 })}
        {[1.6, 2.4, 3.4, 4.6].map((d) => shape(`band${d}`, flat(FLOOR, -122, 122, d, d + 0.06 * d), { fill: "#9a2626", opacity: 0.7 }))}

        {/* portes fermées : même modèle que les portes du salon (WallDoor), projeté sur le mur */}
        {/* data-door : le toucher dessus, arrêté à sa hauteur, fait se tourner vers elle (voir onTap) */}
        {DOORS.map(([s, d1, d2], i) => (
          <g key={`${s}-${d1}`} data-door={i}>
            <CorridorDoor
              V={V}
              plate={DOOR_PLATES[i]}
              indicator={DOOR_LOCKS[i]}
              onOpen={i === BATH_DOOR && AT_DOOR(shown.pos) && shown.pos / 2 - 1 === i && facing === 2 ? onBathroom : undefined}
              voice={voice.door === i && voiceT != null ? { ...voice, t: voiceT } : null}
              place={(u) => [s * SIDE, d1 + ((s > 0 ? u : DW - u) / DW) * (d2 - d1)]}
            />
          </g>
        ))}

        {/* mur de l'entrée (vu en revenant) : la porte par laquelle on est arrivé du salon, au milieu */}
        {shape("inPaper", front(0, -SIDE, CEIL, SIDE, FLOOR), { fill: "url(#co-paper)" })}
        {shape("inWood", front(0, -SIDE, RAIL, SIDE, FLOOR), { fill: "#3d1515" })}
        {shape("inRail", front(0, -SIDE, RAIL - 10, SIDE, RAIL), { fill: "#6b3a1f" })}
        {shape("inPlinth", front(0, -SIDE, FLOOR - 26, SIDE, FLOOR), { fill: "#4a2a16" })}
        {shape("inShade", front(0, -SIDE, CEIL, SIDE, FLOOR), { fill: "#000", opacity: 0.18 })}
        {/* vue du couloir, c'est l'envers de la porte du salon : la poignée est donc à gauche. Arrivé
            devant (à l'entrée, tourné vers elle), la toucher ramène au salon. */}
        <CorridorDoor
          V={V}
          place={(u) => [-IN_DOOR_W / 2 + (u / DW) * IN_DOOR_W, 0]}
          onOpen={shown.pos === 0 && ((shown.look % 8) + 8) % 8 === 4 ? leave : undefined}
        />

        {/* tableaux dorés entre les portes */}
        {FRAMES.map(([s, dc]) => {
          const X = s * SIDE;
          const art = PAINTINGS[`${s}:${dc}`];
          const zoomable = art && facesWall(s);
          return (
            <g
              key={`f${s}-${dc}`}
              style={zoomable ? { cursor: "zoom-in" } : undefined}
              onClick={
                zoomable
                  ? (e) => {
                      e.stopPropagation();
                      if (!busy.current) setZoom(art);
                    }
                  : undefined
              }
            >
              <CorridorFrame V={V} X={X} side={s} dc={dc} />
              {art ? (
                <PaintingImage
                  id={`co-pt${s}-${dc}`}
                  src={art.src}
                  cam={cam}
                  yaw={yaw}
                  F={F}
                  vpy={vpy}
                  X={X}
                  side={s}
                  d1={dc - CANVAS.w / 2 / U}
                  d2={dc + CANVAS.w / 2 / U}
                  y1={CANVAS.top}
                  y2={CANVAS.top + CANVAS.h}
                />
              ) : (
                shape("land", wall(X, dc - CANVAS.w / 2 / U, dc + CANVAS.w / 2 / U, -130, CANVAS.top + CANVAS.h), {
                  fill: s < 0 ? "#c6d0e4" : "#2e5a3a",
                  opacity: 0.8,
                })
              )}
            </g>
          );
        })}

        {/* mur du fond : boiserie, cimaise et plinthe comme les autres murs, haute fenêtre sur la nuit enneigée */}
        {shape("farPaper", back(-SIDE, CEIL, SIDE, FLOOR), { fill: "url(#co-paper)" })}
        {shape("farWood", back(-SIDE, RAIL, SIDE, FLOOR), { fill: "#3d1515" })}
        {shape("farRail", back(-SIDE, RAIL - 10, SIDE, RAIL), { fill: "#6b3a1f" })}
        {shape("farPlinth", back(-SIDE, FLOOR - 26, SIDE, FLOOR), { fill: "#4a2a16" })}
        {shape("farShade", back(-SIDE, CEIL, SIDE, FLOOR), { fill: "#000", opacity: 0.25 })}
        {winC && (
          <g>
            {/* lueur bleutée de la nuit sur le mur */}
            {curtains < 1 && <ellipse cx={winC.x} cy={winC.y - 40 * winC.s} rx={300 * winC.s} ry={340 * winC.s} fill="#9ab0e0" opacity={0.07 * (1 - curtains)} />}
            {/* chambranle et ébrasement */}
            {shape("winCase", back(-182, -312, 182, 212), { fill: "#3e200d" })}
            {shape("winMould", back(-172, -302, 172, 204), { fill: "#5a3014" })}
            {/* ciel de nuit, lune, étoiles */}
            {shape("winSky", back(-160, -290, 160, 192), { fill: "url(#co-night)" })}
            {dot("moonGlow", 95, -205, 75, { fill: "url(#co-moon)" })}
            {dot("moon", 95, -205, 24, { fill: "#f4efd8" })}
            {dot("moonC1", 88, -212, 5, { fill: "#c9c2a6", opacity: 0.5 })}
            {dot("moonC2", 102, -196, 3.5, { fill: "#c9c2a6", opacity: 0.5 })}
            {/* étoiles qui scintillent */}
            {[
              [-130, -260], [-90, -220], [-140, -150], [-40, -250], [-60, -170], [30, -270], [140, -270], [40, -150], [130, -120], [-110, -60], [70, -70], [-20, -100],
            ].map(([x, y], i) =>
              dot(`star${i}`, x, y, i % 3 ? 1.6 : 2.4, { fill: "#fff", opacity: (i % 3 ? 0.7 : 0.95) * (0.55 + 0.45 * Math.sin(time * (1.3 + (i % 4) * 0.7) + i * 2.1)) }),
            )}
            {/* nuages qui passent lentement devant la lune (coupés au bord du carreau) */}
            {glass && (
              <g clipPath="url(#co-glass)">
                {CLOUDS.map(({ y, speed, off, parts }, i) => {
                  const cx = -260 + ((((time * speed + off) % 560) + 560) % 560);
                  return parts.map(([dx, dy, r], j) => dot(`cloud${i}-${j}`, cx + dx, y + dy, r, { fill: "#4a5a82", opacity: 0.35 }));
                })}
              </g>
            )}
            {/* collines enneigées, sapins, flocons */}
            {shape("winHills", [B(-160, 108), B(-110, 92), B(-40, 112), B(30, 96), B(100, 114), B(160, 100), B(160, 192), B(-160, 192)], { fill: "#aebcd6" })}
            {[
              [-112, 132, 74],
              [-72, 140, 52],
              [118, 146, 60],
            ].map(([x, y, h]) => (
              <g key={`tree${x}`}>
                {shape("t1", [B(x, y - h), B(x + h * 0.28, y - h * 0.45), B(x - h * 0.28, y - h * 0.45)], { fill: "#13233a" })}
                {shape("t2", [B(x, y - h * 0.7), B(x + h * 0.38, y), B(x - h * 0.38, y)], { fill: "#13233a" })}
                {shape("t3", [B(x, y - h), B(x + h * 0.1, y - h * 0.82), B(x - h * 0.1, y - h * 0.82)], { fill: "#e8eef8" })}
              </g>
            ))}
            {shape("winDrift", [B(-160, 150), B(-90, 140), B(-10, 152), B(70, 138), B(160, 150), B(160, 192), B(-160, 192)], { fill: "#e3eaf6" })}
            {/* neige qui tombe en se balançant */}
            {glass && (
              <g clipPath="url(#co-glass)">
                {FLAKES.map(({ x, speed, sway, phase, r }, i) => {
                  const y = -296 + ((time * speed + phase) % 492);
                  return dot(`flake${i}`, x + Math.sin(time * 0.9 + phase) * sway, y, r, { fill: "#fff", opacity: 0.85 });
                })}
              </g>
            )}
            {/* reflet sur le verre */}
            {shape("winGlare", [B(-150, -290), B(-100, -290), B(-160, -170), B(-160, -230)], { fill: "#fff", opacity: 0.06 })}
            {shape("winGlare2", [B(20, -290), B(40, -290), B(-40, -150), B(-60, -150)], { fill: "#fff", opacity: 0.04 })}
            {/* croisillons : montant central, petits bois */}
            {shape("winStile", back(-6, -290, 6, 192), { fill: "#3e200d" })}
            {[-135, 30].map((y) => shape(`winBar${y}`, back(-160, y - 3, 160, y + 3), { fill: "#3e200d" }))}
            {[-82, 82].map((x) => shape(`winBarV${x}`, back(x - 3, -290, x + 3, 192), { fill: "#3e200d" }))}
            {/* neige tassée dans le coin bas des carreaux */}
            {[-160, -79, 6, 85].map((x) =>
              shape(`winSnow${x}`, [B(x, 192), B(x + 34, 192), B(x + 18, 184), B(x, 178)], { fill: "#f2f6fc", opacity: 0.9 }),
            )}
            {/* appui de fenêtre et son ombre */}
            {shape("sillShadow", back(-196, 216, 196, 230), { fill: "#000", opacity: 0.3 })}
            {shape("sill", back(-202, 198, 202, 216), { fill: "#6b3a1f" })}
            {shape("sillHi", back(-202, 198, 202, 202), { fill: "#8a5228" })}
            {/* rideaux de velours, retenus par une embrasse dorée */}
            {shape("rod", back(-272, -340, 272, -332), { fill: "#c99532" })}
            {[-276, 276].map((x) => dot(`finial${x}`, x, -336, 9, { fill: "#e0b04a" }))}
            {/* au bout du couloir, toucher un rideau les ferme (ils glissent jusqu'au milieu, embrasses défaites) ou les rouvre */}
            <g
              onClick={
                atEnd
                  ? (e) => {
                      e.stopPropagation();
                      toggleCurtains();
                    }
                  : undefined
              }
              style={atEnd ? { cursor: "pointer" } : undefined}
            >
              {[-1, 1].map((k) => {
                const c = curtains;
                const mix = (a: number, b: number) => a + (b - a) * c;
                const xt = mix(160, -4); // bord intérieur : en haut, retenu, au bas
                const xm = mix(150, -4);
                const xr = mix(178, -4);
                const xb = mix(160, -4);
                return (
                  <g key={`curtain${k}`}>
                    {shape("drape", [B(k * 266, -332), B(k * xt, -332), B(k * xm, -180), B(k * xr, 10), B(k * xb, 270), B(k * 270, 270)], { fill: "#5e1010" })}
                    {[0.25, 0.5, 0.75].map((f) => {
                      const l = V.seg(B(k * (xt + (266 - xt) * f), -332), B(k * mix(172 + 92 * f, -4 + 274 * f), 270));
                      return l && <line key={f} {...l} stroke="#3a0808" strokeWidth={5 * winC.s} />;
                    })}
                    {shape("drapeHi", [B(k * (xt + 16), -332), B(k * (xt + 6), -332), B(k * (xm + 8), -180), B(k * (xm + 20), -180)], { fill: "#8a2020", opacity: 0.6 })}
                    {c < 0.2 && shape("tie", [B(k * 270, 0), B(k * 174, 4), B(k * 176, 20), B(k * 270, 18)], { fill: "#c99532", opacity: 1 - c * 5 })}
                    {c > 0 && shape("tieLoose", [B(k * 270, 0), B(k * 256, 2), B(k * 258, 60), B(k * 270, 58)], { fill: "#c99532", opacity: Math.min(1, c * 5) })}
                    {dot("tieKnob", k * mix(182, 262), 12, 8, { fill: "#e0b04a" })}
                  </g>
                );
              })}
            </g>
          </g>
        )}

        {/* meuble d'angle (encoignure à façade arrondie) dans le coin gauche du fond, bougie allumée dessus */}
        <CornerCabinet
          V={V}
          open={cabinet}
          lit={candle.lit}
          loupeHere={!loupeTaken}
          onLoupe={
            atEnd && cabinet > 0.9
              ? () => {
                  if (busy.current) return;
                  playEffect("cle");
                  takeMagnifier();
                }
              : undefined
          }
          onTap={atEnd ? toggleCabinet : undefined}
          onCandle={
            atEnd
              ? () => {
                  if (!busy.current) setCandle((c) => ({ lit: !c.lit, outAt: c.lit ? time : c.outAt }));
                }
              : undefined
          }
        />

        {/* le fond du couloir est plus sombre (s'efface quand on tourne la tête) */}
        {t < 1 && <rect x="0" y="0" width="1000" height="800" fill="url(#co-depth)" opacity={1 - t} pointerEvents="none" />}

        {/* flamme de la bougie et sa lueur, au-dessus de l'assombrissement du fond ; une fois soufflée, filet de fumée */}
        {(() => {
          const C = V.point(CANDLE);
          if (!C) return null;
          const fy = C.y - 98 * C.s;
          if (!candle.lit) {
            const since = time - candle.outAt;
            if (since > 5) return null;
            return (
              <g pointerEvents="none">
                {Array.from({ length: 10 }, (_, i) => {
                  const age = since - i * 0.18;
                  if (age < 0 || age > 2.6) return null;
                  const fade = (1 - age / 2.6) * Math.max(0, 1 - since / 5);
                  return (
                    <circle
                      key={i}
                      cx={C.x + Math.sin(age * 2.6 + i) * (3 + age * 6) * C.s}
                      cy={fy - age * 55 * C.s}
                      r={(2 + age * 6) * C.s}
                      fill="#cfc8bc"
                      opacity={0.3 * fade}
                    />
                  );
                })}
                <circle cx={C.x} cy={fy + 1 * C.s} r={1.6 * C.s} fill="#ff7a2a" opacity={Math.max(0, 1 - since / 1.5)} />
              </g>
            );
          }
          const w = 1 + 0.08 * Math.sin(time * 9) + 0.05 * Math.sin(time * 23);
          return (
            <g pointerEvents="none">
              <ellipse cx={C.x} cy={fy} rx={150 * C.s} ry={130 * C.s} fill="url(#co-glow)" opacity={0.8} />
              <path
                d={`M${C.x} ${fy - 22 * C.s * w} Q${C.x + 7 * C.s} ${fy - 4 * C.s} ${C.x} ${fy + 2 * C.s} Q${C.x - 7 * C.s} ${fy - 4 * C.s} ${C.x} ${fy - 22 * C.s * w}Z`}
                fill="#ffd27a"
              />
              <ellipse cx={C.x} cy={fy - 5 * C.s} rx={2.5 * C.s} ry={6 * C.s} fill="#fff6dc" />
            </g>
          );
        })()}

        {/* suspensions allumées le long du plafond */}
        {LAMPS.map((ld) => {
          const L = V.point([0, CEIL + 110, ld]);
          const top = V.point([0, CEIL, ld]);
          if (!L || !top || L.z < 0.3) return null;
          const r = 34 * L.s;
          return (
            <g key={ld}>
              <ellipse cx={L.x} cy={L.y + r * 2} rx={260 * L.s} ry={200 * L.s} fill="url(#co-glow)" />
              <line x1={top.x} y1={top.y} x2={L.x} y2={L.y - r * 0.6} stroke="#2a1608" strokeWidth={Math.max(0.6, 3 * L.s)} />
              <path d={`M${L.x - r * 1.4} ${L.y + r * 0.6} Q${L.x} ${L.y - r * 1.2} ${L.x + r * 1.4} ${L.y + r * 0.6}Z`} fill="#c99532" />
              <ellipse cx={L.x} cy={L.y + r * 0.6} rx={r * 1.4} ry={r * 0.35} fill="#ffe7b0" />
            </g>
          );
        })}
        {/* flaque de lumière sur le tapis, sous chaque suspension */}
        {LAMPS.map((ld) =>
          shape(
            `pool${ld}`,
            Array.from({ length: 20 }, (_, k): Pt3 => {
              const a = (k / 20) * Math.PI * 2;
              return [240 * Math.cos(a), FLOOR, ld + 0.3 + 0.3 * Math.sin(a)];
            }),
            { fill: "#ffd98a", opacity: 0.12 },
          ),
        )}
      </g>
    </RoomViewport>
  );
}

// Porte du salon (WallDoor : repère de base, largeur 170, haut du cadre à y = 250, sol à 600) posée sur
// un mur du couloir : chaque rectangle du dessin devient un quadrilatère 3D sur le mur. u (0 → 170, gauche
// → droite de la porte vue de face) court le long du mur entre d1 et d2 ; v (250 → 600) va du haut au bas.
// La poignée est du côté du fond du couloir, comme celle du salon est à droite.
export const DW = 170;
const DTOP = 250;
const DSCALE = (FLOOR - DOOR_TOP) / (600 - DTOP); // unités Y par unité du dessin de la porte
// porte de l'entrée (mur d = 0) : même largeur que celles du mur de droite (0,6 en profondeur = 300 en X)
export const IN_DOOR_W = 0.6 * U;
// `place(u)` = [X, d] du point du mur où tombe l'abscisse u de la porte.
export function CorridorDoor({
  V,
  place,
  onOpen,
  plate,
  indicator,
  voice = null,
}: {
  V: Viewer;
  place: (u: number) => [number, number];
  onOpen?: () => void;
  plate?: string;
  indicator?: LockIndicator;
  // réplique de derrière la porte, depuis t ms ; rattle : on a essayé d'ouvrir, la poignée se secoue
  voice?: { t: number; text: string; rattle: boolean } | null;
}) {
  const P = (u: number, v: number): Pt3 => {
    const [X, d] = place(u);
    return [X, DOOR_TOP + (v - DTOP) * DSCALE, d];
  };
  const rect = (u0: number, v0: number, u1: number, v1: number) => V.poly([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]);
  // échelle locale (épaisseur des traits) : pixels par unité du dessin de la porte
  const k = (u: number, v: number) => (V.point(P(u, v))?.s ?? 0) * DSCALE;
  const f = 14; // chambranle
  const leaf = { x: f, y: DTOP + f, w: DW - 2 * f, h: 600 - DTOP - f };
  const pw = (leaf.w - 3 * 12) / 2;
  const rows = [
    { y: leaf.y + 16, h: 110 },
    { y: leaf.y + 142, h: 160 },
  ];
  const hx = DW - HANDLE.fromRight;
  const hy = HANDLE.y;
  const R = (key: string, pts: string | null, props: React.SVGProps<SVGPolygonElement>) =>
    pts ? <polygon key={key} points={pts} {...props} /> : null;
  const line = (pts: Pt3[]) => {
    const ps = pts.map((p) => V.point(p));
    return ps.every(Boolean) ? ps.map((p, i) => `${i ? "L" : "M"}${p!.x} ${p!.y}`).join(" ") : null;
  };
  // ouverture (onOpen) : déclic, poignée abaissée, puis on passe la porte
  const [openAngle, open] = useDoorOpening();
  const handle = doorHandleParts(hx, hy, { indicator, angle: voice?.rattle ? leverRattleAngle(voice.t) : openAngle });
  const shape = (key: string, s: HandleShape) =>
    R(key, V.poly(s.pts.map(([u, v]) => P(u, v))), {
      fill: s.fill,
      opacity: s.opacity,
      stroke: s.stroke,
      strokeWidth: s.strokeWidth && s.strokeWidth * k(hx, hy),
    });
  const leverHi = line(handle.leverHi.pts.map(([u, v]) => P(u, v)));
  return (
    <g
      onClick={
        onOpen &&
        ((e) => {
          e.stopPropagation();
          open(onOpen);
        })
      }
    >
      {/* ombre sur le mur + chambranle mouluré */}
      {R("shadow", rect(-4, DTOP - 4, DW + 4, 606), { fill: "rgba(0,0,0,0.25)" })}
      {R("frame", rect(0, DTOP, DW, 602), { fill: "#5a3014" })}
      {R("mould", rect(3, DTOP + 3, DW - 3, 600), { fill: "none", stroke: "#8a5228", strokeWidth: 1.5 * k(DW / 2, 425) })}
      {/* battant et ses quatre panneaux */}
      {R("leaf", rect(leaf.x, leaf.y, leaf.x + leaf.w, leaf.y + leaf.h), { fill: "#6b3a18" })}
      {rows.map((r) =>
        [0, 1].map((c) => {
          const px = leaf.x + 12 + c * (pw + 12);
          const sw = 2 * k(px + pw / 2, r.y + r.h / 2);
          const dark = line([P(px, r.y + r.h), P(px, r.y), P(px + pw, r.y)]);
          const lit = line([P(px + pw, r.y), P(px + pw, r.y + r.h), P(px, r.y + r.h)]);
          return (
            <g key={`${r.y}-${c}`}>
              {R("p", rect(px, r.y, px + pw, r.y + r.h), { fill: "#5e3215" })}
              {R("pi", rect(px + 5, r.y + 5, px + pw - 5, r.y + r.h - 5), { fill: "#74401c" })}
              {dark && <path d={dark} stroke="rgba(0,0,0,0.35)" strokeWidth={sw} fill="none" />}
              {lit && <path d={lit} stroke="rgba(255,220,170,0.18)" strokeWidth={sw * 0.75} fill="none" />}
            </g>
          );
        }),
      )}
      {/* seuil */}
      {R("sill", rect(-6, 598, DW + 6, 604), { fill: "#4a2410" })}
      {/* poignée en laiton (doorHandle.tsx, la même qu'au salon) : plaque + bec-de-cane */}
      {handle.plate.map((s, i) => shape(`hp${i}`, s))}
      {handle.lever.map((s, i) => shape(`hl${i}`, s))}
      {leverHi && (
        <path
          d={leverHi}
          stroke={handle.leverHi.stroke}
          strokeWidth={handle.leverHi.width * k(hx, hy)}
          opacity={handle.leverHi.opacity}
          fill="none"
        />
      )}
      {plate && <ProjectedPlate V={V} P={P} label={plate} />}
      {/* verrou des W.C. : cible de la clé en laiton glissée depuis la poche (Pocket.tsx) */}
      {indicator === "occupe" && R("lockHit", rect(hx - 2 * LOCK.r, hy + LOCK.dy - 2 * LOCK.r, hx + 2 * LOCK.r, hy + LOCK.dy + 2 * LOCK.r), { fill: "transparent", className: "co-wc-lock" })}
      {voice && <DoorLine V={V} at={P(DW / 2, 360)} size={13 * k(DW / 2, 360)} t={voice.t / VOICE_MS} text={voice.text} />}
    </g>
  );
}

// réponse de derrière la porte (« Occupé ! »…) : apparaît sur le battant puis s'efface en montant un peu
function DoorLine({ V, at, size, t, text }: { V: Viewer; at: Pt3; size: number; t: number; text: string }) {
  const p = V.point(at);
  if (!p || p.z < 0.25) return null;
  const o = Math.min(1, t * 8, (1 - t) * 3);
  return (
    <text
      x={p.x}
      y={p.y - t * size}
      textAnchor="middle"
      fontSize={size}
      fontFamily="Georgia, serif"
      fontStyle="italic"
      fontWeight={700}
      fill="#fff3c2"
      stroke="#2a160a"
      strokeWidth={size * 0.18}
      paintOrder="stroke"
      opacity={o}
      pointerEvents="none"
    >
      {text.split("\n").map((l, i) => (
        <tspan key={i} x={p.x} dy={i ? size * 1.15 : 0}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

// plaque en laiton (brassPlate.tsx) projetée sur le battant : rectangles et vis en quadrilatères, texte
// posé par une transformation affine (la plaque est petite : l'écart avec la vraie perspective est invisible)
function ProjectedPlate({ V, P, label }: { V: Viewer; P: (u: number, v: number) => Pt3; label: string }) {
  const cx = DW / 2;
  const { hw, rects, screws } = brassPlateParts(cx, label);
  const quad = (x0: number, y0: number, x1: number, y1: number) => V.poly([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)]);
  const a = V.point(P(cx - hw, PLATE.y));
  const bx = V.point(P(cx + hw, PLATE.y));
  const by = V.point(P(cx - hw, PLATE.y + PLATE.h));
  if (!a || !bx || !by || a.z < 0.25) return null;
  const x0 = cx - hw;
  const y0 = PLATE.y;
  const m = [(bx.x - a.x) / (2 * hw), (bx.y - a.y) / (2 * hw), (by.x - a.x) / PLATE.h, (by.y - a.y) / PLATE.h];
  let e = a.x - m[0] * x0 - m[2] * y0;
  let f = a.y - m[1] * x0 - m[3] * y0;
  // sur le mur de droite, u court vers le fond = vers la gauche de l'écran : la porte est dessinée en
  // miroir (sans conséquence, elle est symétrique, sauf la poignée voulue côté fond). Le texte, lui, doit
  // se lire : on le retourne autour du milieu de la plaque.
  if (m[0] * m[3] - m[1] * m[2] < 0) {
    e += 2 * cx * m[0];
    f += 2 * cx * m[1];
    m[0] = -m[0];
    m[1] = -m[1];
  }
  return (
    <g pointerEvents="none">
      {rects.map((r, i) => {
        const pts = quad(r.x + (r.dx ?? 0), r.y + (r.dy ?? 0), r.x + (r.dx ?? 0) + r.w, r.y + (r.dy ?? 0) + r.h);
        return pts && <polygon key={i} points={pts} fill={r.fill} opacity={r.opacity} />;
      })}
      {screws.map((s, i) => {
        const pts = quad(s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r);
        return pts && <polygon key={`s${i}`} points={pts} fill={s.fill} />;
      })}
      <text
        transform={`matrix(${m.join(" ")} ${e} ${f})`}
        x={cx}
        y={PLATE.textY}
        textAnchor="middle"
        fontSize={PLATE.fontSize}
        {...PLATE_FONT}
      >
        {label}
      </text>
    </g>
  );
}

// Toile peinte (image) posée sur un mur du couloir, en perspective. Une image ne se déforme qu'en
// parallélogramme (transformation affine) : on la découpe en fines bandes verticales, chacune placée sur
// son morceau de mur (exact face au mur, très proche en biais). Mémoïsé : ne se redessine que quand la
// caméra bouge (pas à chaque image de l'animation de la fenêtre).
// u (0 → 1) va de gauche à droite de l'image vue de face : sur le mur de droite, la gauche est vers le
// fond (d2) ; sur celui de gauche, vers l'entrée (d1).
const STRIPS = 16;
const PaintingImage = memo(function PaintingImage({
  id,
  src,
  cam,
  yaw,
  F,
  vpy,
  X,
  side,
  d1,
  d2,
  y1,
  y2,
}: {
  id: string;
  src: string;
  cam: number;
  yaw: number;
  F: number;
  vpy: number;
  X: number;
  side: -1 | 1;
  d1: number;
  d2: number;
  y1: number;
  y2: number;
}) {
  const V = makeViewer(cam, yaw, F, vpy);
  const dOf = (u: number) => (side > 0 ? d2 - u * (d2 - d1) : d1 + u * (d2 - d1));
  const at = (u: number, y: number) => V.point([X, y, dOf(u)]);
  const shade = V.poly([
    [X, y1, d1],
    [X, y1, d2],
    [X, y2, d2],
    [X, y2, d1],
  ]);
  return (
    <g pointerEvents="none">
      {Array.from({ length: STRIPS }, (_, i) => {
        const ua = i / STRIPS;
        const ub = (i + 1) / STRIPS;
        // la bande déborde un peu sur la suivante (dessinée par-dessus) pour ne pas laisser de fente
        const uc = i < STRIPS - 1 ? ub + 0.35 / STRIPS : ub;
        const A = at(ua, y1);
        const B = at(ub, y1);
        const C = at(ua, y2);
        const Bc = at(uc, y1);
        const Dc = at(uc, y2);
        if (!A || !B || !C || !Bc || !Dc) return null;
        const a = (B.x - A.x) / (ub - ua);
        const b = (B.y - A.y) / (ub - ua);
        const c = C.x - A.x;
        const d = C.y - A.y;
        const e = A.x - a * ua;
        const f = A.y - b * ua;
        return (
          <g key={i}>
            <clipPath id={`${id}-${i}`}>
              <polygon points={`${A.x},${A.y} ${Bc.x},${Bc.y} ${Dc.x},${Dc.y} ${C.x},${C.y}`} />
            </clipPath>
            <g clipPath={`url(#${id}-${i})`}>
              <image href={src} x="0" y="0" width="1" height="1" preserveAspectRatio="none" transform={`matrix(${a} ${b} ${c} ${d} ${e} ${f})`} />
            </g>
          </g>
        );
      })}
      {/* la toile est un peu moins éclairée que dans le gros plan, comme le reste du couloir */}
      {shade && <polygon points={shade} fill="#000" opacity="0.12" />}
    </g>
  );
});

// Cadre doré du couloir : le même modèle que GoldFrame (salon) — or dégradé, double biseau clair/sombre,
// quatre petits ronds d'angle à tête carrée, filet sombre autour de la toile, ombre portée — posé sur le
// mur en perspective. Repère du cadre : u (0 → FRAME_W, gauche → droite vu de face), v (0 → FRAME_H).
// Toile : 240 × 170 (ratio 1,41 des images), bordure FB proportionnée comme au salon (24 pour 380).
const CANVAS = { w: 240, h: 170, top: -235 };
const FB = 15;
const FRAME_W = CANVAS.w + 2 * FB;
const FRAME_H = CANVAS.h + 2 * FB;
function CorridorFrame({ V, X, side, dc }: { V: Viewer; X: number; side: -1 | 1; dc: number }) {
  const P = (u: number, v: number): Pt3 => [X, CANVAS.top - FB + v, dc + (side > 0 ? FRAME_W / 2 - u : u - FRAME_W / 2) / U];
  const rect = (u0: number, v0: number, u1: number, v1: number) => V.poly([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]);
  const k = V.point(P(FRAME_W / 2, FRAME_H / 2))?.s ?? 0; // pixels par unité, au milieu du cadre
  const proj = (pts: Pt[]) => V.poly(pts.map(([u, v]) => P(u, v)));
  const b = FB;
  const c = b * 0.55;
  const parts: [string, string | null, React.SVGProps<SVGPolygonElement>][] = [
    ["shadow", rect(b * 0.35, b * 0.5, FRAME_W + b * 0.35, FRAME_H + b * 0.5), { fill: "rgba(0,0,0,0.35)" }],
    ["gold", rect(0, 0, FRAME_W, FRAME_H), { fill: "url(#co-gold)" }],
    ["bevelHi", rect(b * 0.18, b * 0.18, FRAME_W - b * 0.18, FRAME_H - b * 0.18), { fill: "none", stroke: "#fff3c8", strokeWidth: b * 0.08 * k, opacity: 0.7 }],
    ["bevelLo", rect(b * 0.55, b * 0.55, FRAME_W - b * 0.55, FRAME_H - b * 0.55), { fill: "none", stroke: "#7a5210", strokeWidth: b * 0.1 * k, opacity: 0.6 }],
    ["fillet", rect(b - 2, b - 2, FRAME_W - b + 2, FRAME_H - b + 2), { fill: "#2a1a08" }],
  ];
  const corners = [
    [b / 2, b / 2],
    [FRAME_W - b / 2, b / 2],
    [b / 2, FRAME_H - b / 2],
    [FRAME_W - b / 2, FRAME_H - b / 2],
  ];
  return (
    <g>
      {parts.map(([key, pts, props]) => pts && <polygon key={key} points={pts} {...props} />)}
      {corners.map(([u, v], i) => {
        // petit rond à tête carrée (screw.tsx), le même que sur les cadres du salon
        const s = screwParts(u, v, c * 0.4);
        const head = proj(s.head);
        const sq = proj(s.slot);
        return (
          <g key={i}>
            {head && <polygon points={head} fill={SCREW_COLORS.head} stroke={SCREW_COLORS.rim} strokeWidth={s.rim * k} />}
            {sq && <polygon points={sq} fill={SCREW_COLORS.slot} />}
          </g>
        );
      })}
    </g>
  );
}

// Valeur animée entre 0 et 1 qu'on bascule (ouvrir / fermer) : renvoie [valeur, basculer], et basculer()
// renvoie le nouvel état ; `ease(ouvre, p)` donne l'avancement pour p de 0 à 1 (repart d'où l'on en est).
function useToggleTween(ms: number, ease: (on: boolean, p: number) => number) {
  const [k, setK] = useState(0);
  const r = useRef({ k: 0, raf: 0, on: false });
  useEffect(() => () => cancelAnimationFrame(r.current.raf), []);
  const toggle = () => {
    const c = r.current;
    c.on = !c.on;
    cancelAnimationFrame(c.raf);
    const from = c.k;
    const to = c.on ? 1 : 0;
    const dur = ms * Math.abs(to - from);
    const t0 = performance.now();
    const step = (now: number) => {
      const p = dur ? Math.min(1, (now - t0) / dur) : 1;
      c.k = from + (to - from) * ease(c.on, p);
      setK(c.k);
      if (p < 1) c.raf = requestAnimationFrame(step);
    };
    c.raf = requestAnimationFrame(step);
    return c.on;
  };
  return [k, toggle] as const;
}

// Meuble d'angle (encoignure) : caisson en quart de cercle collé dans le coin gauche du fond, deux portes
// bombées qui pivotent sur leurs gonds (côté mur du fond pour l'une, côté mur de gauche pour l'autre).
// `open` va de 0 (fermé) à 1 (ouvert à 105°) ; on voit alors l'intérieur (une loupe posée sur l'étagère).
const CAB_Q = Math.PI / 4;
const CAB_DOORS = [
  { a1: 0.1, a2: CAB_Q - 0.03, hinge: 0.1, dir: 1 }, // porte côté mur du fond, gonds à droite (à l'écran)
  { a1: CAB_Q + 0.03, a2: Math.PI / 2 - 0.1, hinge: Math.PI / 2 - 0.1, dir: -1 }, // porte côté mur de gauche
];
type CabDoor = (typeof CAB_DOORS)[number];
const CAB_Y1 = 222; // haut / bas des portes
const CAB_Y2 = 396;
const CAB_OPEN = (105 * Math.PI) / 180;

function CornerCabinet({
  V,
  open,
  lit,
  loupeHere,
  onTap,
  onCandle,
  onLoupe,
}: {
  V: Viewer;
  open: number;
  lit: boolean;
  loupeHere: boolean;
  onTap?: () => void;
  onCandle?: () => void;
  onLoupe?: () => void;
}) {
  const rgb = (c: number[], f: number) => `rgb(${c.map((v) => Math.round(Math.min(255, v * f))).join(",")})`;
  const shade = (a: number) => 0.68 + 0.32 * Math.sin(2 * a) ** 0.6; // plus clair au milieu de la façade, face à nous
  const poly = (key: string, pts: Pt3[], props: React.SVGProps<SVGPolygonElement>) => {
    const p = V.poly(pts);
    return p ? <polygon key={key} points={p} {...props} /> : null;
  };
  const same = (p: Pt3) => p;
  // bande verticale de la façade arrondie (rayon r, de y1 à y2, angles a1 → a2), découpée en lamelles ombrées
  const band = (key: string, r: number, y1: number, y2: number, c: number[], a1 = 0, a2 = Math.PI / 2, n = 10, xf = same) => {
    const top = cornerArc(r, y1, a1, a2, n).map(xf);
    const bot = cornerArc(r, y2, a1, a2, n).map(xf);
    return Array.from({ length: n }, (_, k) => {
      const fill = rgb(c, shade(a1 + ((k + 0.5) / n) * (a2 - a1)));
      return poly(`${key}${k}`, [top[k], top[k + 1], bot[k + 1], bot[k]], { fill, stroke: fill, strokeWidth: 0.8 });
    });
  };
  // disque (quart de disque) horizontal posé dans le coin
  const disc = (r: number, y: number): Pt3[] => [[-SIDE, y, FAR], ...cornerArc(r, y)];
  const C = V.point(CANDLE);
  const s = C?.s ?? 0.3;

  // pivot d'une porte autour de son gond (axe vertical), dans le plan (X, d·U)
  const swing = (door: CabDoor) => {
    const [hx, , hd] = cornerArc(CT.body + 1, 0, door.hinge, door.hinge, 1)[0];
    const phi = door.dir * CAB_OPEN * open;
    const co = Math.cos(phi);
    const si = Math.sin(phi);
    return (p: Pt3): Pt3 => {
      const x = p[0] - hx;
      const z = (p[2] - hd) * U;
      return [hx + x * co - z * si, p[1], hd + (x * si + z * co) / U];
    };
  };
  // la porte nous montre-t-elle encore sa face avant ? (sens de parcours de son contour à l'écran)
  const facesUs = (door: CabDoor, xf: (p: Pt3) => Pt3) => {
    const orient = (pts: Pt3[]) => {
      const q = pts.map((p) => V.point(p));
      if (q.some((v) => !v)) return 0;
      let a = 0;
      q.forEach((v, i) => {
        const w = q[(i + 1) % q.length]!;
        a += v!.x * w.y - w.x * v!.y;
      });
      return Math.sign(a);
    };
    const quad = (f: (p: Pt3) => Pt3) => {
      const t = cornerArc(CT.body + 1, CAB_Y1, door.a1, door.a2, 1).map(f);
      const b = cornerArc(CT.body + 1, CAB_Y2, door.a1, door.a2, 1).map(f);
      return [t[0], t[1], b[1], b[0]];
    };
    return orient(quad(xf)) === orient(quad(same));
  };

  const WOOD = [96, 50, 22];
  const DOOR = [118, 63, 29];
  const PANEL = [134, 74, 35];
  const INSIDE = [70, 38, 18];
  const inBack: Pt3[] = [
    [-SIDE, CAB_Y1, FAR - 0.02],
    [-SIDE + CT.body, CAB_Y1, FAR - 0.02],
    [-SIDE + CT.body, CAB_Y2, FAR - 0.02],
    [-SIDE, CAB_Y2, FAR - 0.02],
  ];
  const inLeft: Pt3[] = [
    [-SIDE + 12, CAB_Y1, FAR],
    [-SIDE + 12, CAB_Y1, FAR - CT.body / U],
    [-SIDE + 12, CAB_Y2, FAR - CT.body / U],
    [-SIDE + 12, CAB_Y2, FAR],
  ];

  return (
    <g
      onClick={
        onTap &&
        ((e) => {
          e.stopPropagation();
          onTap();
        })
      }
      style={onTap ? { cursor: "pointer" } : undefined}
    >
      <defs>
        <radialGradient id="ct-candle">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <clipPath id="ct-hole">{open > 0 && band("hole", CT.body + 0.5, CAB_Y1, CAB_Y2, [0, 0, 0], CAB_DOORS[0].a1, CAB_DOORS[1].a2, 16)}</clipPath>
      </defs>
      {/* ombre portée sur le parquet */}
      {poly("ctShadow", disc(CT.r + 30, FLOOR), { fill: "#000", opacity: 0.35 })}
      {poly("ctShadow2", disc(CT.r + 8, FLOOR), { fill: "#000", opacity: 0.3 })}
      {/* socle en retrait, caisson, moulure de base */}
      {band("ctPlinth", CT.body - 10, 412, FLOOR, [40, 20, 9])}
      {band("ctBody", CT.body, CT.top + 20, 412, WOOD)}
      {band("ctBase", CT.body + 4, 398, 412, [120, 66, 30])}
      {band("ctBaseHi", CT.body + 4, 398, 401, [168, 100, 50])}

      {/* intérieur, visible quand les portes s'ouvrent : fond, parois, étagère, petit paquet */}
      {open > 0 && (
        <g clipPath="url(#ct-hole)">
          <rect x="-2000" y="-2000" width="5000" height="5000" fill="#170b04" />
          {poly("inBack", inBack, { fill: rgb(INSIDE, 0.55) })}
          {poly("inLeft", inLeft, { fill: rgb(INSIDE, 0.75) })}
          {poly("inFloor", disc(CT.body - 6, CAB_Y2 - 4), { fill: rgb(INSIDE, 1.1) })}
          {poly("inShelf", disc(CT.body - 8, 300), { fill: rgb(INSIDE, 1.3) })}
          {band("inShelfEdge", CT.body - 8, 300, 308, [112, 62, 30])}
          {/* lumière de la bougie qui entre par l'ouverture */}
          {lit && poly("inLight", disc(CT.body - 10, CAB_Y2 - 5), { fill: "#ffd98a", opacity: 0.08 * open })}
          {/* loupe posée à plat sur l'étagère du haut, manche tourné vers nous ; la toucher la met dans la poche */}
          {loupeHere && (() => {
            const Y = 299;
            const [cx, , cd] = cornerArc(50, Y, CAB_Q, CAB_Q, 1)[0];
            const at = (u: number, v: number, y = Y): Pt3 => [cx + u, y, cd + v / U]; // (u, v) en unités X
            const ring = (r: number, y = Y) => Array.from({ length: 24 }, (_, k) => at(r * Math.cos((k / 24) * Math.PI * 2), r * Math.sin((k / 24) * Math.PI * 2), y));
            const dir = [0.85, -0.53]; // vers l'avant-droite du meuble
            const nrm = [0.53, 0.85];
            const along = (t: number, w: number, y = Y) => at(dir[0] * t + nrm[0] * w, dir[1] * t + nrm[1] * w, y);
            return (
              <g
                onClick={
                  onLoupe &&
                  ((e) => {
                    e.stopPropagation();
                    onLoupe();
                  })
                }
              >
                {/* zone de toucher plus large que la loupe, pour le doigt */}
                {poly("lpHit", ring(46), { fill: "transparent" })}
                {poly("lpShadow", ring(30, Y + 0.5).map(([x, y, d]): Pt3 => [x + 5, y, d - 0.01]), { fill: "#000", opacity: 0.35 })}
                {poly("lpHandleSh", [along(30, -6, Y + 0.5), along(72, -7, Y + 0.5), along(72, 7, Y + 0.5), along(30, 6, Y + 0.5)].map(([x, y, d]): Pt3 => [x + 5, y, d - 0.01]), { fill: "#000", opacity: 0.3 })}
                {poly("lpHandle", [along(38, -4.5), along(70, -5.5), along(72, 0), along(70, 5.5), along(38, 4.5)], { fill: "#2a140a" })}
                {poly("lpHandleHi", [along(40, -1), along(69, -1.5), along(69, 0.5), along(40, 0.5)], { fill: "#6a3a1c" })}
                {poly("lpFerrule", [along(26, -5), along(38, -5), along(38, 5), along(26, 5)], { fill: "#c99532" })}
                {poly("lpRing", ring(28), { fill: "#b8862c" })}
                {poly("lpRingHi", ring(26.5), { fill: "#e0b04a" })}
                {poly("lpGlass", ring(23), { fill: "#9fb8c8" })}
                {poly("lpGlassIn", ring(23), { fill: "#5a3a20", opacity: 0.45 })}
                {poly("lpGlint", [at(-14, 8), at(-4, 16), at(-8, 18), at(-17, 11)], { fill: "#fff", opacity: 0.55 })}
                {poly("lpGlint2", [at(6, -12), at(12, -8), at(10, -6), at(4, -10)], { fill: "#fff", opacity: 0.3 })}
              </g>
            );
          })()}
          {/* l'intérieur reste dans la pénombre */}
          <rect x="-2000" y="-2000" width="5000" height="5000" fill="#000" opacity={0.25} pointerEvents="none" />
        </g>
      )}

      {/* jour entre les deux portes fermées (disparaît dès qu'elles s'ouvrent) */}
      {open === 0 && band("ctStile", CT.body + 0.6, CAB_Y1, CAB_Y2, [84, 44, 19], CAB_Q - 0.03, CAB_Q + 0.03, 1)}

      {/* les deux portes, à panneau mouluré et bouton en laiton ; leur revers quand elles sont grandes ouvertes */}
      {CAB_DOORS.map((d, i) => {
        const xf = swing(d);
        const showFront = facesUs(d, xf);
        const free = d.dir > 0 ? d.a2 : d.a1; // bord qui s'ouvre (opposé aux gonds)
        const e = [CT.body + 1, CT.body - 7].flatMap((r) => [cornerArc(r, CAB_Y1, free, free, 1)[0], cornerArc(r, CAB_Y2, free, free, 1)[0]]).map(xf);
        const knobA = free - d.dir * 0.07;
        const K = V.point(xf(cornerArc(CT.body + 3, 300, knobA, knobA, 1)[0]));
        const inset = 0.055;
        return (
          <g key={`door${i}`}>
            {open > 0.02 && poly(`dEdge${i}`, [e[0], e[2], e[3], e[1]], { fill: "#4a250f" })}
            {showFront ? (
              <>
                {band(`dLeaf${i}`, CT.body + 1, CAB_Y1, CAB_Y2, DOOR, d.a1, d.a2, 8, xf)}
                {band(`dGroove${i}`, CT.body + 1.2, CAB_Y1 + 18, CAB_Y2 - 18, [70, 36, 15], d.a1 + inset - 0.012, d.a2 - inset + 0.012, 6, xf)}
                {band(`dPanel${i}`, CT.body + 1.4, CAB_Y1 + 22, CAB_Y2 - 22, PANEL, d.a1 + inset, d.a2 - inset, 6, xf)}
                {band(`dPanelHi${i}`, CT.body + 1.5, CAB_Y1 + 22, CAB_Y1 + 26, [176, 108, 56], d.a1 + inset, d.a2 - inset, 6, xf)}
                {K && <circle cx={K.x} cy={K.y} r={Math.max(0.8, 6 * K.s)} fill="#d9a63c" stroke="#7a5414" strokeWidth={Math.max(0.3, 1 * K.s)} />}
                {K && <circle cx={K.x - 1.6 * K.s} cy={K.y - 1.6 * K.s} r={Math.max(0.3, 2 * K.s)} fill="#ffe7a0" />}
              </>
            ) : (
              band(`dBack${i}`, CT.body - 7, CAB_Y1, CAB_Y2, [88, 48, 22], d.a1, d.a2, 8, xf)
            )}
          </g>
        );
      })}

      {/* corniche sous le plateau, plateau avec chant mouluré, veinage et reflet de la bougie */}
      {band("ctCornice", CT.body + 5, CT.top + 14, CT.top + 20, [70, 36, 15])}
      {band("ctEdge", CT.r, CT.top, CT.top + 14, [134, 74, 35])}
      {band("ctEdgeHi", CT.r, CT.top, CT.top + 3, [190, 120, 62])}
      {poly("ctTop", disc(CT.r, CT.top), { fill: "#6a3818" })}
      {[0.9, 0.7, 0.5].map((f, i) => {
        const p = V.poly(cornerArc(CT.r * f, CT.top - 0.2));
        return p && <polyline key={`ctGrain${i}`} points={p} fill="none" stroke="#5a2e12" strokeWidth={Math.max(0.4, 1.2 * s)} opacity={0.5} />;
      })}
      {C && lit && <ellipse cx={C.x} cy={C.y} rx={130 * C.s} ry={34 * C.s} fill="url(#ct-candle)" />}
      {/* napperon en dentelle sous le bougeoir */}
      {poly(
        "ctDoily",
        Array.from({ length: 28 }, (_, k): Pt3 => {
          const a = (k / 28) * Math.PI * 2;
          const r = 46 + (k % 2 ? 0 : 5);
          return [CANDLE[0] + r * Math.cos(a), CT.top - 0.5, CANDLE[2] + (r / U) * Math.sin(a)];
        }),
        { fill: "#efe6cf", opacity: 0.9 },
      )}
      {poly(
        "ctDoilyIn",
        Array.from({ length: 20 }, (_, k): Pt3 => {
          const a = (k / 20) * Math.PI * 2;
          return [CANDLE[0] + 30 * Math.cos(a), CT.top - 0.6, CANDLE[2] + (30 / U) * Math.sin(a)];
        }),
        { fill: "none", stroke: "#c9bc9c", strokeWidth: Math.max(0.3, 1 * s), strokeDasharray: `${2 * s} ${2 * s}` },
      )}
      {C && (
        <g>
          {/* brin de houx posé à côté du bougeoir */}
          {[-1, 1].map((k) => (
            <path
              key={`holly${k}`}
              transform={`translate(${C.x + 34 * C.s} ${C.y - 3 * C.s}) rotate(${k * 22 - 8}) scale(${C.s})`}
              d="M0 0 L5 -6 L10 -3 L15 -8 L20 -4 L25 -7 L28 0 L25 7 L20 4 L15 8 L10 3 L5 6 Z"
              fill={k > 0 ? "#1f4a24" : "#2a5c2e"}
            />
          ))}
          {[-5, 0, 5].map((dx) => (
            <circle key={`berry${dx}`} cx={C.x + 34 * C.s + dx * C.s} cy={C.y - 6 * C.s - Math.abs(dx) * 0.5 * C.s} r={4 * C.s} fill="#b3121a" />
          ))}
          <circle cx={C.x + 33 * C.s} cy={C.y - 7.5 * C.s} r={1.3 * C.s} fill="#ff8a8a" />
          {/* bougeoir en laiton (pied, tige, coupelle) et bougie avec une coulure de cire */}
          <ellipse cx={C.x} cy={C.y} rx={24 * C.s} ry={7 * C.s} fill="#8a6220" />
          <ellipse cx={C.x} cy={C.y - 2 * C.s} rx={22 * C.s} ry={6 * C.s} fill="#c99532" />
          <path d={`M${C.x - 4 * C.s} ${C.y - 2 * C.s} L${C.x - 3 * C.s} ${C.y - 30 * C.s} L${C.x + 3 * C.s} ${C.y - 30 * C.s} L${C.x + 4 * C.s} ${C.y - 2 * C.s}Z`} fill="#b8862c" />
          <rect x={C.x - 2.5 * C.s} y={C.y - 28 * C.s} width={1.5 * C.s} height={24 * C.s} fill="#f0cc70" opacity="0.7" />
          <ellipse cx={C.x} cy={C.y - 30 * C.s} rx={15 * C.s} ry={4 * C.s} fill="#e0b04a" />
          <rect x={C.x - 7 * C.s} y={C.y - 92 * C.s} width={14 * C.s} height={62 * C.s} fill="#f3ead2" />
          <rect x={C.x + 2.5 * C.s} y={C.y - 92 * C.s} width={4.5 * C.s} height={62 * C.s} fill="#d8ccae" />
          <rect x={C.x - 6 * C.s} y={C.y - 92 * C.s} width={3 * C.s} height={62 * C.s} fill="#fffaf0" opacity="0.6" />
          <path
            d={`M${C.x - 7 * C.s} ${C.y - 90 * C.s} q${-1 * C.s} ${14 * C.s} ${1.5 * C.s} ${18 * C.s} q${2 * C.s} ${-4 * C.s} ${0.5 * C.s} ${-18 * C.s}Z`}
            fill="#fbf4e2"
          />
          <ellipse cx={C.x} cy={C.y - 92 * C.s} rx={7 * C.s} ry={2 * C.s} fill="#fff6e0" />
          <line x1={C.x} y1={C.y - 92 * C.s} x2={C.x} y2={C.y - 98 * C.s} stroke="#2a1608" strokeWidth={Math.max(0.5, 1.5 * C.s)} />
          {/* zone de toucher de la bougie (plus large que la bougie, pour le doigt) : la souffler / la rallumer */}
          {onCandle && (
            <rect
              x={C.x - 28 * C.s}
              y={C.y - 130 * C.s}
              width={56 * C.s}
              height={126 * C.s}
              fill="transparent"
              onClick={(e) => {
                e.stopPropagation();
                onCandle();
              }}
            />
          )}
        </g>
      )}
    </g>
  );
}

// Inscription minuscule peinte sur une toile (gros plan). Les morceaux « effacés » gardent leur place : le texte
// est écrit deux fois au même endroit, une fois nette (sans eux), une fois délavée (eux seuls) : la peinture a
// coulé comme une aquarelle mouillée (contours déformés par un bruit, lavis pâle qui s'étale, bord un peu plus
// foncé où l'eau a séché), une tache où l'on devine qu'il y avait un chiffre, illisible même à la loupe.
function SecretInscription({ secret, x, y }: { secret: string | SecretPart[]; x: number; y: number }) {
  const parts = typeof secret === "string" ? [{ text: secret }] : secret;
  const text = (show: (p: SecretPart) => boolean) => (
    <>
      {parts.map((p, i) => (
        <tspan key={i} fillOpacity={show(p) ? 1 : 0} strokeOpacity={show(p) ? 1 : 0}>
          {p.text}
        </tspan>
      ))}
    </>
  );
  const style = { fontSize: 4.2, fontFamily: "Georgia, serif", fontStyle: "italic" as const };
  return (
    <g>
      <defs>
        <filter id="co-watercolor" x="-30%" y="-120%" width="160%" height="340%">
          {/* contours qui ondulent (l'eau a fait bouger le pigment) */}
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="moved" />
          {/* lavis : le pigment s'étale, pâle et à peu près uni */}
          <feGaussianBlur in="moved" stdDeviation="0.9" result="wash" />
          <feComponentTransfer in="wash" result="flat">
            <feFuncA type="table" tableValues="0 0.45 0.55 0.6 0.6" />
          </feComponentTransfer>
          {/* auréole : bord un peu plus foncé là où l'eau a séché */}
          <feMorphology in="flat" operator="erode" radius="0.35" result="inner" />
          <feComposite in="flat" in2="inner" operator="out" result="rim" />
          <feGaussianBlur in="rim" stdDeviation="0.15" result="rimSoft" />
          <feMerge>
            <feMergeNode in="flat" />
            <feMergeNode in="rimSoft" />
          </feMerge>
        </filter>
      </defs>
      <text x={x} y={y} {...style} fill="#2b2230" opacity={0.8} xmlSpace="preserve">
        {text((p) => !p.erased)}
      </text>
      <text
        x={x}
        y={y}
        {...style}
        fill="#48526a"
        stroke="#48526a"
        strokeWidth={0.9}
        opacity={0.55}
        filter="url(#co-watercolor)"
        xmlSpace="preserve"
        aria-hidden="true"
      >
        {text((p) => !!p.erased)}
      </text>
    </g>
  );
}
