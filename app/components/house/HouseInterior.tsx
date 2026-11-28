"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rng } from "@/lib/rng";
import { playEffect, useAmbience } from "@/lib/sound";
import SleighShape from "../village/SleighShape";
import RoomViewport from "./RoomViewport";
import { GoldFrame } from "./Painting";
import { TreeBody, TreeGlow, TreeOrnaments, TreeStar } from "./IndoorTreeArt";

// Salon de la maison familiale, dessiné dans un repère x∈[-100, 1100] × y∈[0, 800].
//   lampadaire + fauteuil (chat) | fenêtre | cheminée (tableau, coupe) | fenêtre | grand sapin + cadeaux
// Le décor remplit la hauteur de l'écran ; sur téléphone on le fait défiler (glisser ou flèches),
// sur un écran large il est centré et le mur/parquet se prolongent sur les côtés.

const VIEW_X0 = -100;
const VIEW_W = 1200;
const FIREPLACE_CX = 500;

const WINDOWS = [200, 680]; // bord gauche du cadre de chaque fenêtre
const WIN_Y = 220;
const WIN_W = 120;
const WIN_H = 190;

const TREE = { cx: 965, base: 650, scale: 1.5 };

type GiftProps = { x: number; y: number; w: number; h: number; c: string; dark: string; r: string };
// y = bas du paquet (posé au sol)
const GIFTS: GiftProps[] = [
  // derrière
  { x: 899, y: 662, w: 40, h: 34, c: "#7b3fa0", dark: "#5c2d7a", r: "#ffd166" },
  { x: 1001, y: 660, w: 44, h: 36, c: "#ffd166", dark: "#d9a93a", r: "#c0161f" },
  // devant
  { x: 865, y: 694, w: 60, h: 46, c: "#c0161f", dark: "#8f0f17", r: "#ffd166" },
  { x: 919, y: 692, w: 44, h: 64, c: "#1f6b45", dark: "#154d31", r: "#f4f8ff" },
  { x: 959, y: 696, w: 64, h: 40, c: "#2a5f9e", dark: "#1d4677", r: "#ffd166" },
  { x: 1015, y: 698, w: 34, h: 30, c: "#f4f8ff", dark: "#c9d6ea", r: "#c0161f" },
];

function Gift({ x, y, w, h, c, dark, r }: GiftProps) {
  const top = y - h;
  const lidH = Math.max(7, h * 0.18);
  const rw = Math.max(5, w * 0.14); // largeur du ruban
  return (
    <g>
      <ellipse cx={x + w / 2} cy={y + 2} rx={w * 0.55} ry={4} fill="rgba(0,0,0,0.25)" />
      <rect x={x} y={top + lidH - 2} width={w} height={h - lidH + 2} fill={c} />
      <rect x={x + w * 0.78} y={top + lidH - 2} width={w * 0.22} height={h - lidH + 2} fill={dark} />
      <rect x={x + 3} y={top + lidH + 2} width={3} height={h - lidH - 6} fill="rgba(255,255,255,0.25)" />
      <rect x={x - 3} y={top} width={w + 6} height={lidH} rx={2} fill={c} />
      <rect x={x - 3 + (w + 6) * 0.78} y={top} width={(w + 6) * 0.22} height={lidH} rx={2} fill={dark} />
      <rect x={x - 3} y={top + lidH - 2} width={w + 6} height={2} fill="rgba(0,0,0,0.2)" />
      <rect x={x + w / 2 - rw / 2} y={top} width={rw} height={h} fill={r} />
      <rect x={x} y={top + lidH + (h - lidH) * 0.45 - rw / 2} width={w} height={rw} fill={r} opacity={0.95} />
      <g transform={`translate(${x + w / 2} ${top})`}>
        <ellipse cx={-rw * 1.1} cy={-rw * 0.6} rx={rw * 1.2} ry={rw * 0.7} transform="rotate(-25)" fill={r} />
        <ellipse cx={rw * 1.1} cy={-rw * 0.6} rx={rw * 1.2} ry={rw * 0.7} transform="rotate(25)" fill={r} />
        <path d={`M0 0 l${-rw} ${rw * 1.4} M0 0 l${rw} ${rw * 1.4}`} stroke={r} strokeWidth={rw * 0.5} strokeLinecap="round" />
        <circle r={rw * 0.55} fill={r} />
        <circle r={rw * 0.55} fill="rgba(0,0,0,0.15)" />
      </g>
    </g>
  );
}

// le dessin du sapin est partagé avec la cuisine (IndoorTreeArt, repère local : bas du pot en 0,0)
const TREE_TRANSFORM = `translate(${TREE.cx} ${TREE.base}) scale(${TREE.scale})`;

// Corps du sapin (s'assombrit avec la pièce) ; un toucher allume / éteint ses lumières.
function IndoorTree({ lit, onToggle }: { lit: boolean; onToggle: () => void }) {
  return (
    <g transform={TREE_TRANSFORM}>
      <TreeBody />
      <TreeOrnaments lit={lit} />
      <TreeStar lit={lit} />
      <rect
        x={-85}
        y={-320}
        width={170}
        height={300}
        fill="transparent"
        className="hi-switch"
        onClick={onToggle}
        role="button"
        aria-label={lit ? "Éteindre le sapin" : "Allumer le sapin"}
      />
    </g>
  );
}

// Lumières du sapin (dessinées par-dessus l'obscurité)
function TreeLights() {
  return (
    <g transform={TREE_TRANSFORM}>
      <TreeGlow filter="url(#hi-softglow)" twinkleClass="hi-ball" />
    </g>
  );
}

