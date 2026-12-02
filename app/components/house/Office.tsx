"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { playEffect } from "@/lib/sound";
import RoomViewport from "./RoomViewport";
import Globe, { GlobeZoomArt } from "./Globe";
import WallPictures, { PictureZoomArt, WALL_PICS } from "./WallPictures";
import { DESK_ICONS, DesktopOverlay, SCREEN_LANDSCAPE, SCREEN_PORTRAIT, TASKBAR_H, deskIcon, screenBox, type ScreenGeom } from "./LaptopBrowser";
import type { GameId } from "../games/discovery";
import { useGameFile } from "./gameFile";
import MailLetter, { useUnreadMail } from "../village/MailLetter";
import { SANTA_ENVELOPE, SantaReply, useMyDraw } from "../shared/SantaReply";
import { PC_UNLOCKED_ITEM, PC_UNLOCKED_STORAGE } from "../session/items";
import { pushProgress } from "../session/progressPush";
import { FLOOR, SIDE, U, type Pt3 } from "./Corridor";
import { PC_PASSWORD } from "./pcCode";
import { useTween } from "./anim";
import { CardView } from "./Bookcase";
import { CardBack } from "../cards/XmasCard";
import { takeDeskCard, useDeskCardTaken } from "../cards/boxCard";
import type { CardRarity } from "../cards/collection";
import { ROOM, RoomShell, makeBox, roomShapes, useRoomView, type PointFn, type RoomShape as Shape, type RoomSkin, type SegFn } from "./Room";

// Bureau, derrière la porte fermée à clé du salon (ouverte avec la clé dorée du coffre). Même rendu que le
// couloir (perspective, même repère : X latéral, Y vertical, d profondeur depuis la porte d'entrée), mais
// une pièce presque carrée et vide pour l'instant : papier peint vert, boiserie, parquet, plafonnier.
//
// On se tient au milieu de la pièce ; les chevrons ‹ › tournent la tête par crans de 45°. Tourné vers la
// porte par laquelle on est entré, la toucher ramène au salon (ou le bouton « ← Salon »).

// volume, caméra et coquille (murs, sol, plafond, porte, plafonnier) : Room.tsx, communs à la salle de bain
const { DEPTH, CAM } = ROOM;

// papier peint vert, boiserie, parquet
const OFFICE_SKIN: RoomSkin = {
  id: "of",
  defs: (
    <>
      <pattern id="of-paper" width="36" height="36" patternUnits="userSpaceOnUse">
        <rect width="36" height="36" fill="#1f3a2c" />
        <rect x="0" width="4" height="36" fill="#244233" />
        <path d="M18 9 l4 9 -4 9 -4 -9z" fill="#2c4d3b" opacity="0.7" />
      </pattern>
      <linearGradient id="of-floor" gradientUnits="userSpaceOnUse" x1="0" y1="800" x2="0" y2="450">
        <stop offset="0" stopColor="#6b4020" />
        <stop offset="1" stopColor="#3a2010" />
      </linearGradient>
    </>
  ),
  paper: "url(#of-paper)",
  lower: "#2e1a0e",
  rail: "#6b3a1f",
  plinth: "#3a2210",
  ceil: "#14100c",
  floor: "url(#of-floor)",
  floorLines: "boards",
};

export default function Office({
  onExit,
  onGame,
  me = null,
}: {
  onExit: () => void;
  onGame?: (id: GameId) => void;
  /** participant connecté (pas invité) : la réponse du Père Noël sur le bureau lui est adressée */
  me?: { id: string; name: string } | null;
}) {
  // orientation par crans de 45° (0 vers le fond, 4 vers la porte d'entrée) et projection
  const { V, facing, turn, busy } = useRoomView();
  // gros plan de l'écran de l'ordinateur ; heure affichée à l'écran, tenue à jour
  const [laptopZoom, setLaptopZoom] = useState(false);
  // lampe de banquier du bureau : allumée en arrivant, la toucher l'éteint / la rallume
  const [lampOn, setLampOn] = useState(true);
  // gros plan d'un cadre du mur d'entrée (indice dans WALL_PICS)
  const [picZoom, setPicZoom] = useState<number | null>(null);
  const zoomedPic = picZoom === null ? null : WALL_PICS[picZoom];
  // gros plan du globe terrestre
  const [globeZoom, setGlobeZoom] = useState(false);
  // réponse du Père Noël posée sur le sous-main : l'ouvrir fait le tirage au sort (gros plan SantaReply)
  const myDraw = useMyDraw(me?.id ?? null);
  const [letterZoom, setLetterZoom] = useState(false);
  // courrier d'info du Père Noël : une fois lu (boîte aux lettres du village), rangé dans la bannette posée
  // sur le classeur ; on l'y relit (indice du jeu caché de l'ordinateur)
  const mailRead = !useUnreadMail();
  const [mailZoom, setMailZoom] = useState(false);
  // ordinateur hybride : mode tablette sur écran tactile, mode portable (clavier) à la souris
  const tablet = useTouchDevice();
  // écran : verrouillé → saisie du mot de passe → session ouverte ; une fois déverrouillé, l'appareil s'en
  // souvient, et le compte aussi (plus de mot de passe aux visites suivantes ; oublié sur l'appareil à la déconnexion)
  const [pc, setPcState] = useState<PcMode>(() =>
    typeof window !== "undefined" && localStorage.getItem(PC_UNLOCKED_STORAGE) === "1" ? "desktop" : "lock",
  );
  const setPc = (m: PcMode) => {
    // déverrouillé une fois : retenu sur l'appareil et sur le compte (suit le joueur sur ses autres appareils)
    if (m === "desktop" && localStorage.getItem(PC_UNLOCKED_STORAGE) !== "1") {
      localStorage.setItem(PC_UNLOCKED_STORAGE, "1");
      pushProgress({ items: [PC_UNLOCKED_ITEM] });
    }
    setPcState(m);
  };
  const closeLaptop = () => {
    setLaptopZoom(false);
    if (pc === "login") setPc("lock");
  };
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(id);
  }, []);

  const leave = () => {
    // le son et la poignée : CorridorDoor (useDoorOpening)
    if (busy.current) return;
    onExit();
  };

  const { shape } = roomShapes(V);

  return (
    <RoomViewport
      viewX0={0}
      viewW={1000}
      focusX={500}
      focusPoints={[0, 500, 1000]}
      // sur téléphone le décor déborde de l'écran et se fait glisser : chaque pivot le recentre
      recenter={facing}
      background="#0d140f"
      onExit={onExit}
      exitLabel="← Salon"
      arrows={laptopZoom || zoomedPic || globeZoom || letterZoom || mailZoom ? {} : { left: () => turn(-1), right: () => turn(1) }}
      overlay={
        (letterZoom && <SantaReply me={me} state={myDraw} onClose={() => setLetterZoom(false)} />) ||
        (mailZoom && <MailLetter reread onClose={() => setMailZoom(false)} />) ||
        (zoomedPic && (
          <div className="hi-zoom" onClick={() => setPicZoom(null)}>
            <figure
              className="hi-zoom-card"
              style={{ width: `min(94vw, ${zoomedPic.w > zoomedPic.h ? 760 : 480}px, calc((100dvh - var(--header-height) - 8rem) * ${zoomedPic.w / zoomedPic.h}))` }}
            >
              <PictureZoomArt pic={zoomedPic} />
              <figcaption className="hi-plaque">
                <strong>{zoomedPic.title}</strong>
                <span>{zoomedPic.caption}</span>
              </figcaption>
            </figure>
            <button className="hi-zoom-close" aria-label="Fermer">
              ✕
            </button>
          </div>
        )) ||
        (globeZoom && (
          <div className="hi-zoom" onClick={() => setGlobeZoom(false)}>
            <figure className="hi-zoom-card" style={{ width: "min(94vw, 560px, calc(100dvh - var(--header-height) - 8rem))" }}>
              <GlobeZoomArt />
              <figcaption className="hi-plaque">
                <strong>Le globe terrestre</strong>
                <span>Faites-le tourner du doigt</span>
              </figcaption>
            </figure>
            <button className="hi-zoom-close" aria-label="Fermer">
              ✕
            </button>
          </div>
        )) ||
        (laptopZoom && (
          <div className="hi-zoom" onClick={closeLaptop}>
            <figure className={`hi-zoom-card ${tablet ? "is-portrait" : ""}`}>
              <LaptopZoomArt now={now} mode={pc} setMode={setPc} tablet={tablet} onGame={onGame} />
              <figcaption className="hi-plaque">
                <strong>{tablet ? "La tablette" : "L'ordinateur"}</strong>
                <span>{pc === "desktop" ? "Session ouverte" : "Écran verrouillé"}</span>
              </figcaption>
            </figure>
            <button className="hi-zoom-close" aria-label="Fermer">
              ✕
            </button>
          </div>
        ))
      }
    >
      <defs>
        {/* dalle de l'écran allumé et sa lueur sur le mur */}
        <linearGradient id="of-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b5c8f" />
          <stop offset="0.6" stopColor="#173a63" />
          <stop offset="1" stopColor="#0e2442" />
        </linearGradient>
        <radialGradient id="of-screenglow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#6aa8ff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#6aa8ff" stopOpacity="0" />
        </radialGradient>
        {/* lampe de banquier : flaque de lumière sur le bureau, lueur sur le mur */}
        <radialGradient id="of-lamp-pool" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe6a8" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#ffd98a" stopOpacity="0.18" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="of-lamp-wall" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <RoomShell
        V={V}
        facing={facing}
        skin={OFFICE_SKIN}
        onLeave={leave}
        // diplômes et photos de famille, de part et d'autre de la porte d'entrée ; cliquables seulement
        // tourné vers le mur d'entrée (ou de biais vers lui)
        onWalls={<WallPictures V={V} onOpen={facing >= 3 && facing <= 5 ? setPicZoom : undefined} />}
      >
      {/* classeur à fiches contre le mur de droite (tout est fermé à clé) */}
      <CardCabinet shape={shape} point={V.point} active={facing >= 1 && facing <= 3} />
      {/* bannette à courrier sur le classeur : le courrier d'info du Père Noël, une fois lu */}
      <LetterTray shape={shape} point={V.point} hasMail={mailRead} onOpen={facing >= 1 && facing <= 3 && mailRead ? () => setMailZoom(true) : undefined} />
      {/* étagère à bibelots au-dessus du classeur */}
      <WallShelf shape={shape} point={V.point} now={now} />

      {/* globe terrestre ancien sur pied, au milieu du mur de gauche : tourné vers lui, on le fait tourner */}
      <Globe
        V={V}
        at={[-SIDE + 70 * 1.36 + 24, FLOOR - 316, CAM]}
        R={70}
        cam={CAM}
        active={facing >= 5 && facing <= 7 && !globeZoom}
        paused={globeZoom}
        onOpen={() => setGlobeZoom(true)}
      />

      {/* bureau en bois contre le mur du fond */}
      <Desk shape={shape} point={V.point} seg={V.seg} active={facing === 7 || facing <= 1} />
      <BankerLamp
        shape={shape}
        point={V.point}
        seg={V.seg}
        on={lampOn}
        onToggle={() => {
          playEffect("interrupteur");
          setLampOn((v) => !v);
        }}
      />
      {/* réponse du Père Noël (tirage au sort), sur le sous-main devant la lampe */}
      <DeskEnvelope
        shape={shape}
        point={V.point}
        opened={!!myDraw.drawn}
        onOpen={facing === 7 || facing <= 1 ? () => setLetterZoom(true) : undefined}
      />
      <Laptop shape={shape} point={V.point} now={now} mode={pc} tablet={tablet} onOpen={() => setLaptopZoom(true)} />
      {/* fauteuil reculé du bureau, décalé à droite, comme si on venait de se lever */}
      <OfficeChair shape={shape} point={V.point} seg={V.seg} />

      </RoomShell>
    </RoomViewport>
  );
}

