"use client";

import { useEffect, useState } from "react";
import { CARD_NAMES } from "../cards/collection";

// Panneau caché (triple-tape sur la porte de la maison tout à droite) : qui a trouvé quoi,
// en chiffres anonymes, pour régler la difficulté des secrets l'an prochain.
type Delay = { n: number; median: number; min: number; max: number } | null;
type GameStats = { discovered: number; runs: number | null; scores: number; time: Delay };
type CollectionStats = {
  distinct: number[];
  /** joueurs qui ont la carte spéciale (Père Noël) */
  special?: number;
  perCard: { id: string; n: number[] }[];
  total: number;
  players: number;
  sachetsReceived: number;
  sachetsOpened: number;
  box: number;
  unfiled: number;
  unfiledPlayers: number;
};
type Stats = {
  participants: number;
  active: number;
  clue: number;
  clueTime: Delay;
  card: { found: number; normale: number; faisceaux: number; radiant: number; time: Delay };
  collection: CollectionStats;
  traineau: GameStats;
  boules: GameStats;
  enclos: { discovered: number; played: number; maxLevel: number; top: number };
  path?: {
    painting: number;
    safe: number;
    safeCard: number;
    officeKey: number;
    office: number;
    pc: number;
    restored: number;
    named: number;
    deleted: number;
    deskCard: number;
    towelCard: number;
  };
  exchange: { listings: number; offers: number; accepted: number; pending: number };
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

// Cartes à collectionner : progression, rennes en circulation, sachets, poche
function CollectionBlock({ c, of }: { c: CollectionStats; of: number }) {
  const maxD = Math.max(1, ...c.distinct);
  const minCard = Math.min(...c.perCard.map((x) => x.n[0] + x.n[1] + x.n[2]));
  return (
    <>
      <h3>🃏 Collections</h3>
      <Bar label="🏆 Collection complète (9 rennes)" n={c.distinct[9] ?? 0} of={of} />
      <Bar label="🎅 Carte spéciale (Père Noël)" n={c.special ?? 0} of={of} />
      <p className="ss-hint">Joueurs selon le nombre de rennes différents :</p>
      <div className="ss-dist">
        {c.distinct.map((n, k) => (
          <div key={k} className="ss-day" title={`${k} renne${k > 1 ? "s" : ""} : ${n} joueur${n > 1 ? "s" : ""}`}>
            <em>{n || ""}</em>
            <div className="ss-day-bar ss-dist-bar" style={{ height: `${(n / maxD) * 100}%` }} />
            <span>{k}</span>
          </div>
        ))}
      </div>

      <h3>🦌 Rennes en circulation</h3>
      <table className="ss-table">
        <thead>
          <tr>
            <th />
            <th>●</th>
            <th>★</th>
            <th>★★</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {c.perCard.map(({ id, n }) => {
            const t = n[0] + n[1] + n[2];
            return (
              <tr key={id} className={t === minCard ? "ss-rare" : undefined}>
                <td>{CARD_NAMES[id] ?? id}</td>
                <td>{n[0]}</td>
                <td>{n[1]}</td>
                <td>{n[2]}</td>
                <td>
                  <strong>{t}</strong>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="ss-hint">en rouge : le renne le moins répandu (le plus recherché pour les échanges)</p>

      <h3>📦 Cartes, sachets, boîte</h3>
      <p className="ss-line">
        <strong>{c.total}</strong> carte{c.total > 1 ? "s" : ""} en tout (doublons compris)
        {c.players > 0 && <> · {(c.total / c.players).toFixed(1).replace(".", ",")} par joueur qui en a</>}
      </p>
      <p className="ss-line">
        ✉️ {c.sachetsOpened} sachet{c.sachetsOpened > 1 ? "s" : ""} ouvert{c.sachetsOpened > 1 ? "s" : ""} sur {c.sachetsReceived} reçu
        {c.sachetsReceived > 1 ? "s" : ""}
      </p>
      <Bar label="🎁 Carte de la boîte du haut prise" n={c.box} of={of} hint="petite boîte du haut, 2e étagère de la bibliothèque" />
      <p className="ss-line">
        👝 {c.unfiled} carte{c.unfiled > 1 ? "s" : ""} pas encore rangée{c.unfiled > 1 ? "s" : ""} (dans la poche), chez {c.unfiledPlayers} joueur
        {c.unfiledPlayers > 1 ? "s" : ""}
      </p>
    </>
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
  card: { found: 6, normale: 4, faisceaux: 2, radiant: 0, time: { n: 6, median: 2 * 86400000 + 5 * 3600000, min: 40 * 60000, max: 8 * 86400000 } },
  collection: {
    distinct: [6, 0, 1, 1, 1, 2, 1, 0, 0, 0],
    perCard: [
      { id: "rudolph", n: [3, 1, 0] },
      { id: "tornade", n: [2, 1, 1] },
      { id: "danseur", n: [1, 0, 0] },
      { id: "furie", n: [3, 2, 0] },
      { id: "fringant", n: [2, 1, 0] },
      { id: "comete", n: [2, 0, 1] },
      { id: "cupidon", n: [1, 1, 0] },
      { id: "tonnerre", n: [2, 1, 0] },
      { id: "eclair", n: [2, 0, 0] },
    ],
    total: 29,
    players: 6,
    sachetsReceived: 6,
    sachetsOpened: 5,
    box: 4,
    unfiled: 7,
    unfiledPlayers: 3,
  },
  clueTime: { n: 4, median: 280800000, min: 19200000, max: 784800000 },
  traineau: { discovered: 3, runs: 27, scores: 19, time: { n: 3, median: 349200000, min: 27600000, max: 882000000 } },
  boules: { discovered: 9, runs: 64, scores: 51, time: { n: 8, median: 5700000, min: 240000, max: 183600000 } },
  enclos: { discovered: 5, played: 4, maxLevel: 6, top: 210 },
  path: { painting: 9, safe: 7, safeCard: 7, officeKey: 7, office: 6, pc: 5, restored: 5, named: 5, deleted: 0, deskCard: 4, towelCard: 2 },
  exchange: { listings: 7, offers: 11, accepted: 3, pending: 2 },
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
      .then((r) => (r.status === 403 ? Promise.reject("refus") : r.ok ? r.json() : Promise.reject()))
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
            <Bar label="🃏 Album trouvé (au moins une carte)" n={stats.card.found} of={of} hint="carte de dos sur la page de titre de l'album violet du salon" />
            <TimeLine t={stats.card.time} />
            <p className="ss-hint">
              Raretés des cartes différentes trouvées : ● {stats.card.normale} commune{stats.card.normale > 1 ? "s" : ""} · ★ {stats.card.faisceaux} rare{stats.card.faisceaux > 1 ? "s" : ""} · ★★{" "}
              {stats.card.radiant} super rare{stats.card.radiant > 1 ? "s" : ""}
            </p>
            <Bar label="🦌 Enclos découvert (jeu caché des rennes)" n={stats.enclos.discovered} of={of} hint="un programme caché dans la maison : à restaurer, puis à renommer" />
            <p className="ss-line">
              {stats.enclos.played} joueur{stats.enclos.played > 1 ? "s" : ""} ont fini au moins un niveau · meilleur niveau fini : <strong>{stats.enclos.maxLevel}</strong> · meilleur score :{" "}
              <strong>{stats.enclos.top}</strong> pts
            </p>
            <Bar label="🏆 Les deux mini-jeux" n={stats.both} of={of} />
            <Bar label="🤷 Aucun mini-jeu" n={stats.none} of={of} />

            {stats.path && (
              <>
                <h3>🗝️ Chemin vers Enclos</h3>
                <Bar label="🖼️ Tableau du salon ouvert" n={stats.path.painting} of={of} hint="les 2 ronds de droite tournés avec la clé en laiton" />
                <Bar label="🔐 Coffre-fort ouvert" n={stats.path.safe} of={of} hint="combinaison des tableaux du couloir" />
                <Bar label="🎅 Carte Père Noël prise (coffre)" n={stats.path.safeCard} of={of} />
                <Bar label="🔑 Clé dorée prise" n={stats.path.officeKey} of={of} />
                <Bar label="🚪 Bureau ouvert" n={stats.path.office} of={of} />
                <Bar label="💻 Code du PC trouvé" n={stats.path.pc} of={of} hint="écrit dans la buée du miroir de la salle de bain" />
                <Bar label="♻️ Jeu restauré de la corbeille" n={stats.path.restored} of={of} />
                <Bar label="✏️ Jeu renommé (Enclos)" n={stats.path.named} of={of} />
                <Bar label="🦌 Enclos lancé" n={stats.enclos.discovered} of={of} />
                <Bar label="🏁 Au moins un niveau fini" n={stats.enclos.played} of={of} />
                {stats.path.deleted > 0 && (
                  <p className="ss-hint">
                    ⚠️ {stats.path.deleted} joueur{stats.path.deleted > 1 ? "s ont" : " a"} vidé la corbeille avec le jeu dedans (perdu)
                  </p>
                )}
                <p className="ss-hint">
                  Autres cartes cachées : tiroir du bureau {stats.path.deskCard} · serviettes du lavabo {stats.path.towelCard}
                </p>
              </>
            )}

            <CollectionBlock c={stats.collection} of={of} />

            <h3>🤝 Échanges de cartes</h3>
            <p className="ss-line">
              <strong>{stats.exchange.listings}</strong> annonce{stats.exchange.listings > 1 ? "s" : ""} publiée{stats.exchange.listings > 1 ? "s" : ""} ·{" "}
              <strong>{stats.exchange.offers}</strong> offre{stats.exchange.offers > 1 ? "s" : ""} faite{stats.exchange.offers > 1 ? "s" : ""}
            </p>
            <p className="ss-line">
              ✅ {stats.exchange.accepted} échange{stats.exchange.accepted > 1 ? "s" : ""} accepté{stats.exchange.accepted > 1 ? "s" : ""} · ⏳ {stats.exchange.pending} offre
              {stats.exchange.pending > 1 ? "s" : ""} en attente
            </p>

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
        .ss-dist {
          display: grid;
          grid-template-columns: repeat(10, 1fr);
          gap: 3px;
          height: 4.5rem;
          margin-top: 0.4rem;
        }
        .ss-dist-bar {
          background: #ffd166;
        }
        .ss-dist em {
          font-size: 0.6rem;
          font-style: normal;
          color: #fff;
        }
        .ss-table {
          width: 100%;
          margin-top: 0.4rem;
          border-collapse: collapse;
          font-size: 0.8rem;
        }
        .ss-table th {
          font-weight: 600;
          color: #ffd166;
        }
        .ss-table td,
        .ss-table th {
          padding: 0.15rem 0.3rem;
          text-align: center;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .ss-table td:first-child {
          text-align: left;
        }
        .ss-table tr.ss-rare td {
          color: #ff9a80;
        }
        .ss-line {
          margin-top: 0.4rem;
          font-size: 0.84rem;
        }
        .ss-line strong {
          color: #ffd166;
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
