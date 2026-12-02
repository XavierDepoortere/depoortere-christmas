"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { playEffect } from "@/lib/sound";
import XmasCard, { CARD_DEFS, CardMini } from "../cards/XmasCard";
import { RARITY_LABEL, RARITY_PAGE, isSpecialCard, type CardRarity } from "../cards/collection";
import { fileCopy, usePocketCopies } from "../cards/pocket";
import { ClockKeyArt, DoorKeyArt } from "./Bookcase";
import { unlockOffice, useOfficeKey, useOfficeOpen } from "./officeKey";
import { doorSay } from "./doorVoice";
import { useDoorKey } from "./doorKey";
import { useClockStopDay, useClockWound, windClock } from "./clock";
import { useClockCardTaken } from "../cards/boxCard";
import { LOCK_SCREWS, isScrewUnlocked, unlockScrew, type ScrewCorner } from "./paintingLock";
import { useMagnifier } from "./loupeStore";
import { LOUPE_ANCHOR, LOUPE_BOX, LoupeArt, MagnifierFly, MagnifierStyles } from "./Magnifier";
import { SCALE_DROP_CLASS, putOnScale, useOnScale, type ScaleItem } from "./scaleStore";

// Poche (en haut à gauche) : un rond par objet trouvé, en ligne sous le bouton « Sortir » (retour à la
// ligne si l'écran est trop étroit) : le bord gauche reste libre pour la flèche « Regarder à gauche ».
// Elle suit le joueur partout (village, salon, cuisine) : les objets sont mémorisés sur l'appareil.
// On attrape un objet et on le fait glisser jusqu'à l'endroit où il sert :
//  - la clé en laiton → le cadran de l'horloge de la cuisine : arrêtée (à partir du 12), elle la remonte et
//    y reste (elle quitte la poche) ; tant qu'elle marche : « L'horloge est déjà remontée. » ;
//    sur la serrure de la porte du bureau (vue face au mur de la bibliothèque) : ce n'est pas la bonne clé ;
//    sur les deux petits ronds de droite du tableau du salon (en gros plan) : elle tourne leur tête carrée,
//    les deux tournés, le tableau s'ouvre sur un coffre-fort ; les ronds de gauche ne bougent pas.
//    Elle sert deux fois : plantée dans l'horloge, elle revient dans la poche une fois la carte de
//    l'horloge prise (le tableau se reverrouille à chaque visite : elle y resservira) ;
//  - la clé dorée du bureau (coffre-fort du salon) : ce qu'elle ouvre reste à faire (lâchée, elle revient) ;
//  - la loupe (meuble d'angle du couloir) → partout (village, pièces, gros plans) : elle grossit ce qu'elle survole ;
//    lâchée, elle revient dans la poche ;
//  - un exemplaire de carte trouvé hors de l'album (cachette, sachet…) → l'album ouvert : il est rangé
//    sur la page de sa rareté et quitte la poche.
//  - n'importe lequel → le plateau du pèse-personne de la salle de bain, en gros plan seulement : il y
//    reste posé (son rond se vide) jusqu'à ce qu'on le reprenne ou qu'on quitte le gros plan.
// Lâché ailleurs, l'objet revient dans la poche. Un double toucher (ou double clic) le montre en gros plan.
type Drop = { kind: "home" } | { kind: "try"; x: number; y: number } | { kind: "done"; x: number; y: number; after: () => void };

// zone (rectangle d'un élément, agrandi de m px) sous le point (x, y)
function hitBox(selector: string, x: number, y: number, m: number) {
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m) return r;
  }
  return null;
}

// plateau du pèse-personne (gros plan) sous le point : l'objet y est posé
function scaleDrop(x: number, y: number, item: ScaleItem): Drop | null {
  const r = hitBox(`.${SCALE_DROP_CLASS}`, x, y, 0);
  if (!r) return null;
  playEffect(item.kind === "card" ? "page" : item.kind === "loupe" ? "livre-sort" : "cle");
  return { kind: "done", x, y, after: () => putOnScale(item) };
}