// Fauteuil à oreilles capitonné, avec un chat roux endormi dessus.
// Un clic le réveille : il relève la tête, ouvre les yeux, miaule, puis se rendort.
function Armchair() {
  const [awake, setAwake] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const wake = (e: React.MouseEvent) => {
    e.stopPropagation();
    playEffect("miaou", true);
    setAwake(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAwake(false), 3500);
  };
  return (
    <g>
      <ellipse cx="100" cy="640" rx="95" ry="10" fill="rgba(0,0,0,0.3)" />
      {/* pieds */}
      <path d="M38 606 l6 34 h8 l2 -34z M148 606 l2 34 h8 l6 -34z" fill="#4a2a16" />
      {/* dossier à oreilles */}
      <path d="M34 540 V470 Q30 430 56 424 Q100 410 144 424 Q170 430 166 470 V540Z" fill="url(#hi-velvet)" />
      <path d="M34 470 Q22 468 22 490 V560 H40Z M166 470 Q178 468 178 490 V560 H160Z" fill="#1d4a82" />
      {/* capitons */}
      {[
        [70, 450],
        [100, 444],
        [130, 450],
        [85, 478],
        [115, 478],
        [70, 505],
        [100, 505],
        [130, 505],
      ].map(([bx, by], k) => (
        <g key={k}>
          <circle cx={bx} cy={by} r="3" fill="#163a66" />
          <circle cx={bx - 0.8} cy={by - 0.8} r="1" fill="rgba(255,255,255,0.35)" />
        </g>
      ))}
      <path d="M70 450 L85 478 L100 444 L115 478 L130 450 M85 478 L70 505 M85 478 L100 505 L115 478 L130 505" stroke="#1d4a82" strokeWidth="1.5" fill="none" />
      {/* assise + jupe */}
      <rect x="40" y="532" width="120" height="30" rx="12" fill="#3a7bc4" />
      <rect x="34" y="556" width="132" height="52" rx="10" fill="#235590" />
      <path d="M44 600 q8 6 16 0 q8 6 16 0 q8 6 16 0 q8 6 16 0 q8 6 16 0 q8 6 16 0 q8 6 16 0" stroke="#1a4275" strokeWidth="2" fill="none" />
      {/* accoudoirs roulés */}
      <rect x="14" y="520" width="40" height="88" rx="16" fill="#1f4f8a" />
      <rect x="146" y="520" width="40" height="88" rx="16" fill="#1f4f8a" />
      <ellipse cx="34" cy="524" rx="21" ry="10" fill="#2f6db3" />
      <ellipse cx="166" cy="524" rx="21" ry="10" fill="#2f6db3" />
      {/* coussin */}
      <g transform="rotate(12 140 515)">
        <rect x="118" y="494" width="44" height="40" rx="10" fill="#c0161f" />
        <path d="M122 514 h36 M140 498 v32" stroke="#e0b04a" strokeWidth="2" />
      </g>

      {/* chat roux endormi, roulé en boule */}
      <g className={`hi-cat ${awake ? "is-awake" : ""}`}>
        <path className="hi-cat-tail" d="M132 548 Q 150 560 120 566 Q 80 570 64 556" stroke="#d9772e" strokeWidth="9" fill="none" strokeLinecap="round" />
        <ellipse cx="102" cy="538" rx="36" ry="18" fill="#e8903f" />
        <path d="M86 524 q4 12 0 26 M100 521 q4 14 0 30 M114 523 q4 12 0 26" stroke="#c96a22" strokeWidth="4" fill="none" strokeLinecap="round" />
        <g className="hi-cat-head">
          <circle cx="72" cy="534" r="15" fill="#e8903f" />
          <path d="M60 526 l2 -14 l9 9z M78 521 l9 -9 l2 14z" fill="#e8903f" />
          <path d="M63 524 l1.5 -7 l4.5 4.5z M81 520 l4.5 -4.5 l1.5 7z" fill="#f6b8a0" />
          {awake ? (
            <g>
              {/* yeux ouverts (verts, pupilles fendues) + bouche ouverte qui miaule */}
              {[66, 78].map((ex) => (
                <g key={ex}>
                  <path d={`M${ex - 4.5} 533 Q${ex} 528 ${ex + 4.5} 533 Q${ex} 538 ${ex - 4.5} 533Z`} fill="#b8e04a" stroke="#5a2e10" strokeWidth="0.8" />
                  <ellipse cx={ex} cy="533" rx="0.9" ry="2.6" fill="#1a1a08" />
                  <circle cx={ex - 1.4} cy="531.8" r="0.7" fill="#fff" />
                </g>
              ))}
              <path d="M72 539 l-2 2 h4z" fill="#d46a6a" />
              <path d="M68 542.5 Q72 549 76 542.5 Q72 544 68 542.5Z" fill="#7a2020" />
              <path d="M70.5 545 Q72 546.5 73.5 545" stroke="#e88a8a" strokeWidth="1" fill="none" />
            </g>
          ) : (
            <g>
              <path d="M64 535 q4 3 8 0 M76 535 q4 3 8 0" stroke="#5a2e10" strokeWidth="1.6" fill="none" strokeLinecap="round" />
              <path d="M72 539 l-2 2 h4z" fill="#d46a6a" />
            </g>
          )}
          <path d="M58 540 h-8 M58 543 l-7 2 M86 540 h8 M86 543 l7 2" stroke="#fff" strokeWidth="0.8" opacity="0.8" />
        </g>
        <path d="M80 552 q6 4 14 2" stroke="#f3b27a" strokeWidth="5" fill="none" strokeLinecap="round" />
        {/* zone de clic sur le chat */}
        <rect x="54" y="508" width="92" height="64" fill="transparent" className="hi-cat-hit" onClick={wake} role="button" aria-label="Chat" />
      </g>
      {!awake && ["z", "z", "Z"].map((t, k) => (
        <text key={k} x={58 + k * 6} y={510 - k * 4} className="hi-zzz" style={{ animationDelay: `${k * 1.1}s` }} fontSize={10 + k * 3} fontWeight="700" fill="#fff">
          {t}
        </text>
      ))}
    </g>
  );
}

// Tourne-disque sur son meuble à vinyles, sous la fenêtre de droite (entre la cheminée et le sapin).
// Éteint au départ ; un clic pose le diamant et joue « Douce nuit » en boucle, un autre clic l'arrête.
const SLEEVES = ["#c0161f", "#1f6b45", "#e0b04a", "#2a5f9e", "#f4ead6", "#8e0f17", "#3a7bc4", "#d8a84a"];
function RecordPlayer() {
  const [on, setOn] = useState(false);
  useAmbience("vinyle", on);
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    playEffect("interrupteur", !on);
    setOn(!on);
  };
  const RX = 732; // centre du plateau
  const RY = 534;
  return (
    <g className="hi-player" onClick={toggle} role="button" aria-label={on ? "Arrêter le tourne-disque" : "Écouter un disque"}>
      <defs>
        <linearGradient id="hi-teak" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a2e12" />
          <stop offset="0.35" stopColor="#9a5a2a" />
          <stop offset="0.7" stopColor="#7a4420" />
          <stop offset="1" stopColor="#4a240c" />
        </linearGradient>
      </defs>
      <ellipse cx="740" cy="624" rx="80" ry="7" fill="rgba(0,0,0,0.3)" />
      {/* meuble à vinyles : pieds compas, deux casiers remplis de pochettes */}
      <path d="M684 610 l-6 16 h5 l7 -16z M796 610 l6 16 h-5 l-7 -16z" fill="#3a1c08" />
      <rect x="668" y="556" width="144" height="56" rx="3" fill="url(#hi-teak)" />
      <rect x="668" y="556" width="144" height="3" fill="#b8784a" />
      {[674, 742].map((bx) => (
        <g key={bx}>
          <rect x={bx} y="563" width="64" height="44" rx="2" fill="#2a140a" />
          {SLEEVES.map((col, k) => (
            <rect key={k} x={bx + 3 + k * 7.4} y={566 + (k % 3)} width="6" height={40 - (k % 3)} rx="0.8" fill={col} opacity="0.92" />
          ))}
        </g>
      ))}
      {/* socle du tourne-disque */}
      <path d="M676 540 H788 L792 546 V556 H672 V546Z" fill="#6b3a18" />
      <path d="M672 546 H792" stroke="#b8784a" strokeWidth="1" />
      <rect x="674" y="548" width="116" height="7" fill="url(#hi-teak)" />
      <circle cx="770" cy="551.5" r="2.4" fill="#d8c8a0" />
      <circle cx="780" cy="551.5" r="2.4" fill="#d8c8a0" />
      <circle cx="684" cy="551.5" r="1.6" fill={on ? "#ff4a3a" : "#5a1a10"} />
      {/* plateau + disque vu de biais : on écrase un disque rond qui tourne */}
      <ellipse cx={RX} cy={RY + 6} rx="42" ry="7" fill="#2a2a2a" />
      <g transform={`translate(${RX} ${RY + 4}) scale(1 0.17)`}>
        <g className={`hi-record ${on ? "is-spinning" : ""}`}>
          <circle r="38" fill="#141414" />
          {[33, 28, 23, 18].map((r) => (
            <circle key={r} r={r} fill="none" stroke="#2c2c2c" strokeWidth="1.2" />
          ))}
          <circle r="12" fill="#c0161f" />
          <path d="M-8 -3 H8 M-6 3 H6" stroke="#ffd166" strokeWidth="1.6" />
          <circle r="1.6" fill="#ddd" />
          {/* reflet qui tourne avec le disque */}
          <path d="M14 -30 A33 33 0 0 1 30 -14" stroke="rgba(255,255,255,0.35)" strokeWidth="4" fill="none" />
          <path d="M-14 30 A33 33 0 0 1 -30 14" stroke="rgba(255,255,255,0.2)" strokeWidth="4" fill="none" />
        </g>
      </g>
      {/* bras : au repos sur son support à droite, ou posé sur le disque quand il joue */}
      <rect x="777" y="541" width="6" height="4" rx="1" fill="#6a6a6a" />
      <circle cx="784" cy="534" r="4.5" fill="#bfbfbf" stroke="#6a6a6a" strokeWidth="1" />
      <circle cx="784" cy="534" r="1.6" fill="#6a6a6a" />
      {on ? (
        <g>
          <path d="M784 534 Q776 531 758 535" stroke="#d8d8d8" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <rect x="751" y="533" width="9" height="4.5" rx="1" fill="#4a4a4a" />
        </g>
      ) : (
        <g>
          <path d="M784 534 Q783 539 780 543" stroke="#d8d8d8" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <rect x="776" y="542" width="8" height="4.5" rx="1" fill="#4a4a4a" />
        </g>
      )}
      {/* notes de musique */}
      {on &&
        ["♪", "♫", "♪"].map((n, k) => (
          <text key={k} x={712 + k * 16} y="512" fontSize={14 + (k % 2) * 3} fill="#f4ead6" className="hi-note" style={{ animationDelay: `${k * 1.3}s` }}>
            {n}
          </text>
        ))}
    </g>
  );
}