// Bureau ministre contre le mur du fond, centré : plateau en bois foncé avec un sous-main en cuir vert,
// deux caissons de trois tiroirs (boutons en laiton, fermés à clé), un tiroir central sous le plateau (il
// s'ouvre, une carte dedans), un panneau de fond.
// Échelle : une porte (0,9 m) fait 300 unités de X → le bureau fait ≈ 1,6 m × 0,7 m, plateau à ≈ 76 cm du sol.
// Chaque bloc est un pavé dont on ne dessine que les faces tournées vers nous (la caméra est en X = 0,
// Y = 0, d = CAM) : les faces d'un même pavé ne se recouvrent donc jamais ; les pavés sont dessinés du
// plus enfoncé au plus proche, le plateau en dernier.
const DESK = {
  x: 265, // demi-largeur du plateau
  top: FLOOR - 253, // dessus du plateau
  slab: 14, // épaisseur du plateau
  d1: DEPTH - 0.5, // bord avant du plateau
  ped: { x0: 125, x1: 252 }, // caissons : de |X| = x0 à x1
  front: DEPTH - 0.46, // façade des caissons
};
// Tiroirs : celui du milieu s'ouvre librement (un toucher le tire vers nous, un autre le repousse) et
// cache une carte (un renne au hasard, une seule fois par compte) posée à plat au fond ; les deux
// caissons sont fermés à clé par une petite serrure à clé plate (cylindre chromé dans le montant du
// caisson, à droite du tiroir du haut) :
// un toucher sur un de leurs tiroirs le fait buter (à-coup, bruit de porte fermée). La clé reste à trouver.
const DRAWER_OUT = 0.22; // course du tiroir central (d)
function Desk({ shape, point, seg, active }: { shape: Shape; point: PointFn; seg: SegFn; active: boolean }) {
  const { x: W, top, slab, d1, ped, front } = DESK;
  const under = top + slab;
  const [midOpen, setMidOpen] = useState(false);
  const k = useTween(midOpen ? 1 : 0, 450);
  const [rattle, setRattle] = useState<{ key: string; n: number } | null>(null);
  const cardTaken = useDeskCardTaken();
  const [shown, setShown] = useState<{ card: string; rarity: CardRarity; isNew: boolean } | null>(null);
  // pavé [x1, x2] × [y1, y2] × [e1, e2] : faces visibles, teintes bois (façade, dessus, côtés)
  const box = makeBox(shape);
  const wood = { front: "#5a2e12", top: "#6e3a18", side: "#3e1f0c" };
  const dark = { front: "#40200c", top: "#4a250e", side: "#2e1608" };
  const quad = (key: string, x1: number, x2: number, y1: number, y2: number, z: number, props: React.SVGProps<SVGPolygonElement>) =>
    shape(key, [[x1, y1, z], [x2, y1, z], [x2, y2, z], [x1, y2, z]], props);
  const touch = (label: string, onClick: () => void) =>
    active
      ? {
          pointerEvents: "all" as const,
          style: { cursor: "pointer" },
          role: "button",
          "aria-label": label,
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            onClick();
          },
        }
      : {};
  // façade d'un tiroir : cadre, panneau en relief (biseaux éclairés d'en haut à gauche), veinage, poignée
  // à anneau en laiton sur deux rosaces ; swing : l'anneau tressaute et se balance (tiroir qui bute)
  const face = (key: string, x1: number, x2: number, y1: number, y2: number, z: number, swing = false) => {
    const b = 4; // cadre
    const v = Math.min(6, (y2 - y1) / 6); // biseau
    const P = (x: number, y: number): Pt3 => [x, y, z];
    const o = [P(x1 + b, y1 + b), P(x2 - b, y1 + b), P(x2 - b, y2 - b), P(x1 + b, y2 - b)];
    const i = [P(x1 + b + v, y1 + b + v), P(x2 - b - v, y1 + b + v), P(x2 - b - v, y2 - b - v), P(x1 + b + v, y2 - b - v)];
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const hw = Math.min(20, (x2 - x1) * 0.16); // demi-écart des rosaces
    const pl = point([cx - hw, cy - 3, z - 0.001]);
    const pr = point([cx + hw, cy - 3, z - 0.001]);
    const grain = [0.3, 0.55, 0.78].map((t) => seg(P(x1 + b + v + 4, y1 + b + v + (y2 - y1 - 2 * (b + v)) * t), P(x2 - b - v - 4, y1 + b + v + (y2 - y1 - 2 * (b + v)) * t + 1.5)));
    return (
      <g key={key}>
        {quad(`${key}-o`, x1, x2, y1, y2, z, { fill: "#3e1e0a" })}
        {shape(`${key}-bt`, [o[0], o[1], i[1], i[0]], { fill: "#8a4e24" })}
        {shape(`${key}-bl`, [o[0], i[0], i[3], o[3]], { fill: "#7a4220" })}
        {shape(`${key}-bb`, [i[3], i[2], o[2], o[3]], { fill: "#2e1406" })}
        {shape(`${key}-br`, [i[1], o[1], o[2], i[2]], { fill: "#46220c" })}
        {shape(`${key}-f`, i, { fill: "#6a3716" })}
        {grain.map((l, n) => l && <line key={n} {...l} stroke="#8a5530" strokeWidth={0.8} opacity={0.35} />)}
        {pl && pr && (
          <g>
            {[pl, pr].map((p, n) => (
              <g key={n}>
                <circle cx={p.x} cy={p.y} r={Math.max(1, 4.2 * p.s)} fill="#c9952f" stroke="#7a5414" strokeWidth={Math.max(0.3, 0.8 * p.s)} />
                <circle cx={p.x - 1 * p.s} cy={p.y - 1 * p.s} r={Math.max(0.4, 1.4 * p.s)} fill="#fff3c2" />
              </g>
            ))}
            <path
              className={swing ? "of-bail is-swinging" : "of-bail"}
              d={`M${pl.x} ${pl.y} C${pl.x} ${pl.y + 13 * pl.s} ${pr.x} ${pr.y + 13 * pr.s} ${pr.x} ${pr.y}`}
              fill="none"
              stroke="#e0b04a"
              strokeWidth={Math.max(1, 2.6 * pl.s)}
              strokeLinecap="round"
            />
          </g>
        )}
      </g>
    );
  };
  // tiroirs des caissons, du haut vers le bas (le dernier plus haut)
  const rows = [
    [under + 8, under + 70],
    [under + 76, under + 138],
    [under + 144, FLOOR - 16],
  ];
  // tiroir fermé à clé : il bute (à-coup vers nous, en pixels écran, même animation que le classeur),
  // l'anneau de la poignée tressaute, la serrure du caisson brille
  const lockedDrawer = (key: string, x1: number, x2: number, y1: number, y2: number, z: number) => {
    const p0 = point([(x1 + x2) / 2, (y1 + y2) / 2, z]);
    const p1 = point([(x1 + x2) / 2, (y1 + y2) / 2, z - 0.016]);
    const tug = p0 && p1 ? { "--tx": `${p1.x - p0.x}px`, "--ty": `${p1.y - p0.y}px` } : {};
    const shaking = rattle?.key === key;
    return (
      <g
        key={shaking ? `${key}-${rattle.n}` : key}
        className={shaking ? "of-drawer is-rattling" : "of-drawer"}
        style={tug as React.CSSProperties}
        {...touch("Tiroir fermé à clé", () => {
          playEffect("porte-fermee");
          setRattle((o) => ({ key, n: (o?.n ?? 0) + 1 }));
        })}
      >
        {face(key, x1, x2, y1, y2, z, shaking)}
      </g>
    );
  };
  // tiroir central : façade en zf, tiré de DRAWER_OUT × k ; on voit son fond et ses côtés par-dessus
  const mx1 = -ped.x0 + 10;
  const mx2 = ped.x0 - 10;
  const my1 = under + 3;
  const my2 = under + 31;
  const z0 = front + 0.02 - 0.004;
  const zf = z0 - DRAWER_OUT * k;
  const floorY = my2 - 3;
  // carte posée à plat au fond du tiroir, le haut vers le fond : transformation affine sur le plan Y = floorY
  const CW = 26;
  const CH = (CW * 350) / 250;
  // assez loin de la façade, qui cache le devant du fond (on regarde de haut), et devant le plateau
  const cardAt = { x: 22, d: zf + 0.155 };
  const cardM = (() => {
    const o = point([cardAt.x - CW / 2, floorY - 0.3, cardAt.d + CH / U / 2]);
    const ax = point([cardAt.x - CW / 2 + 20, floorY - 0.3, cardAt.d + CH / U / 2]);
    const ay = point([cardAt.x - CW / 2, floorY - 0.3, cardAt.d + CH / U / 2 - 20 / U]);
    return o && ax && ay ? [(ax.x - o.x) / 20, (ax.y - o.y) / 20, (ay.x - o.x) / 20, (ay.y - o.y) / 20, o.x, o.y] : null;
  })();
  const toggleMid = () => {
    playEffect("placard", !midOpen);
    setMidOpen((v) => !v);
  };
  return (
    <g pointerEvents="none">
      <style>{`
        .of-bail { transform-box: fill-box; transform-origin: center top; }
        .of-bail.is-swinging { animation: of-bail-swing 0.9s ease-out; }
        @keyframes of-bail-swing {
          0% { transform: scaleY(1); }
          15% { transform: scaleY(-0.5) translateY(-2px); }
          35% { transform: scaleY(1.15); }
          55% { transform: scaleY(0.7); }
          75% { transform: scaleY(1.05); }
          100% { transform: scaleY(1); }
        }
        .of-lock-glint { opacity: 0; animation: of-lock-glint 0.9s ease-out; }
        @keyframes of-lock-glint { 0% { opacity: 0; } 25% { opacity: 0.85; } 100% { opacity: 0; } }
      `}</style>
      {/* panneau de fond entre les caissons */}
      {box("modesty", -ped.x0, ped.x0, under, FLOOR - 70, DEPTH - 0.14, DEPTH - 0.11, dark)}
      {/* caissons et leurs tiroirs (fermés à clé : serrure sur celui du haut) */}
      {[-1, 1].map((s) => {
        const xa = s < 0 ? -ped.x1 : ped.x0;
        const xb = s < 0 ? -ped.x0 : ped.x1;
        return (
          <g key={s}>
            {box(`ped${s}`, xa, xb, under, FLOOR, front, DEPTH - 0.02, wood)}
            {/* socle en retrait */}
            {shape(`plinth${s}`, [[xa, FLOOR - 10, front - 0.002], [xb, FLOOR - 10, front - 0.002], [xb, FLOOR, front - 0.002], [xa, FLOOR, front - 0.002]], { fill: "#2a1406" })}
            {/* tiroirs (montant droit élargi pour la serrure) */}
            {rows.map(([y1, y2], i) => lockedDrawer(`dr${s}-${i}`, xa + 8, xb - 18, y1, y2, front - 0.004))}
            {/* petite serrure à clé plate dans le montant, à droite du tiroir du haut (elle ne bouge pas avec lui) */}
            {(() => {
              const kl = point([xb - 9, rows[0][0] + 14, front - 0.003]);
              const glint = rattle?.key.startsWith(`dr${s}-`);
              return (
                kl && (
                  <g key={glint ? `lock${s}-${rattle?.n}` : `lock${s}`} transform={`translate(${kl.x} ${kl.y}) scale(${kl.s})`}>
                    {glint && <circle className="of-lock-glint" r="9" fill="#fff6d4" />}
                    <circle r="4.6" fill="#c3ccd1" stroke="#6c757a" strokeWidth="1" />
                    <circle r="3.3" fill="#e9eef1" />
                    <rect x="-0.75" y="-2.6" width="1.5" height="5.2" rx="0.6" fill="#2a2f33" />
                  </g>
                )
              );
            })()}
          </g>
        );
      })}
      {/* caisson du tiroir central, sous le plateau */}
      {box("mid", -ped.x0, ped.x0, under, under + 34, front + 0.02, DEPTH - 0.14, wood)}
      {k > 0.002 && (
        <g {...touch("Refermer le tiroir", toggleMid)}>
          {/* le trou laissé dans la façade, le fond du tiroir, ses côtés vus de l'intérieur */}
          {quad("midHole", mx1, mx2, my1, my2, z0 + 0.002, { fill: "#1a0c04" })}
          {shape("midFloor", [[mx1 + 3, floorY, zf], [mx2 - 3, floorY, zf], [mx2 - 3, floorY, z0], [mx1 + 3, floorY, z0]], { fill: "#7a4a26" })}
          {shape("midShade", [[mx1 + 3, floorY - 0.1, z0 - 0.05], [mx2 - 3, floorY - 0.1, z0 - 0.05], [mx2 - 3, floorY - 0.1, z0], [mx1 + 3, floorY - 0.1, z0]], { fill: "#000", opacity: 0.35 })}
          {[mx1 + 3, mx2 - 3].map((x, i) => (
            <g key={i}>
              {shape(`midWall${i}`, [[x, my1 + 2, zf], [x, my1 + 2, z0], [x, floorY, z0], [x, floorY, zf]], { fill: "#5a3418" })}
              {shape(`midWallTop${i}`, [[x - (i ? 0 : 3), my1 + 2, zf], [x + (i ? 3 : 0), my1 + 2, zf], [x + (i ? 3 : 0), my1 + 2, z0], [x - (i ? 0 : 3), my1 + 2, z0]], { fill: "#8a5a32" })}
            </g>
          ))}
        </g>
      )}
      {/* la carte, de dos, au fond du tiroir ouvert : la toucher la montre en grand et la met dans la poche */}
      {k > 0.6 && !cardTaken && cardM && (
        <g
          transform={`matrix(${cardM.join(" ")})`}
          {...touch("Prendre la carte", () => {
            const t = takeDeskCard();
            playEffect("carte", t.isNew);
            setShown(t);
          })}
        >
          <rect x="1.5" y="1.5" width={CW} height={CH} fill="#000" opacity="0.3" />
          <CardBack x={0} y={0} w={CW} id="desk-card" />
        </g>
      )}
      {/* façade du tiroir central (tirée vers nous quand il est ouvert), dessus de sa planche */}
      <g {...touch(midOpen ? "Refermer le tiroir" : "Ouvrir le tiroir", toggleMid)}>
        {k > 0.002 && shape("midTop", [[mx1, my1, zf], [mx2, my1, zf], [mx2, my1, zf + 0.012], [mx1, my1, zf + 0.012]], { fill: "#8a5a32" })}
        {face("drmid", mx1, mx2, my1, my2, zf)}
      </g>
      {/* plateau mouluré, qui déborde un peu */}
      {box("top", -W, W, top, under, d1, DEPTH - 0.005, wood)}
      {shape("edge", [[-W, top + 3, d1 - 0.002], [W, top + 3, d1 - 0.002], [W, top + 5, d1 - 0.002], [-W, top + 5, d1 - 0.002]], { fill: "#8a4c22", opacity: 0.7 })}
      {/* sous-main en cuir vert, filet doré */}
      {shape("leather", [[-205, top - 0.5, d1 + 0.05], [205, top - 0.5, d1 + 0.05], [205, top - 0.5, DEPTH - 0.08], [-205, top - 0.5, DEPTH - 0.08]], { fill: "#1f4a33" })}
      {shape("leatherIn", [[-195, top - 0.6, d1 + 0.07], [195, top - 0.6, d1 + 0.07], [195, top - 0.6, DEPTH - 0.1], [-195, top - 0.6, DEPTH - 0.1]], { fill: "none", stroke: "#c99532", strokeWidth: 1, opacity: 0.8 })}
      {shown && <CardView card={shown.card} rarity={shown.rarity} isNew={shown.isNew} onClose={() => setShown(null)} />}
    </g>
  );
}

