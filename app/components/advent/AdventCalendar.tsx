"use client";

import { useEffect, useMemo, useState } from "react";
import { rng } from "@/lib/rng";
import { ADVENT_GIFTS, OPENED_KEY, READY_GIFT_DAYS } from "./gifts";
import { pushProgress } from "../session/progressPush";
import GiftThumb, { hasGiftThumb } from "./GiftThumbs";

const STORAGE_KEY = OPENED_KEY;

// Contenu des cases (à personnaliser pour la famille).
// Cases 1 à 19 : l'emoji représente l'objet ajouté dans la cuisine (ADVENT_GIFTS) ;
// cases 20 à 24 : l'emoji illustre le message du jour.
const SURPRISES: { emoji: string; text: string }[] = [
  { emoji: "🎄", text: "C'est parti ! Le sapin peut sortir du garage." },
  { emoji: "🎊", text: "Défi du jour : un chocolat chaud avec chantilly." },
  { emoji: "⭐", text: "Mets ta chanson de Noël préférée à fond." },
  { emoji: "🧦", text: "Fournée de sablés : qui fait la pâte ?" },
  { emoji: "⛄", text: "Le saviez-vous ? Les chaussettes de Noël viennent d'une légende de Saint Nicolas." },
  { emoji: "🎅", text: "Saint Nicolas, c'est aujourd'hui !" },
  { emoji: "🦌", text: "As-tu rempli tes idées cadeaux sur le site ?" },
  { emoji: "🔮", text: "Ce soir : bougies et soirée film." },
  { emoji: "💌", text: "S'il neige : bonhomme de neige obligatoire." },
  { emoji: "💂", text: "Plus que deux semaines : as-tu trouvé ton cadeau ?" },
  { emoji: "🎀", text: "Les rennes du Père Noël sont… neuf avec Rudolph." },
  { emoji: "🔔", text: "Envoie une photo de ta déco à la famille." },
  { emoji: "🪧", text: "Sainte Lucie : la lumière revient." },
  { emoji: "🐶", text: "Une clémentine, une vraie tradition." },
  { emoji: "🕯️", text: "Écharpe et bonnet : balade dans les illuminations." },
  { emoji: "🧣", text: "Soirée jeux de société en famille." },
  { emoji: "🚂", text: "Pain d'épices du jour, à partager." },
  { emoji: "🍒", text: "Une semaine avant Noël !" },
  { emoji: "💡", text: "Dernier délai pour emballer les cadeaux." },
  { emoji: "🎁", text: "Concours du plus beau paquet cadeau." },
  { emoji: "❄️", text: "Solstice d'hiver : la nuit la plus longue." },
  { emoji: "🍫", text: "Une truffe au chocolat pour chacun." },
  { emoji: "🚗", text: "Tout le monde est en route ? Bon voyage !" },
  { emoji: "🎉", text: "C'est le réveillon ! Joyeux Noël à tous !" },
];

const COLORS = [
  "from-[#b3121f] to-[#7a0b14]",
  "from-[#1d6b45] to-[#0f4a2e]",
  "from-[#c9971f] to-[#8a6410]",
  "from-[#23407a] to-[#142650]",
];

