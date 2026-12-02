"use client";

import { useEffect, useState } from "react";
import RoomViewport from "./RoomViewport";
import { FLOOR, SIDE } from "./Corridor";
import { MIRROR_BOTTOM, VANITY_DEFS, Vanity } from "./Vanity";
import { BATHTUB_DEFS, Bathtub, SHOWER_TOP } from "./Bathtub";
import { WATER_DEFS } from "./water";
import { Bathrobe } from "./Bathrobe";
import { LaundryHamper } from "./LaundryHamper";
import { TowelBar } from "./TowelBar";
import { BathScale, ScaleZoomArt } from "./BathScale";
import { clearScale } from "./scaleStore";
import { ROOM, RoomShell, roomShapes, useRoomView, type RoomSkin } from "./Room";

// Salle de bain, derrière la porte « Salle de bain » du couloir (pas fermée à clé). Même volume et même
// coquille que le bureau (Room.tsx) : papier peint clair, faïence blanche en soubassement, carrelage au sol.
// Meuble-lavabo contre le mur de droite, baignoire sabot sur pieds de lion contre le mur du fond, deux
// peignoirs accrochés au mur de gauche et une corbeille à linge sale à côté ; deux serviettes sur leurs
// barres à droite du lavabo, un pèse-personne dessous. Tourné vers la porte d'entrée, la toucher ramène au couloir (ou « ← Couloir »).

// un peu plus large que le bureau (murs de côté en X = ±BATH_W au lieu de ±SIDE) : plus de recul face au
// lavabo du mur de droite
const BATH_W = Math.round(SIDE * 1.3);

const BATH_SKIN: RoomSkin = {
  id: "ba",
  defs: (
    <>
      {/* papier peint : rayures bleu pâle */}
      <pattern id="ba-paper" width="28" height="28" patternUnits="userSpaceOnUse">
        <rect width="28" height="28" fill="#c9d6d8" />
        <rect width="9" height="28" fill="#bccbce" />
      </pattern>
      {VANITY_DEFS}
      {BATHTUB_DEFS}
      {WATER_DEFS}
      <linearGradient id="ba-floor" gradientUnits="userSpaceOnUse" x1="0" y1="800" x2="0" y2="450">
        <stop offset="0" stopColor="#8f9a9a" />
        <stop offset="1" stopColor="#5a6464" />
      </linearGradient>
    </>
  ),
  paper: "url(#ba-paper)",
  // faïence blanche en quinconce, joints en perspective (Room.tsx)
  lower: "#e9eeec",
  wallTiles: { rows: 6, joint: "#9aa6a6" },
  // faïence jusqu'à quelques centimètres sous le miroir, et derrière la baignoire au-dessus de la douchette
  lowerTop: { left: MIRROR_BOTTOM + 16, right: MIRROR_BOTTOM + 16, in: MIRROR_BOTTOM + 16, far: SHOWER_TOP - 26 },
  rail: "#3f6f8a", // frise de carreaux bleus
  plinth: "#6f7a7a",
  ceil: "#2a2e2e",
  floor: "url(#ba-floor)",
  floorLines: "tiles",
  lineColor: "#3c4444",
};

export default function Bathroom({ onExit }: { onExit: () => void }) {
  const [scaleZoom, setScaleZoom] = useState(false);
  // l'objet posé sur le pèse-personne retourne dans la poche dès qu'on quitte le gros plan (ou la pièce)
  const closeScale = () => {
    clearScale();
    setScaleZoom(false);
  };
  useEffect(() => clearScale, []);
  const { V, facing, turn, busy } = useRoomView([7, 1]); // pas de vues de biais sur les coins de la baignoire
  const { shape } = roomShapes(V, BATH_W);
  const leave = () => {
    // le son et la poignée : CorridorDoor (useDoorOpening)
    if (busy.current) return;
    onExit();
  };
  return (
    <RoomViewport
      viewX0={0}
      viewW={1000}
      focusX={500}
      focusPoints={[0, 500, 1000]}
      recenter={facing}
      background="#1a1f1f"
      onExit={onExit}
      exitLabel="← Couloir"
      arrows={scaleZoom ? {} : { left: () => turn(-1), right: () => turn(1) }}
      overlay={
        scaleZoom && (
          <div className="hi-zoom" onClick={closeScale}>
            <figure className="hi-zoom-card" style={{ width: "min(94vw, 520px, calc(100dvh - var(--header-height) - 9rem))" }}>
              <ScaleZoomArt />
              <figcaption className="hi-plaque">
                <strong>Le pèse-personne</strong>
                <span>L’aiguille est sur 0… pour l’instant. Gare à la bûche !</span>
              </figcaption>
            </figure>
            <button className="hi-zoom-close" aria-label="Fermer">
              ✕
            </button>
          </div>
        )
      }
    >
      <RoomShell V={V} facing={facing} skin={BATH_SKIN} onLeave={leave} halfWidth={BATH_W}>
        {/* deux peignoirs accrochés au mur de gauche, en face du lavabo (patères à ≈ 1,70 m) */}
        {[
          { d: ROOM.CAM - 0.27, color: "#f2ece0", trim: "#b3262e" },
          { d: ROOM.CAM + 0.27, color: "#a51f2a", trim: "#f2ece0" },
        ].map((r, i) => {
          const k = V.point([-BATH_W + 1, FLOOR - 570, r.d]);
          return (
            k && (
              <g key={`robe${i}`} transform={`translate(${k.x} ${k.y}) scale(${k.s})`} pointerEvents="none">
                <Bathrobe color={r.color} trim={r.trim} />
              </g>
            )
          );
        })}
        {/* corbeille à linge sale en osier, au sol contre le mur de gauche, à gauche des peignoirs */}
        <LaundryHamper shape={shape} point={V.point} seg={V.seg} at={[-BATH_W + 82, ROOM.CAM - 0.72]} />
        {/* baignoire sabot contre le mur du fond (dessinée avant le meuble-lavabo, plus proche) */}
        <Bathtub shape={shape} point={V.point} seg={V.seg} dc={ROOM.DEPTH - 0.31} active={facing === 0} />
        {/* deux barres porte-serviettes à droite du lavabo (vu de face), côte à côte, à ≈ 1,40 m */}
        <TowelBar shape={shape} seg={V.seg} point={V.point} wallX={BATH_W} dc={ROOM.CAM - 0.58} y={FLOOR - 470} color="#f2ece0" band="#2f7fd2" />
        <TowelBar shape={shape} seg={V.seg} point={V.point} wallX={BATH_W} dc={ROOM.CAM - 0.98} y={FLOOR - 470} color="#3f9fa6" band="#f2ece0" />
        {/* pèse-personne au sol, sous les serviettes */}
        <BathScale shape={shape} seg={V.seg} at={[BATH_W - 66, ROOM.CAM - 0.78]} onOpen={facing === 2 || facing === 3 ? () => setScaleZoom(true) : undefined} />
        <Vanity shape={shape} point={V.point} seg={V.seg} wallX={BATH_W} dc={ROOM.CAM} active={facing >= 1 && facing <= 3} />
      </RoomShell>
    </RoomViewport>
  );
}