// Lampe de banquier, à gauche sur le bureau : socle en laiton, tige, abat-jour demi-cylindre en verre vert
// (couché le long de X, ouvert vers le bas), chaînette. Allumée : flaque de lumière chaude sur le plateau,
// lueur sur le mur du fond, liseré lumineux sous l'abat-jour. La toucher l'allume / l'éteint (onToggle).
const LAMP = { x: -178, d: DEPTH - 0.22, len: 96, r: 30, h: 100 };

/** cercle de rayon rx (unités X) posé à plat (Y fixe) ou sur le mur du fond (d fixe, coupé sous clampY) */
const ring = (c: Pt3, rx: number, plane: "flat" | "wall", clampY = Infinity): Pt3[] =>
  Array.from({ length: 28 }, (_, k) => {
    const a = (k * Math.PI) / 14;
    return plane === "flat"
      ? [c[0] + rx * Math.cos(a), c[1], c[2] + (rx * Math.sin(a)) / U]
      : [c[0] + rx * Math.cos(a), Math.min(clampY, c[1] + rx * Math.sin(a)), c[2]];
  });

function BankerLamp({ shape, point, seg, on, onToggle }: { shape: Shape; point: PointFn; seg: SegFn; on: boolean; onToggle: () => void }) {
  const box = makeBox(shape);
  const { top } = DESK;
  const { x, d, len, r, h } = LAMP;
  const brass = { front: "#a87a24", top: "#d9a640", side: "#6e4c12" };
  const cy = top - h; // axe de l'abat-jour
  const x1 = x - len / 2;
  const x2 = x + len / 2;
  // profil de l'abat-jour : t = 0 bord avant (vers nous), π/2 sommet, π bord arrière
  const prof = (X: number, t: number): Pt3 => [X, cy - r * Math.sin(t), d - (r * Math.cos(t)) / U];
  const ts = Array.from({ length: 13 }, (_, k) => (k * Math.PI) / 12);
  const stem = seg([x, top - 14, d + 0.02], [x, cy, d + 0.02]);
  const stemP = point([x, cy, d + 0.02]);
  const sc = stemP?.s ?? 0.4;
  const lip = seg(prof(x1, 0), prof(x2, 0));
  const shine = seg(prof(x1 + 6, 1.25), prof(x2 - 6, 1.25));
  const chainTop: Pt3 = [x2 - 16, cy + 2, d - r / U];
  const chainEnd: Pt3 = [x2 - 16, cy + 40, d - r / U - 0.01];
  const chain = seg(chainTop, chainEnd);
  const bead = point(chainEnd);
  return (
    <g>
      {/* lumière : sur le mur (coupée au niveau du plateau) et en flaque sur le plateau */}
      {on && (
        <g pointerEvents="none">
          {shape("lampWall", ring([x, cy + 40, DEPTH - 0.003], 170, "wall", top), { fill: "url(#of-lamp-wall)" })}
          {shape("lampPool", ring([x + 10, top - 0.7, d - 0.06], 120, "flat"), { fill: "url(#of-lamp-pool)" })}
        </g>
      )}
      <g
        className="of-lamp"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        role="button"
        aria-label={on ? "Éteindre la lampe" : "Allumer la lampe"}
        style={{ cursor: "pointer" }}
      >
        {/* socle et pied */}
        {box("lampBase", x - 36, x + 36, top - 8, top, d - 0.07, d + 0.09, brass)}
        {box("lampFoot", x - 7, x + 7, top - 18, top - 8, d, d + 0.04, brass)}
        {stem && <line {...stem} stroke="#c9963a" strokeWidth={Math.max(1.2, 5 * sc)} strokeLinecap="round" />}
        {/* abat-jour en verre vert, son bout tourné vers nous, son bord avant */}
        {/* bandes du verre, de l'arrière vers l'avant, plus claires là où la lumière du plafond accroche */}
        {ts.slice(0, -1).map((t, k) => {
          const t2 = ts[k + 1];
          const tm = (t + t2) / 2;
          const L = on ? 20 + 26 * Math.max(0, Math.cos(tm - 1.1)) : 10 + 12 * Math.max(0, Math.cos(tm - 1.1));
          return { k, tm, poly: [prof(x1, t), prof(x2, t), prof(x2, t2), prof(x1, t2)] as Pt3[], fill: `hsl(146, ${on ? 62 : 45}%, ${L}%)` };
        })
          .reverse()
          .map(({ k, poly, fill }) => shape(`lampShade${k}`, poly, { fill, stroke: fill, strokeWidth: 0.6 }))}
        {shape("lampCap", ts.map((t) => prof(x2, t)), { fill: on ? "#167a40" : "#0d2f1e", stroke: "#b8862a", strokeWidth: 1 })}
        {shine && <line {...shine} stroke="#fff" strokeWidth={Math.max(0.8, 3 * sc)} strokeLinecap="round" opacity={on ? 0.4 : 0.15} />}
        {lip && <line {...lip} stroke={on ? "#fff1c4" : "#b8862a"} strokeWidth={Math.max(1, 3.5 * sc)} strokeLinecap="round" />}
        {/* chaînette et sa perle */}
        {chain && <line {...chain} stroke="#c9963a" strokeWidth={Math.max(0.5, 1.4 * sc)} strokeDasharray="2 1.5" />}
        {bead && <circle cx={bead.x} cy={bead.y} r={Math.max(1, 3.5 * bead.s)} fill="#d9a640" />}
      </g>
    </g>
  );
}

// Réponse du Père Noël au tirage au sort, posée à plat sur le sous-main, devant la lampe, un peu de biais :
// enveloppe rouge vue de dos (rabat pointé vers nous), cachet doré « PN ». Une fois le tirage fait, le rabat
// est ouvert (retourné vers le mur) et la carte crème dépasse. La toucher → gros plan (SantaReply).
const ENVELOPE = { x: -148, d: DEPTH - 0.365, w: 37, h: 19, angle: (-9 * Math.PI) / 180 };