// Calendrier de l'Avent : 24 cases, celle du jour s'ouvre (mémorisé sur l'appareil).
// Utilisé dans la cuisine de Noël (onClose = retour à la cuisine) et dans la démo.
export default function AdventCalendar({ onClose }: { onClose?: () => void }) {
  // Ordre des cases mélangé comme un vrai calendrier (fixe, identique pour tous).
  const order = useMemo(() => {
    const r = rng(2026);
    const days = Array.from({ length: 24 }, (_, i) => i + 1);
    for (let i = days.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [days[i], days[j]] = [days[j], days[i]];
    }
    return days;
  }, []);

  const [now, setNow] = useState<Date | null>(null);
  const [previewDay, setPreviewDay] = useState(1);
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const [shaking, setShaking] = useState<number | null>(null);
  const [sheet, setSheet] = useState<number | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- date et localStorage lus après le montage (évite une erreur d'hydratation)
    setNow(new Date());
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved)) setOpened(new Set(saved));
    } catch {}
  }, []);

  // Jour "réel" en décembre. En dehors de décembre : en développement, mode aperçu avec
  // un curseur ; en production, rien ne s'ouvre avant le 1er décembre.
  const isDecember = now?.getMonth() === 11;
  const isAfter = now ? now > new Date(now.getFullYear(), 11, 24, 23, 59) : false;
  const preview = now !== null && !isDecember && process.env.NODE_ENV !== "production";
  const today = isDecember ? Math.min(now!.getDate(), 24) : isAfter ? 24 : preview ? previewDay : 0;

  const open = (day: number) => {
    if (day > today) {
      setShaking(day);
      navigator.vibrate?.(60);
      setTimeout(() => setShaking(null), 500);
      return;
    }
    if (!opened.has(day)) {
      const next = new Set(opened).add(day);
      setOpened(next);
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      // sauvegardé aussi sur le compte (le serveur refuse les cases pas encore arrivées)
      pushProgress({ openedDays: [day] });
      setTimeout(() => setSheet(day), 450);
    } else {
      setSheet(day);
    }
  };

  const reset = () => {
    setOpened(new Set());
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div className="av-root">
      {onClose && (
        <button className="av-close" onClick={onClose}>
          ← Retour à la cuisine
        </button>
      )}
      <header className="av-head">
        <h1>Calendrier de l&apos;Avent</h1>
        <p>{!now ? " " : today > 0 ? `Case du jour : ${today} décembre` : "Première case le 1er décembre !"}</p>
      </header>

      {preview && (
        <div className="av-preview">
          <label htmlFor="av-day">
            Aperçu (démo) : on fait comme si on était le <b>{previewDay} déc.</b>
          </label>
          <input
            id="av-day"
            type="range"
            min={1}
            max={24}
            value={previewDay}
            onChange={(e) => setPreviewDay(Number(e.target.value))}
          />
          <button onClick={reset}>Tout refermer</button>
        </div>
      )}

      <div className="av-grid">
        {order.map((day, i) => {
          const isOpen = opened.has(day);
          const isToday = day === today && !isOpen;
          const locked = day > today;
          return (
            <button
              key={day}
              onClick={() => open(day)}
              aria-label={`${day} décembre${locked ? " (pas encore)" : ""}`}
              className={`av-cell ${isOpen ? "is-open" : ""} ${isToday ? "is-today" : ""} ${
                shaking === day ? "is-shaking" : ""
              } ${locked ? "is-locked" : ""}`}
            >
              <span className="av-inner">
                {/* miniature de l'objet (dessinée seulement une fois la case ouverte) ; sinon l'emoji */}
                <span className="av-back">
                  {hasGiftThumb(day) ? isOpen && <GiftThumb day={day} className="av-thumb" /> : SURPRISES[day - 1].emoji}
                </span>
                <span className={`av-door bg-gradient-to-br ${COLORS[i % COLORS.length]}`}>
                  <span className="av-num">{day}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {sheet !== null && (
        <div className="av-sheet-bg" onClick={() => setSheet(null)}>
          <div className="av-sheet" onClick={(e) => e.stopPropagation()}>
            {hasGiftThumb(sheet) ? (
              <GiftThumb day={sheet} className="av-sheet-thumb" />
            ) : (
              <div className="av-sheet-emoji">{SURPRISES[sheet - 1].emoji}</div>
            )}
            <div className="av-sheet-day">{sheet} décembre</div>
            {READY_GIFT_DAYS.includes(sheet) ? (
              <>
                <p className="av-gift">
                  🎁 Tu as reçu : <strong>{ADVENT_GIFTS[sheet]}</strong>
                </p>
                {onClose && <p className="av-gift-hint">Retourne dans la cuisine pour le découvrir.</p>}
              </>
            ) : (
              <p>{SURPRISES[sheet - 1].text}</p>
            )}
            <button onClick={() => setSheet(null)}>Fermer</button>
          </div>
        </div>
      )}

      <style jsx global>{`
        .av-close {
          position: absolute;
          top: 0.75rem;
          left: 0.75rem;
          z-index: 5;
          padding: 0.5rem 0.9rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          color: #fff;
          font-weight: 600;
          font-size: 0.9rem;
        }
        .av-root {
          position: relative;
          min-height: 100dvh;
          padding: 4rem 0.9rem 2rem;
          color: #fff;
          background:
            radial-gradient(circle at 20% 10%, rgba(255, 210, 120, 0.12), transparent 40%),
            radial-gradient(circle at 80% 80%, rgba(120, 180, 255, 0.1), transparent 45%),
            linear-gradient(180deg, #0c1533, #1c0f22);
        }
        .av-head {
          text-align: center;
          margin-bottom: 1rem;
        }
        .av-head h1 {
          font-size: clamp(1.7rem, 8vw, 2.8rem);
          font-weight: 800;
          background: linear-gradient(180deg, #fff6d5, #ffc94a);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .av-head p {
          color: rgba(255, 255, 255, 0.65);
          font-size: 0.95rem;
        }
        .av-preview {
          max-width: 560px;
          margin: 0 auto 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
          padding: 0.75rem 0.9rem;
          border-radius: 1rem;
          background: rgba(255, 255, 255, 0.06);
          border: 1px dashed rgba(255, 255, 255, 0.2);
          font-size: 0.85rem;
        }
        .av-preview input {
          width: 100%;
          accent-color: #ffc94a;
          height: 28px;
        }
        .av-preview button {
          align-self: flex-end;
          font-size: 0.8rem;
          text-decoration: underline;
          opacity: 0.7;
        }
        .av-grid {
          max-width: 560px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 0.55rem;
        }
        @media (min-width: 900px) {
          .av-grid {
            max-width: 900px;
            grid-template-columns: repeat(6, 1fr);
            gap: 0.8rem;
          }
        }
        .av-cell {
          aspect-ratio: 1;
          perspective: 600px;
          -webkit-tap-highlight-color: transparent;
        }
        .av-inner {
          position: relative;
          display: block;
          width: 100%;
          height: 100%;
        }
        .av-back,
        .av-door {
          position: absolute;
          inset: 0;
          border-radius: 0.8rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .av-back {
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.12);
          font-size: clamp(1.6rem, 8vw, 2.4rem);
        }
        .av-door {
          transform-origin: left center;
          transition: transform 0.6s cubic-bezier(0.3, 0.7, 0.3, 1);
          box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.15), 0 4px 10px rgba(0, 0, 0, 0.35);
          backface-visibility: hidden;
        }
        .av-door::after {
          content: "";
          position: absolute;
          inset: 5px;
          border-radius: 0.55rem;
          border: 1px dashed rgba(255, 255, 255, 0.25);
        }
        .av-num {
          font-size: clamp(1.4rem, 7vw, 2.2rem);
          font-weight: 800;
          text-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
        }
        .av-cell.is-open .av-door {
          transform: rotateY(-105deg);
        }
        .av-cell.is-locked .av-door {
          filter: saturate(0.55) brightness(0.75);
        }
        .av-cell.is-today .av-door {
          animation: av-glow 1.6s ease-in-out infinite;
        }
        @keyframes av-glow {
          0%, 100% { box-shadow: 0 0 0 2px #ffd166, 0 0 10px rgba(255, 209, 102, 0.4); }
          50% { box-shadow: 0 0 0 3px #ffd166, 0 0 26px rgba(255, 209, 102, 0.9); }
        }
        .av-cell.is-shaking .av-door {
          animation: av-shake 0.45s;
        }
        @keyframes av-shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-5px); }
          40%, 80% { transform: translateX(5px); }
        }
        .av-sheet-bg {
          position: fixed;
          inset: 0;
          z-index: 60;
          background: rgba(0, 0, 0, 0.55);
          display: flex;
          align-items: flex-end;
          justify-content: center;
          animation: av-fade 0.2s;
        }
        .av-sheet {
          width: 100%;
          max-width: 480px;
          background: #fffaf0;
          color: #2a1a10;
          border-radius: 1.4rem 1.4rem 0 0;
          padding: 1.5rem 1.5rem calc(1.5rem + env(safe-area-inset-bottom));
          text-align: center;
          animation: av-up 0.3s cubic-bezier(0.2, 0.8, 0.3, 1);
        }
        @media (min-width: 640px) {
          .av-sheet-bg { align-items: center; }
          .av-sheet { border-radius: 1.4rem; }
        }
        .av-sheet .av-gift {
          margin-bottom: 0.3rem;
        }
        .av-sheet .av-gift-hint {
          margin-top: 0;
          font-size: 0.9rem;
          color: #8a6440;
          font-style: italic;
        }
        .av-thumb,
        .av-sheet-thumb {
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .av-thumb {
          position: absolute;
          inset: 10%;
        }
        .av-sheet-thumb {
          width: 8rem;
          height: 8rem;
          margin: 0 auto;
        }
        .av-thumb svg,
        .av-sheet-thumb svg {
          display: block;
          width: 100%;
          height: 100%;
          filter: drop-shadow(0 3px 4px rgba(0, 0, 0, 0.35));
        }
        .av-sheet-emoji {
          font-size: 4rem;
          line-height: 1;
        }
        .av-sheet-day {
          margin-top: 0.5rem;
          font-size: 0.8rem;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          color: #b3121f;
          font-weight: 700;
        }
        .av-sheet p {
          margin: 0.6rem 0 1.2rem;
          font-size: 1.1rem;
        }
        .av-sheet button {
          width: 100%;
          padding: 0.8rem;
          border-radius: 0.8rem;
          background: #b3121f;
          color: #fff;
          font-weight: 600;
        }
        @keyframes av-fade { from { opacity: 0; } }
        @keyframes av-up { from { transform: translateY(100%); } }
      `}</style>
    </div>
  );
}
