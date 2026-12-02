"use client";

import { useLayoutEffect, useRef } from "react";

// Loupe de la poche. Dessin dans une boîte de 130 × 200 : verre centré en (60, 60), manche incliné vers le
// bas à droite, son bout en (118, 185). Quand on la fait glisser (le doigt tient le bout du manche, le verre
// reste visible au-dessus), elle grossit ce qui est sous le verre, partout (village, pièces, gros plans) :
// on y recopie l'écran sous le verre (copie du DOM du bloc de page concerné, prise quand la loupe arrive
// dessus ; les animations en boucle continuent), agrandie autour du point visé.

export const LOUPE_BOX = { w: 130, h: 200 };
export const LOUPE_ANCHOR = { x: 116, y: 182 }; // point tenu par le doigt (bout du manche)
const LENS = { x: 60, y: 60, r: 45 }; // verre (rayon visible)
// grossissement : plus fort sur téléphone (écran petit, doigt sur la loupe) que sur ordinateur
// (réglage commun de départ 2,54 : +15 % au doigt, −15 % à la souris)
const ZOOM_TOUCH = 2.92;
const ZOOM_MOUSE = 2.16;
const zoomFactor = () => (window.matchMedia("(pointer: coarse)").matches ? ZOOM_TOUCH : ZOOM_MOUSE);

/** monture, manche et reflets ; `glass` : verre teinté (pour la poche et le gros plan de l'objet) */
export function LoupeArt({ glass = true }: { glass?: boolean }) {
  return (
    <>
      <g transform={`translate(${LENS.x} ${LENS.y}) rotate(-25)`}>
        {/* manche : bague en laiton puis bois tourné */}
        <rect x="-7.5" y="49" width="15" height="17" rx="2" fill="#b8862c" />
        <rect x="-7.5" y="53" width="15" height="2.5" fill="#8a6220" />
        <rect x="-7.5" y="60" width="15" height="2.5" fill="#8a6220" />
        <rect x="-4.5" y="50" width="3" height="15" fill="#f0cc70" opacity="0.6" />
        <rect x="-6.5" y="66" width="13" height="74" rx="6.5" fill="#4a2410" />
        <rect x="-3.8" y="70" width="3" height="64" rx="1.5" fill="#7a4422" />
        <circle cx="0" cy="138" r="3" fill="#2a1408" />
      </g>
      {glass && (
        <>
          <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill="#bcd4e2" opacity="0.35" />
          <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill="url(#lp-glass)" />
        </>
      )}
      <defs>
        <radialGradient id="lp-glass" cx="0.38" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#1a2a3a" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      {/* reflets sur le verre */}
      <path d={`M${LENS.x - 30} ${LENS.y - 12} A32 32 0 0 1 ${LENS.x - 10} ${LENS.y - 32}`} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.5" />
      <circle cx={LENS.x - 34} cy={LENS.y + 2} r="2.5" fill="#fff" opacity="0.45" />
      {/* monture en laiton */}
      <circle cx={LENS.x} cy={LENS.y} r="49" fill="none" stroke="#b8862c" strokeWidth="8" />
      <circle cx={LENS.x} cy={LENS.y} r="53" fill="none" stroke="#7a5414" strokeWidth="1.5" />
      <circle cx={LENS.x} cy={LENS.y} r="45.5" fill="none" stroke="#7a5414" strokeWidth="1.2" />
      <path d={`M${LENS.x - 40} ${LENS.y - 26} A48 48 0 0 1 ${LENS.x + 8} ${LENS.y - 48}`} fill="none" stroke="#f0cc70" strokeWidth="2.5" opacity="0.8" />
    </>
  );
}

/** la loupe qu'on fait glisser ; (x, y) : position du doigt ; `active` : grossit ce qui est dessous */
export function MagnifierFly({ x, y, active }: { x: number; y: number; active: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const copied = useRef(false);
  useLayoutEffect(() => {
    const h = holder.current;
    if (!h) return;
    // centre du verre à l'écran
    const cx = x - LOUPE_ANCHOR.x + LENS.x;
    const cy = y - LOUPE_ANCHOR.y + LENS.y;
    // au début du glissé, on recopie toute la page (chaque bloc de <body>, dans l'ordre, pour garder leur
    // empilement), sauf la loupe elle-même et ce qui ne s'affiche pas
    if (!active) {
      h.style.display = "none";
      return;
    }
    if (!copied.current) {
      copied.current = true;
      h.replaceChildren();
      for (const el of document.body.children) {
        if (el.matches(".hi-fly, script, style, link, template, noscript, next-route-announcer")) continue;
        const copy = el.cloneNode(true) as HTMLElement;
        // un <canvas> se copie vide : on y recopie l'image de l'original
        const from = el.querySelectorAll("canvas");
        copy.querySelectorAll("canvas").forEach((c, i) => {
          try {
            c.getContext("2d")?.drawImage(from[i], 0, 0);
          } catch {}
        });
        h.appendChild(copy);
      }
    }
    // le cadre de la copie a la taille de l'écran et se place comme lui sous le verre ; transformé, il sert de
    // repère aux éléments « fixed » de la copie (sinon ils se placeraient par rapport au vrai écran)
    const root = document.documentElement;
    Object.assign(h.style, {
      display: "block",
      left: `${LENS.r - cx}px`,
      top: `${LENS.r - cy}px`,
      width: `${root.clientWidth}px`,
      height: `${root.clientHeight}px`,
      transformOrigin: `${cx}px ${cy}px`,
      transform: `scale(${zoomFactor()})`,
    });
  }, [x, y, active]);

  return (
    <div className="lp-fly" style={{ width: LOUPE_BOX.w, height: LOUPE_BOX.h }}>
      <div className="lp-lens" style={{ left: LENS.x - LENS.r, top: LENS.y - LENS.r, width: LENS.r * 2, height: LENS.r * 2 }}>
        <div ref={holder} className="lp-copy" />
      </div>
      <svg viewBox={`0 0 ${LOUPE_BOX.w} ${LOUPE_BOX.h}`} width={LOUPE_BOX.w} height={LOUPE_BOX.h}>
        <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill="#bcd4e2" opacity="0.08" />
        <LoupeArt glass={false} />
      </svg>
    </div>
  );
}

export function MagnifierStyles() {
  return (
    <style jsx global>{`
      .lp-fly {
        position: relative;
      }
      .lp-fly > svg {
        position: absolute;
        inset: 0;
        overflow: visible;
      }
      .lp-lens {
        position: absolute;
        border-radius: 50%;
        overflow: hidden;
        background: #14182a; /* opaque : on ne voit que la copie grossie */
        box-shadow: inset 0 0 14px rgba(0, 0, 0, 0.55);
      }
      .lp-copy {
        position: absolute;
        display: none;
        pointer-events: none;
      }
      /* la copie ne capte pas le doigt et n'a pas de transitions */
      .lp-copy,
      .lp-copy * {
        transition: none !important;
        pointer-events: none !important;
      }
      /* pendant le glissé, la loupe garde sa taille (le verre doit tomber pile sur ce qu'il grossit) */
      .hi-fly.is-lens.is-drag {
        transform: none;
      }
    `}</style>
  );
}
