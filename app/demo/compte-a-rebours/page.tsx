"use client";

import { useEffect, useMemo, useState } from "react";
import { rng } from "@/lib/rng";
import BackLink from "../_lib/BackLink";

// Cible : le 24 décembre à 19h (réveillon) — facile à changer.
const TARGET = { month: 11, day: 24, hour: 19 };

function targetFor(now: Date) {
  // Après le 26 décembre, on vise le Noël de l'année suivante.
  const year = now > new Date(now.getFullYear(), 11, 26, 23, 59) ? now.getFullYear() + 1 : now.getFullYear();
  return new Date(year, TARGET.month, TARGET.day, TARGET.hour);
}

function Unit({ value, label }: { value: number | null; label: string }) {
  const txt = value === null ? "--" : String(value).padStart(2, "0");
  return (
    <div className="cd-unit">
      <div className="cd-box">
        <span key={txt} className="cd-digit">
          {txt}
        </span>
      </div>
      <span className="cd-label">{label}</span>
    </div>
  );
}

export default function CompteARebours() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const gifts = useMemo(() => {
    const r = rng(11);
    const items = ["🎁", "🎁", "🎁", "⭐", "🔔", "🍬", "❄️"];
    return Array.from({ length: 18 }, () => ({
      e: items[Math.floor(r() * items.length)],
      left: r() * 96,
      size: r() * 1.2 + 1.2,
      dur: r() * 8 + 9,
      delay: -r() * 17,
      spin: (r() - 0.5) * 720,
    }));
  }, []);

  const stars = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 60 }, () => ({ x: r() * 100, y: r() * 70, s: r() * 2 + 1, d: r() * 4 }));
  }, []);

  let parts: { d: number; h: number; m: number; s: number } | null = null;
  let done = false;
  if (now) {
    const diff = targetFor(now).getTime() - now.getTime();
    // Le 24 au soir et le 25 : c'est Noël !
    done = diff <= 0 && now.getMonth() === 11 && now.getDate() <= 26;
    const ms = Math.max(diff, 0);
    parts = {
      d: Math.floor(ms / 86400000),
      h: Math.floor(ms / 3600000) % 24,
      m: Math.floor(ms / 60000) % 60,
      s: Math.floor(ms / 1000) % 60,
    };
  }

  return (
    <main className="cd-root">
      <BackLink />
      <div className="cd-stars" aria-hidden>
        {stars.map((s, k) => (
          <i key={k} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />
        ))}
      </div>
      <div className="cd-gifts" aria-hidden>
        {gifts.map((g, k) => (
          <span
            key={k}
            style={
              {
                left: `${g.left}%`,
                fontSize: `${g.size}rem`,
                animationDuration: `${g.dur}s`,
                animationDelay: `${g.delay}s`,
                "--spin": `${g.spin}deg`,
              } as React.CSSProperties
            }
          >
            {g.e}
          </span>
        ))}
      </div>

      <div className="cd-content">
        <p className="cd-kicker">Famille Depoortere · 2026</p>
        {done ? (
          <h1 className="cd-title cd-done">Joyeux Noël&nbsp;!</h1>
        ) : (
          <>
            <h1 className="cd-title">Noël dans</h1>
            <div className="cd-row">
              <Unit value={parts?.d ?? null} label="jours" />
              <Unit value={parts?.h ?? null} label="heures" />
              <Unit value={parts?.m ?? null} label="min" />
              <Unit value={parts?.s ?? null} label="sec" />
            </div>
            <p className="cd-date">Réveillon le 24 décembre à 19h</p>
          </>
        )}
      </div>

      <svg className="cd-ground" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden>
        <path d="M0 40 Q 100 10 200 35 T 400 30 L400 80 L0 80Z" fill="#dfe9ff" />
        <path d="M0 60 Q 120 40 240 58 T 400 52 L400 80 L0 80Z" fill="#f6f9ff" />
      </svg>

      <style jsx global>{`
        .cd-root {
          position: relative;
          min-height: 100dvh;
          overflow: hidden;
          color: #fff;
          background: radial-gradient(ellipse at 50% 120%, #2a4a8a 0%, #0f1d45 45%, #060b22 100%);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .cd-stars i {
          position: absolute;
          border-radius: 50%;
          background: #fff;
          animation: cd-tw 3s ease-in-out infinite;
        }
        @keyframes cd-tw {
          0%, 100% { opacity: 0.2; }
          50% { opacity: 1; }
        }
        .cd-gifts span {
          position: absolute;
          top: -3rem;
          animation-name: cd-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          opacity: 0.85;
        }
        @keyframes cd-fall {
          to { transform: translateY(110dvh) rotate(var(--spin)); }
        }
        .cd-content {
          position: relative;
          z-index: 1;
          text-align: center;
          padding: 0 0.75rem 12dvh;
          width: 100%;
          max-width: 640px;
        }
        .cd-kicker {
          color: rgba(255, 255, 255, 0.65);
          letter-spacing: 0.12em;
          text-transform: uppercase;
          font-size: 0.75rem;
        }
        .cd-title {
          margin: 0.4rem 0 1.4rem;
          font-size: clamp(2.4rem, 12vw, 4.5rem);
          font-weight: 800;
          line-height: 1;
          background: linear-gradient(180deg, #fff6d5, #ffc94a 60%, #e89b2c);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .cd-done {
          animation: cd-bounce 1.2s ease-in-out infinite;
        }
        @keyframes cd-bounce {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.06); }
        }
        .cd-row {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: clamp(0.4rem, 2.5vw, 1rem);
        }
        .cd-unit {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.4rem;
        }
        .cd-box {
          width: 100%;
          aspect-ratio: 0.9;
          border-radius: 0.9rem;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(180deg, #b3121f, #7a0b14);
          box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.15), 0 8px 20px rgba(0, 0, 0, 0.4);
          position: relative;
          overflow: hidden;
        }
        .cd-box::before {
          /* ruban du paquet cadeau */
          content: "";
          position: absolute;
          inset: 0;
          background:
            linear-gradient(90deg, transparent 44%, rgba(255, 209, 102, 0.85) 44%, rgba(255, 209, 102, 0.85) 56%, transparent 56%);
          opacity: 0.35;
        }
        .cd-digit {
          position: relative;
          font-size: clamp(1.8rem, 10vw, 3.4rem);
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
          animation: cd-pop 0.35s ease-out;
        }
        @keyframes cd-pop {
          from { transform: translateY(-30%); opacity: 0; }
          to { transform: none; opacity: 1; }
        }
        .cd-label {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          color: rgba(255, 255, 255, 0.7);
        }
        .cd-date {
          margin-top: 1.2rem;
          color: rgba(255, 255, 255, 0.6);
          font-size: 0.9rem;
        }
        .cd-ground {
          position: absolute;
          bottom: 0;
          left: 0;
          width: 100%;
          height: 14dvh;
        }
      `}</style>
    </main>
  );
}