function DeskEnvelope({ shape, point, opened, onOpen }: { shape: Shape; point: PointFn; opened: boolean; onOpen?: () => void }) {
  const { top } = DESK;
  const { x, d, w, h, angle } = ENVELOPE;
  const y = top - 1;
  // repère de l'enveloppe : a le long de sa largeur, b vers le mur (b > 0) ; tout en unités de X
  const at = (a: number, b: number, lift = 0): Pt3 => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [x + a * c - b * s, y - lift, d + (a * s + b * c) / U];
  };
  const E = SANTA_ENVELOPE;
  const seal = point(at(0, -3, 0.4));
  return (
    <g
      className="of-envelope"
      onClick={
        onOpen &&
        ((e) => {
          e.stopPropagation();
          onOpen();
        })
      }
      role={onOpen ? "button" : undefined}
      aria-label={onOpen ? "Lettre du Père Noël" : undefined}
      style={{ cursor: onOpen ? "pointer" : undefined }}
      pointerEvents={onOpen ? undefined : "none"}
    >
      {/* ombre portée sur le cuir */}
      {shape("envShadow", [at(-w + 3, -h - 3), at(w + 3, -h - 3), at(w + 3, h - 3), at(-w + 3, h - 3)], { fill: "#000", opacity: 0.28 })}
      {/* corps de l'enveloppe */}
      {shape("envBody", [at(-w, -h, 0.3), at(w, -h, 0.3), at(w, h, 0.3), at(-w, h, 0.3)], { fill: E.red, stroke: E.redDark, strokeWidth: 0.6 })}
      {/* plis du dos (les deux triangles latéraux) */}
      {shape("envFoldL", [at(-w, -h, 0.32), at(0, 1, 0.32), at(-w, h, 0.32)], { fill: "#d4202a" })}
      {shape("envFoldR", [at(w, -h, 0.32), at(0, 1, 0.32), at(w, h, 0.32)], { fill: "#c81c26" })}
      {opened
        ? // rabat ouvert, rabattu vers le mur, par-dessus la carte
          shape("envFlap", [at(-w, h, 0.34), at(w, h, 0.34), at(0, h + 18, 0.34)], { fill: E.redLight, stroke: E.redDark, strokeWidth: 0.5 })
        : // rabat fermé, pointe vers nous, et le cachet doré
          shape("envFlap", [at(-w, h, 0.34), at(w, h, 0.34), at(0, -4, 0.34)], { fill: E.redLight, stroke: E.redDark, strokeWidth: 0.5 })}
      {/* carte à moitié sortie, par-dessus le rabat ouvert */}
      {opened && shape("envCard", [at(-w + 7, h - 8, 0.4), at(w - 7, h - 8, 0.4), at(w - 7, h + 12, 0.4), at(-w + 7, h + 12, 0.4)], { fill: E.paper, stroke: "#d8cfb0", strokeWidth: 0.4 })}
      {!opened && seal && (
        <g>
          <ellipse cx={seal.x} cy={seal.y} rx={Math.max(1.5, 7 * seal.s)} ry={Math.max(1, 4.2 * seal.s)} fill={E.seal} stroke={E.sealDark} strokeWidth={Math.max(0.3, 0.8 * seal.s)} />
          <ellipse cx={seal.x - 1.5 * seal.s} cy={seal.y - 1 * seal.s} rx={Math.max(0.6, 2.6 * seal.s)} ry={Math.max(0.4, 1.4 * seal.s)} fill={E.sealLight} opacity={0.7} />
        </g>
      )}
    </g>
  );
}

// Fauteuil de bureau en cuir sang-de-bœuf façon chesterfield, vu de dos : dossier bordé de clous dorés et
// à boudin, accoudoirs, assise boutonnée, pied central sur cinq branches à roulettes. Reculé du bureau et
// décalé à droite (il ne cache ni l'ordinateur ni la lampe). Décor, pas touchable.
const CHAIR = { x: 165, d: DEPTH - 0.58 };

function OfficeChair({ shape, point, seg }: { shape: Shape; point: PointFn; seg: SegFn }) {
  const box = makeBox(shape);
  const { x: C, d: D } = CHAIR;
  const leather = { front: "#4a1712", top: "#6a2219", side: "#33100c" };
  const seatY = FLOOR - 150; // dessus de l'assise
  const seatB = FLOOR - 118; // dessous
  const hub: Pt3 = [C, FLOOR - 26, D];
  // cinq branches, la plus lointaine d'abord
  const legs = Array.from({ length: 5 }, (_, k) => {
    const a = -Math.PI / 2 + 0.35 + (k * 2 * Math.PI) / 5;
    return [C + 100 * Math.cos(a), FLOOR - 9, D + (100 * Math.sin(a)) / U] as Pt3;
  }).sort((p, q) => q[2] - p[2]);
  const hubP = point(hub);
  const column = seg(hub, [C, seatB, D]);
  // dossier cintré, plus étroit que les accoudoirs : haut en arc (épaules à bShoulder, sommet à bCrown)
  const hw = 66;
  const bx1 = C - hw;
  const bx2 = C + hw;
  const bShoulder = FLOOR - 290;
  const bCrown = FLOOR - 330;
  const bBot = FLOOR - 140;
  const be1 = D - 0.2;
  const be2 = D - 0.14;
  const nz = be1 - 0.002;
  const yTop = (X: number) => {
    const u = (X - C) / hw;
    return bShoulder - (bShoulder - bCrown) * Math.sqrt(Math.max(0, 1 - u * u));
  };
  const archX = Array.from({ length: 17 }, (_, k) => bx1 + (k * 2 * hw) / 16);
  const backFace = (inset: number, z: number): Pt3[] => [
    [bx1 + inset, bBot - inset, z],
    [bx2 - inset, bBot - inset, z],
    ...[...archX].reverse().map((X) => [Math.min(bx2 - inset, Math.max(bx1 + inset, X)), yTop(X) + inset, z] as Pt3),
  ];
  const nails: Pt3[] = [];
  for (let X = bx1 + 9; X <= bx2 - 8; X += 10) nails.push([X, yTop(X) + 9, nz], [X, bBot - 8, nz]);
  for (let Y = bShoulder + 18; Y <= bBot - 18; Y += 10) nails.push([bx1 + 8, Y, nz], [bx2 - 8, Y, nz]);
  // boutons de l'assise
  const buttons: Pt3[] = [];
  for (const u of [-42, 0, 42]) for (const e of [0, 0.09]) buttons.push([C + u, seatY - 0.5, D - 0.02 + e]);
  const sOf = (p: ReturnType<PointFn>) => p?.s ?? 0.5;
  return (
    <g pointerEvents="none">
      {/* piétement */}
      {legs.map((p, k) => {
        const l = seg(hub, p);
        const e = point(p);
        return (
          <g key={k}>
            {l && <line {...l} stroke="#1c1712" strokeWidth={Math.max(1.5, 10 * sOf(e))} strokeLinecap="round" />}
            {e && <circle cx={e.x} cy={e.y + 3 * e.s} r={Math.max(1.5, 8 * e.s)} fill="#0e0b08" />}
          </g>
        );
      })}
      {hubP && <circle cx={hubP.x} cy={hubP.y} r={Math.max(2, 13 * hubP.s)} fill="#241e19" />}
      {column && <line {...column} stroke="#2b2520" strokeWidth={Math.max(2, 13 * sOf(hubP))} />}
      {/* assise boutonnée */}
      {box("seat", C - 76, C + 76, seatY, seatB, D - 0.15, D + 0.17, leather)}
      {buttons.map((b, k) => {
        const q = point(b);
        return q && <circle key={k} cx={q.x} cy={q.y} r={Math.max(0.8, 2.6 * q.s)} fill="#2a0b08" />;
      })}
      {/* accoudoirs sur leurs montants */}
      {[-1, 1].map((sd) => {
        const a1 = sd < 0 ? C - 93 : C + 76;
        const a2 = a1 + 17;
        return (
          <g key={sd}>
            {box(`armPost${sd}`, a1 + 3, a2 - 3, FLOOR - 212, seatY, D + 0.05, D + 0.1, leather)}
            {box(`arm${sd}`, a1, a2, FLOOR - 226, FLOOR - 210, D - 0.12, D + 0.17, leather)}
          </g>
        );
      })}
      {/* dossier cintré : chant du haut (vu d'au-dessus), flanc gauche, dos, panneau, clous */}
      {archX.slice(0, -1).map((X, k) => {
        const X2 = archX[k + 1];
        return shape(`backTop${k}`, [[X, yTop(X), be1], [X2, yTop(X2), be1], [X2, yTop(X2), be2], [X, yTop(X), be2]], { fill: leather.top, stroke: leather.top, strokeWidth: 0.5 });
      })}
      {bx1 > 0 && shape("backSide", [[bx1, bShoulder, be1], [bx1, bShoulder, be2], [bx1, bBot, be2], [bx1, bBot, be1]], { fill: leather.side })}
      {shape("back", backFace(0, be1), { fill: leather.front })}
      {shape("backPanel", backFace(16, nz), { fill: "#541a13" })}
      {nails.map((n, k) => {
        const q = point(n);
        return q && <circle key={k} cx={q.x} cy={q.y} r={Math.max(0.7, 2.4 * q.s)} fill="#d9a640" />;
      })}
    </g>
  );
}

// Classeur à fiches en acajou contre le mur de droite, au milieu (face à nous tourné à droite) : meuble de
// bibliothèque à 5 × 4 petits tiroirs posé sur un piètement (le mur est tout près : le bas du meuble est
// assez haut pour qu'on voie les pieds), chaque tiroir avec son porte-étiquette en laiton (lettres de A à
// Z) et sa poignée à coquille ; une seule serrure, au milieu de la traverse du haut, ferme tout le meuble.
// Pur décor : tout est fermé à clé ; toucher un tiroir le fait buter (son de serrure, petit à-coup vers nous).
// Échelle : ≈ 1,1 m de large, 27 cm de profondeur, 1 m de haut.
const CAB = { d1: CAM - 0.37, d2: CAM + 0.37, deep: 90, top: FLOOR - 335, base: 128, cols: 5, rows: 4 };
const CAB_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H", "I – J", "K", "L", "M", "N", "O", "P", "Q – R", "S", "T", "U – V", "W – Z"];

