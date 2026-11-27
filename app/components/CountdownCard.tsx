"use client";
import { useEffect, useState } from "react";

export default function CountdownCard({ onFinish }: { onFinish?: () => void }) {
  const [count, setCount] = useState(3); // on part de 4 pour inclure "GO"
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (count > 0) {
      const timer = setTimeout(() => setCount((c) => c - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      // Quand on arrive à 0 → attendre un peu avant de disparaître
      const endTimer = setTimeout(() => {
        setVisible(false);
        onFinish?.();
      }, 800);
      return () => clearTimeout(endTimer);
    }
  }, [count, onFinish]);

  if (!visible) return null;

  return (
    <div className="min-h-screen p-4 flex items-center justify-center">
      <div className="max-w-md w-full bg-transparent rounded-2xl border-8 border-yellow-300 h-125 relative flex items-center justify-center">
        <span
          key={count}
          className="absolute text-8xl font-bold text-yellow-300 animate-fade"
        >
          {count === 0 ? "GO" : count}
        </span>
      </div>

      <style jsx>{`
        @keyframes fade {
          0% {
            opacity: 0;
            transform: scale(0.5);
          }
          25% {
            opacity: 1;
            transform: scale(1.1);
          }
          75% {
            opacity: 1;
            transform: scale(1);
          }
          100% {
            opacity: 0;
            transform: scale(0.8);
          }
        }
        .animate-fade {
          animation: fade 1s ease-in-out;
        }
      `}</style>
    </div>
  );
}
