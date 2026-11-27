"use client";

import { useEffect, useRef, useState } from "react";

// Boule à neige interactive : toucher, glisser ou secouer le téléphone fait tourbillonner la neige.
// Utilisée dans la démo « Boule à neige » et en gros plan dans la cuisine (case 8).

type Flake = { x: number; y: number; vx: number; vy: number; r: number; a: number };

const N = 260;

export default function SnowGlobe({ width = "min(82vw, 52dvh, 420px)" }: { width?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flakes = useRef<Flake[]>([]);
  const size = useRef(300);
  const tilt = useRef({ x: 0, y: 0, vx: 0, vy: 0 });
  const motionHandler = useRef<((e: DeviceMotionEvent) => void) | null>(null);
  const [needsMotionPermission, setNeedsMotionPermission] = useState(false);
  const [hint, setHint] = useState(true);
  const lastInteraction = useRef(0);

  // Secousse : ajoute de la vitesse à tous les flocons dans une direction.
  const shake = (dx: number, dy: number, power: number, fromUser = true) => {
    const s = size.current;
    const c = s / 2;
    lastInteraction.current = performance.now();
    for (const f of flakes.current) {
      // direction du geste + forte composante aléatoire + tourbillon autour du centre
      const ox = (f.x - c) / c;
      const oy = (f.y - c) / c;
      f.vx += (dx * 0.6 + (Math.random() - 0.5) * 2.4 - oy * 0.8) * power * s * 0.8;
      f.vy += (dy * 0.6 + (Math.random() - 0.5) * 2.4 + ox * 0.8 - 0.8) * power * s * 0.8;
    }
    tilt.current.vx += dx * power * 40;
    tilt.current.vy += dy * power * 40;
    if (fromUser) setHint(false);
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const s = globeRef.current!.clientWidth;
      size.current = s;
      canvas.width = s * dpr;
      canvas.height = s * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (flakes.current.length === 0) {
        flakes.current = Array.from({ length: N }, () => {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.sqrt(Math.random()) * s * 0.45;
          return {
            x: s / 2 + Math.cos(ang) * rad,
            y: s / 2 + Math.sin(ang) * rad,
            vx: 0,
            vy: 0,
            r: Math.random() * 2.2 + 0.8,
            a: Math.random() * 0.5 + 0.5,
          };
        });
        shake(0, -1, 0.9, false);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(globeRef.current!);

    let last = performance.now();
    let raf = 0;
    const loop = (t: number) => {
      const dt = Math.min((t - last) / 1000, 1 / 30);
      last = t;
      const s = size.current;
      const c = s / 2;
      const R = s / 2 - 4;
      const g = s * 0.12; // gravité douce : la neige retombe lentement
      const drag = Math.pow(0.12, dt); // fort amortissement (liquide)

      ctx.clearRect(0, 0, s, s);
      for (const f of flakes.current) {
        f.vy += g * dt;
        f.vx *= drag;
        f.vy *= drag;
        f.vx += (Math.random() - 0.5) * s * 0.02 * dt * 60 * 0.05;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        const dx = f.x - c;
        const dy = f.y - c;
        const d = Math.hypot(dx, dy);
        const lim = R - f.r;
        if (d > lim) {
          const nx = dx / d;
          const ny = dy / d;
          f.x = c + nx * lim;
          f.y = c + ny * lim;
          const dot = f.vx * nx + f.vy * ny;
          if (dot > 0) {
            f.vx -= 1.4 * dot * nx;
            f.vy -= 1.4 * dot * ny;
          }
          f.vx *= 0.6;
          f.vy *= 0.6;
        }
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ressort pour l'inclinaison visuelle de la boule
      const tl = tilt.current;
      tl.vx += -tl.x * 120 * dt;
      tl.vy += -tl.y * 120 * dt;
      tl.vx *= Math.pow(0.02, dt);
      tl.vy *= Math.pow(0.02, dt);
      tl.x += tl.vx * dt;
      tl.y += tl.vy * dt;
      const x = Math.max(-18, Math.min(18, tl.x));
      const y = Math.max(-18, Math.min(18, tl.y));
      if (wrapRef.current) wrapRef.current.style.transform = `translate(${x}px, ${y}px) rotate(${x * 0.6}deg)`;

      // Sans interaction pendant 9 s, la boule se secoue doucement toute seule.
      if (t - lastInteraction.current > 9000) shake(Math.random() - 0.5, -0.5, 0.55, false);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // Secouer le téléphone
    let lastShake = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.acceleration ?? e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null) return;
      const mag = Math.hypot(a.x, a.y);
      const threshold = e.acceleration ? 9 : 22;
      const now = performance.now();
      if (mag > threshold && now - lastShake > 120) {
        lastShake = now;
        shake(-(a.x / mag), a.y / mag, Math.min(mag / 20, 1.4));
      }
    };
    motionHandler.current = onMotion;
    const DME = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- capacités de l'appareil, connues seulement côté navigateur
    if (typeof DME?.requestPermission === "function") setNeedsMotionPermission(isTouch);
    else window.addEventListener("devicemotion", onMotion);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("devicemotion", onMotion);
    };
  }, []);

  // iOS : la permission doit être demandée suite à un geste de l'utilisateur.
  const enableMotion = async () => {
    const DME = window.DeviceMotionEvent as unknown as { requestPermission: () => Promise<string> };
    try {
      if ((await DME.requestPermission()) === "granted" && motionHandler.current) {
        window.addEventListener("devicemotion", motionHandler.current);
      }
    } catch {}
    setNeedsMotionPermission(false);
  };

  // Glisser = secouer dans la direction du geste ; toucher = petite secousse.
  const drag = useRef<{ x: number; y: number; t: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const now = performance.now();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 12) {
      const speed = dist / Math.max(now - d.t, 8);
      shake(dx / dist, dy / dist, Math.min(speed * 0.6, 1.5));
      drag.current = { x: e.clientX, y: e.clientY, t: now };
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) shake(0, -1, 0.7);
  };

  return (
    <div className="sg-root">
      <div ref={wrapRef} className="sg-wrap" style={{ width }}>
        <div
          ref={globeRef}
          className="sg-globe"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => (drag.current = null)}
        >
          <svg className="sg-scene" viewBox="0 0 300 300" aria-hidden>
            <defs>
              <radialGradient id="sg-bg" cx="0.5" cy="0.35" r="0.7">
                <stop offset="0" stopColor="#2b4c8c" />
                <stop offset="1" stopColor="#0c1838" />
              </radialGradient>
            </defs>
            <rect width="300" height="300" fill="url(#sg-bg)" />
            <path d="M0 225 Q 80 200 150 215 T 300 210 L300 300 L0 300Z" fill="#e9f1ff" />
            {/* maison */}
            <rect x="70" y="170" width="80" height="55" fill="#8a2b25" />
            <polygon points="62,172 110,135 158,172" fill="#3a2120" />
            <path d="M62 172 L110 135 L158 172" stroke="#fff" strokeWidth="6" fill="none" strokeLinejoin="round" strokeLinecap="round" />
            <rect x="82" y="183" width="18" height="16" rx="2" fill="#ffcf6e" className="sg-window" />
            <rect x="120" y="183" width="18" height="16" rx="2" fill="#ffcf6e" className="sg-window" />
            <rect x="103" y="200" width="14" height="25" rx="2" fill="#2a1410" />
            {/* sapin */}
            {[0, 1, 2].map((k) => (
              <polygon
                key={k}
                points={`205,${118 + k * 28} ${180 - k * 9},${158 + k * 28} ${230 + k * 9},${158 + k * 28}`}
                fill={k % 2 ? "#14583a" : "#1b7049"}
              />
            ))}
            <rect x="199" y="214" width="12" height="14" fill="#4a2e1a" />
            <polygon points="205,106 209,116 219,116 211,122 214,132 205,126 196,132 199,122 191,116 201,116" fill="#ffd166" />
          </svg>
          <canvas ref={canvasRef} className="sg-canvas" />
          <div className="sg-glass" />
        </div>
        <div className="sg-base">
          <span>Depoortere · Noël 2026</span>
        </div>
      </div>

      <p className={`sg-hint ${hint ? "" : "is-hidden"}`}>Touche, glisse ou secoue ton téléphone</p>
      {needsMotionPermission && (
        <button className="sg-motion" onClick={enableMotion}>
          📱 Activer « secouer le téléphone »
        </button>
      )}

      <style jsx global>{`
        .sg-root {
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .sg-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          will-change: transform;
        }
        .sg-globe {
          position: relative;
          width: 100%;
          aspect-ratio: 1;
          border-radius: 50%;
          overflow: hidden;
          touch-action: none;
          cursor: grab;
          box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.25), 0 20px 60px rgba(0, 0, 0, 0.5), 0 0 80px rgba(120, 170, 255, 0.25);
          -webkit-tap-highlight-color: transparent;
        }
        .sg-scene,
        .sg-canvas,
        .sg-glass {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
        }
        .sg-glass {
          pointer-events: none;
          border-radius: 50%;
          background:
            radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.45), transparent 22%),
            radial-gradient(circle at 70% 80%, rgba(255, 255, 255, 0.08), transparent 30%),
            radial-gradient(circle at 50% 50%, transparent 62%, rgba(255, 255, 255, 0.18) 72%, transparent 74%);
        }
        .sg-window {
          animation: sg-flick 4s ease-in-out infinite;
        }
        @keyframes sg-flick {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.8; }
        }
        .sg-base {
          width: 78%;
          margin-top: -6%;
          height: clamp(54px, 15vw, 80px);
          border-radius: 12px 12px 22px 22px;
          background: linear-gradient(180deg, #7a1a14, #4a0d0a);
          box-shadow: inset 0 3px 0 rgba(255, 255, 255, 0.15), 0 10px 30px rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          z-index: -1;
          padding-top: 6%;
        }
        .sg-base span {
          font-size: clamp(0.65rem, 3vw, 0.85rem);
          letter-spacing: 0.12em;
          color: #ffd98a;
          padding: 0.2rem 0.7rem;
          border: 1px solid rgba(255, 217, 138, 0.5);
          border-radius: 4px;
        }
        .sg-hint {
          margin-top: 0.8rem;
          color: rgba(255, 255, 255, 0.75);
          font-size: 0.9rem;
          transition: opacity 0.6s;
          text-align: center;
        }
        .sg-hint.is-hidden {
          opacity: 0;
        }
        .sg-motion {
          margin-top: 0.8rem;
          padding: 0.7rem 1rem;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.12);
          border: 1px solid rgba(255, 255, 255, 0.25);
          color: #fff;
          font-size: 0.9rem;
        }
      `}</style>
    </div>
  );
}