// petit rond du tableau (gros plan) sous le point (x, y)
function screwAt(x: number, y: number, m: number) {
  for (const el of document.querySelectorAll<SVGElement>(".pt-screw-target")) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m) {
      return { corner: el.dataset.corner as ScrewCorner, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
  }
  return null;
}

function PocketSlot({
  label,
  icon,
  fly,
  flyClass,
  size,
  anchor,
  onDrop,
  onOpen,
}: {
  label: string;
  /** dessin dans le rond */
  icon: React.ReactNode;
  /** dessin de l'objet qu'on déplace (taille size) ; une fonction reçoit la position du doigt */
  fly: React.ReactNode | ((d: { x: number; y: number; phase: string }) => React.ReactNode);
  /** classe ajoutée à l'objet qu'on déplace */
  flyClass?: string;
  size: { w: number; h: number };
  /** point de l'objet placé sous le doigt (pointe de la clé, milieu de la carte) */
  anchor: { x: number; y: number };
  onDrop: (x: number, y: number) => Drop;
  /** double toucher : gros plan */
  onOpen: () => void;
}) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ x: number; y: number; phase: "drag" | "try" | "back" | "done" } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  // retour dans la poche : l'objet revient au centre du rond
  const goHome = () => {
    const r = slotRef.current!.getBoundingClientRect();
    setDrag({ x: r.left + r.width / 2 + (anchor.x - size.w / 2), y: r.top + r.height / 2, phase: "back" });
    later(380, () => setDrag(null));
  };

  // appui en cours (le glissé ne commence qu'après quelques pixels : sinon c'est un toucher).
  // Au doigt, le seuil est plus large : un doigt bouge toujours un peu pendant un toucher.
  const press = useRef<{ x: number; y: number; slop: number } | null>(null);
  const lastTap = useRef(0);
  // simple toucher : au second toucher rapproché, gros plan
  const tap = () => {
    const now = Date.now();
    if (now - lastTap.current < 450) {
      lastTap.current = 0;
      onOpen();
    } else lastTap.current = now;
  };
  const onDown = (e: React.PointerEvent) => {
    if (drag) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    press.current = { x: e.clientX, y: e.clientY, slop: e.pointerType === "mouse" ? 6 : 14 };
  };
  const onMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (drag?.phase === "drag") setDrag({ x: e.clientX, y: e.clientY, phase: "drag" });
    else if (!drag && p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > p.slop) {
      setDrag({ x: e.clientX, y: e.clientY, phase: "drag" });
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const pressed = press.current;
    press.current = null;
    if (!drag && pressed) {
      tap();
      return;
    }
    if (drag?.phase !== "drag") return;
    const res = onDrop(e.clientX, e.clientY);
    if (res.kind === "home") goHome();
    else if (res.kind === "try") {
      setDrag({ x: res.x, y: res.y, phase: "try" });
      later(800, goHome);
    } else {
      setDrag({ x: res.x, y: res.y, phase: "done" });
      later(320, res.after);
    }
  };

  return (
    <>
      <div
        ref={slotRef}
        className={`hi-pocket ${drag ? "is-empty" : ""}`}
        aria-label={label}
        title={label}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          // au doigt, le navigateur peut annuler le second toucher (il croit à un double-toucher de
          // zoom) : un appui annulé avant tout glissé compte quand même comme un toucher
          const pressed = press.current;
          press.current = null;
          if (drag?.phase === "drag") goHome();
          else if (!drag && pressed) tap();
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {icon}
      </div>
      {drag &&
        createPortal(
          // rendu dans <body> : hors de la rangée de la poche (son animation d'entrée le décalerait)
          <div
            className={`hi-fly is-${drag.phase} ${flyClass ?? ""}`}
            style={{ left: drag.x - anchor.x, top: drag.y - anchor.y, width: size.w, height: size.h, transformOrigin: `${anchor.x}px ${anchor.y}px` }}
          >
            {typeof fly === "function" ? fly(drag) : fly}
          </div>,
          document.body,
        )}
    </>
  );
}