function FloorLamp({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <g>
      <path d="M-50 640 V350" stroke="#3a2010" strokeWidth="6" />
      <ellipse cx="-50" cy="640" rx="26" ry="7" fill="#3a2010" />
      <path d="M-84 360 L-70 314 H-30 L-16 360Z" fill={on ? "#f2d39a" : "#8a7a5a"} />
      <path d="M-84 360 H-16" stroke="#c99532" strokeWidth="4" />
      <rect x="-95" y="300" width="90" height="345" fill="transparent" className="hi-switch" onClick={onToggle} role="button" aria-label="Lampadaire" />
    </g>
  );
}

function FloorLampLight() {
  return (
    <g>
      <ellipse cx="-50" cy="380" rx="70" ry="90" fill="url(#hi-lampglow)" className="hi-lamp" />
      <path d="M-84 360 L-70 314 H-30 L-16 360Z" fill="#ffe7b0" />
      <path d="M-82 362 L-18 362 L10 470 L-110 470Z" fill="url(#hi-lampbeam)" />
    </g>
  );
}

function Fire({ on }: { on: boolean }) {
  useAmbience("feu", on); // crépitement tant que le feu est allumé
  const sparks = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 10 }, () => ({
      x: 470 + r() * 60,
      d: r() * 2.4,
      dur: 1.5 + r() * 1.2,
      dx: (r() - 0.5) * 30,
      s: 1 + r() * 1.4,
    }));
  }, []);
  return (
    <g>
      {/* lit de braises */}
      <ellipse className="hi-embers" cx="500" cy="594" rx="72" ry="9" fill="url(#hi-ember)" opacity={on ? 1 : 0.55} />
      {/* flammes : 3 couches (rouge-orange, orange-jaune, cœur clair) — s'affaissent quand on éteint */}
      <g className={`hi-flames ${on ? "" : "is-out"}`} filter="url(#hi-fireblur)">
        <path className="hi-flame a" d="M500 588 C 452 570 455 520 482 478 C 480 515 500 512 498 486 C 535 520 548 565 500 588Z" fill="url(#hi-flame-outer)" />
        <path className="hi-flame b" d="M470 590 C 440 574 444 540 460 515 C 462 540 474 540 472 526 C 492 548 494 578 470 590Z" fill="url(#hi-flame-outer)" />
        <path className="hi-flame c" d="M530 590 C 560 576 556 540 538 512 C 538 538 526 540 528 524 C 508 548 506 578 530 590Z" fill="url(#hi-flame-outer)" />
        <path className="hi-flame d" d="M500 588 C 470 576 472 540 492 510 C 492 535 506 534 504 518 C 528 544 530 574 500 588Z" fill="url(#hi-flame-mid)" />
        <path className="hi-flame e" d="M478 590 C 462 580 466 558 476 544 C 478 560 488 558 486 550 C 498 564 496 584 478 590Z" fill="url(#hi-flame-mid)" />
        <path className="hi-flame f" d="M522 590 C 538 580 534 558 524 546 C 522 560 512 560 514 552 C 502 566 504 584 522 590Z" fill="url(#hi-flame-mid)" />
        <path className="hi-flame g" d="M500 590 C 486 582 486 562 497 545 C 498 560 506 560 505 552 C 516 566 514 584 500 590Z" fill="url(#hi-flame-core)" />
      </g>
      {/* bûches (écorce, cernes, fissures incandescentes) */}
      <g transform="rotate(-7 500 590)">
        <rect x="448" y="582" width="104" height="16" rx="8" fill="#5a3418" />
        <path d="M456 586 h40 M470 592 h60" stroke="#3e230f" strokeWidth="2" />
        <ellipse cx="550" cy="590" rx="5" ry="8" fill="#c99a6a" />
        <ellipse cx="550" cy="590" rx="2.5" ry="4.5" fill="none" stroke="#8a6440" strokeWidth="1" />
        <path className="hi-crack" d="M478 589 l8 2 l6 -3 l10 3" stroke="#ff8a2a" strokeWidth="1.6" fill="none" />
      </g>
      <g transform="rotate(8 500 590)">
        <rect x="450" y="584" width="100" height="15" rx="7.5" fill="#6b4423" />
        <path d="M462 589 h30 M500 594 h40" stroke="#4e2f17" strokeWidth="2" />
        <ellipse cx="452" cy="591" rx="5" ry="7.5" fill="#c99a6a" />
        <ellipse cx="452" cy="591" rx="2.5" ry="4" fill="none" stroke="#8a6440" strokeWidth="1" />
        <path className="hi-crack" d="M508 592 l7 -2 l6 3 l9 -2" stroke="#ffb347" strokeWidth="1.6" fill="none" style={{ animationDelay: "-0.8s" }} />
      </g>
      {/* feu éteint : les bûches retombent dans l'ombre */}
      {!on && <rect x="438" y="572" width="124" height="34" fill="#03050c" opacity="0.72" />}
      {/* fumée quand le feu est éteint */}
      {!on &&
        [0, 1, 2].map((k) => (
          <path
            key={k}
            className="hi-smoke"
            d={`M${490 + k * 10} 585 q-8 -14 0 -28 q8 -14 0 -28`}
            stroke="rgba(200,200,210,0.5)"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            style={{ animationDelay: `${k * 0.9}s` }}
          />
        ))}
      {/* étincelles */}
      {on && sparks.map((s, k) => (
        <circle
          key={k}
          className="hi-spark"
          cx={s.x}
          cy={560}
          r={s.s}
          fill="#ffd36b"
          style={{ animationDuration: `${s.dur}s`, animationDelay: `${-s.d}s`, "--dx": `${s.dx}px` } as React.CSSProperties}
        />
      ))}
    </g>
  );
}

