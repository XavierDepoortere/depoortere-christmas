"use client";

import { useEffect, useState } from "react";
import { Gift, Sparkles, User } from "lucide-react";

interface Participant {
  id: string;
  name: string;
  drawsMade: Array<{ drawn: { name: string } }>;
  drawsReceived: any[];
}

export default function ChristmasDraw({
  participants,
}: {
  participants: Participant[];
}) {
  const [name, setName] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [hasDrawn, setHasDrawn] = useState(false);
  const [drawsCount, setDrawsCount] = useState(0);
  const fetchDrawsCount = async () => {
    try {
      const res = await fetch("/api/christmas-draws");
      const data = await res.json();
      if (res.ok) {
        setDrawsCount(data.drawsCount);
      }
    } catch (err) {
      console.error(
        "Erreur de connexion au serveur pour le compteur de tirages"
      );
    }
  };
  useEffect(() => {
    fetchDrawsCount();
  }, []);
  const performDraw = async () => {
    setError("");
    setResult("");

    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Veuillez entrer votre prénom");
      return;
    }

    try {
      const res = await fetch("/api/christmas-draws", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });

      const data = await res.json();

      if (res.ok) {
        setResult(data.drawnName);
        setHasDrawn(true);
        setDrawsCount(data.drawsCount); // ⬅ compteur mis à jour depuis l’API
        return;
      }
      if (data.drawnName) {
        setResult(data.drawnName);
        setHasDrawn(true);
        setDrawsCount(data.drawsCount); // ⬅ toujours fourni
      }

      setError(data.error || "Erreur lors du tirage");
    } catch (err) {
      setError("Erreur de connexion au serveur");
      console.error(err);
    }
  };

  const remainingDraws = participants.length - drawsCount;

  return (
    <div className="min-h-screen p-4 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-2xl">
        <div className="bg-white rounded-t-2xl shadow-xl p-6 text-center border-b-4 border-red-500">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Gift className="w-8 h-8 text-red-600" />
            <h1 className="text-3xl font-bold text-gray-800">Tirage de Noël</h1>
            <Sparkles className="w-8 h-8 text-green-600" />
          </div>
          <p className="text-sm text-gray-600">Secret Santa 2025</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-6">
          {!hasDrawn ? (
            <div className="space-y-4">
              <div>
                <label className="block text-md font-medium text-gray-700 mb-2">
                  <User className="inline w-4 h-4 mr-1" />
                  Entrez votre prénom
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && performDraw()}
                  className="text-black w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-red-500 focus:outline-none"
                  placeholder="Votre prénom"
                />
              </div>

              {error && (
                <div className="bg-red-50 border-l-4 border-red-500 p-3 rounded">
                  <p className="text-red-700 text-sm">{error}</p>
                </div>
              )}

              <button
                onClick={performDraw}
                className="w-full bg-gradient-to-r from-red-600 to-green-600 text-white py-3 rounded-lg font-semibold hover:from-red-700 hover:to-green-700 transition-all transform hover:scale-105 shadow-lg"
              >
                🎁 Effectuer le tirage
              </button>

              <div className="bg-blue-50 border-l-4 border-blue-500 p-3 rounded text-sm text-blue-700">
                <p className="font-semibold">
                  Tirages effectués : {drawsCount}/{participants.length}
                </p>
                <p className="text-xs mt-1">
                  Personnes restantes : {remainingDraws}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-gradient-to-red from-green-50 to-red-50 border-2 border-green-500 rounded-lg p-6 text-center">
                <p className="text-lg text-gray-700 mb-2">
                  Vous offrez un cadeau à :
                </p>

                <p className="text-3xl font-bold text-green-700 capitalize">
                  {result} {error}
                </p>
                <div className="mt-4 text-4xl">🎄</div>
              </div>

              <div className="bg-yellow-50 border-l-4 border-yellow-500 p-3 rounded text-sm text-yellow-800">
                <p className="font-semibold">⚠️ Important</p>
                <p>Note bien ce prénom et garde-le secret !</p>
              </div>

              <button
                onClick={() => {
                  setName("");
                  setResult("");
                  setHasDrawn(false);
                  setError("");
                }}
                className="w-full bg-gray-500 text-white py-3 rounded-lg font-semibold hover:bg-gray-600 transition-all"
              >
                Retour
              </button>
            </div>
          )}
          <div className="text-center mt-4 text-md text-gray-600">
            <p>Joyeux Noël ! 🎅</p>
          </div>
        </div>
      </div>
    </div>
  );
}