// La clé est dessinée à mi-taille environ (viewBox de 100 × 32 dans 45 × 14,4 px), bout du canon (x = 30) sous le doigt.
export default function Pocket() {
  // la clé reste plantée dans l'horloge une fois celle-ci remontée ; elle revient dans la poche une fois la
  // carte de l'horloge prise (elle sert encore pour le tableau, reverrouillé à chaque visite)
  const keyTaken = useDoorKey();
  const clockWound = useClockWound();
  const clockCard = useClockCardTaken();
  const hasKey = keyTaken && (!clockWound || clockCard);
  const clockStopped = useClockStopDay();
  const copies = usePocketCopies();
  const hasLoupe = useMagnifier();
  // la clé dorée reste dans la serrure du bureau une fois la porte déverrouillée
  const officeOpen = useOfficeOpen();
  const hasOfficeKey = useOfficeKey() && !officeOpen;
  // objet posé sur le pèse-personne : son rond disparaît le temps qu'il y est
  const onScale = useOnScale();
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);
  const say = (msg: string, delay: number) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(msg);
      toastTimer.current = setTimeout(() => setToast(null), 2400);
    }, delay);
  };
  // objet montré en gros plan (double toucher dans la poche)
  const [view, setView] = useState<PocketViewKind | null>(null);
  return (
    <>
      <div className="hi-pockets">
        {hasKey && onScale?.kind !== "key" && (
          <PocketSlot
            label="Clé en laiton : fais-la glisser là où elle sert"
            icon={
              <svg viewBox="-50 -16 100 32">
                <g transform="rotate(-35)">
                  <ClockKeyArt />
                </g>
              </svg>
            }
            fly={
              <svg viewBox="-50 -16 100 32" width="45" height="14.4">
                <ClockKeyArt />
              </svg>
            }
            size={{ w: 45, h: 14.4 }}
            anchor={{ x: 36, y: 7.2 }}
            onOpen={() => setView({ kind: "key" })}
            onDrop={(x, y) => {
              const sc = scaleDrop(x, y, { kind: "key" });
              if (sc) return sc;
              // cadran de l'horloge de la cuisine : la clé file dans le trou de remontoir (cx − 9, cy + 7 sur r = 21)
              const dial = hitBox(".ki-clock-dial", x, y, 14);
              if (dial) {
                const at = { x: dial.left + dial.width * (0.5 - 9 / 42), y: dial.top + dial.height * (0.5 + 7 / 42) };
                // elle marche encore (avant le 12) : la clé entre mais le ressort est déjà tendu
                if (!clockStopped) {
                  playEffect("cle-refus");
                  say("L'horloge est déjà remontée.", 180);
                  return { kind: "try", ...at };
                }
                playEffect("horloge-remonte");
                return { kind: "done", ...at, after: windClock };
              }
              // petits ronds du tableau (gros plan) : la clé emboîte la tête carrée
              const screw = screwAt(x, y, 16);
              if (screw) {
                const at = { x: screw.x, y: screw.y };
                if (!LOCK_SCREWS.includes(screw.corner)) {
                  playEffect("cle-refus");
                  say("Ce rond-là ne tourne pas…", 180);
                  return { kind: "try", ...at };
                }
                if (isScrewUnlocked(screw.corner)) {
                  say("Celui-ci est déjà tourné.", 180);
                  return { kind: "try", ...at };
                }
                playEffect("cle");
                const corner = screw.corner;
                setTimeout(() => {
                  unlockScrew(corner);
                  if (LOCK_SCREWS.every(isScrewUnlocked)) {
                    playEffect("placard", true);
                    say("Le tableau pivote… un coffre-fort !", 400);
                  } else say("Clac ! Le rond a tourné.", 0);
                }, 350);
                return { kind: "try", ...at };
              }
              // verrou des W.C. du couloir (occupés) : la clé s'y glisse… et on se fait crier dessus
              const wc = hitBox(".co-wc-lock", x, y, 24);
              if (wc) {
                playEffect("cle-refus");
                setTimeout(() => doorSay("wc", "Ohhhh\ntu fais quoi là !!!!!!"), 250);
                return { kind: "try", x: wc.left + wc.width / 2, y: wc.top + wc.height / 2 };
              }
              const hole = hitBox(".rv-turned .hi-keyhole", x, y, 30);
              if (!hole) return { kind: "home" };
              // la clé entre dans la serrure (dans la fente), on force… rien ne tourne
              playEffect("cle-refus");
              say("Ce n'est pas la bonne clé…", 180);
              return { kind: "try", x: hole.left + hole.width / 2, y: hole.top + hole.height * 0.3 };
            }}
          />
        )}
        {hasOfficeKey && onScale?.kind !== "officeKey" && (
          <PocketSlot
            label="Clé dorée du bureau"
            icon={
              <svg viewBox="-50 -16 100 32">
                <g transform="rotate(-35)">
                  <DoorKeyArt />
                </g>
              </svg>
            }
            fly={
              <svg viewBox="-50 -16 100 32" width="45" height="14.4">
                <DoorKeyArt />
              </svg>
            }
            size={{ w: 45, h: 14.4 }}
            anchor={{ x: 37.8, y: 7.2 }}
            onOpen={() => setView({ kind: "officeKey" })}
            onDrop={(x, y) => {
              const sc = scaleDrop(x, y, { kind: "officeKey" });
              if (sc) return sc;
              // sur la serrure de la porte du bureau : elle tourne, la porte est déverrouillée
              const hole = hitBox(".rv-turned .hi-keyhole", x, y, 30);
              if (!hole) return { kind: "home" };
              playEffect("coffre");
              say("La porte du bureau est déverrouillée !", 180);
              return { kind: "done", x: hole.left + hole.width / 2, y: hole.top + hole.height * 0.3, after: unlockOffice };
            }}
          />
        )}
        {hasLoupe && onScale?.kind !== "loupe" && (
          <PocketSlot
            label="Loupe : fais-la glisser pour regarder de plus près"
            icon={
              <svg viewBox={`0 0 ${LOUPE_BOX.w} ${LOUPE_BOX.h}`}>
                <LoupeArt />
              </svg>
            }
            fly={(d) => <MagnifierFly x={d.x} y={d.y} active={d.phase === "drag"} />}
            flyClass="is-lens"
            size={LOUPE_BOX}
            anchor={LOUPE_ANCHOR}
            onOpen={() => setView({ kind: "loupe" })}
            onDrop={(x, y) => scaleDrop(x, y, { kind: "loupe" }) ?? { kind: "home" }}
          />
        )}
        {copies.map(({ u, id, r: rarity }) => {
          if (onScale?.kind === "card" && onScale.u === u) return null;
          return (
            <PocketSlot
              key={u}
              label="Carte à collectionner : fais-la glisser jusqu'à l'album pour la ranger"
              icon={
                <svg viewBox="0 0 250 350" className="hi-pocket-card">
                  <CardMini rarity={rarity} x={0} y={0} w={250} id={`pk-${u}`} card={id} />
                </svg>
              }
              fly={
                <svg viewBox="0 0 250 350" width="46" height="64.4">
                  <CardMini rarity={rarity} x={0} y={0} w={250} id={`pkf-${u}`} card={id} />
                </svg>
              }
              size={{ w: 46, h: 64.4 }}
              anchor={{ x: 23, y: 32.2 }}
              onOpen={() => setView({ kind: "card", id, rarity })}
              onDrop={(x, y) => {
                const sc = scaleDrop(x, y, { kind: "card", u, id, rarity });
                if (sc) return sc;
                // seulement sur l'album ouvert (gros plan de la bibliothèque → album → ouvert)
                const book = hitBox(".bk-art .bk-albumspread", x, y, 0);
                if (!book) return { kind: "home" };
                playEffect("livre-sort");
                say(isSpecialCard(id) ? "Carte spéciale rangée sur la page de titre de l'album !" : `Carte rangée dans l'album, page « ${RARITY_PAGE[rarity]} » !`, 300);
                return { kind: "done", x: book.left + book.width / 2, y: book.top + book.height / 2, after: () => fileCopy(u) };
              }}
            />
          );
        })}
      </div>
      {toast && <p className="hi-toast">{toast}</p>}
      {view && <PocketView view={view} onClose={() => setView(null)} />}
      <PocketStyles />
      <MagnifierStyles />
    </>
  );
}

