"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { playEffect } from "@/lib/sound";
import XmasCard, { CARD_DEFS, CardMini } from "./XmasCard";
import { RARITY_LABEL, RARITY_SYMBOL } from "./collection";
import { openSachet, SACHET_SIZE, type Pulled } from "./sachets";

// Ouverture d'un sachet de cartes (reçu dans la boîte aux lettres du village) :
//  1. le sachet scellé (toucher pour le déchirer) ;
//  2. la bande du haut s'arrache, les cartes sortent ;
//  3. les cartes se révèlent une par une, en grand et inclinables (« Nouvelle ! » ou « Doublon ») ;
//  4. récapitulatif : elles sont dans la poche, à ranger dans l'album.
// Les cartes sont tirées et enregistrées dès la déchirure (recharger la page ne les retire pas).
export default function BoosterOpen({ name, onClose }: { name: string; onClose: () => void }) {
  const [phase, setPhase] = useState<"pack" | "tear" | "reveal" | "done">("pack");
  const [pulled, setPulled] = useState<Pulled[]>([]);
  const [i, setI] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const tear = () => {
    if (phase !== "pack") return;
    playEffect("sachet");
    setPulled(openSachet(name));
    setPhase("tear");
    timer.current = setTimeout(() => setPhase("reveal"), 900);
  };
  // son de la carte révélée (plus brillant pour une nouvelle)
  useEffect(() => {
    if (phase === "reveal" && pulled[i]) playEffect("carte", pulled[i].isNew);
  }, [phase, i, pulled]);
  const next = () => {
    if (i + 1 < pulled.length) setI(i + 1);
    else setPhase("done");
  };

  const c = pulled[i];
  return createPortal(
    <div className="bo-root" onClick={phase === "reveal" ? next : phase === "done" ? onClose : tear}>
      {(phase === "pack" || phase === "tear") && (
        <>
          <svg viewBox="0 0 200 300" className={`bo-pack ${phase === "tear" ? "is-torn" : ""}`} aria-label="Sachet de cartes">
            <BoosterPack />
          </svg>
          <p className="bo-cap">{phase === "pack" ? "Un sachet de cartes neuf ! Touche-le pour l'ouvrir." : " "}</p>
        </>
      )}

      {phase === "reveal" && c && (
        <>
          <p className="bo-count">
            Carte {i + 1} / {pulled.length}
          </p>
          <div className="bo-card" key={c.u} onClick={(e) => e.stopPropagation()}>
            <XmasCard rarity={c.r} card={c.id} />
          </div>
          <p className="bo-cap">
            <strong>{CARD_DEFS[c.id]?.name}</strong> · {RARITY_LABEL[c.r]} {RARITY_SYMBOL[c.r]}{" "}
            <span className={`bo-tag ${c.isNew ? "is-new" : ""}`}>{c.isNew ? "Nouvelle !" : "Doublon"}</span>
          </p>
          <button
            className="bo-btn"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
          >
            {i + 1 < pulled.length ? "Carte suivante ›" : "Terminer"}
          </button>
        </>
      )}

      {phase === "done" && (
        <>
          <svg viewBox="0 0 330 160" className="bo-fan" aria-hidden>
            {pulled.map((p, k) => (
              <g key={p.u} transform={`rotate(${(k - 1) * 10} ${165} 300)`}>
                <CardMini rarity={p.r} x={115} y={10} w={100} id={`bo-${p.u}`} card={p.id} />
              </g>
            ))}
          </svg>
          <p className="bo-cap">
            Les {SACHET_SIZE} cartes sont dans ta poche, en haut à gauche :<br />
            range-les dans l&apos;album, chacune sur la page de sa rareté.
          </p>
          <button className="bo-btn">Fermer</button>
        </>
      )}

      <style jsx global>{`
        .bo-root {
          position: fixed;
          inset: 0;
          z-index: 200;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.9rem;
          padding: 1rem;
          background: radial-gradient(circle at 50% 40%, rgba(40, 60, 120, 0.55), rgba(4, 6, 16, 0.94));
          color: #fff;
          text-align: center;
          animation: bo-fade 0.3s ease-out;
          -webkit-tap-highlight-color: transparent;
        }
        @keyframes bo-fade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .bo-pack {
          width: min(56vw, 240px);
          height: auto;
          overflow: visible;
          cursor: pointer;
          filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.7));
          animation: bo-pack-in 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.2), bo-pack-float 3s ease-in-out 0.6s infinite;
        }
        @keyframes bo-pack-in {
          from { transform: translateY(40px) scale(0.6) rotate(-8deg); opacity: 0; }
          to { transform: none; opacity: 1; }
        }
        @keyframes bo-pack-float {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-6px) rotate(1.5deg); }
        }
        .bo-shine {
          animation: bo-shine 2.6s ease-in-out infinite;
        }
        @keyframes bo-shine {
          0% { transform: translateX(-220px); }
          60%, 100% { transform: translateX(260px); }
        }
        /* déchirure : la bande du haut s'envole, le sachet descend et s'efface */
        .bo-pack.is-torn {
          animation: bo-pack-out 0.9s ease-in forwards;
        }
        .bo-pack.is-torn .bo-strip {
          animation: bo-strip 0.5s ease-out forwards;
          transform-box: fill-box;
          transform-origin: 90% 100%;
        }
        @keyframes bo-strip {
          to { transform: translate(40px, -70px) rotate(28deg); opacity: 0; }
        }
        @keyframes bo-pack-out {
          0%, 40% { transform: none; opacity: 1; }
          100% { transform: translateY(80px) scale(0.85); opacity: 0; }
        }
        .bo-card {
          animation: bo-card-in 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.15);
        }
        @keyframes bo-card-in {
          from { transform: translateY(60px) scale(0.5) rotateY(90deg); opacity: 0; }
          to { transform: none; opacity: 1; }
        }
        .bo-count {
          margin: 0;
          font-size: 0.85rem;
          opacity: 0.7;
        }
        .bo-cap {
          margin: 0;
          min-height: 1.3em;
          font-size: 1rem;
          line-height: 1.4;
        }
        .bo-tag {
          display: inline-block;
          margin-left: 0.3rem;
          padding: 0.05rem 0.55rem;
          border-radius: 999px;
          font-size: 0.8rem;
          background: rgba(255, 255, 255, 0.15);
        }
        .bo-tag.is-new {
          background: #e6c16a;
          color: #2a1a08;
          font-weight: 700;
        }
        .bo-btn {
          padding: 0.55rem 1.3rem;
          border-radius: 999px;
          background: #e6c16a;
          color: #2a1a08;
          font-weight: 700;
        }
        .bo-fan {
          width: min(86vw, 420px);
          height: auto;
          overflow: visible;
          animation: bo-pack-in 0.5s ease-out;
        }
      `}</style>
    </div>,
    document.body,
  );
}

