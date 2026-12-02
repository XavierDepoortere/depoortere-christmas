"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { playEffect } from "@/lib/sound";

// Courrier du Père Noël déposé dans la boîte aux lettres du village : une enveloppe cachetée,
// un toucher l'ouvre et la lettre se déplie. Une fois lue (fermée), elle ne revient plus et la
// boîte retrouve son rôle habituel (lettre au Père Noël). Lu = mémorisé sur l'appareil.
// Une fois lue, elle est rangée dans la bannette à courrier posée sur le classeur du bureau
// (house/Office.tsx) : on peut l'y relire (prop `reread` : directement dépliée).
// Pour un nouveau courrier : changer MAIL_ID (et le texte).
// « -enclos » : Enclos (le jeu caché de l'ordinateur du bureau, house/gameFile.ts) a été ajouté à la liste
// des mini-jeux après la 1re version : c'est l'indice de son nom. Le changement d'identifiant redistribue
// la lettre à tout le monde.
export const MAIL_ID = "fin-des-scores-2026-enclos";
const STORAGE = `courrier-lu-${MAIL_ID}`;

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
export function useUnreadMail() {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(STORAGE) !== "1",
    () => false,
  );
}
function markRead() {
  localStorage.setItem(STORAGE, "1");
  listeners.forEach((l) => l());
}

export default function MailLetter({ onClose, reread = false }: { onClose: () => void; reread?: boolean }) {
  const [open, setOpen] = useState(reread);
  const close = () => {
    markRead();
    onClose();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return (
    <div className="ml-root" onClick={open ? close : undefined}>
      {!open ? (
        <button
          className="ml-envelope"
          aria-label="Ouvrir le courrier"
          onClick={(e) => {
            e.stopPropagation();
            playEffect("carte", false);
            setOpen(true);
          }}
        >
          <svg viewBox="0 0 200 130" aria-hidden>
            <rect x="2" y="2" width="196" height="126" rx="6" fill="#fffdf3" stroke="#d8cfb8" strokeWidth="2" />
            <path d="M4 6 L100 74 L196 6" fill="none" stroke="#d8cfb8" strokeWidth="2" />
            <path d="M4 126 L78 60 M196 126 L122 60" fill="none" stroke="#e8e0cc" strokeWidth="1.5" />
            {/* timbre */}
            <rect x="160" y="12" width="26" height="30" fill="#c0161f" stroke="#fff" strokeWidth="2" strokeDasharray="3 2" />
            <path d="M173 18 l3 6 6 1 -4.5 4 1 6 -5.5-3 -5.5 3 1-6 -4.5-4 6-1z" fill="#ffd166" />
            {/* cachet de cire */}
            <circle cx="100" cy="74" r="15" fill="#a3121b" />
            <circle cx="100" cy="74" r="10" fill="none" stroke="#7a0b12" strokeWidth="1.5" />
            <text x="100" y="79" textAnchor="middle" fontSize="13" fontWeight="700" fill="#e9b3b6" fontFamily="Georgia, serif">
              PN
            </text>
          </svg>
          <span className="ml-hint">Un courrier pour toi ! Touche pour l&apos;ouvrir</span>
        </button>
      ) : (
        <article className="ml-letter" onClick={(e) => e.stopPropagation()}>
          <p className="ml-hello">Oyez, oyez, chers joueurs !</p>
          <p>
            Les tableaux des records du <b>Traîneau volant</b> 🛷, de la <b>Bataille de boules de neige</b> ❄️ et
            d&apos;<b>Enclos</b> 🦌 fermeront le <b>24 décembre à minuit</b>, dans la nuit du 24 au 25.
          </p>
          <p>Passé cette heure, plus aucun score ne sera enregistré : le top 3 de chaque jeu sera figé.</p>
          <p>
            Les <b>3 premiers de chaque mini-jeu</b> recevront alors une récompense… mais chut, c&apos;est une surprise ! 🎁
          </p>
          <p>Il vous reste quelques nuits pour entraîner vos rennes et affûter vos boules de neige.</p>
          <p className="ml-sign">
            Le Père Noël 🎅
            <br />
            <small>et ses lutins arbitres</small>
          </p>
          <button className="ml-close" onClick={close}>
            Bien reçu !
          </button>
        </article>
      )}
      <style jsx global>{`
        .ml-root {
          position: absolute;
          inset: 0;
          z-index: 89;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: calc(var(--header-height) + 1rem) 1rem 1.5rem;
          background: radial-gradient(circle at 50% 40%, rgba(20, 30, 70, 0.7), rgba(5, 8, 25, 0.92));
          backdrop-filter: blur(3px);
          animation: ml-fade 0.3s ease-out;
          font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive;
        }
        .ml-envelope {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.9rem;
          background: none;
          border: 0;
          cursor: pointer;
          animation: ml-in 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.05);
        }
        .ml-envelope svg {
          width: min(80vw, 340px);
          filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.55));
          transform: rotate(-3deg);
          animation: ml-wobble 2.4s ease-in-out infinite;
        }
        .ml-hint {
          color: #fff3c4;
          font-size: 1rem;
          text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
        }
        .ml-letter {
          --line: 1.9rem;
          position: relative;
          width: min(90vw, 420px);
          max-height: calc(100dvh - 3rem);
          overflow: auto;
          padding: 1.4rem 1.4rem 1rem 2.4rem;
          color: #24345f;
          line-height: var(--line);
          background-color: #fffdf3;
          background-image:
            linear-gradient(90deg, transparent 1.7rem, rgba(208, 28, 42, 0.45) 1.7rem, rgba(208, 28, 42, 0.45) calc(1.7rem + 2px), transparent 0),
            repeating-linear-gradient(180deg, transparent 0 calc(var(--line) - 1px), rgba(60, 110, 170, 0.25) calc(var(--line) - 1px) var(--line));
          background-position: 0 1.4rem;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.55);
          transform: rotate(1deg);
          animation: ml-unfold 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.05);
        }
        .ml-letter p {
          margin: 0 0 0.2rem;
        }
        .ml-hello {
          font-size: 1.3rem;
          color: #c0161f;
        }
        .ml-sign {
          text-align: right;
          padding-right: 0.5rem;
          line-height: 1.3rem;
          margin-top: 0.6rem !important;
        }
        .ml-close {
          display: block;
          margin: 0.8rem auto 0.2rem;
          padding: 0.35rem 1.2rem;
          font: inherit;
          color: #fff;
          background: #c0161f;
          border: 0;
          border-radius: 999px;
          cursor: pointer;
          box-shadow: 0 3px 0 #7a0b12;
        }
        @keyframes ml-fade {
          from {
            opacity: 0;
          }
        }
        @keyframes ml-in {
          from {
            opacity: 0;
            transform: translateY(40px) scale(0.8);
          }
        }
        @keyframes ml-wobble {
          0%,
          100% {
            transform: rotate(-3deg);
          }
          50% {
            transform: rotate(2deg) translateY(-4px);
          }
        }
        @keyframes ml-unfold {
          from {
            opacity: 0;
            transform: rotate(1deg) scaleY(0.2);
          }
        }
      `}</style>
    </div>
  );
}
