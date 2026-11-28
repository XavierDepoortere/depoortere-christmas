"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playEffect } from "@/lib/sound";
import { ElfShape } from "./Elf";
import GameOver from "./GameOver";
import { beginRun } from "./scoreRun";

const DURATION = 30;
const SPOTS = 6;

type Kind = "elf" | "santa";
type Spot = { kind: Kind; up: boolean; hit: boolean; token: number } | null;
type Ball = { id: number; tx: number; ty: number };
type Splat = { id: number; x: number; y: number; txt: string; good: boolean };
type Status = "ready" | "countdown" | "playing" | "over";

const HIDES = ["tree", "chimney", "drift", "tree", "drift", "chimney"] as const;

function Elf({ dizzy }: { dizzy: boolean }) {
  return (
    <svg viewBox="0 0 100 110" className="sb-svg" aria-hidden>
      <ElfShape dizzy={dizzy} />
    </svg>
  );
}

function Santa({ hit }: { hit: boolean }) {
  return (
    <svg viewBox="0 0 100 110" className="sb-svg" aria-hidden>
      <circle cx="50" cy="60" r="28" fill="#f6d2ae" />
      <path d="M20 48 Q 40 -10 84 22 Q 80 34 80 48 Z" fill="#d32f2f" />
      <circle cx="86" cy="22" r="8" fill="#fff" />
      <rect x="16" y="42" width="68" height="12" rx="6" fill="#fff" />
      <path d="M22 66 Q 22 104 50 106 Q 78 104 78 66 Q 66 76 50 74 Q 34 76 22 66 Z" fill="#fff" />
      {hit ? (
        <>
          <path d="M34 58 h10 M56 58 h10" stroke="#3a2a20" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M40 80 Q 50 74 60 80" stroke="#7a2a2a" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="39" cy="59" r="4" fill="#3a2a20" />
          <circle cx="61" cy="59" r="4" fill="#3a2a20" />
          <path d="M42 78 Q 50 84 58 78" stroke="#7a2a2a" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      )}
      <ellipse cx="50" cy="68" rx="6" ry="5" fill="#f0a0a0" />
    </svg>
  );
}

function Hide({ type }: { type: (typeof HIDES)[number] }) {
  if (type === "tree")
    return (
      <svg viewBox="0 0 100 60" className="sb-hide" preserveAspectRatio="xMidYMax meet" aria-hidden>
        <polygon points="50,0 8,46 92,46" fill="#176b45" />
        <polygon points="50,0 30,22 70,22" fill="#eef4ff" opacity="0.9" />
        <rect x="0" y="44" width="100" height="16" rx="8" fill="#eef4ff" />
      </svg>
    );
  if (type === "chimney")
    return (
      <svg viewBox="0 0 100 60" className="sb-hide" preserveAspectRatio="xMidYMax meet" aria-hidden>
        <rect x="10" y="12" width="80" height="48" fill="#8a3a2a" />
        <path d="M10 30 h80 M10 46 h80 M35 12 v18 M65 12 v18 M50 30 v16 M20 46 v14 M80 46 v14" stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
        <rect x="2" y="4" width="96" height="12" rx="6" fill="#eef4ff" />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 60" className="sb-hide" preserveAspectRatio="xMidYMax meet" aria-hidden>
      <path d="M0 60 L0 30 Q 20 6 45 22 Q 70 2 100 26 L100 60 Z" fill="#eef4ff" />
      <path d="M10 40 Q 30 30 50 38" stroke="#c9d8f0" strokeWidth="3" fill="none" />
    </svg>
  );
}

