"use client";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

export default function ChristmasSnowGame({
  onClose,
}: {
  onClose: () => void;
}) {
  const [flakes, setFlakes] = useState<
    { id: number; left: number; size: number; speed: number }[]
  >([]);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [isRunning, setIsRunning] = useState(true);

  // Génération des flocons
  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setFlakes((prev) => [
        ...prev,
        {
          id: Date.now(),
          left: Math.random() * 90,
          size: 20 + Math.random() * 20,
          speed: 4 + Math.random() * 4,
        },
      ]);
    }, 800);

    return () => clearInterval(interval);
  }, [isRunning]);

  // Chrono
  useEffect(() => {
    if (!isRunning) return;
    if (timeLeft <= 0) {
      setIsRunning(false);
      return;
    }

    const t = setTimeout(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, isRunning]);

  // Suppression automatique des flocons
  useEffect(() => {
    if (!isRunning) return;
    const clean = setInterval(() => {
      setFlakes((prev) => prev.filter((f) => f.speed > 0));
    }, 1000);
    return () => clearInterval(clean);
  }, [isRunning]);

  const handleClick = (id: number) => {
    setScore((s) => s + 1);
    setFlakes((prev) => prev.filter((f) => f.id !== id));
  };

  const handleRestart = () => {
    setScore(0);
    setTimeLeft(30);
    setIsRunning(true);
    setFlakes([]);
  };

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white z-[200]">
      <h2 className="text-3xl font-bold mb-2">Attrape les flocons dorés ❄️</h2>
      <p className="text-lg mb-4">
        Temps restant : <span className="font-semibold">{timeLeft}s</span> |
        Score : <span className="font-semibold">{score}</span>
      </p>

      <div className="relative w-[90vw] h-[70vh] border border-white/40 rounded-lg overflow-hidden">
        {flakes.map((flake) => (
          <motion.div
            key={flake.id}
            onClick={() => handleClick(flake.id)}
            className="absolute cursor-pointer"
            style={{
              left: `${flake.left}%`,
              width: flake.size,
              height: flake.size,
              background: "gold",
              borderRadius: "50%",
              boxShadow: "0 0 10px rgba(255,215,0,0.8)",
            }}
            animate={{
              y: ["-10%", "110%"],
            }}
            transition={{
              duration: flake.speed,
              ease: "linear",
            }}
          />
        ))}
      </div>

      {!isRunning && (
        <div className="mt-6 flex flex-col items-center gap-2">
          <p className="text-2xl font-semibold">
            🎅 Bravo ! Tu as attrapé {score} flocons !
          </p>
          <div className="flex gap-4">
            <button
              className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg"
              onClick={handleRestart}
            >
              Rejouer
            </button>
            <button
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg"
              onClick={onClose}
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