const CANDLES = [385, 615];

// Dans le noir complet : étoiles phosphorescentes au plafond, les yeux du chat qui
// brillent, et un message phosphorescent sur le mur — l'indice du traîneau.
const CAT_EYES = [
  { x: 68, y: 534 },
  { x: 80, y: 534 },
];
function Secret({ visible }: { visible: boolean }) {
  const decor = useMemo(() => {
    const r = rng(31);
    return Array.from({ length: 40 }, () => ({ x: -80 + r() * 1160, y: 66 + r() * 90, s: 0.8 + r() * 1.5, d: r() * 4 }));
  }, []);
  return (
    <g className={`hi-secret ${visible ? "is-visible" : ""}`} pointerEvents="none">
      <g filter="url(#hi-phospho)">
        {decor.map((d, k) => (
          <circle key={k} cx={d.x} cy={d.y} r={d.s} fill="#c8ff9e" className="hi-glowstar" style={{ animationDelay: `${d.d}s` }} />
        ))}
        <text x="500" y="212" textAnchor="middle" fontSize="16" fontStyle="italic" fill="#c8ff9e">
          Trouve les étoiles de la
        </text>
        <text x="500" y="236" textAnchor="middle" fontSize="18" fontWeight="700" fontStyle="italic" fill="#e6ffcc">
          constellation de Cassiopée
        </text>
      </g>
      {/* yeux du chat */}
      <g className="hi-cateyes" filter="url(#hi-phospho)">
        {CAT_EYES.map((e, k) => (
          <g key={k}>
            <ellipse cx={e.x} cy={e.y} rx={3.6} ry={2.6} fill="#d8ff5a" />
            <ellipse cx={e.x} cy={e.y} rx={0.8} ry={2.3} fill="#1a1a08" />
          </g>
        ))}
      </g>
    </g>
  );
}