export default function SnowballGame({ onClose }: { onClose: () => void }) {
  const [status, setStatus] = useState<Status>("ready");
  const [count, setCount] = useState(3);
  const [time, setTime] = useState(DURATION);
  const [score, setScore] = useState(0);
  const [spots, setSpots] = useState<Spot[]>(Array(SPOTS).fill(null));
  const [balls, setBalls] = useState<Ball[]>([]);
  const [splats, setSplats] = useState<Splat[]>([]);

  const stageRef = useRef<HTMLDivElement>(null);
  const spotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const spotsRef = useRef<Spot[]>(spots);
  const timers = useRef<number[]>([]);
  const uid = useRef(0);
  const scoreRef = useRef(0);
  const startAt = useRef(0);

  spotsRef.current = spots;

  // empêche la page derrière de défiler pendant la partie
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const clearAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearAll, []);

  const setSpot = (i: number, s: Spot) =>
    setSpots((prev) => {
      const next = [...prev];
      next[i] = s;
      return next;
    });

  const hide = (i: number, token: number) => {
    const cur = spotsRef.current[i];
    if (!cur || cur.token !== token) return;
    setSpot(i, { ...cur, up: false });
    later(() => {
      if (spotsRef.current[i]?.token === token) setSpot(i, null);
    }, 180);
  };

  // Apparitions : de plus en plus rapides et courtes au fil de la partie.
  const spawn = useCallback(() => {
    const elapsed = (performance.now() - startAt.current) / 1000;
    if (elapsed >= DURATION) return;
    const p = elapsed / DURATION;
    const free = spotsRef.current.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
    if (free.length) {
      const i = free[Math.floor(Math.random() * free.length)];
      const token = ++uid.current;
      const kind: Kind = Math.random() < 0.18 ? "santa" : "elf";
      setSpot(i, { kind, up: true, hit: false, token });
      const stay = 1150 - p * 550 + (kind === "santa" ? 250 : 0);
      later(() => hide(i, token), stay);
    }
    // parfois deux d'un coup en fin de partie
    if (p > 0.5 && Math.random() < 0.3) later(spawn, 120);
    later(spawn, 850 - p * 430 + Math.random() * 200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = () => {
    beginRun("boules");
    clearAll();
    setScore(0);
    scoreRef.current = 0;
    setSpots(Array(SPOTS).fill(null));
    setTime(DURATION);
    setCount(3);
    setStatus("countdown");
    [2, 1, 0].forEach((n, k) => later(() => setCount(n), (k + 1) * 800));
    later(() => {
      setStatus("playing");
      startAt.current = performance.now();
      spawn();
    }, 3 * 800 + 300);
  };

  useEffect(() => {
    if (status !== "playing") return;
    const id = setInterval(() => {
      const left = Math.max(0, DURATION - Math.floor((performance.now() - startAt.current) / 1000));
      setTime(left);
      if (left === 0) {
        clearInterval(id);
        clearAll();
        setSpots(Array(SPOTS).fill(null));
        setStatus("over");
      }
    }, 200);
    return () => clearInterval(id);
  }, [status]);

  const throwAt = (i: number) => {
    if (status !== "playing") return;
    const stage = stageRef.current!.getBoundingClientRect();
    const el = spotRefs.current[i]!.getBoundingClientRect();
    const x = el.left + el.width / 2 - stage.left;
    const y = el.top + el.height * 0.45 - stage.top;
    const id = ++uid.current;
    // la boule part du bas-centre de l'écran
    setBalls((b) => [...b, { id, tx: x - stage.width / 2, ty: y - stage.height }]);
    later(() => setBalls((b) => b.filter((bb) => bb.id !== id)), 230);

    const s = spotsRef.current[i];
    const target = s && s.up && !s.hit ? s : null;
    later(() => {
      playEffect("boule-mur"); // la boule s'écrase sur la façade (ou sur le personnage)
      let txt = "";
      let good = false;
      if (target) {
        const delta = target.kind === "elf" ? 1 : -3;
        good = delta > 0;
        txt = delta > 0 ? "+1" : "−3";
        scoreRef.current = Math.max(0, scoreRef.current + delta);
        setScore(scoreRef.current);
        navigator.vibrate?.(good ? 15 : [40, 30, 40]);
        const cur = spotsRef.current[i];
        if (cur && cur.token === target.token) {
          setSpot(i, { ...cur, hit: true });
          later(() => hide(i, target.token), 350);
        }
      }
      const sid = ++uid.current;
      setSplats((sp) => [...sp, { id: sid, x, y, txt, good }]);
      later(() => setSplats((sp) => sp.filter((p) => p.id !== sid)), 650);
    }, 200);
  };

  return (
    <div className="sb-root">
      <div className="sb-hud">
        <button className="sb-close" onClick={onClose} aria-label="Quitter le jeu">
          ✕
        </button>
        <span className="flex-1" />
        <span>⏱ {time}s</span>
        <span>❄️ {score}</span>
      </div>

      <div ref={stageRef} className="sb-stage">
        <div className="sb-grid">
          {spots.map((s, i) => (
            <button
              key={i}
              ref={(el) => {
                spotRefs.current[i] = el;
              }}
              className="sb-spot"
              onPointerDown={(e) => {
                e.preventDefault();
                throwAt(i);
              }}
              aria-label={`cachette ${i + 1}`}
            >
              <div className={`sb-char ${s?.up ? "is-up" : ""}`}>
                {s?.kind === "elf" && <Elf dizzy={s.hit} />}
                {s?.kind === "santa" && <Santa hit={s.hit} />}
              </div>
              <Hide type={HIDES[i]} />
            </button>
          ))}
        </div>

        {balls.map((b) => (
          <span key={b.id} className="sb-ball" style={{ "--tx": `${b.tx}px`, "--ty": `${b.ty}px` } as React.CSSProperties} />
        ))}
        {splats.map((p) => (
          <span key={p.id} className="sb-splat" style={{ left: p.x, top: p.y }}>
            <i />
            {p.txt && <b className={p.good ? "good" : "bad"}>{p.txt}</b>}
          </span>
        ))}
      </div>

      {status === "ready" && (
        <div className="sb-overlay">
          <h1>Bataille de boules de neige</h1>
          <p>
            Les lutins farceurs se cachent&nbsp;! Touche-les pour leur lancer une boule de neige.
            <br />
            <b>Épargne le Père Noël</b> : −3 points.
          </p>
          <button onClick={start}>Jouer</button>
        </div>
      )}
      {status === "countdown" && (
        <div className="sb-overlay is-count">
          <span key={count} className="sb-count">
            {count === 0 ? "GO" : count}
          </span>
        </div>
      )}
      {status === "over" && (
        <GameOver game="boules" score={score} onReplay={start} onQuit={onClose} />
      )}

      <style jsx global>{`
        .sb-root {
          position: fixed;
          inset: 0;
          z-index: 200;
          display: flex;
          flex-direction: column;
          color: #fff;
          background: linear-gradient(180deg, #0b1838 0%, #1d3a78 85%, #dfe9ff 85%, #f4f8ff 100%);
          user-select: none;
          -webkit-user-select: none;
          touch-action: manipulation;
          overscroll-behavior: none;
        }
        .sb-hud {
          display: flex;
          align-items: center;
          gap: 1rem;
          padding: max(0.8rem, env(safe-area-inset-top)) 1rem 0.4rem;
          font-weight: 800;
          font-size: 1.25rem;
          font-variant-numeric: tabular-nums;
        }
        .sb-close {
          position: relative;
          z-index: 25; /* au-dessus des écrans de départ et de compte à rebours */
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          font-size: 1.2rem;
        }
        .sb-stage {
          position: relative;
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0.5rem 0.8rem calc(1rem + env(safe-area-inset-bottom));
          overflow: hidden;
        }
        .sb-grid {
          width: 100%;
          max-width: 760px;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 0.8rem 1rem;
        }
        @media (min-width: 720px) and (min-aspect-ratio: 1/1) {
          .sb-grid { grid-template-columns: repeat(3, 1fr); }
        }
        .sb-spot {
          position: relative;
          height: min(22dvh, 46vw);
          overflow: hidden;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          -webkit-tap-highlight-color: transparent;
        }
        .sb-char {
          position: absolute;
          bottom: 18%;
          width: 62%;
          max-width: 140px;
          transform: translateY(110%);
          transition: transform 0.16s ease-out;
        }
        .sb-char.is-up {
          transform: translateY(0);
        }
        .sb-svg {
          width: 100%;
          height: auto;
          display: block;
        }
        .sb-hide {
          position: relative;
          width: 100%;
          height: 42%;
          z-index: 1;
        }
        .sb-ball {
          position: absolute;
          left: 50%;
          bottom: 0;
          width: 30px;
          height: 30px;
          margin-left: -15px;
          border-radius: 50%;
          background: radial-gradient(circle at 35% 35%, #fff, #cfe0f5);
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
          z-index: 5;
          pointer-events: none;
          animation: sb-throw 0.2s ease-out forwards;
        }
        @keyframes sb-throw {
          from { transform: translate(0, 0) scale(1.5); }
          to { transform: translate(var(--tx), calc(var(--ty) + 15px)) scale(0.7); }
        }
        .sb-splat {
          position: absolute;
          z-index: 6;
          pointer-events: none;
        }
        .sb-splat i {
          position: absolute;
          left: -28px;
          top: -28px;
          width: 56px;
          height: 56px;
          border-radius: 50%;
          background: radial-gradient(circle, #fff 40%, rgba(255, 255, 255, 0) 70%);
          animation: sb-splat 0.6s ease-out forwards;
        }
        .sb-splat b {
          position: absolute;
          left: 0;
          top: -40px;
          transform: translateX(-50%);
          font-size: 1.6rem;
          font-weight: 800;
          text-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
          animation: sb-up 0.65s ease-out forwards;
        }
        .sb-splat b.good { color: #b6ff8a; }
        .sb-splat b.bad { color: #ff7a7a; }
        @keyframes sb-splat {
          from { transform: scale(0.4); opacity: 1; }
          to { transform: scale(1.4); opacity: 0; }
        }
        @keyframes sb-up {
          to { transform: translate(-50%, -30px); opacity: 0; }
        }
        .sb-overlay {
          position: absolute;
          inset: 0;
          z-index: 20;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.8rem;
          padding: 1.5rem;
          text-align: center;
          background: rgba(6, 11, 34, 0.7);
          backdrop-filter: blur(3px);
        }
        .sb-overlay.is-count {
          background: rgba(6, 11, 34, 0.35);
          backdrop-filter: none;
        }
        .sb-overlay h1 {
          font-size: clamp(1.8rem, 9vw, 3rem);
          font-weight: 800;
          line-height: 1.1;
          background: linear-gradient(180deg, #fff6d5, #ffc94a);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .sb-overlay p {
          color: rgba(255, 255, 255, 0.85);
          max-width: 22rem;
        }
        .sb-overlay button {
          margin-top: 0.6rem;
          padding: 0.9rem 2.2rem;
          border-radius: 999px;
          background: #c0161f;
          font-weight: 700;
          font-size: 1.1rem;
        }
        .sb-best {
          color: #ffd166 !important;
          font-weight: 600;
        }
        .sb-final {
          font-size: 4.5rem;
          font-weight: 800;
          line-height: 1;
        }
        .sb-count {
          font-size: 7rem;
          font-weight: 800;
          color: #ffd166;
          animation: sb-pop 0.8s ease-out;
        }
        @keyframes sb-pop {
          from { transform: scale(0.4); opacity: 0; }
          30% { transform: scale(1.1); opacity: 1; }
          to { transform: scale(1); opacity: 0.2; }
        }
      `}</style>
    </div>
  );
}