function CardCabinet({
  shape,
  point,
  active,
}: {
  shape: Shape;
  point: (p: Pt3) => { x: number; y: number; s: number; z: number } | null;
  active: boolean;
}) {
  const box = makeBox(shape);
  const [rattle, setRattle] = useState<{ i: number; n: number } | null>(null);
  const { d1, d2, deep, top, base, cols, rows } = CAB;
  const X0 = SIDE - deep; // façade
  const wood = { front: "#3e140c", top: "#8e3b24", side: "#5a1e12" }; // acajou
  // repère de la façade : u (0 → W) de gauche à droite vue de face (vers l'entrée, d décroissant), y vertical
  const W = (d2 - d1) * U;
  const Q = (u: number, y: number, lift = 0): Pt3 => [X0 - lift, y, d2 - u / U];
  const quad = (key: string, u0: number, y0: number, u1: number, y1: number, lift: number, props: React.SVGProps<SVGPolygonElement>) =>
    shape(key, [Q(u0, y0, lift), Q(u1, y0, lift), Q(u1, y1, lift), Q(u0, y1, lift)], props);
  const frame = 16;
  const rail = 26; // traverse du haut, plus large : elle porte la serrure
  const gap = 6;
  const yTop = top + rail;
  const yBot = FLOOR - base - frame;
  const dw = (W - 2 * frame - (cols - 1) * gap) / cols;
  const dh = (yBot - yTop - (rows - 1) * gap) / rows;
  const brass = "#c9973a";
  const drawers = Array.from({ length: rows * cols }, (_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const u0 = frame + c * (dw + gap);
    const y0 = yTop + r * (dh + gap);
    const um = u0 + dw / 2;
    // porte-étiquette, poignée à coquille dessous
    const lw = dw * 0.5;
    const ly = y0 + 5;
    const lh = 14;
    const py = y0 + 23;
    const cup = Array.from({ length: 9 }, (_, k): Pt3 => {
      const a = (k / 8) * Math.PI;
      return Q(um + 10 * Math.cos(a), py + 7 * Math.sin(a), 3);
    });
    // texte de l'étiquette : posé par une transformation affine sur le carton
    const a = point(Q(um - lw / 2, ly, 3));
    const bx = point(Q(um + lw / 2, ly, 3));
    const by = point(Q(um - lw / 2, ly + lh, 3));
    let text: React.ReactNode = null;
    if (a && bx && by && a.z > 0.25) {
      const m = [(bx.x - a.x) / lw, (bx.y - a.y) / lw, (by.x - a.x) / lh, (by.y - a.y) / lh];
      const ox = um - lw / 2;
      const e = a.x - m[0] * ox - m[2] * ly;
      const f = a.y - m[1] * ox - m[3] * ly;
      text = (
        <text
          transform={`matrix(${m.join(" ")} ${e} ${f})`}
          x={um}
          y={ly + 10.5}
          textAnchor="middle"
          fontSize="10"
          fontStyle="italic"
          fontWeight="700"
          fontFamily="Georgia, serif"
          fill="#3a2614"
        >
          {CAB_LABELS[i]}
        </text>
      );
    }
    // à-coup du tiroir qui bute : vers nous (le long de -X), en pixels écran
    const p0 = point(Q(um, y0 + dh / 2));
    const p1 = point(Q(um, y0 + dh / 2, 7));
    const tug = p0 && p1 ? { "--tx": `${p1.x - p0.x}px`, "--ty": `${p1.y - p0.y}px` } : {};
    const shaking = rattle?.i === i;
    return (
      <g
        key={shaking ? `${i}-${rattle.n}` : i}
        className={shaking ? "of-drawer is-rattling" : "of-drawer"}
        style={{ ...(tug as React.CSSProperties), cursor: active ? "pointer" : undefined }}
        onClick={
          active
            ? (ev) => {
                ev.stopPropagation();
                playEffect("porte-fermee");
                setRattle((o) => ({ i, n: (o?.n ?? 0) + 1 }));
              }
            : undefined
        }
      >
        {quad(`dr${i}`, u0, y0, u0 + dw, y0 + dh, 2, { fill: (r + c) % 2 ? "#7a2a1a" : "#742818" })}
        {quad(`dri${i}`, u0 + 3, y0 + 3, u0 + dw - 3, y0 + dh - 3, 2, { fill: "#86331f" })}
        {quad(`drs${i}`, u0, y0 + dh - 2, u0 + dw, y0 + dh, 2, { fill: "#000", opacity: 0.25 })}
        {quad(`lb${i}`, um - lw / 2 - 2, ly - 2, um + lw / 2 + 2, ly + lh + 2, 3, { fill: brass })}
        {quad(`lc${i}`, um - lw / 2, ly, um + lw / 2, ly + lh, 3, { fill: "#efe2c2" })}
        {text}
        {shape(`cup${i}`, cup, { fill: brass })}
        {quad(`cupt${i}`, um - 11, py - 1.5, um + 11, py + 1, 3, { fill: "#e3b65a" })}
      </g>
    );
  });
  return (
    <g>
      <style>{`
        .of-drawer.is-rattling { animation: of-drawer-tug 0.45s ease-out; }
        @keyframes of-drawer-tug {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(var(--tx), var(--ty)); }
          40% { transform: translate(0, 0); }
          60% { transform: translate(calc(var(--tx) * 0.5), calc(var(--ty) * 0.5)); }
          80% { transform: translate(0, 0); }
        }
      `}</style>
      {/* ombre au sol, piètement (ceinture + deux pieds avant, ceux du fond sont cachés), caisse, plateau */}
      {shape("cabShadow", [[X0 - 10, FLOOR, d1 - 0.03], [SIDE, FLOOR, d1 - 0.03], [SIDE, FLOOR, d2 + 0.03], [X0 - 10, FLOOR, d2 + 0.03]], { fill: "#000", opacity: 0.3 })}
      {shape("cabUnder", [[X0 + 6, FLOOR - base, d1], [SIDE, FLOOR - base, d1], [SIDE, FLOOR - base, d2], [X0 + 6, FLOOR - base, d2]], { fill: "#1e1008" })}
      {[d1 + 0.004, d2 - 0.04].map((e, k) =>
        box(`cabLeg${k}`, X0 + 4, X0 + 22, FLOOR - base, FLOOR, e, e + 0.036, { front: "#5a1e12", top: "#5a1e12", side: "#3e140c" }),
      )}
      {box("cabApron", X0 + 2, SIDE, FLOOR - base, FLOOR - base + 22, d1, d2, { front: "#5a1e12", top: "#5a1e12", side: "#3e140c" })}
      {box("cab", X0, SIDE, top, FLOOR - base, d1, d2, wood)}
      {quad("cabBand", 6, FLOOR - base - 8, W - 6, FLOOR - base - 2, 1, { fill: "#6a2416" })}
      {box("cabTop", X0 - 10, SIDE, top - 14, top, d1 - 0.024, d2 + 0.024, { front: "#6a2416", top: "#8e3b24", side: "#5a1e12" })}
      {/* la serrure unique : entrée en laiton au milieu de la traverse du haut */}
      {quad("lockPlate", W / 2 - 9, top + 6, W / 2 + 9, top + 21, 1, { fill: brass })}
      {shape(
        "lockHole",
        Array.from({ length: 8 }, (_, k): Pt3 => {
          const t = (k / 8) * Math.PI * 2;
          return Q(W / 2 + 2.6 * Math.cos(t), top + 11.5 + 2.6 * Math.sin(t), 1.5);
        }),
        { fill: "#1e0c06" },
      )}
      {quad("lockSlot", W / 2 - 1, top + 12, W / 2 + 1, top + 17.5, 1.5, { fill: "#1e0c06" })}
      {drawers}
    </g>
  );
}

// Bannette à courrier en noyer posée sur le plateau du classeur (côté droit vu de face) : un bac bas,
// ouvert dessus. Quand le courrier d'info du Père Noël a été lu, il y est rangé : enveloppe crème au
// timbre rouge, un coin qui dépasse ; la toucher → la lettre dépliée (MailLetter reread).
function LetterTray({ shape, point, hasMail, onOpen }: { shape: Shape; point: PointFn; hasMail: boolean; onOpen?: () => void }) {
  const box = makeBox(shape);
  const { d2, deep, top } = CAB;
  const X0 = SIDE - deep;
  const y0 = top - 14; // dessus du plateau du classeur
  const h = 7; // hauteur des rebords (bas : la lettre se voit d'en haut)
  const x1 = X0 + 4;
  const x2 = X0 + 84;
  // le long du meuble : u de gauche à droite vu de face (d décroissant)
  const u1 = 200;
  const u2 = 318;
  const e1 = d2 - u2 / U;
  const e2 = d2 - u1 / U;
  const rim = 4; // épaisseur des rebords
  const walnut = { front: "#4a2814", top: "#6b3c1e", side: "#371d0e" };
  // lettre posée à plat dans le bac, légèrement de biais, un coin qui dépasse vers nous
  const L = (a: number, b: number): Pt3 => {
    const t = 0.12;
    const ca = Math.cos(t);
    const sa = Math.sin(t);
    const cx = (x1 + x2) / 2 - 4;
    const cu = (u1 + u2) / 2;
    return [cx + a * ca - b * sa, y0 - h - 0.6, d2 - (cu + a * sa + b * ca) / U];
  };
  const stamp = point(L(-29, 34));
  return (
    <g
      className="of-tray"
      onClick={
        onOpen &&
        ((e) => {
          e.stopPropagation();
          onOpen();
        })
      }
      role={onOpen ? "button" : undefined}
      aria-label={onOpen ? "Relire le courrier du Père Noël" : undefined}
      style={{ cursor: onOpen ? "pointer" : undefined }}
      pointerEvents={onOpen ? undefined : "none"}
    >
      {shape("trayShadow", [[x1 - 4, y0 - 0.3, e1 - 0.01], [x2 + 2, y0 - 0.3, e1 - 0.01], [x2 + 2, y0 - 0.3, e2 + 0.01], [x1 - 4, y0 - 0.3, e2 + 0.01]], { fill: "#000", opacity: 0.3 })}
      {/* fond du bac, puis les rebords (le plus loin d'abord) */}
      {shape("trayFloor", [[x1, y0 - 3, e1], [x2, y0 - 3, e1], [x2, y0 - 3, e2], [x1, y0 - 3, e2]], { fill: "#2a1508" })}
      {box("trayBack", x2 - rim, x2, y0 - h, y0, e1, e2, walnut)}
      {box("trayEnd1", x1, x2, y0 - h, y0, e1, e1 + rim / U, walnut)}
      {box("trayEnd2", x1, x2, y0 - h, y0, e2 - rim / U, e2, walnut)}
      {/* rebord avant */}
      {box("trayFront", x1, x1 + rim, y0 - h, y0, e1, e2, walnut)}
      {/* la lettre, à plat au ras des rebords, un peu de biais (elle dépasse un peu du bac) */}
      {hasMail && (
        <g>
          {shape("mail", [L(-40, -46), L(40, -46), L(40, 46), L(-40, 46)], { fill: "#fffdf3", stroke: "#cfc4a8", strokeWidth: 0.6 })}
          {shape("mailFold", [L(-40, -46), L(0, 0), L(40, -46)], { fill: "none", stroke: "#cfc4a8", strokeWidth: 0.6 })}
          {shape("mailStamp", [L(-36, 26), L(-22, 26), L(-22, 42), L(-36, 42)], { fill: "#c0161f" })}
          {stamp && <circle cx={stamp.x} cy={stamp.y} r={Math.max(0.5, 1.6 * stamp.s)} fill="#ffd166" />}
          {(() => {
            const c = point(L(0, 0));
            return c && <circle cx={c.x} cy={c.y} r={Math.max(0.8, 4.5 * c.s)} fill="#a3121b" />;
          })()}
        </g>
      )}
    </g>
  );
}

// Étagère murale en acajou au-dessus du classeur (mur de droite), sur deux consoles en laiton, avec
// quelques bibelots : vieux livres entre deux serre-livres, sablier, casse-noisette, pendulette de voyage
// (à l'heure). Pur décor. Les bibelots sont dessinés de face, chacun posé sur un plan parallèle au mur par
// une transformation affine calculée à son pied (petits objets : l'écart avec la vraie perspective ne se
// voit pas). L'étagère est au-dessus des yeux : on en voit le dessous, pas le dessus.
const SHELF = { d1: CAM - 0.3, d2: CAM + 0.3, deep: 62, y: -95, thick: 10 };