export default function HouseInterior({
  onExit,
  onTrophy,
  onClue,
}: {
  onExit: () => void;
  onTrophy: () => void;
  /** appelé quand le salon est entièrement plongé dans le noir (indice découvert) */
  onClue?: () => void;
}) {
  const flakes = useMemo(() => {
    const r = rng(99);
    return WINDOWS.map((wx) =>
      Array.from({ length: 12 }, () => ({ x: wx + 14 + r() * 92, d: r() * 4, s: r() * 1.4 + 0.9 }))
    );
  }, []);

  // Gros plan sur le tableau
  const [zoom, setZoom] = useState(false);

  // Sources de lumière (toucher pour éteindre / rallumer)
  const [lights, setLights] = useState({ fire: true, tree: true, candle0: true, candle1: true, picture: true, floor: true });
  type LightKey = keyof typeof lights;
  const toggle = (k: LightKey) => (e?: React.MouseEvent) => {
    e?.stopPropagation();
    // clic d'interrupteur pour le lampadaire et la lampe du tableau
    if (k === "floor" || k === "picture") playEffect("interrupteur", !lights[k]);
    setLights((l) => ({ ...l, [k]: !l[k] }));
  };

  // Rideaux : [fenêtre][côté gauche, côté droit] → fermé ?
  const [closed, setClosed] = useState<boolean[][]>(WINDOWS.map(() => [false, false]));
  const toggleCurtain = (win: number, side: 0 | 1) => {
    playEffect("rideau", closed[win][side]); // fermé → on l'ouvre
    setClosed((c) => c.map((w, i) => (i === win ? w.map((v, s) => (s === side ? !v : v)) : w)));
  };

  // Part de lumière de chaque source ; une fenêtre n'éclaire plus quand ses deux rideaux sont fermés.
  const WEIGHTS = { fire: 0.28, tree: 0.16, candle0: 0.05, candle1: 0.05, picture: 0.08, floor: 0.14, window: 0.12 };
  const darkness =
    (Object.keys(lights) as LightKey[]).reduce((d, k) => d + (lights[k] ? 0 : WEIGHTS[k]), 0) +
    closed.reduce((d, w) => d + (w[0] && w[1] ? WEIGHTS.window : 0), 0);
  const allOff = darkness > 0.999;
  // L'indice est « découvert » après quelques secondes dans le noir complet.
  useEffect(() => {
    if (!allOff) return;
    const t = window.setTimeout(() => onClue?.(), 2500);
    return () => clearTimeout(t);
  }, [allOff, onClue]);

  // --- Traîneau qui passe de temps en temps dans une des fenêtres -------------------------
  const [sleigh, setSleigh] = useState<{ win: number; key: number } | null>(null);
  useEffect(() => {
    const ids: number[] = [];
    const loop = (delay: number) =>
      ids.push(
        window.setTimeout(() => {
          setSleigh({ win: Math.floor(Math.random() * WINDOWS.length), key: Date.now() });
          loop(9000 + Math.random() * 7000);
        }, delay)
      );
    loop(3000);
    return () => ids.forEach(clearTimeout);
  }, []);

  return (
    <>
      <RoomViewport
        viewX0={VIEW_X0}
        viewW={VIEW_W}
        focusX={FIREPLACE_CX}
        onExit={onExit}
        overlay={
          zoom && (
        <div className="hi-zoom" onClick={() => setZoom(false)}>
          <figure className="hi-zoom-card">
            <svg viewBox="0 0 440 316" aria-label="La nuit du traîneau">
              <GoldFrame x={6} y={4} w={428} h={300} b={24} />
            </svg>
            <figcaption className="hi-plaque">
              <strong>La nuit du traîneau</strong>
              <span>Famille Depoortere · Noël 2026</span>
            </figcaption>
          </figure>
          <button className="hi-zoom-close" aria-label="Fermer">
            ✕
          </button>
        </div>
          )
        }
      >
          <defs>
            <pattern id="hi-paper" width="40" height="40" patternUnits="userSpaceOnUse">
              <rect width="40" height="40" fill="#5b1f1f" />
              <rect x="0" width="6" height="40" fill="#652424" />
              <circle cx="23" cy="20" r="2.2" fill="#7a3030" />
            </pattern>
            <pattern id="hi-planks" width="240" height="96" patternUnits="userSpaceOnUse">
              {/* rangée 1 */}
              <rect x="0" y="0" width="90" height="32" fill="#6e4626" />
              <rect x="90" y="0" width="110" height="32" fill="#7b502c" />
              <rect x="200" y="0" width="40" height="32" fill="#664020" />
              {/* rangée 2 */}
              <rect x="0" y="32" width="40" height="32" fill="#76492a" />
              <rect x="40" y="32" width="115" height="32" fill="#683f22" />
              <rect x="155" y="32" width="85" height="32" fill="#7f542f" />
              {/* rangée 3 */}
              <rect x="0" y="64" width="130" height="32" fill="#724827" />
              <rect x="130" y="64" width="110" height="32" fill="#643e1f" />
              {/* veines du bois */}
              <path
                d="M6 10 q30 -4 60 2 t60 -1 t70 3 M12 22 q40 3 80 -2 t90 2 M50 44 q30 -3 60 1 t70 -2 M8 54 q50 4 100 0 t110 2 M10 74 q40 -4 90 1 t100 -1 M30 86 q50 3 100 -2 t90 2"
                stroke="#4e2f17"
                strokeWidth="0.9"
                fill="none"
                opacity="0.45"
              />
              <ellipse cx="150" cy="16" rx="5" ry="2.5" fill="none" stroke="#4e2f17" strokeWidth="0.8" opacity="0.5" />
              <ellipse cx="70" cy="80" rx="4" ry="2" fill="none" stroke="#4e2f17" strokeWidth="0.8" opacity="0.5" />
              {/* joints */}
              <path d="M0 0.5 H240 M0 32.5 H240 M0 64.5 H240 M90 0 V32 M200 0 V32 M40 32 V64 M155 32 V64 M130 64 V96" stroke="#3e2410" strokeWidth="1.6" />
              {/* reflet sur le haut de chaque latte */}
              <path d="M0 2 H240 M0 34 H240 M0 66 H240" stroke="#a87444" strokeWidth="1" opacity="0.35" />
            </pattern>
            <linearGradient id="hi-floorshade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#000" stopOpacity="0.45" />
              <stop offset="0.25" stopColor="#000" stopOpacity="0.1" />
              <stop offset="1" stopColor="#000" stopOpacity="0.25" />
            </linearGradient>
            <pattern id="hi-rugmotif" width="26" height="14" patternUnits="userSpaceOnUse">
              <rect width="26" height="14" fill="#a3182b" />
              <path d="M13 1 L20 7 L13 13 L6 7Z" fill="none" stroke="#e0b04a" strokeWidth="1" opacity="0.55" />
              <circle cx="13" cy="7" r="1.4" fill="#f4e2b0" opacity="0.7" />
              <circle cx="0" cy="0" r="1.2" fill="#1f6b45" />
              <circle cx="26" cy="14" r="1.2" fill="#1f6b45" />
            </pattern>
            <pattern id="hi-bricks" width="40" height="20" patternUnits="userSpaceOnUse">
              <rect width="40" height="20" fill="#8a3e2c" />
              <path d="M0 19.5 H40 M20 0 V10 M0 10 H40 M10 10 V20 M30 10 V20" stroke="#5e2619" strokeWidth="1.5" />
            </pattern>
            <radialGradient id="hi-glow" cx="0.5" cy="0.6" r="0.6">
              <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hi-lampbeam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff1c4" stopOpacity="0.35" />
              <stop offset="1" stopColor="#fff1c4" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="hi-lampglow" cx="0.5" cy="0.4" r="0.5">
              <stop offset="0" stopColor="#ffe3a3" stopOpacity="0.45" />
              <stop offset="1" stopColor="#ffe3a3" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="hi-ember" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffd36b" />
              <stop offset="0.5" stopColor="#ff6a1a" />
              <stop offset="1" stopColor="#7a1a00" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hi-flame-outer" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ff8a1a" />
              <stop offset="0.55" stopColor="#ff4d0a" />
              <stop offset="1" stopColor="#c41a00" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="hi-flame-mid" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffd36b" />
              <stop offset="0.6" stopColor="#ff9a1a" />
              <stop offset="1" stopColor="#ff7a1a" stopOpacity="0.2" />
            </linearGradient>
            <linearGradient id="hi-flame-core" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#fffbe6" />
              <stop offset="0.6" stopColor="#ffe08a" />
              <stop offset="1" stopColor="#ffd36b" stopOpacity="0.3" />
            </linearGradient>
            <linearGradient id="hi-gold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#b8862b" />
              <stop offset="0.45" stopColor="#ffe08a" />
              <stop offset="1" stopColor="#c99532" />
            </linearGradient>
            <linearGradient id="hi-night" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0b1430" />
              <stop offset="1" stopColor="#1d3266" />
            </linearGradient>
            <linearGradient id="hi-velvet" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#24578f" />
              <stop offset="0.5" stopColor="#3a7bc4" />
              <stop offset="1" stopColor="#24578f" />
            </linearGradient>
            <linearGradient id="hi-curtain" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#1f6b45" />
              <stop offset="0.25" stopColor="#2a8a5a" />
              <stop offset="0.5" stopColor="#1a5c3b" />
              <stop offset="0.75" stopColor="#2a8a5a" />
              <stop offset="1" stopColor="#1f6b45" />
            </linearGradient>
            <filter id="hi-softglow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="hi-phospho" x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="2.2" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="hi-fireblur" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="1.4" result="b" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="halo" />
              <feMerge>
                <feMergeNode in="halo" />
                <feMergeNode in="b" />
              </feMerge>
            </filter>
            {WINDOWS.map((wx, i) => (
              <clipPath key={i} id={`hi-pane-${i}`}>
                <rect x={wx + 10} y={WIN_Y + 10} width={WIN_W - 20} height={WIN_H - 20} />
              </clipPath>
            ))}
          </defs>

          {/* murs + boiserie + parquet (prolongés au-delà du cadre pour les écrans larges) */}
          <rect x="-1500" width="4000" height="600" fill="url(#hi-paper)" />
          <rect x="-1500" y="470" width="4000" height="130" fill="#3d1515" />
          <rect x="-1500" y="465" width="4000" height="8" fill="#6b3a1f" />
          <rect x="-1500" y="600" width="4000" height="200" fill="url(#hi-planks)" />
          <rect x="-1500" y="600" width="4000" height="200" fill="url(#hi-floorshade)" />
          {/* plinthe */}
          <rect x="-1500" y="588" width="4000" height="14" fill="#4a2a16" />
          <rect x="-1500" y="588" width="4000" height="2.5" fill="#7a4a26" />

          {/* lueur du feu sur la pièce */}
          <g className={`hi-fx ${lights.fire ? "" : "is-off"}`}>
            <ellipse className="hi-roomglow" cx="500" cy="600" rx="420" ry="260" fill="url(#hi-glow)" />
          </g>

          {/* tapis ovale : franges, bordures, motif, médaillon */}
          <g>
            {Array.from({ length: 13 }, (_, k) => {
              const dy = (k - 6) * 6.5;
              const half = 250 * Math.sqrt(Math.max(0, 1 - (dy / 55) ** 2));
              return (
                <path
                  key={k}
                  d={`M${500 - half} ${705 + dy} h-12 M${500 + half} ${705 + dy} h12`}
                  stroke="#e8d3a8"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              );
            })}
            <ellipse cx="504" cy="710" rx="252" ry="56" fill="rgba(0,0,0,0.3)" />
            <ellipse cx="500" cy="705" rx="250" ry="55" fill="#5e0d17" />
            <ellipse cx="500" cy="705" rx="240" ry="51" fill="#1f6b45" />
            <ellipse cx="500" cy="705" rx="232" ry="47" fill="#7a1420" />
            <ellipse cx="500" cy="705" rx="222" ry="43" fill="none" stroke="#e0b04a" strokeWidth="3" strokeDasharray="8 6" />
            <ellipse cx="500" cy="705" rx="205" ry="37" fill="url(#hi-rugmotif)" />
            <ellipse cx="500" cy="705" rx="205" ry="37" fill="none" stroke="#e0b04a" strokeWidth="2" />
            <ellipse cx="500" cy="705" rx="72" ry="17" fill="#1f6b45" stroke="#e0b04a" strokeWidth="2.5" />
            <path
              d="M500 692 V718 M486 698 L514 712 M514 698 L486 712 M478 705 H522"
              stroke="#f4e2b0"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="500" cy="705" r="3" fill="#e0b04a" />
            {/* lueur du feu sur le tapis */}
            <g className={`hi-fx ${lights.fire ? "" : "is-off"}`}>
              <ellipse cx="500" cy="690" rx="160" ry="22" fill="#ffb347" fillOpacity="0.12" className="hi-fireglow" />
            </g>
          </g>

          <FloorLamp on={lights.floor} onToggle={toggle("floor")} />
          <Armchair />

          {/* fenêtres de part et d'autre de la cheminée */}
          {WINDOWS.map((wx, i) => (
            <g key={i}>
              <rect x={wx} y={WIN_Y} width={WIN_W} height={WIN_H} rx="6" fill="#3a2010" />
              <rect x={wx + 10} y={WIN_Y + 10} width={WIN_W - 20} height={WIN_H - 20} fill="url(#hi-night)" />
              {i === 1 && <circle cx={wx + 80} cy={WIN_Y + 45} r="13" fill="#fff8e1" />}
              <path
                d={`M${wx + 10} ${WIN_Y + 155} Q ${wx + 60} ${WIN_Y + 140} ${wx + 110} ${WIN_Y + 157} L${wx + 110} ${WIN_Y + 180} L${wx + 10} ${WIN_Y + 180}Z`}
                fill="#e8f0ff"
              />
              <g clipPath={`url(#hi-pane-${i})`}>
                {flakes[i].map((f, k) => (
                  <circle key={k} cx={f.x} cy={WIN_Y + 14} r={f.s} fill="#fff" className="hi-flake" style={{ animationDelay: `${-f.d}s` }} />
                ))}
                {sleigh?.win === i && (
                  <g
                    key={sleigh.key}
                    className="hi-win-sleigh"
                    style={{ "--from": `${wx - 70}px`, "--to": `${wx + WIN_W + 10}px` } as React.CSSProperties}
                    onAnimationEnd={() => setSleigh(null)}
                  >
                    <svg x="0" y={WIN_Y + 40} width="60" height="24" viewBox="0 0 200 80">
                      <SleighShape />
                    </svg>
                  </g>
                )}
              </g>
              <path
                d={`M${wx + 60} ${WIN_Y + 10} V${WIN_Y + WIN_H - 10} M${wx + 10} ${WIN_Y + 95} H${wx + WIN_W - 10}`}
                stroke="#3a2010"
                strokeWidth="6"
              />
              <rect x={wx - 10} y={WIN_Y + WIN_H - 2} width={WIN_W + 20} height="12" rx="3" fill="#4a2a16" />

              {/* rideaux : un clic de chaque côté les ouvre / ferme */}
              {([0, 1] as const).map((side) => {
                const outer = side === 0 ? wx - 26 : wx + WIN_W + 26;
                const inner = wx + WIN_W / 2 + (side === 0 ? 3 : -3);
                const left = Math.min(outer, inner);
                const width = Math.abs(inner - outer);
                const top = WIN_Y - 10;
                const bottom = WIN_Y + WIN_H + 14;
                return (
                  <g key={side}>
                    <g className={`hi-curtain ${side === 0 ? "is-left" : "is-right"} ${closed[i][side] ? "" : "is-open"}`}>
                      <path
                        d={`M${left} ${top} H${left + width} V${bottom - 4} Q ${left + width * 0.75} ${bottom + 4} ${left + width / 2} ${bottom - 2} Q ${left + width * 0.25} ${bottom + 4} ${left} ${bottom - 4}Z`}
                        fill="url(#hi-curtain)"
                      />
                      {[0.2, 0.4, 0.6, 0.8].map((t) => (
                        <path key={t} d={`M${left + width * t} ${top + 4} V${bottom - 6}`} stroke="rgba(0,0,0,0.18)" strokeWidth="2" />
                      ))}
                    </g>
                    <rect
                      className="hi-curtain-hit"
                      x={left}
                      y={top}
                      width={width}
                      height={bottom - top}
                      fill="transparent"
                      onClick={() => toggleCurtain(i, side)}
                    />
                  </g>
                );
              })}
              <rect x={wx - 32} y={WIN_Y - 16} width={WIN_W + 64} height="10" rx="5" fill="#c99532" />
              <circle cx={wx - 32} cy={WIN_Y - 11} r="7" fill="#e0b04a" />
              <circle cx={wx + WIN_W + 32} cy={WIN_Y - 11} r="7" fill="#e0b04a" />
            </g>
          ))}

          {/* tableau au-dessus de la cheminée et de la coupe : un toucher l'affiche en gros plan */}
          <g className="hi-frame" onClick={() => setZoom(true)} role="button" aria-label="Regarder le tableau de près">
            <GoldFrame x={422} y={170} w={156} h={106} b={11} />
          </g>
          {/* lampe de tableau en laiton : un toucher l'allume / l'éteint */}
          <g>
            <rect x="488" y="146" width="24" height="5" rx="2" fill="#c99532" />
            <path d="M500 151 V158" stroke="#9a6c1c" strokeWidth="3" />
            <rect x="452" y="156" width="96" height="9" rx="4.5" fill="#c99532" />
            <rect x="452" y="156" width="96" height="3" rx="1.5" fill="#ffe9a8" opacity="0.7" />
            <rect x="440" y="136" width="120" height="34" fill="transparent" className="hi-switch" onClick={toggle("picture")} role="button" aria-label="Lampe du tableau" />
          </g>

          {/* cheminée */}
          <rect x="370" y="400" width="260" height="200" fill="url(#hi-bricks)" />
          <path d="M420 600 V 520 Q 420 465 500 465 Q 580 465 580 520 V 600Z" fill="#1a0d08" />
          <g className={`hi-fx ${lights.fire ? "" : "is-off"}`}>
            <ellipse cx="500" cy="555" rx="85" ry="60" fill="url(#hi-glow)" className="hi-fireglow" />
          </g>
          <rect x="425" y="470" width="150" height="130" fill="transparent" className="hi-switch" onClick={toggle("fire")} role="button" aria-label="Feu de cheminée" />
          <rect x="350" y="388" width="300" height="18" rx="3" fill="#4a2a16" />
          <rect x="345" y="384" width="310" height="8" rx="3" fill="#5e3820" />

          {/* chaussettes */}
          {[405, 455, 545, 595].map((sx, k) => {
            const col = k % 2 ? "#1f6b45" : "#c0161f";
            const trim = k % 2 ? "#ffd166" : "#f4f8ff";
            return (
              <g key={k} className="hi-sock" style={{ transformOrigin: `${sx}px 406px`, animationDelay: `${k * 0.4}s` }}>
                <path d={`M${sx - 9} 408 h18 v28 q0 9 9 11 q7 2 7 9 q0 9 -12 9 h-10 q-12 0 -12 -12z`} fill={col} />
                <path d={`M${sx - 9} 426 h18 M${sx - 9} 436 h18`} stroke={trim} strokeWidth="2" strokeDasharray="3 3" />
                <rect x={sx - 11} y={404} width={22} height={9} rx={3} fill="#f4f8ff" />
              </g>
            );
          })}

          {/* bougies */}
          {CANDLES.map((cx, k) => (
            <g key={cx}>
              <rect x={cx - 6} y={354} width={12} height={30} rx={2} fill="#f4f8ff" />
              <path d={`M${cx} 354 v-5`} stroke="#2a1a08" strokeWidth="1.5" />
              <rect x={cx - 14} y={330} width={28} height={56} fill="transparent" className="hi-switch" onClick={toggle(k === 0 ? "candle0" : "candle1")} role="button" aria-label="Bougie" />
            </g>
          ))}

          {/* coupe posée sur le manteau (y=384) : ouvre le tableau des scores */}
          <g className="hi-trophy" transform="translate(462 295) scale(0.95)" onClick={onTrophy} role="button" aria-label="Tableau des scores">
            <rect x="-14" y="-14" width="108" height="112" fill="transparent" />
            <g filter="url(#hi-softglow)">
              <path d="M14 16 h-10 q0 26 20 28 M66 16 h10 q0 26 -20 28" stroke="url(#hi-gold)" strokeWidth="6" fill="none" />
              <path d="M14 8 h52 v14 q0 30 -26 34 q-26 -4 -26 -34z" fill="url(#hi-gold)" />
            </g>
            <rect x="34" y="56" width="12" height="16" fill="#c99532" />
            <rect x="22" y="72" width="36" height="8" rx="2" fill="#e0b04a" />
            <rect x="16" y="80" width="48" height="14" rx="3" fill="#4a2a16" />
            <text x="40" y="38" textAnchor="middle" fontSize="18" fontWeight="800" fill="#8a6410">
              1
            </text>
            <polygon className="hi-glint" points="22,10 25,18 33,21 25,24 22,32 19,24 11,21 19,18" fill="#fff" />
          </g>

          <RecordPlayer />

          {/* grand sapin + cadeaux (droite) */}
          <IndoorTree lit={lights.tree} onToggle={toggle("tree")} />
          {GIFTS.map((g, k) => (
            <Gift key={k} {...g} />
          ))}

          {/* ---------- obscurité : plus on éteint, plus la pièce s'assombrit ---------- */}
          <rect x="-1500" y="-100" width="4000" height="1000" fill="#03050c" opacity={0.9 * darkness} className="hi-dark" pointerEvents="none" />

          {/* sources encore allumées, par-dessus l'obscurité */}
          <g pointerEvents="none">
            <Fire on={lights.fire} />
            {CANDLES.map((cx, k) =>
              lights[k === 0 ? "candle0" : "candle1"] ? (
                <g key={cx}>
                  <circle cx={cx} cy={344} r={14} fill="url(#hi-lampglow)" />
                  <path className="hi-candle" d={`M${cx} 336 q6 8 0 16 q-6 -8 0 -16z`} fill="#ffcf6e" style={{ transformOrigin: `${cx}px 352px` }} />
                </g>
              ) : (
                <path key={`s${cx}`} className="hi-candle-smoke" d={`M${cx} 348 q-5 -10 0 -20 q5 -10 0 -20`} stroke="rgba(210,210,220,0.6)" strokeWidth="2" fill="none" />
              )
            )}
            {lights.picture && <path d="M440 168 L560 168 L600 285 L400 285Z" fill="url(#hi-lampbeam)" className="hi-beam" />}
            {lights.tree && <TreeLights />}
            {lights.floor && <FloorLampLight />}
          </g>

          {/* ---------- secret : tout est éteint ---------- */}
          <Secret visible={allOff} />
      </RoomViewport>

      <style jsx global>{`
        /* --- lumières --- */
        .hi-switch {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-dark {
          transition: opacity 0.9s ease;
        }
        .hi-fx {
          transition: opacity 0.9s ease;
        }
        .hi-fx.is-off {
          opacity: 0;
        }
        .hi-flames {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          transition: transform 1s ease, opacity 1s ease;
        }
        .hi-flames.is-out {
          transform: scaleY(0.05);
          opacity: 0;
        }
        .hi-smoke {
          opacity: 0;
          animation: hi-smoke 2.7s ease-out infinite;
        }
        @keyframes hi-smoke {
          0% { transform: translateY(0); opacity: 0; }
          20% { opacity: 0.7; }
          100% { transform: translateY(-50px); opacity: 0; }
        }
        .hi-candle-smoke {
          animation: hi-smoke 1.8s ease-out forwards;
        }
        .hi-glowstar {
          animation: hi-twinkle 3.2s ease-in-out infinite;
        }
        .hi-cateyes {
          transform-box: fill-box;
          transform-origin: center;
          animation: hi-blink 4.5s ease-in-out infinite;
        }
        @keyframes hi-blink {
          0%, 92%, 100% { transform: scaleY(1); }
          95% { transform: scaleY(0.1); }
        }
        .hi-secret {
          opacity: 0;
          transition: opacity 0.6s ease;
        }
        .hi-secret.is-visible {
          opacity: 1;
          transition: opacity 2.5s ease 0.8s;
        }
        /* --- feu --- */
        .hi-flame {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          animation: hi-flicker 0.9s ease-in-out infinite alternate;
        }
        .hi-flame.b { animation-duration: 0.75s; animation-delay: -0.3s; }
        .hi-flame.c { animation-duration: 0.85s; animation-delay: -0.6s; }
        .hi-flame.d { animation: hi-flicker2 0.6s ease-in-out infinite alternate; }
        .hi-flame.e { animation: hi-flicker2 0.5s ease-in-out -0.2s infinite alternate; }
        .hi-flame.f { animation: hi-flicker2 0.55s ease-in-out -0.4s infinite alternate; }
        .hi-flame.g { animation: hi-flicker 0.4s ease-in-out infinite alternate; }
        @keyframes hi-flicker {
          0% { transform: scale(1, 1) skewX(0deg); }
          35% { transform: scale(0.94, 1.08) skewX(2deg); }
          70% { transform: scale(1.03, 0.95) skewX(-2deg); }
          100% { transform: scale(0.97, 1.12) skewX(3deg); }
        }
        @keyframes hi-flicker2 {
          0% { transform: scale(1, 0.92) skewX(-3deg); }
          50% { transform: scale(0.9, 1.1) skewX(2deg); }
          100% { transform: scale(1.05, 1) skewX(4deg); }
        }
        .hi-spark {
          animation-name: hi-spark;
          animation-timing-function: ease-out;
          animation-iteration-count: infinite;
        }
        @keyframes hi-spark {
          0% { transform: translate(0, 0); opacity: 0; }
          10% { opacity: 1; }
          100% { transform: translate(var(--dx), -95px); opacity: 0; }
        }
        .hi-embers,
        .hi-crack {
          animation: hi-ember 1.8s ease-in-out infinite alternate;
        }
        @keyframes hi-ember {
          from { opacity: 0.55; }
          to { opacity: 1; }
        }
        .hi-fireglow,
        .hi-roomglow {
          animation: hi-glow 1.6s ease-in-out infinite alternate;
        }
        @keyframes hi-glow {
          0% { opacity: 0.7; }
          40% { opacity: 0.95; }
          60% { opacity: 0.82; }
          100% { opacity: 1; }
        }
        .hi-candle {
          animation: hi-flicker 0.5s ease-in-out infinite alternate;
        }
        .hi-sock {
          animation: hi-sway 3.5s ease-in-out infinite;
        }
        @keyframes hi-sway {
          0%, 100% { transform: rotate(-2deg); }
          50% { transform: rotate(2deg); }
        }
        .hi-lamp {
          animation: hi-ember 4s ease-in-out infinite alternate;
        }
        /* --- chat --- */
        .hi-cat {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          animation: hi-breathe 3.2s ease-in-out infinite;
        }
        @keyframes hi-breathe {
          0%, 100% { transform: scale(1, 1); }
          50% { transform: scale(1.02, 1.06); }
        }
        .hi-player {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-record.is-spinning {
          animation: hi-spin 1.8s linear infinite;
        }
        @keyframes hi-spin {
          to { transform: rotate(360deg); }
        }
        .hi-note {
          opacity: 0;
          animation: hi-note 3.9s ease-out infinite;
        }
        @keyframes hi-note {
          0% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
          15% { opacity: 0.85; }
          100% { transform: translate(-10px, -50px) rotate(-12deg); opacity: 0; }
        }
        .hi-cat-hit {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-cat-head {
          transform-box: fill-box;
          transform-origin: 80% 90%;
          transition: transform 0.35s cubic-bezier(0.3, 1.5, 0.5, 1);
        }
        .hi-cat.is-awake .hi-cat-head {
          transform: translate(-2px, -9px) rotate(-12deg);
        }
        .hi-cat.is-awake .hi-cat-tail {
          animation: hi-tail-awake 0.8s ease-in-out infinite alternate;
        }
        @keyframes hi-tail-awake {
          from { transform: rotate(-8deg); }
          to { transform: rotate(6deg); }
        }
        .hi-cat-tail {
          transform-box: fill-box;
          transform-origin: 100% 0%;
          animation: hi-tail 6s ease-in-out infinite;
        }
        @keyframes hi-tail {
          0%, 80%, 100% { transform: rotate(0deg); }
          85% { transform: rotate(-6deg); }
          90% { transform: rotate(3deg); }
        }
        .hi-zzz {
          opacity: 0;
          animation: hi-zzz 3.3s ease-out infinite;
        }
        @keyframes hi-zzz {
          0% { transform: translate(0, 0); opacity: 0; }
          20% { opacity: 0.9; }
          100% { transform: translate(-10px, -26px); opacity: 0; }
        }
        /* --- fenêtres --- */
        .hi-flake {
          animation: hi-snow 4s linear infinite;
        }
        @keyframes hi-snow {
          from { transform: translateY(0); }
          to { transform: translateY(165px); }
        }
        .hi-curtain {
          transform-box: fill-box;
          transition: transform 0.7s cubic-bezier(0.3, 0.8, 0.3, 1);
        }
        .hi-curtain.is-left { transform-origin: 0% 50%; }
        .hi-curtain.is-right { transform-origin: 100% 50%; }
        .hi-curtain.is-open { transform: scaleX(0.32); }
        .hi-curtain-hit {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-ball {
          animation: hi-twinkle 2s ease-in-out infinite;
        }
        @keyframes hi-twinkle {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.55; }
        }
        .hi-win-sleigh {
          animation: hi-win-sleigh 4.5s linear forwards;
        }
        @keyframes hi-win-sleigh {
          from { transform: translate(var(--from), 6px); }
          to { transform: translate(var(--to), -14px); }
        }
        .sleigh-spark {
          animation: hi-twinkle 0.6s ease-in-out infinite;
        }
        /* --- tableau --- */
        .hi-frame {
          cursor: zoom-in;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-beam {
          animation: hi-ember 5s ease-in-out infinite alternate;
        }
        .hi-zoom {
          position: absolute;
          inset: 0;
          z-index: 10;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: calc(var(--header-height) + 1rem) 1rem 1.5rem;
          background: radial-gradient(circle at 50% 45%, rgba(60, 20, 10, 0.75), rgba(10, 4, 2, 0.92));
          backdrop-filter: blur(3px);
          cursor: zoom-out;
          animation: hi-fade 0.3s ease-out;
        }
        .hi-zoom-card {
          width: min(94vw, 760px, calc((100dvh - var(--header-height) - 8rem) * 1.39));
          animation: hi-zoomin 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.05);
        }
        .hi-zoom-card svg {
          width: 100%;
          height: auto;
          display: block;
          filter: drop-shadow(0 20px 40px rgba(0, 0, 0, 0.6));
        }
        .hi-plaque {
          margin: 0.8rem auto 0;
          width: fit-content;
          padding: 0.45rem 1.1rem;
          border-radius: 4px;
          background: linear-gradient(180deg, #f2d48a, #c99532);
          color: #3a2508;
          text-align: center;
          box-shadow: 0 3px 8px rgba(0, 0, 0, 0.4);
          display: flex;
          flex-direction: column;
          font-size: 0.8rem;
        }
        .hi-plaque strong {
          font-size: 0.95rem;
          font-style: italic;
        }
        .hi-zoom-close {
          position: absolute;
          top: calc(var(--header-height) + 0.75rem);
          right: 0.75rem;
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.5);
          color: #fff;
          font-size: 1.2rem;
        }
        @keyframes hi-fade {
          from { opacity: 0; }
        }
        @keyframes hi-zoomin {
          from { transform: translateY(-18%) scale(0.3); opacity: 0.4; }
          to { transform: none; opacity: 1; }
        }
        .pa-star {
          animation: hi-twinkle 2.6s ease-in-out infinite;
        }
        /* --- coupe --- */
        .hi-trophy {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .hi-trophy:active {
          opacity: 0.85;
        }
        .hi-glint {
          transform-box: fill-box;
          transform-origin: center;
          animation: hi-glint 3s ease-in-out infinite;
        }
        @keyframes hi-glint {
          0%, 70%, 100% { opacity: 0; transform: scale(0.3) rotate(0deg); }
          80% { opacity: 1; transform: scale(1.2) rotate(45deg); }
        }
      `}</style>
    </>
  );
}
