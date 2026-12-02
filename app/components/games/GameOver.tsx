"use client";

import { useEffect, useRef, useState } from "react";
import { GAMES, GameId } from "./discovery";
import { takeRun } from "./scoreRun";
import { scoresClosed } from "@/lib/scoresClose";

type Entry = { pseudo: string; score: number };

// Écran de fin commun aux deux jeux : score, record perso et top 3 familial.
export default function GameOver({
  game,
  score,
  detail,
  onReplay,
  onQuit,
}: {
  game: GameId;
  score: number;
  detail?: string;
  onReplay: () => void;
  onQuit: () => void;
}) {
  const [top, setTop] = useState<Entry[] | null>(null);
  const [pseudo, setPseudo] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [personal, setPersonal] = useState<{ best: number; isRecord: boolean } | null>(null);

  // records figés après le 24 décembre à minuit : plus d'enregistrement possible
  const [closed] = useState(() => scoresClosed());

  const recordChecked = useRef(false);

  useEffect(() => {
    // une seule fois par écran de fin (React rejoue les effets en développement)
    if (!recordChecked.current) {
      recordChecked.current = true;
      const key = `record-${game}`;
      const prev = Number(localStorage.getItem(key) || 0);
      if (score > prev) localStorage.setItem(key, String(score));
      setPersonal({ best: Math.max(prev, score), isRecord: score > prev && score > 0 });
    }
    setPseudo(localStorage.getItem("pseudo") || "");

    fetch(`/api/christmas-high-score?game=${game}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Entry[]) => setTop(Array.isArray(data) ? data : []))
      .catch(() => setTop([]));
  }, [game, score]);

  const qualifies =
    !closed && top !== null && score > 0 && (top.length < 3 || score > Math.min(...top.map((e) => e.score)));

  const save = async () => {
    const name = pseudo.trim();
    if (!name || saving) return;
    setSaving(true);
    localStorage.setItem("pseudo", name);
    try {
      const runId = await takeRun(game);
      const res = await fetch("/api/christmas-high-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pseudo: name, score, game, runId }),
      });
      if (res.ok) {
        const data = await res.json();
        setTop(data.topScores);
        setSaved(true);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gm-panel absolute inset-0 z-30 flex items-center justify-center bg-[#060b22]/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border-4 border-[#ffd166] bg-black/50 p-5 text-center text-white shadow-2xl">
        <p className="text-sm uppercase tracking-widest text-white/60">
          {GAMES[game].emoji} {GAMES[game].title}
        </p>
        <div className="mt-2 text-6xl font-extrabold leading-none">{score}</div>
        {detail && <p className="mt-1 text-white/70">{detail}</p>}
        {personal && (
          <p className="mt-2 font-semibold text-[#ffd166]">
            {personal.isRecord ? "🎉 Nouveau record perso !" : `Ton record : ${personal.best}`}
          </p>
        )}

        <div className="mt-4 rounded-2xl bg-white/5 p-3">
          <h3 className="mb-2 font-bold text-[#ffd166]">🏆 Top 3 de la famille</h3>
          {top === null ? (
            <p className="text-sm text-white/60">Chargement…</p>
          ) : top.length === 0 ? (
            <p className="text-sm italic text-white/60">Aucun score pour l&apos;instant</p>
          ) : (
            <ol className="space-y-1 text-left">
              {top.map((e, i) => (
                <li key={i} className="flex justify-between">
                  <span>
                    {["🥇", "🥈", "🥉"][i]} {e.pseudo}
                  </span>
                  <span className="font-bold tabular-nums">{e.score}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        {qualifies && !saved && (
          <div className="mt-4 flex flex-col gap-2">
            <p className="text-sm text-white/80">Tu entres dans le top 3 !</p>
            <input
              value={pseudo}
              onChange={(e) => setPseudo(e.target.value.slice(0, 20))}
              placeholder="Ton prénom ou pseudo"
              className="w-full rounded-xl bg-white/10 px-3 py-3 text-center text-base outline-none focus:ring-2 focus:ring-[#ffd166]"
            />
            <button
              onClick={save}
              disabled={!pseudo.trim() || saving}
              className="rounded-xl bg-[#ffd166] py-3 font-bold text-black disabled:opacity-50"
            >
              Enregistrer mon score
            </button>
          </div>
        )}
        {saved && <p className="mt-3 text-green-400">✅ Score enregistré !</p>}
        {closed && <p className="mt-3 text-sm text-white/70">🔒 Les records sont figés depuis le 24 décembre à minuit.</p>}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={onQuit} className="rounded-xl border border-white/25 py-3 font-semibold">
            Quitter
          </button>
          <button onClick={onReplay} className="rounded-xl bg-[#c0161f] py-3 font-bold">
            Rejouer
          </button>
        </div>
      </div>
    </div>
  );
}
