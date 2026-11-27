"use client";
import { useEffect, useState } from "react";

type ScoreEntry = { pseudo: string; score: number };

export default function FinalScoreCard({
  score,
  onFinish,
}: {
  score: number;
  onFinish?: () => void;
}) {
  const [topScores, setTopScores] = useState<ScoreEntry[]>([]);
  const [pseudo, setPseudo] = useState(localStorage.getItem("pseudo") || "");
  const [saved, setSaved] = useState(false);
  const [loadingScores, setLoadingScores] = useState(true);

  useEffect(() => {
    loadHighScores();
  }, []);

  const loadHighScores = async () => {
    try {
      setLoadingScores(true);
      const res = await fetch("/api/christmas-high-score");
      if (res.ok) {
        const data: ScoreEntry[] = await res.json();
        setTopScores(data.sort((a, b) => b.score - a.score).slice(0, 3));
      }
    } catch (err) {
      console.error("Erreur de chargement:", err);
    } finally {
      setLoadingScores(false);
    }
  };

  // 🔍 Vérifie si c’est un nouveau record, seulement après chargement
  const isHighScore =
    !loadingScores &&
    (topScores.length < 3 ||
      score > Math.min(...topScores.map((e) => e.score)));

  const handleSave = async () => {
    if (!pseudo.trim()) return;

    localStorage.setItem("pseudo", pseudo);

    try {
      const res = await fetch("/api/christmas-high-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pseudo, score }),
      });

      if (res.ok) {
        const data = await res.json();
        setTopScores(
          data.topScores
            .sort((a: ScoreEntry, b: ScoreEntry) => b.score - a.score)
            .slice(0, 3)
        );
        setSaved(true);

        setTimeout(() => {
          onFinish?.();
        }, 1500);
      }
    } catch (err) {
      console.error("Erreur lors de l'enregistrement :", err);
    }
  };

  return (
    <div className="min-h-screen p-4 flex items-center justify-center">
      <div className="max-w-md w-full bg-black/60 backdrop-blur-md rounded-2xl border-8 border-yellow-300 h-125 relative flex flex-col items-center justify-center text-yellow-300 font-bold text-center p-6">
        <h2 className="text-5xl mb-4 animate-pulse">Score : {score}</h2>

        <div className="w-full mb-6">
          <h3 className="text-2xl mb-2 underline decoration-yellow-500">
            Top 3
          </h3>
          <ul className="space-y-2 text-lg">
            {topScores.length > 0 ? (
              topScores.map((entry, i) => (
                <li
                  key={entry.pseudo + entry.score}
                  className="flex justify-between"
                >
                  <span>
                    {i + 1}. {entry.pseudo}
                  </span>
                  <span>{entry.score}</span>
                </li>
              ))
            ) : (
              <p className="text-sm italic">Aucun score enregistré</p>
            )}
          </ul>
        </div>

        {/* Bouton et input seulement si nouveau record et pas déjà enregistré */}
        {isHighScore && !saved && (
          <div className="w-full flex flex-col items-center space-y-2">
            <input
              type="text"
              placeholder="Entrez votre pseudo"
              value={pseudo}
              onChange={(e) => setPseudo(e.target.value)}
              className="w-full p-2 rounded-md text-yellow-300 text-center bg-black/30"
            />
            <button
              onClick={handleSave}
              className="bg-yellow-400 hover:bg-yellow-500 text-black px-4 py-2 rounded-md font-semibold transition"
            >
              Enregistrer mon nouveau record
            </button>
          </div>
        )}

        {saved && (
          <p className="mt-4 text-green-400 animate-fade-in">
            ✅ Score enregistré !
          </p>
        )}

        {!isHighScore && !saved && !loadingScores && (
          <div className="w-full flex flex-col items-center space-y-2">
            <p className="mt-4 text-red-400 italic">Pas de nouveau record 😅</p>
            <button
              onClick={onFinish}
              className="bg-yellow-400 hover:bg-yellow-500 text-black px-4 py-2 rounded-md font-semibold transition"
            >
              Fermer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