function WallShelf({ shape, point, now }: { shape: Shape; point: (p: Pt3) => { x: number; y: number; s: number; z: number } | null; now: Date }) {
  const { d1, d2, deep, y, thick } = SHELF;
  const X0 = SIDE - deep;
  const W = (d2 - d1) * U;
  const XB = SIDE - deep * 0.5; // plan des bibelots : au milieu de la tablette
  // u (0 → W) de gauche à droite vue de face (vers l'entrée, d décroissant)
  const at = (u: number, yy: number, X = XB): Pt3 => [X, yy, d2 - u / U];
  // repère local d'un bibelot : origine au milieu de son pied, y vers le bas, 1 unité = 1 unité de X
  const place = (u: number) => {
    const a = point(at(u, y));
    const bx = point(at(u + 10, y));
    const by = point(at(u, y + 10));
    if (!a || !bx || !by || a.z < 0.25) return null;
    return `matrix(${(bx.x - a.x) / 10} ${(bx.y - a.y) / 10} ${(by.x - a.x) / 10} ${(by.y - a.y) / 10} ${a.x} ${a.y})`;
  };
  // tablette : façade, dessous ; consoles en laiton (dans des plans perpendiculaires au mur)
  const face = shape("shFront", [at(0, y, X0), at(W, y, X0), at(W, y + thick, X0), at(0, y + thick, X0)], { fill: "#6a2416" });
  const under = shape("shUnder", [at(0, y + thick, X0), at(W, y + thick, X0), at(W, y + thick, SIDE), at(0, y + thick, SIDE)], { fill: "#2e0d05" });
  const lip = shape("shLip", [at(0, y + thick - 2.5, X0 - 0.5), at(W, y + thick - 2.5, X0 - 0.5), at(W, y + thick, X0 - 0.5), at(0, y + thick, X0 - 0.5)], {
    fill: "#8e3b24",
  });
  const brackets = [34, W - 34].map((u) =>
    shape(
      `shBr${u}`,
      Array.from({ length: 10 }, (_, k): Pt3 => {
        // équerre galbée : le long du dessous de la tablette, puis courbe jusqu'au mur
        const t = k / 9;
        const X = X0 + 6 + (SIDE - X0 - 6) * (1 - Math.cos((t * Math.PI) / 2));
        const yy = y + thick + 54 * Math.sin((t * Math.PI) / 2);
        return [X, yy, d2 - u / U];
      }).concat([[SIDE, y + thick, d2 - u / U]]),
      { fill: "#b88a2e" },
    ),
  );
  const shadow = shape("shShadow", [at(-6, y + thick, SIDE - 0.5), at(W + 6, y + thick, SIDE - 0.5), at(W + 6, y + thick + 26, SIDE - 0.5), at(-6, y + thick + 26, SIDE - 0.5)], {
    fill: "#000",
    opacity: 0.22,
  });

  // heure de la pendulette
  const hA = (((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2;
  const mA = (now.getMinutes() / 60) * Math.PI * 2;
  const books: [number, number, string][] = [
    [13, 64, "#5a1414"],
    [10, 58, "#1e3a2a"],
    [15, 70, "#3a2412"],
    [11, 61, "#1c2a44"],
    [13, 66, "#6a3a14"],
    [9, 55, "#4a1a2a"],
  ];
  let bx0 = -44;
  const T = [place(48), place(122), place(178), place(244)];
  return (
    <g pointerEvents="none">
      {shadow}
      {/* livres anciens entre deux serre-livres en laiton */}
      {T[0] && (
        <g transform={T[0]}>
          <path d="M-52 0 V-34 Q-52 -38 -48 -38 H-46 V0 Z" fill="#b88a2e" />
          {books.map(([w, h, c], i) => {
            const x = bx0;
            bx0 += w + 0.6;
            return (
              <g key={i}>
                <rect x={x} y={-h} width={w} height={h} rx="1.2" fill={c} />
                <rect x={x} y={-h} width={w * 0.28} height={h} fill="#000" opacity="0.18" />
                <rect x={x + w * 0.7} y={-h} width={w * 0.12} height={h} fill="#fff" opacity="0.08" />
                {[0.12, 0.2, 0.8, 0.88].map((f) => (
                  <rect key={f} x={x} y={-h + h * f} width={w} height="1.6" fill="#c9a050" opacity="0.85" />
                ))}
                <rect x={x + 2} y={-h + h * 0.38} width={w - 4} height={h * 0.14} rx="0.6" fill="#1a0c06" opacity="0.55" />
              </g>
            );
          })}
          <path d={`M${bx0 + 2} 0 V-34 Q${bx0 + 2} -38 ${bx0 + 6} -38 H${bx0 + 8} V0 Z`} fill="#a87a24" />
        </g>
      )}
      {/* sablier : montants tournés, ampoules de verre, sable qui s'écoule */}
      {T[1] && (
        <g transform={T[1]}>
          <rect x="-17" y="-5" width="34" height="5" rx="1.5" fill="#4a1709" />
          <rect x="-17" y="-55" width="34" height="5" rx="1.5" fill="#5a1e0e" />
          <path d="M-12 -50 Q-12 -32 -1.5 -27.5 Q-12 -23 -12 -5 H12 Q12 -23 1.5 -27.5 Q12 -32 12 -50 Z" fill="#dfeef0" opacity="0.35" />
          <path d="M-7 -38 Q-4 -31 -1 -28.5 H1 Q4 -31 7 -38 Z" fill="#d9b46a" />
          <rect x="-0.5" y="-28" width="1" height="20" fill="#d9b46a" opacity="0.8" />
          <path d="M-10 -5 Q-6 -13 0 -14 Q6 -13 10 -5 Z" fill="#d9b46a" />
          <path d="M-12 -50 Q-12 -32 -1.5 -27.5 Q-12 -23 -12 -5" fill="none" stroke="#fff" strokeWidth="0.8" opacity="0.5" />
          {[-15, 15].map((x) => (
            <rect key={x} x={x - 1.5} y="-50" width="3" height="45" rx="1.5" fill="#6e2a14" />
          ))}
        </g>
      )}
      {/* casse-noisette : bottes, pantalon blanc, veste rouge à boutons dorés, barbe, haut bonnet noir */}
      {T[2] && (
        <g transform={T[2]}>
          <rect x="-11" y="-4" width="22" height="4" rx="1" fill="#2a1a0c" />
          <rect x="-9" y="-16" width="7" height="12" fill="#141414" />
          <rect x="2" y="-16" width="7" height="12" fill="#141414" />
          <rect x="-9" y="-28" width="18" height="13" fill="#eae4d6" />
          <rect x="-10" y="-50" width="20" height="23" rx="2" fill="#b0161c" />
          <rect x="-10" y="-33" width="20" height="3" fill="#1a1a1a" />
          <rect x="-1.5" y="-33" width="3" height="3" fill="#d9a640" />
          {[-46, -41, -37].map((yy) => (
            <circle key={yy} cx="0" cy={yy} r="1" fill="#e8c060" />
          ))}
          <rect x="-14" y="-49" width="4" height="15" rx="2" fill="#b0161c" />
          <rect x="10" y="-49" width="4" height="15" rx="2" fill="#b0161c" />
          <rect x="-6" y="-63" width="12" height="13" rx="2" fill="#f2c8a8" />
          <path d="M-6.5 -55 Q0 -45 6.5 -55 V-51 Q0 -44 -6.5 -51 Z" fill="#f4f1ea" />
          <rect x="-3" y="-54" width="6" height="2" fill="#7a1a1a" />
          <circle cx="-2.4" cy="-58.5" r="0.9" fill="#1a1a1a" />
          <circle cx="2.4" cy="-58.5" r="0.9" fill="#1a1a1a" />
          <rect x="-7" y="-80" width="14" height="18" rx="1.5" fill="#161616" />
          <rect x="-7" y="-66" width="14" height="2.5" fill="#d9a640" />
          <circle cx="0" cy="-73" r="2" fill="#d9a640" />
          <path d="M0 -80 q2 -6 -1 -9 q3 3 1 9" fill="#e8e0c8" />
        </g>
      )}
      {/* pendulette de voyage en laiton, à l'heure */}
      {T[3] && (
        <g transform={T[3]}>
          <rect x="-16" y="-4" width="32" height="4" rx="1" fill="#8a5f16" />
          <rect x="-14" y="-44" width="28" height="40" rx="2" fill="#c9962f" />
          <rect x="-14" y="-44" width="5" height="40" fill="#f0cf72" opacity="0.6" />
          <rect x="9" y="-44" width="5" height="40" fill="#6a4410" opacity="0.5" />
          <rect x="-16" y="-48" width="32" height="5" rx="1.5" fill="#d9a640" />
          <path d="M-9 -48 Q-9 -58 0 -58 Q9 -58 9 -48" fill="none" stroke="#b88a2e" strokeWidth="2.2" />
          <rect x="-10" y="-40" width="20" height="22" rx="1" fill="#2a1a06" opacity="0.35" />
          <circle cx="0" cy="-29" r="9" fill="#f4ecd6" />
          {Array.from({ length: 12 }, (_, k) => {
            const a = (k / 12) * Math.PI * 2;
            return <circle key={k} cx={7.3 * Math.sin(a)} cy={-29 - 7.3 * Math.cos(a)} r={k % 3 ? 0.45 : 0.8} fill="#3a2a1a" />;
          })}
          <line x1="0" y1="-29" x2={4.2 * Math.sin(hA)} y2={-29 - 4.2 * Math.cos(hA)} stroke="#1a1208" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="0" y1="-29" x2={6.6 * Math.sin(mA)} y2={-29 - 6.6 * Math.cos(mA)} stroke="#1a1208" strokeWidth="0.8" strokeLinecap="round" />
          <circle cx="0" cy="-29" r="0.9" fill="#b88a2e" />
          <rect x="-10" y="-15" width="20" height="8" rx="1" fill="#2a1a06" opacity="0.25" />
        </g>
      )}
      {brackets}
      {under}
      {face}
      {lip}
    </g>
  );
}

// Ordinateur hybride (tablette à béquille + clavier détachable), posé sur le sous-main du bureau.
// Sur ordinateur, on s'en sert en mode portable : clavier-couverture en tissu posé devant l'écran ; sur
// téléphone, en mode tablette : sans clavier (`tablet`). Échelle : ≈ 36 × 24 cm, écran ≈ 22 cm de haut,
// posé sur sa béquille, incliné de 22° vers l'arrière. Écran allumé (ScreenArt, recopié sur la dalle en
// perspective). Le toucher → gros plan de l'écran (onOpen).
const LAPTOP = { x: 60, h: 2.4, lid: 78, tilt: (22 * Math.PI) / 180 };
const KEY_ROWS = 5;
const KEY_COLS = 14;

/** écran tactile (téléphone, tablette) : l'ordinateur du bureau s'utilise alors en mode tablette */
function useTouchDevice() {
  return useSyncExternalStore(
    (f) => {
      const m = window.matchMedia("(pointer: coarse)");
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    },
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}

function Laptop({ shape, point, now, mode, tablet, onOpen }: { shape: Shape; point: PointFn; now: Date; mode: PcMode; tablet: boolean; onOpen: () => void }) {
  const box = makeBox(shape);
  const { top, d1 } = DESK;
  // tablette (téléphone) : debout en portrait sur sa béquille ; ordinateur : paysage, clavier devant
  const geom = tablet ? SCREEN_PORTRAIT : SCREEN_LANDSCAPE;
  const { h, tilt } = LAPTOP;
  const X = tablet ? 40 : LAPTOP.x;
  const H = tablet ? LAPTOP.x * 2 * 0.98 : LAPTOP.lid;
  const d0 = d1 + 0.14; // bord avant du clavier
  const d2 = d1 + 0.3; // pied de l'écran (posé sur le bureau, derrière le clavier)
  const hingeY = top;
  const coverY = top - h; // dessus du clavier-couverture
  // point de l'écran : u en X, v de 0 (charnière) à 1 (haut), z : décalage vers nous (négatif : vers l'arrière)
  const lid = (u: number, v: number, z = 0): Pt3 => [u, hingeY - v * H * Math.cos(tilt), d2 + (v * H * Math.sin(tilt)) / U - z];
  const lidQuad = (u1: number, v1: number, u2: number, v2: number, z = 0): Pt3[] => [lid(u1, v1, z), lid(u2, v1, z), lid(u2, v2, z), lid(u1, v2, z)];
  // rectangle à plat (dessus de la base, ou du bureau)
  const onTop = (Y: number, x1: number, x2: number, e1: number, e2: number): Pt3[] => [
    [x1, Y, e1],
    [x2, Y, e1],
    [x2, Y, e2],
    [x1, Y, e2],
  ];
  const deckY = coverY - 0.2;
  const fabric = { front: "#3a414c", top: "#4a5361", side: "#2c323b" };
  // touches : rangées de l'arrière (près de l'écran) vers l'avant ; la dernière porte la barre d'espace
  const kb = { x1: -X + 7, x2: X - 7, e1: d2 - 0.11, e2: d2 - 0.03 };
  const kw = (kb.x2 - kb.x1) / KEY_COLS;
  const kd = (kb.e2 - kb.e1) / KEY_ROWS;
  const keys: React.ReactNode[] = [];
  for (let r = 0; r < KEY_ROWS; r++) {
    const e2 = kb.e2 - r * kd - kd * 0.14;
    const e1 = kb.e2 - (r + 1) * kd + kd * 0.14;
    const cells: [number, number][] =
      r === KEY_ROWS - 1
        ? [
            [0, 1.4],
            [1.4, 2.6],
            [2.6, 3.8],
            [3.8, 10.2],
            [10.2, 11.4],
            [11.4, 12.6],
            [12.6, 14],
          ]
        : Array.from({ length: KEY_COLS }, (_, c) => [c, c + 1]);
    cells.forEach(([a, b], i) => keys.push(shape(`k${r}-${i}`, onTop(deckY - 0.3, kb.x1 + a * kw + 0.9, kb.x1 + b * kw - 0.9, e1, e2), { fill: "#1d2027" })));
  }
  // la dalle : coins (haut gauche, haut droit, bas gauche) à l'écran → transformation affine du dessin de
  // l'écran (160 × 100) ; l'écran nous fait presque face, la perspective y est négligeable
  const g = { u: X - 5, v1: tablet ? 0.045 : 0.07, v2: tablet ? 0.96 : 0.94 };
  const p00 = point(lid(-g.u, g.v2, 0.002));
  const p10 = point(lid(g.u, g.v2, 0.002));
  const p01 = point(lid(-g.u, g.v1, 0.002));
  const halo = point(lid(0, 0.55, 0.01));
  const cam = point(lid(0, 0.975, 0.003));
  return (
    <g
      className="of-laptop"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      role="button"
      aria-label="Regarder l'écran de l'ordinateur"
      style={{ cursor: "zoom-in" }}
    >
      {/* lueur de l'écran sur le mur et ombre portée sur le sous-main */}
      {halo && <circle cx={halo.x} cy={halo.y} r={160 * halo.s} fill="url(#of-screenglow)" pointerEvents="none" />}
      {shape("lpShadow2", onTop(top - 0.2, -X - 12, X + 12, (tablet ? d2 - 0.04 : d0) - 0.03, d2 + 0.12), { fill: "#000", opacity: 0.12 })}
      {shape("lpShadow", onTop(top - 0.25, -X - 3, X + 3, (tablet ? d2 - 0.01 : d0) - 0.008, d2 + 0.08), { fill: "#000", opacity: 0.3 })}
      {/* béquille, dépliée derrière l'écran (on n'en voit que la tranche, par-dessus le sous-main) */}
      {shape("lpStand", [lid(-X + 2, 0.55, -0.01), lid(X - 2, 0.55, -0.01), [X - 2, top - 0.3, d2 + 0.11], [-X + 2, top - 0.3, d2 + 0.11]], { fill: "#9ea3ab" })}
      {/* clavier-couverture en tissu (mode portable), touches, pavé tactile */}
      {!tablet && (
        <>
          {box("lpCover", -X, X, coverY, top, d0, d2 - 0.012, fabric)}
          {keys}
          {shape("lpPad", onTop(deckY, -22, 22, d0 + 0.012, d0 + 0.05), { fill: "#5a6472", stroke: "#2c323b", strokeWidth: 0.5 })}
          {/* charnière aimantée qui rejoint le bas de l'écran */}
          {shape("lpFold", [[-X, coverY, d2 - 0.012], [X, coverY, d2 - 0.012], lid(X, 0.03, 0.004), lid(-X, 0.03, 0.004)], { fill: "#2c323b" })}
        </>
      )}
      {/* écran : tranche (vue d'en haut, magnésium), cadre noir, dalle, reflet, webcam */}
      {shape("lpEdge", [lid(-X, 1), lid(X, 1), lid(X, 1, -0.012), lid(-X, 1, -0.012)], { fill: "#b9bdc5" })}
      {shape("lpBezel", lidQuad(-X, 0, X, 1), { fill: "#101114" })}
      {p00 && p10 && p01 && (
        <g transform={`matrix(${(p10.x - p00.x) / geom.w} ${(p10.y - p00.y) / geom.w} ${(p01.x - p00.x) / geom.h} ${(p01.y - p00.y) / geom.h} ${p00.x} ${p00.y})`}>
          <ScreenArt id="of-mini" now={now} mode={mode} geom={geom} />
        </g>
      )}
      {shape("lpShine", [lid(-g.u, g.v2, 0.003), lid(-g.u + 44, g.v2, 0.003), lid(-g.u + 14, g.v1, 0.003), lid(-g.u, g.v1, 0.003)], { fill: "#fff", opacity: 0.07 })}
      {cam && <circle cx={cam.x} cy={cam.y} r={Math.max(0.6, 1.3 * cam.s)} fill="#26282e" />}
    </g>
  );
}

// Écran de verrouillage (160 × 100) : nuit de Noël enneigée, heure et date du jour, « Verrouillé ».
// `id` : préfixe des dégradés (le dessin sert deux fois : sur le bureau et en gros plan).
const STARS: [number, number, number][] = [
  [12, 10, 0.6],
  [30, 22, 0.4],
  [48, 8, 0.5],
  [70, 16, 0.4],
  [104, 9, 0.6],
  [118, 26, 0.4],
  [146, 12, 0.5],
  [22, 34, 0.35],
  [140, 36, 0.35],
  [88, 5, 0.4],
];
const FIRS: [number, number, number][] = [
  [18, 70, 9],
  [27, 72, 6],
  [128, 66, 10],
  [139, 69, 7],
  [146, 71, 5],
];
type PcMode = "lock" | "login" | "desktop";

// mode : "lock" écran de verrouillage ; "login" fond assombri (la saisie du mot de passe, en HTML, est
// posée par-dessus dans le gros plan) ; "desktop" session ouverte : bureau vide et barre des tâches.
// geom : écran en paysage (160 × 100, ordinateur) ou en portrait (100 × 150, tablette au téléphone)
function ScreenArt({ id, now, mode = "lock", bare = false, geom }: { id: string; now: Date; mode?: PcMode; bare?: boolean; geom: ScreenGeom }) {
  const time = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const date = now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const font = "'Segoe UI', Helvetica, Arial, sans-serif";
  const { w: W, h: H } = geom;
  // corbeille pleine (papiers qui dépassent) tant qu'elle n'a pas été vidée
  const { binEmptied } = useGameFile();
  const sx = W / 160; // étoiles, sapins et collines : dessinés pour 160 de large
  const dy = H - 100; // collines et sapins posés en bas
  const clockY = H > W ? H * 0.3 : 38;
  return (
    <g>
      <defs>
        <clipPath id={`${id}-clip`}>
          <rect width={W} height={H} />
        </clipPath>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#081330" />
          <stop offset="0.7" stopColor="#24457a" />
          <stop offset="1" stopColor="#3d66a0" />
        </linearGradient>
        <radialGradient id={`${id}-moon`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f4efd8" stopOpacity="0.45" />
          <stop offset="1" stopColor="#f4efd8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width={W} height={H} fill={`url(#${id}-sky)`} />
        {STARS.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x * sx} cy={y * (H > W ? 1.3 : 1)} r={r} fill="#fff" opacity="0.8" />
        ))}
        <circle cx={W - 28 * Math.max(sx, 0.8)} cy="20" r="16" fill={`url(#${id}-moon)`} />
        <circle cx={W - 28 * Math.max(sx, 0.8)} cy="20" r="5.5" fill="#f4efd8" />
        {/* collines enneigées et sapins (en bas) */}
        <g transform={`translate(0 ${dy}) scale(${sx} 1)`}>
          <path d="M0 74 Q30 62 62 70 T120 66 T160 64 V100 H0Z" fill="#c9d6ea" />
        </g>
        {FIRS.map(([x, y, s]) => (
          <path key={x} d={`M${x * sx} ${y + dy - s * 1.6} L${x * sx + s * 0.55} ${y + dy} H${x * sx - s * 0.55}Z`} fill="#16352a" />
        ))}
        <g transform={`translate(0 ${dy}) scale(${sx} 1)`}>
          <path d="M0 84 Q40 74 84 82 T160 78 V100 H0Z" fill="#eef3fa" />
        </g>
        {/* fond d'écran peint (village enneigé sous la lune) par-dessus le dessin ci-dessus, qui reste en secours
            si l'image manque : une image par format, aux proportions de l'écran (docs/prompt-fond-ecran.md) */}
        <image href={H > W ? "/pc/fond-portrait.jpg" : "/pc/fond-paysage.jpg"} width={W} height={H} preserveAspectRatio="xMidYMid slice" />
        {mode === "login" && <rect width={W} height={H} fill="#050b1c" opacity="0.6" />}
        {mode === "login" && !bare && (
          <g transform={`translate(${W / 2 - 80} ${H / 2 - 50})`}>
            {/* avatar et champ, dessinés aussi pour la vue de loin (le gros plan les recouvre en HTML) */}
            <circle cx="80" cy="34" r="9" fill="#3d66a0" />
            <circle cx="80" cy="31" r="3.4" fill="#dfe8ff" />
            <path d="M73.5 40 a6.5 5.5 0 0 1 13 0Z" fill="#dfe8ff" />
            <rect x="56" y="56" width="48" height="7" rx="1.5" fill="#fff" opacity="0.9" />
          </g>
        )}
        {mode === "desktop" && (
          <g fontFamily={font}>
            <rect width={W} height={H} fill="#0b1838" opacity="0.15" />
            {/* icônes du bureau : le navigateur Internet, deux dossiers, la corbeille (dans le gros plan,
                DesktopOverlay pose des boutons transparents par-dessus, aux mêmes places : deskIcon) */}
            {DESK_ICONS.map((label, i) => (
              <g key={label} transform={`translate(${deskIcon(i, geom).x} ${deskIcon(i, geom).y})`}>
                {label === "Internet" ? (
                  <>
                    <circle cx="8" cy="7" r="5.4" fill="#3d8be0" />
                    <ellipse cx="8" cy="7" rx="2.4" ry="5.4" stroke="#cfe6ff" strokeWidth="0.5" fill="none" />
                    <path d="M2.6 7 h10.8 M8 1.6 v10.8 M3.6 4.3 h8.8 M3.6 9.7 h8.8" stroke="#cfe6ff" strokeWidth="0.5" fill="none" />
                  </>
                ) : label !== "Corbeille" ? (
                  <>
                    <path d="M2 2 h4 l1.5 1.5 h6.5 v8 h-12z" fill="#e8b84a" />
                    <rect x="2" y="4.5" width="12" height="7" fill="#f6cf6a" />
                  </>
                ) : (
                  <>
                    <path d="M4 3 h8 l-1 9 h-6z M3 2 h10 v1.2 h-10z" fill="#c9d6ea" />
                    {/* papiers froissés qui dépassent tant que la corbeille n'a pas été vidée */}
                    {!binEmptied && <path d="M5.2 2 q1.2 -1.8 2.6 -0.4 q1 -1.4 2.4 0 q0.9 -1 1.6 0.4z" fill="#f4f6fa" />}
                  </>
                )}
                {/* liseré sombre : le nom reste lisible sur la neige claire du fond d'écran */}
                <text x="8" y="15.5" textAnchor="middle" fontSize="2.8" fill="#fff" stroke="#0b1838" strokeWidth="0.55" strokeLinejoin="round" paintOrder="stroke">
                  {label}
                </text>
              </g>
            ))}
            {/* barre des tâches */}
            <rect y={H - TASKBAR_H} width={W} height={TASKBAR_H} fill="#0b1226" opacity="0.88" />
            <rect x={W / 2 - 5.5} y={H - TASKBAR_H + 1.3} width="4.4" height="4.4" rx="0.6" fill="#6aa8ff" />
            <rect x={W / 2 + 1} y={H - TASKBAR_H + 1.3} width="4.4" height="4.4" rx="0.6" fill="#e8b84a" />
            <text x={W - 5} y={H - 2.4} textAnchor="end" fontSize="2.8" fill="#fff">
              {time}
            </text>
          </g>
        )}
        {mode === "lock" && (
          <g fontFamily={font}>
            {/* heure, date, verrou */}
            <text x={W / 2} y={clockY} textAnchor="middle" fontSize="21" fontWeight="300" fill="#fff">
              {time}
            </text>
            <text x={W / 2} y={clockY + 9} textAnchor="middle" fontSize="5" fill="#dfe8ff">
              {date}
            </text>
            <g transform={`translate(${W / 2 - 19} ${H - 12})`}>
              <rect width="38" height="7.5" rx="3.75" fill="#0b1838" opacity="0.45" />
              <rect x="5.5" y="3.5" width="3.4" height="2.6" rx="0.4" fill="#fff" />
              <path d="M6.2 3.5 V2.7 a1 1 0 0 1 2 0 V3.5" fill="none" stroke="#fff" strokeWidth="0.55" />
              <text x="11" y="5.4" fontSize="3.6" fill="#fff">
                Verrouillé
              </text>
            </g>
          </g>
        )}
      </g>
    </g>
  );
}

// Gros plan : l'ordinateur vu de face, de près (écran entier)
// Écran verrouillé : le toucher → saisie du mot de passe (champ HTML posé sur la dalle, clavier du
// téléphone ou de l'ordinateur) ; bon mot de passe → session ouverte ; faux → le champ tremble.
function LaptopZoomArt({ now, mode, setMode, tablet, onGame }: { now: Date; mode: PcMode; setMode: (m: PcMode) => void; tablet: boolean; onGame?: (id: GameId) => void }) {
  // tablette (téléphone) : tenue en portrait ; ordinateur : paysage
  const geom = tablet ? SCREEN_PORTRAIT : SCREEN_LANDSCAPE;
  return (
    <div className="lpz-wrap" onClick={(e) => e.stopPropagation()}>
      <LaptopZoomSvg now={now} mode={mode} tablet={tablet} geom={geom} onScreen={() => mode === "lock" && setMode("login")} />
      {mode === "login" && <LoginBox geom={geom} onOk={() => setMode("desktop")} onCancel={() => setMode("lock")} />}
      {mode === "desktop" && <DesktopOverlay now={now} geom={geom} onGame={onGame} />}
      <style jsx global>{`
        .lpz-wrap {
          position: relative;
        }
        /* tablette en portrait : le gros plan tient dans la hauteur de l'écran */
        .hi-zoom-card.is-portrait {
          width: min(94vw, 420px, calc((100dvh - var(--header-height) - 8rem) * 300 / 440));
        }
        .lpz-screen {
          cursor: pointer;
        }
        /* unité --u : 1 % du grand côté de l'écran */
        .lpz-login {
          position: absolute;
          container-type: size;
          --u: 1.196cqmax;
        }
        .lpz-login.is-portrait {
          --u: 1.15cqmax;
        }
        .lpz-login-in {
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: calc(2.2 * var(--u));
          font-family: "Segoe UI", Helvetica, Arial, sans-serif;
          color: #fff;
        }
        .lpz-avatar {
          width: calc(11 * var(--u));
          height: calc(11 * var(--u));
          border-radius: 50%;
          background: #3d66a0 radial-gradient(circle at 50% 38%, #dfe8ff 0 22%, transparent 23%);
          box-shadow: 0 0 0 calc(0.4 * var(--u)) rgba(255, 255, 255, 0.25);
          overflow: hidden;
          position: relative;
        }
        .lpz-avatar::after {
          content: "";
          position: absolute;
          left: 22%;
          right: 22%;
          bottom: -18%;
          height: 48%;
          border-radius: 50% 50% 0 0;
          background: #dfe8ff;
        }
        .lpz-name {
          font-size: calc(3.2 * var(--u));
        }
        .lpz-form {
          display: flex;
          gap: calc(0.8 * var(--u));
        }
        .lpz-form.is-wrong {
          animation: lpz-shake 0.4s;
        }
        @keyframes lpz-shake {
          20%, 60% { transform: translateX(-calc(1.6 * var(--u))); }
          40%, 80% { transform: translateX(calc(1.6 * var(--u))); }
        }
        .lpz-form input {
          width: calc(30 * var(--u));
          font-size: calc(3 * var(--u));
          padding: calc(1 * var(--u)) calc(1.6 * var(--u));
          border: none;
          border-radius: calc(0.8 * var(--u));
          background: rgba(255, 255, 255, 0.92);
          color: #111;
          outline: none;
        }
        .lpz-form button {
          font-size: calc(3 * var(--u));
          padding: 0 calc(2 * var(--u));
          border: none;
          border-radius: calc(0.8 * var(--u));
          background: #3d66a0;
          color: #fff;
          cursor: pointer;
        }
        .lpz-msg {
          font-size: calc(2.4 * var(--u));
          min-height: calc(3 * var(--u));
          color: #ffd0d0;
        }
        .lpz-back {
          font-size: calc(2.2 * var(--u));
          background: none;
          border: none;
          color: #dfe8ff;
          text-decoration: underline;
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}

function LoginBox({ geom, onOk, onCancel }: { geom: ScreenGeom; onOk: () => void; onCancel: () => void }) {
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(0);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value === PC_PASSWORD) {
      playEffect("interrupteur");
      onOk();
    } else {
      playEffect("cle-refus");
      setWrong((n) => n + 1);
      setValue("");
    }
  };
  return (
    <div className={`lpz-login ${geom.h > geom.w ? "is-portrait" : ""}`} style={screenBox(geom)}>
      <div className="lpz-login-in">
      <div className="lpz-avatar" />
      <div className="lpz-name">Bureau</div>
      <form className={`lpz-form ${wrong ? "is-wrong" : ""}`} key={wrong} onSubmit={submit}>
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          placeholder="Mot de passe"
          aria-label="Mot de passe"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" aria-label="Valider">
          →
        </button>
      </form>
      <div className="lpz-msg">{wrong ? "Mot de passe incorrect" : ""}</div>
      <button type="button" className="lpz-back" onClick={onCancel}>
        Annuler
      </button>
      </div>
    </div>
  );
}

function LaptopZoomSvg({ now, mode, tablet, geom, onScreen }: { now: Date; mode: PcMode; tablet: boolean; geom: ScreenGeom; onScreen: () => void }) {
  const { art: A, rect: R } = geom;
  // cadre noir autour de la dalle, tranche en magnésium autour du cadre
  const bz = { x: R.x - 12, y: R.y - 12, w: R.w + 24, h: R.h + 24 };
  return (
    <svg viewBox={`0 0 ${A.w} ${A.h}`} aria-label={tablet ? "L'écran de la tablette" : "L'écran de l'ordinateur"}>
      <defs>
        <linearGradient id="lpz-fabric" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#56606e" />
          <stop offset="1" stopColor="#2c323b" />
        </linearGradient>
      </defs>
      {/* ombre sur le bureau */}
      <ellipse cx={A.w / 2} cy={tablet ? bz.y + bz.h + 6 : 279} rx={A.w / 2 + 6} ry="7" fill="#000" opacity="0.35" />
      {/* écran : tranche (magnésium), cadre noir, dalle, webcam, reflet */}
      <rect x={bz.x - 2} y={bz.y - 2} width={bz.w + 4} height={bz.h + 4} rx="14" fill="#b9bdc5" />
      <rect x={bz.x} y={bz.y} width={bz.w} height={bz.h} rx="13" fill="#101114" />
      <svg x={R.x} y={R.y} width={R.w} height={R.h} viewBox={`0 0 ${geom.w} ${geom.h}`} preserveAspectRatio="none" className={mode === "lock" ? "lpz-screen" : undefined} onClick={onScreen}>
        <ScreenArt id="lpz" now={now} mode={mode} bare geom={geom} />
      </svg>
      <circle cx={A.w / 2} cy={bz.y + 6} r="2" fill="#26282e" />
      <circle cx={A.w / 2} cy={bz.y + 6} r="0.8" fill="#3a4a6a" />
      <path d={`M${R.x} ${R.y} H${R.x + R.w * 0.31} L${R.x + R.w * 0.12} ${R.y + R.h} H${R.x}Z`} fill="#fff" opacity="0.05" pointerEvents="none" />
      {/* mode portable : clavier-couverture en tissu vu de face (charnière aimantée puis bord avant) */}
      {!tablet && (
        <>
          <rect x="30" y="262" width="380" height="4" rx="2" fill="#2c323b" />
          <path d="M8 266 H432 L437 275 Q437 278 433 278 H7 Q3 278 3 275Z" fill="url(#lpz-fabric)" />
          <path d="M10 266.6 H430" stroke="#6a7482" strokeWidth="0.8" />
        </>
      )}
    </svg>
  );
}