// Gros plan d'un objet de la poche (au-dessus de tout) ; un toucher n'importe où le referme.
// La carte est la vraie carte, inclinable (on peut la faire jouer dans la lumière).
type PocketViewKind = { kind: "key" } | { kind: "officeKey" } | { kind: "loupe" } | { kind: "card"; id: string; rarity: CardRarity };
function PocketView({ view, onClose }: { view: PocketViewKind; onClose: () => void }) {
  // Au doigt, le navigateur envoie un « clic » juste après le second toucher, à l'endroit du doigt :
  // le gros plan vient de s'ouvrir là et le recevrait (il se refermerait aussitôt). On l'ignore
  // pendant un court instant après l'ouverture.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(t);
  }, []);
  return createPortal(
    <div className="pk-view" onClick={() => ready && onClose()}>
      {view.kind === "key" ? (
        <>
          <svg viewBox="-56 -22 112 44" className="pk-view-key" aria-label="Clé en laiton">
            <g transform="rotate(-12)">
              <ClockKeyArt />
            </g>
          </svg>
          <p className="pk-view-cap">
            <strong>Une clé en laiton</strong>
          </p>
        </>
      ) : view.kind === "officeKey" ? (
        <>
          <svg viewBox="-56 -22 112 44" className="pk-view-key" aria-label="Clé dorée">
            <g transform="rotate(-12)">
              <DoorKeyArt />
            </g>
          </svg>
          <p className="pk-view-cap">
            <strong>Une clé dorée</strong>
          </p>
        </>
      ) : view.kind === "loupe" ? (
        <>
          <svg viewBox={`0 0 ${LOUPE_BOX.w} ${LOUPE_BOX.h}`} className="pk-view-loupe" aria-label="Loupe">
            <LoupeArt />
          </svg>
          <p className="pk-view-cap">
            <strong>Une loupe</strong>
          </p>
          <p className="pk-view-hint">Passe-la sur ce que tu veux regarder de près…</p>
        </>
      ) : (
        <>
          <div onClick={(e) => e.stopPropagation()}>
            <XmasCard rarity={view.rarity} card={view.id} />
          </div>
          <p className="pk-view-cap">
            <strong>{CARD_DEFS[view.id]?.name}</strong> ·{" "}
            {isSpecialCard(view.id) ? "Carte spéciale ✦" : `${RARITY_LABEL[view.rarity]} ${view.rarity === "normale" ? "●" : view.rarity === "faisceaux" ? "★" : "★★"}`}
          </p>
          <p className="pk-view-hint">Trouve où la ranger…</p>
        </>
      )}
    </div>,
    document.body,
  );
}

