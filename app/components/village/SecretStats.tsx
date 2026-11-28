"use client";

import { useEffect, useState } from "react";

// Panneau caché (triple-tape sur la porte de la maison tout à droite) : qui a trouvé quoi,
// en chiffres anonymes, pour régler la difficulté des secrets l'an prochain.
type Delay = { n: number; median: number; min: number; max: number } | null;
type GameStats = { discovered: number; runs: number | null; scores: number; time: Delay };
type Stats = {
  participants: number;
  active: number;
  clue: number;
  clueTime: Delay;
  traineau: GameStats;
  boules: GameStats;
  both: number;
  none: number;
  days: number[];
};

function Bar({ label, n, of, hint }: { label: string; n: number; of: number; hint?: string }) {
  const pct = of ? Math.round((n / of) * 100) : 0;
  return (
    <div className="ss-row">
      <div className="ss-label">
        <span>{label}</span>
        <strong>
          {n}/{of} · {pct} %
        </strong>
      </div>
      <div className="ss-bar">
        <div style={{ width: `${pct}%` }} />
      </div>
      {hint && <p className="ss-hint">{hint}</p>}
    </div>
  );
}

// durée lisible : « 12 min », « 3 h 20 », « 2 j 5 h »
function duration(ms: number) {
  const min = Math.round(ms / 60000);
  if (min < 1) return "moins d'1 min";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h${min % 60 ? ` ${String(min % 60).padStart(2, "0")}` : ""}`;
  const d = Math.floor(h / 24);
  return `${d} j${h % 24 ? ` ${h % 24} h` : ""}`;
}

function TimeLine({ t }: { t: Delay }) {
  if (!t) return <p className="ss-time">⏱ pas encore de temps enregistré</p>;
  return (
    <p className="ss-time">
      ⏱ trouvé en <strong>{duration(t.median)}</strong> (médiane)
      {t.n > 1 && (
        <>
          {" "}
          · de {duration(t.min)} à {duration(t.max)}
        </>
      )}
      <span className="ss-n"> · {t.n} temps connu{t.n > 1 ? "s" : ""}</span>
    </p>
  );
}

function GameLine({ g }: { g: GameStats }) {
  const plays = g.runs ?? g.scores;
  return (
    <>
      <TimeLine t={g.time} />
      <p className="ss-hint">
        {plays} partie{plays > 1 ? "s" : ""} jouée{plays > 1 ? "s" : ""}
      </p>
    </>
  );
}

// Maquette (développement seulement) : un panneau bien rempli, pour juger la mise en page.
const DEV = process.env.NODE_ENV !== "production";
const MOCK: Stats = {
  participants: 14,
  active: 12,
  clue: 4,
  clueTime: { n: 4, median: 280800000, min: 19200000, max: 784800000 },
  traineau: { discovered: 3, runs: 27, scores: 19, time: { n: 3, median: 349200000, min: 27600000, max: 882000000 } },
  boules: { discovered: 9, runs: 64, scores: 51, time: { n: 8, median: 5700000, min: 240000, max: 183600000 } },
  both: 3,
  none: 3,
  days: [12, 12, 11, 11, 11, 10, 10, 10, 9, 10, 9, 9, 8, 9, 8, 8, 7, 8, 7, 6, 6, 5, 4, 2],
};

export default function SecretStats({ onClose }: { onClose: () => void }) {
  const [real, setReal] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  const [mock, setMock] = useState(DEV);
  useEffect(() => {
    fetch("/api/stats", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setReal)
      .catch(() => setError(true));
  }, []);
  const stats = mock ? MOCK : real;

  const of = stats?.active ?? 0;
  const maxDay = stats ? Math.max(1, ...stats.days) : 1;
  return (
    <div className="ss-overlay" onClick={onClose}>
      <div className="ss-card" onClick={(e) => e.stopPropagation()}>
        <h2>🔍 Secrets du village</h2>
        {DEV && (
          <label className="ss-dev">
            <input type="checkbox" checked={mock} onChange={(e) => setMock(e.target.checked)} /> Données fictives (dev)
          </label>
        )}
        {!mock && error && <p className="ss-hint">Impossible de charger les statistiques.</p>}
        {!stats && !error && <p className="ss-hint">Chargement…</p>}
        {stats && (
          <>
            <p className="ss-sub">
              {stats.active} compte{stats.active > 1 ? "s" : ""} actif{stats.active > 1 ? "s" : ""} sur {stats.participants} participants
              <br />
              (seule la progression des personnes connectées est connue ;
              <br />
              temps comptés depuis la 1re connexion)
            </p>

            <Bar label="⭐ Indice de Cassiopée trouvé" n={stats.clue} of={of} hint="toutes les lumières du salon éteintes" />
            <TimeLine t={stats.clueTime} />
            <Bar label="❄️ Bataille de boules de neige découverte" n={stats.boules.discovered} of={of} hint="boule de neige lancée sur un lutin" />
            <GameLine g={stats.boules} />
            <Bar label="🛷 Traîneau volant découvert" n={stats.traineau.discovered} of={of} hint="étoiles de Cassiopée touchées dans le ciel" />
            <GameLine g={stats.traineau} />
            <Bar label="🏆 Les deux mini-jeux" n={stats.both} of={of} />
            <Bar label="🤷 Aucun mini-jeu" n={stats.none} of={of} />

            <h3>📅 Cases du calendrier ouvertes</h3>
            <div className="ss-days">
              {stats.days.map((n, k) => (
                <div key={k} className="ss-day" title={`${k + 1} décembre : ${n}`}>
                  <div className="ss-day-bar" style={{ height: `${(n / maxDay) * 100}%` }} />
                  <span>{k + 1}</span>
                </div>
              ))}
            </div>
          </>
        )}
        <button onClick={onClose}>Fermer</button>
      </div>
      <style jsx global>{`
        .ss-overlay {
          position: fixed;
          inset: 0;
          z-index: 60;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
          background: rgba(5, 10, 30, 0.6);
          overflow-y: auto;
        }
        .ss-card {
          width: 100%;
          max-width: 26rem;
          max-height: calc(100dvh - 2rem);
          overflow-y: auto;
          border: 4px solid #ffd166;
          border-radius: 1.5rem;
          background: rgba(11, 20, 48, 0.95);
          color: #fff;
          padding: 1.25rem;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
        }
        .ss-card h2 {
          text-align: center;
          font-size: 1.4rem;
          font-weight: 800;
          color: #ffd166;
        }
        .ss-card h3 {
          margin-top: 1rem;
          font-weight: 700;
          color: #ffd166;
        }
        .ss-dev {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 0.4rem;
          margin-top: 0.4rem;
          font-size: 0.72rem;
          color: #ff9a80;
        }
        .ss-sub {
          margin: 0.25rem 0 0.75rem;
          text-align: center;
          font-size: 0.8rem;
          color: rgba(255, 255, 255, 0.6);
        }
        .ss-row {
          margin-top: 0.7rem;
        }
        .ss-label {
          display: flex;
          justify-content: space-between;
          gap: 0.5rem;
          font-size: 0.88rem;
        }
        .ss-label strong {
          white-space: nowrap;
          color: #ffd166;
        }
        .ss-bar {
          margin-top: 0.25rem;
          height: 0.5rem;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.12);
          overflow: hidden;
        }
        .ss-bar div {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #2a8a5a, #ffd166);
        }
        .ss-hint {
          margin-top: 0.2rem;
          font-size: 0.74rem;
          font-style: italic;
          color: rgba(255, 255, 255, 0.5);
        }
        .ss-time {
          margin-top: 0.25rem;
          font-size: 0.8rem;
          color: #bfe3c8;
        }
        .ss-time strong {
          color: #fff;
        }
        .ss-n {
          color: rgba(255, 255, 255, 0.45);
        }
        .ss-days {
          display: grid;
          grid-template-columns: repeat(24, 1fr);
          gap: 2px;
          height: 5rem;
          margin-top: 0.5rem;
        }
        .ss-day {
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          align-items: center;
          min-width: 0;
        }
        .ss-day-bar {
          width: 100%;
          min-height: 2px;
          border-radius: 2px 2px 0 0;
          background: #c0161f;
        }
        .ss-day span {
          font-size: 0.5rem;
          color: rgba(255, 255, 255, 0.5);
        }
        .ss-card > button {
          margin-top: 1.1rem;
          width: 100%;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 0.75rem;
          padding: 0.7rem;
          font-weight: 600;
        }
      `}</style>
    </div>
  );
}
