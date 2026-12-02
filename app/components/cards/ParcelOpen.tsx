"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { playEffect } from "@/lib/sound";
import { CardMini } from "./XmasCard";
import { CARD_NAMES, RARITY_LABEL } from "./collection";
import { openParcelOnServer, type Parcel } from "./parcels";
import { SESSION_REFRESH_EVENT } from "../session/useSession";

// Colis trouvé dans la boîte aux lettres (laBonneCarte) : le paquet fermé (toucher pour l'ouvrir), puis
// les cartes qu'il contient ; elles entrent dans la collection (poche) dès l'ouverture.
const cap = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);

export default function ParcelOpen({ parcel, onClose }: { parcel: Parcel; onClose: () => void }) {
  const [phase, setPhase] = useState<"box" | "opening" | "open" | "error">("box");
  const from = parcel.fromName ? cap(parcel.fromName) : "";
  const title =
    parcel.kind === "echange"
      ? `Échange avec ${from || "un joueur"} : voici tes nouvelles cartes !`
      : from
        ? `${from} n'a pas retenu ton offre : tes cartes te reviennent.`
        : "Tes cartes te reviennent.";
  const open = async () => {
    if (phase !== "box") return;
    setPhase("opening");
    playEffect("sachet");
    const ok = await openParcelOnServer(parcel.id);
    if (!ok) return setPhase("error");
    // la collection (poche, album) se met à jour depuis le compte
    window.dispatchEvent(new Event(SESSION_REFRESH_EVENT));
    playEffect("carte", parcel.kind === "echange");
    setPhase("open");
  };
  const n = parcel.cards.length;
  const w = 92;
  const gap = 10;
  const total = n * w + (n - 1) * gap;
  return createPortal(
    <div className="pc-root" onClick={phase === "box" ? open : phase === "open" || phase === "error" ? onClose : undefined}>
      {phase === "box" || phase === "opening" ? (
        <>
          <svg viewBox="0 0 200 170" className={`pc-box ${phase === "opening" ? "is-opening" : ""}`} aria-label="Un colis">
            <rect x="20" y="50" width="160" height="110" rx="6" fill="#b98a52" />
            <rect x="20" y="50" width="160" height="110" rx="6" fill="url(#pc-shade)" />
            <path d="M14 40 h172 v22 h-172z" fill="#c99a62" />
            <rect x="90" y="40" width="20" height="120" fill="#c8302c" />
            <rect x="14" y="88" width="172" height="14" fill="#c8302c" opacity="0.9" />
            <path d="M100 40 C80 14 58 22 70 36 C76 42 92 41 100 40 C108 41 124 42 130 36 C142 22 120 14 100 40Z" fill="#e04a40" />
            <rect x="48" y="112" width="58" height="34" rx="2" fill="#f6efe0" transform="rotate(-4 77 129)" />
            <text x="77" y="127" textAnchor="middle" fontSize="8" fontWeight="700" fill="#1e7a4f" transform="rotate(-4 77 129)">
              laBonneCarte
            </text>
            <text x="77" y="138" textAnchor="middle" fontSize="6" fill="#4a5266" transform="rotate(-4 77 129)">
              {n} carte{n > 1 ? "s" : ""}
            </text>
            <defs>
              <linearGradient id="pc-shade" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.12" />
                <stop offset="1" stopColor="#000" stopOpacity="0.25" />
              </linearGradient>
            </defs>
          </svg>
          <p className="pc-cap">{phase === "box" ? "Un colis de laBonneCarte ! Touche-le pour l'ouvrir." : " "}</p>
        </>
      ) : phase === "error" ? (
        <>
          <p className="pc-cap">Le colis n&apos;a pas pu être ouvert. Réessaie dans un moment.</p>
          <button className="pc-btn">Fermer</button>
        </>
      ) : (
        <>
          <p className="pc-cap">{title}</p>
          <svg viewBox={`0 0 ${total} ${w * 1.4 + 34}`} className="pc-cards" style={{ width: `min(92vw, ${Math.max(220, total * 1.4)}px)` }}>
            {parcel.cards.map((c, i) => (
              <g key={i}>
                <CardMini rarity={c.r} x={i * (w + gap)} y={0} w={w} id={`pc-${parcel.id}-${i}`} card={c.id} />
                <text x={i * (w + gap) + w / 2} y={w * 1.4 + 14} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">
                  {CARD_NAMES[c.id] ?? c.id}
                </text>
                <text x={i * (w + gap) + w / 2} y={w * 1.4 + 28} textAnchor="middle" fontSize="10" fill="#cfd8ee">
                  {RARITY_LABEL[c.r]}
                </text>
              </g>
            ))}
          </svg>
          <p className="pc-cap">Elles sont dans ta poche, prêtes à être rangées dans l&apos;album.</p>
          <button className="pc-btn">Fermer</button>
        </>
      )}
      <style jsx global>{`
        .pc-root {
          position: fixed;
          inset: 0;
          z-index: 200;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.9rem;
          padding: 1rem;
          background: radial-gradient(circle at 50% 40%, rgba(30, 90, 60, 0.55), rgba(4, 8, 10, 0.94));
          color: #fff;
          text-align: center;
          animation: pc-fade 0.3s ease-out;
          -webkit-tap-highlight-color: transparent;
        }
        @keyframes pc-fade {
          from {
            opacity: 0;
          }
        }
        .pc-box {
          width: min(60vw, 260px);
          cursor: pointer;
          filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.7));
          animation: pc-in 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.2);
        }
        .pc-box.is-opening {
          animation: pc-shake 0.5s ease-in-out infinite;
        }
        @keyframes pc-in {
          from {
            transform: translateY(40px) scale(0.6);
            opacity: 0;
          }
        }
        @keyframes pc-shake {
          25% {
            transform: rotate(-3deg);
          }
          75% {
            transform: rotate(3deg);
          }
        }
        .pc-cards {
          height: auto;
          overflow: visible;
          animation: pc-in 0.5s ease-out;
        }
        .pc-cap {
          margin: 0;
          min-height: 1.3em;
          font-size: 1rem;
          line-height: 1.4;
          max-width: 32rem;
        }
        .pc-btn {
          padding: 0.55rem 1.3rem;
          border-radius: 999px;
          background: #e6c16a;
          color: #2a1a08;
          font-weight: 700;
        }
      `}</style>
    </div>,
    document.body,
  );
}
