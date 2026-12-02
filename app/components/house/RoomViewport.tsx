"use client";

import { useEffect, useRef, useState } from "react";
import { setMuted, useMuted } from "@/lib/sound";

// Cadre commun aux pièces des maisons (salon, cuisine…).
// Le décor (repère x∈[viewX0, viewX0+viewW] × y∈[0, 800]) remplit la hauteur de l'écran :
//  - plus large que l'écran (téléphone) → on le fait défiler (glisser ou flèches) ;
//  - plus étroit (écran large) → il est centré, les murs/sols peuvent déborder sur les côtés.
export default function RoomViewport({
  viewX0 = -100,
  viewW = 1200,
  focusX = 500,
  focusPoints,
  background = "#2a0f10",
  onExit,
  exitLabel = "← Sortir",
  overlay,
  leftView,
  arrows,
  recenter,
  tools,
  children,
}: {
  viewX0?: number;
  viewW?: number;
  /** point du décor centré à l'entrée */
  focusX?: number;
  /** points du décor (x) sur lesquels s'arrêtent les flèches ; par défaut : bord gauche, entrée, bord droit */
  focusPoints?: number[];
  background?: string;
  onExit: () => void;
  /** texte du bouton de sortie (en haut à gauche) */
  exitLabel?: string;
  /** éléments HTML au-dessus du décor (gros plans…) */
  overlay?: React.ReactNode;
  /** vue(s) « tournée(s) » vers la gauche (plein écran) : la flèche gauche depuis le bord gauche du
   *  décor amène à la première, puis chaque flèche gauche pivote vers la suivante ; la flèche droite
   *  revient d'un cran (jusqu'à la pièce) */
  leftView?: React.ReactNode | React.ReactNode[];
  /** chevrons pris en main par la pièce (ex. pivoter la tête dans le couloir) : seuls ceux fournis
   *  s'affichent, et ils remplacent le défilement */
  arrows?: { left?: () => void; right?: () => void };
  /** quand cette valeur change, le décor revient centré sur focusX */
  recenter?: number;
  /** petits boutons en haut, à gauche du bouton du son */
  tools?: React.ReactNode;
  /** contenu SVG du décor */
  children: React.ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [offset, setOffset] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hint, setHint] = useState(true);
  // 0 = face à la pièce, n = n-ième vue tournée vers la gauche
  const [turned, setTurned] = useState(0);
  const [turnDir, setTurnDir] = useState<-1 | 1>(-1);
  const leftViews = leftView == null ? [] : Array.isArray(leftView) ? leftView : [leftView];
  const dragged = useRef(false);

  // recentrage demandé par la pièce (ajusté pendant le rendu, sans effet)
  const [lastRecenter, setLastRecenter] = useState(recenter);
  if (recenter !== lastRecenter) {
    setLastRecenter(recenter);
    setOffset(null);
  }

  useEffect(() => {
    const el = rootRef.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    const t = window.setTimeout(() => setHint(false), 3500);
    return () => {
      ro.disconnect();
      clearTimeout(t);
    };
  }, []);

  const u = size.h ? size.h / 800 : 0;
  const worldW = viewW * u;
  const worldH = 800 * u;
  const maxOffset = Math.max(0, worldW - size.w);
  const clamp = (v: number) => Math.min(Math.max(v, 0), maxOffset);
  const center = clamp((focusX - viewX0) * u - size.w / 2);
  const x = clamp(offset ?? center);

  const onPointerDown = (e: React.PointerEvent) => {
    if (maxOffset <= 0 || turned) return;
    const startX = e.clientX;
    const start = x;
    dragged.current = false;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!dragged.current && Math.abs(dx) > 8) {
        dragged.current = true;
        setDragging(true);
        setHint(false);
      }
      if (dragged.current) setOffset(clamp(start - dx));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setDragging(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // un glissé ne doit pas être pris pour un toucher sur un objet du décor
  const onClickCapture = (e: React.MouseEvent) => {
    if (dragged.current) {
      e.stopPropagation();
      e.preventDefault();
      dragged.current = false;
    }
  };

  // flèches : arrêts successifs (par défaut bord gauche ← point d'entrée → bord droit)
  const stops = [...new Set((focusPoints ?? [viewX0, focusX, viewX0 + viewW]).map((fx) => Math.round(clamp((fx - viewX0) * u - size.w / 2))))].sort(
    (a, b) => a - b
  );
  const go = (dir: -1 | 1) => {
    setHint(false);
    if (turned) {
      // on pivote vers la vue suivante (gauche) ou on revient d'un cran (droite, jusqu'à la pièce)
      if (dir < 0 && turned >= leftViews.length) return;
      setTurnDir(dir);
      setTurned(turned - dir);
      return;
    }
    if (dir < 0 && leftViews.length && x <= 4) {
      setTurnDir(-1);
      setTurned(1);
      return;
    }
    const next = dir < 0 ? [...stops].reverse().find((s) => s < x - 4) : stops.find((s) => s > x + 4);
    setOffset(next ?? (dir < 0 ? 0 : maxOffset));
  };
  const canLeft = arrows ? !!arrows.left : turned ? turned < leftViews.length : (maxOffset > 0 && x > 4) || leftViews.length > 0;
  const canRight = arrows ? !!arrows.right : turned || (maxOffset > 0 && x < maxOffset - 4);

  return (
    <div className="rv-root" ref={rootRef} style={{ background }}>
      <div
        className={`rv-world ${dragging ? "is-dragging" : ""} ${turned ? "is-away" : ""}`}
        style={{
          width: worldW,
          height: worldH,
          left: Math.max(0, (size.w - worldW) / 2),
          transform: `translateX(${-x}px)`,
        }}
        onPointerDown={onPointerDown}
        onClickCapture={onClickCapture}
      >
        <svg className="rv-svg" viewBox={`${viewX0} 0 ${viewW} 800`}>
          {children}
        </svg>
      </div>

      {turned > 0 && (
        <div className={`rv-turned ${turnDir > 0 ? "is-back" : ""}`} key={turned}>
          {leftViews[turned - 1]}
        </div>
      )}

      {canLeft && (
        <button className="rv-arrow is-left" onClick={() => (arrows?.left ? arrows.left() : go(-1))} aria-label="Regarder à gauche">
          ‹
        </button>
      )}
      {canRight && (
        <button className="rv-arrow is-right" onClick={() => (arrows?.right ? arrows.right() : go(1))} aria-label="Regarder à droite">
          ›
        </button>
      )}
      {maxOffset > 0 && <p className={`rv-hint ${hint ? "" : "is-hidden"}`}>← Glisse pour explorer →</p>}

      <button className="rv-exit" onClick={onExit}>
        {exitLabel}
      </button>
      {tools && <div className="rv-tools">{tools}</div>}
      <SoundToggle />

      {overlay}

      <style jsx global>{`
        .rv-root {
          position: absolute;
          inset: 0;
          z-index: 50;
          overflow: hidden;
          animation: rv-enter 0.6s ease-out;
        }
        @keyframes rv-enter {
          from { opacity: 0; transform: scale(1.12); }
          to { opacity: 1; transform: none; }
        }
        .rv-world {
          position: absolute;
          bottom: 0;
          touch-action: none;
          transition: transform 0.45s cubic-bezier(0.25, 0.8, 0.3, 1);
          will-change: transform;
        }
        .rv-world.is-dragging {
          transition: none;
        }
        /* pivot vers le mur de gauche : la pièce file à droite, le mur arrive de la gauche */
        .rv-world.is-away {
          opacity: 0;
          pointer-events: none;
          transition: transform 0.45s, opacity 0.35s;
        }
        .rv-turned {
          position: absolute;
          inset: 0;
          z-index: 2;
          animation: rv-turn-in 0.45s cubic-bezier(0.25, 0.8, 0.3, 1);
        }
        @keyframes rv-turn-in {
          from { opacity: 0; transform: translateX(-18%); }
          to { opacity: 1; transform: none; }
        }
        /* retour vers la droite : la vue précédente revient du côté droit */
        .rv-turned.is-back {
          animation-name: rv-turn-back;
        }
        @keyframes rv-turn-back {
          from { opacity: 0; transform: translateX(18%); }
          to { opacity: 1; transform: none; }
        }
        .rv-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          overflow: visible; /* murs et sols débordent sur les côtés (écrans larges) */
        }
        .rv-arrow {
          position: absolute;
          top: 50%;
          z-index: 3;
          width: 2.75rem;
          height: 2.75rem;
          margin-top: -1.375rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          color: #fff;
          font-size: 1.8rem;
          line-height: 1;
          -webkit-tap-highlight-color: transparent;
        }
        .rv-arrow.is-left { left: 0.5rem; }
        .rv-arrow.is-right { right: 0.5rem; }
        .rv-hint {
          position: absolute;
          left: 0;
          right: 0;
          bottom: calc(1.2rem + env(safe-area-inset-bottom));
          z-index: 3;
          text-align: center;
          color: rgba(255, 255, 255, 0.85);
          font-size: 0.9rem;
          text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
          pointer-events: none;
          transition: opacity 0.6s;
        }
        .rv-hint.is-hidden {
          opacity: 0;
        }
        .rv-sound {
          position: absolute;
          top: calc(var(--header-height) + 0.75rem);
          right: 0.75rem;
          z-index: 4;
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          color: #fff;
          font-size: 1.15rem;
          line-height: 1;
        }
        .rv-tools {
          position: absolute;
          top: calc(var(--header-height) + 0.75rem);
          right: 3.75rem;
          z-index: 4;
          display: flex;
          gap: 0.5rem;
        }
        .rv-exit {
          position: absolute;
          top: calc(var(--header-height) + 0.75rem);
          left: 0.75rem;
          z-index: 4;
          padding: 0.5rem 0.9rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          color: #fff;
          font-weight: 600;
        }
      `}</style>
    </div>
  );
}

// Couper / remettre le son (choix mémorisé sur l'appareil)
function SoundToggle() {
  const muted = useMuted();
  return (
    <button className="rv-sound" onClick={() => setMuted(!muted)} aria-label={muted ? "Remettre le son" : "Couper le son"} title={muted ? "Remettre le son" : "Couper le son"}>
      {muted ? "🔇" : "🔊"}
    </button>
  );
}