// Sachet scellé : alu irisé, bords sertis en dents de scie, logo (étoile dans un cercle) et titre.
// La bande du haut (au-dessus du pointillé) est un groupe à part : c'est elle qui s'arrache.
function BoosterPack() {
  const teeth = (y: number, down: boolean) => {
    let d = `M6 ${y}`;
    for (let x = 6; x < 194; x += 8) d += ` L${x + 4} ${y + (down ? 5 : -5)} L${x + 8} ${y}`;
    return d;
  };
  return (
    <g>
      <defs>
        <linearGradient id="bo-foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2d5c" />
          <stop offset="0.35" stopColor="#2f4f96" />
          <stop offset="0.55" stopColor="#6d4fa8" />
          <stop offset="0.8" stopColor="#1f6b7a" />
          <stop offset="1" stopColor="#14254a" />
        </linearGradient>
        <linearGradient id="bo-silver" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9aa2ae" />
          <stop offset="0.5" stopColor="#f4f6f9" />
          <stop offset="1" stopColor="#9aa2ae" />
        </linearGradient>
        <linearGradient id="bo-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="bo-clip">
          <rect x="6" y="6" width="188" height="288" rx="6" />
        </clipPath>
      </defs>
      {/* corps du sachet (sans la bande du haut) */}
      <g clipPath="url(#bo-clip)">
        <rect x="6" y="36" width="188" height="258" fill="url(#bo-foil)" />
        {/* losanges en relief */}
        {Array.from({ length: 12 }, (_, k) => (
          <path key={k} d={`M${-40 + k * 26} 36 L${80 + k * 26} 294`} stroke="#fff" strokeWidth="0.6" opacity="0.08" />
        ))}
        {Array.from({ length: 12 }, (_, k) => (
          <path key={`b${k}`} d={`M${240 - k * 26} 36 L${120 - k * 26} 294`} stroke="#fff" strokeWidth="0.6" opacity="0.08" />
        ))}
        {/* reflet qui balaie le sachet */}
        <rect className="bo-shine" x="0" y="0" width="70" height="300" fill="url(#bo-sheen)" transform="skewX(-15)" />
      </g>
      {/* sertissage du bas */}
      <rect x="6" y="280" width="188" height="14" fill="url(#bo-silver)" />
      <path d={teeth(294, true)} fill="url(#bo-silver)" />
      {[286, 290].map((y) => (
        <path key={y} d={`M10 ${y} H190`} stroke="#6b7280" strokeWidth="0.6" opacity="0.6" />
      ))}
      {/* logo + titre */}
      <circle cx="100" cy="130" r="40" fill="rgba(4,8,24,0.45)" stroke="#e6c16a" strokeWidth="2.5" />
      <polygon points="100,98 108.5,121 133,121 113,135.5 120.5,159 100,145 79.5,159 87,135.5 67,121 91.5,121" fill="#e6c16a" />
      <text x="100" y="196" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f6e7b8" fontFamily="Georgia, serif">
        Les rennes
      </text>
      <text x="100" y="212" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f6e7b8" fontFamily="Georgia, serif">
        du Père Noël
      </text>
      <rect x="62" y="226" width="76" height="16" rx="8" fill="#e6c16a" />
      <text x="100" y="237.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#2a1a08">
        3 CARTES
      </text>
      {/* pointillé de déchirure + encoche */}
      <path d="M6 36 H194" stroke="#e8ecf3" strokeWidth="1" strokeDasharray="3 2.5" opacity="0.8" />
      <path d="M194 32 l-5 4 l5 4z" fill="#0b1020" />
      {/* bande du haut, qui s'arrache */}
      <g className="bo-strip">
        <rect x="6" y="6" width="188" height="30" fill="url(#bo-silver)" />
        <path d={teeth(6, false)} fill="url(#bo-silver)" />
        {[14, 18].map((y) => (
          <path key={y} d={`M10 ${y} H190`} stroke="#6b7280" strokeWidth="0.6" opacity="0.6" />
        ))}
        <text x="100" y="30" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#4b5563" letterSpacing="1">
          ✂ DÉCHIRER ICI
        </text>
      </g>
    </g>
  );
}