// styles de la poche (rendue une seule fois, au niveau de la page)
export function PocketStyles() {
  return (
    <style jsx global>{`
        /* poche : une rangée de ronds (clé, cartes à ranger) en haut à gauche sous « Sortir »,
           au-dessus des gros plans ; on attrape l'objet pour le faire glisser.
           En ligne (et non en colonne) pour ne pas recouvrir la flèche gauche, au milieu du bord. */
        .hi-pockets {
          position: fixed;
          top: calc(var(--header-height) + 3.6rem);
          left: 0.75rem;
          right: 3.75rem; /* laisse libre la colonne de droite */
          z-index: 60; /* au-dessus des pièces (50) et de leurs gros plans */
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          pointer-events: none; /* seuls les ronds attrapent le doigt */
          touch-action: none; /* pas de zoom au double-toucher sur la poche */
        }
        .hi-pocket {
          position: relative;
          flex: none;
          pointer-events: auto;
          width: 3.2rem;
          height: 3.2rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.5);
          border: 1.5px solid rgba(214, 220, 228, 0.65);
          box-shadow: 0 0 12px rgba(214, 220, 228, 0.35);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: grab;
          touch-action: none;
          -webkit-tap-highlight-color: transparent;
          animation: hi-pocket 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.3);
        }
        .hi-pocket svg {
          width: 2.6rem;
          height: 2.6rem;
          overflow: visible;
          pointer-events: none;
        }
        .hi-pocket svg.hi-pocket-card {
          width: 1.6rem;
          height: 2.24rem;
          filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.6));
        }
        /* l'objet est sorti de la poche : le rond reste, vide */
        .hi-pocket.is-empty svg {
          opacity: 0;
        }
        @keyframes hi-pocket {
          from { transform: scale(0.2) translate(6rem, 8rem); opacity: 0; }
          to { transform: none; opacity: 1; }
        }
        /* objet qu'on déplace */
        .hi-fly {
          position: fixed;
          z-index: 250; /* au-dessus des gros plans */
          pointer-events: none;
          filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.5));
        }
        .hi-fly svg {
          overflow: visible;
          display: block;
        }
        .hi-fly.is-drag {
          transform: scale(1.1);
        }
        .hi-fly.is-try {
          transition: left 0.15s ease-out, top 0.15s ease-out;
          animation: hi-keytry 0.65s ease-in-out;
        }
        .hi-fly.is-back {
          transition: left 0.35s ease-in-out, top 0.35s ease-in-out, transform 0.35s, opacity 0.35s;
          transform: scale(0.85);
          opacity: 0.6;
        }
        /* rangée : elle file dans l'album en rapetissant */
        .hi-fly.is-done {
          transition: left 0.3s ease-in, top 0.3s ease-in, transform 0.3s ease-in, opacity 0.3s ease-in;
          transform: scale(0.25);
          opacity: 0;
        }
        @keyframes hi-keytry {
          0%, 30% { transform: none; }
          45% { transform: rotate(9deg); }
          58% { transform: rotate(-2deg); }
          70% { transform: rotate(-9deg); }
          85%, 100% { transform: none; }
        }
        .hi-toast {
          position: fixed;
          left: 50%;
          bottom: calc(5rem + env(safe-area-inset-bottom));
          z-index: 60;
          max-width: calc(100vw - 2rem);
          text-align: center;
          transform: translateX(-50%);
          margin: 0;
          padding: 0.5rem 1rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.65);
          color: #fff;
          font-style: italic;
          pointer-events: none;
          animation: hi-toast-in 0.3s ease-out;
        }
        /* gros plan d'un objet de la poche */
        .pk-view {
          position: fixed;
          inset: 0;
          z-index: 200;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.9rem;
          padding: 1rem;
          background: rgba(6, 6, 16, 0.86);
          cursor: zoom-out;
          animation: hi-toast-in 0.3s ease-out;
        }
        .pk-view-key {
          width: min(80vw, 460px);
          height: auto;
          overflow: visible;
          filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.7));
          animation: pk-pop 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.2);
        }
        .pk-view-loupe {
          width: min(45vw, 240px);
          height: auto;
          overflow: visible;
          filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.7));
          animation: pk-pop 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.2);
        }
        @keyframes pk-pop {
          from { transform: scale(0.4) rotate(-10deg); opacity: 0; }
          to { transform: none; opacity: 1; }
        }
        .pk-view-cap {
          margin: 0;
          color: #fff;
          font-size: 1rem;
          text-align: center;
        }
        .pk-view-hint {
          margin: -0.4rem 0 0;
          color: rgba(255, 255, 255, 0.6);
          font-size: 0.85rem;
          font-style: italic;
        }
        @keyframes hi-toast-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
    `}</style>
  );
}
