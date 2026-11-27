"use client";

import { useEffect, useRef, useState } from "react";
import GameOver from "./GameOver";
import { beginRun } from "./scoreRun";

// Le monde fait toujours 640 unités de haut ; la largeur dépend de l'écran.
// Tout est donc à la même échelle sur téléphone (portrait) et ordinateur.
const H = 640;
const GROUND = 64;
const GRAVITY = 1500;
const FLAP = -440;
const COL_W = 58;
const SPACING = 235;
const SLEIGH_X_RATIO = 0.3;

type Status = "ready" | "playing" | "over";
type Col = { x: number; gapY: number; gap: number; passed: boolean; star: { y: number; taken: boolean } | null };
type Spark = { x: number; y: number; vx: number; vy: number; life: number };

export default function SleighGame({ onClose }: { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("ready");
  const [result, setResult] = useState({ dist: 0, stars: 0, score: 0 });
  const restartRef = useRef<() => void>(() => {});

  const game = useRef({
    status: "ready" as Status,
    y: H / 2,
    vy: 0,
    t: 0,
    traveled: 0,
    speed: 170,
    stars: 0,
    cols: [] as Col[],
    sparks: [] as Spark[],
    overAt: 0,
    W: 360,
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let scale = 1;
    let dpr = 1;

    const bgStars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * 0.7, r: Math.random() * 1.3 + 0.3 }));
    const snow = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random() * H, r: Math.random() * 2 + 1, s: Math.random() * 0.5 + 0.5 }));

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { clientWidth: w, clientHeight: h } = canvas;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      scale = (h * dpr) / H;
      game.current.W = (w * dpr) / scale;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const reset = () => {
      const g = game.current;
      g.y = H * 0.45;
      g.vy = 0;
      g.traveled = 0;
      g.speed = 170;
      g.stars = 0;
      g.cols = [];
      g.sparks = [];
    };
    reset();

    const end = () => {
      const g = game.current;
      g.status = "over";
      g.overAt = performance.now();
      navigator.vibrate?.(120);
      const dist = Math.floor(g.traveled / 20);
      setResult({ dist, stars: g.stars, score: dist + g.stars * 10 });
      setStatus("over");
    };

    const flap = () => {
      const g = game.current;
      if (g.status === "ready") {
        g.status = "playing";
        setStatus("playing");
        beginRun("traineau");
        g.vy = FLAP;
      } else if (g.status === "playing") {
        g.vy = FLAP;
      }
      // en fin de partie : on rejoue uniquement via le bouton « Rejouer »
    };
    restartRef.current = () => {
      reset();
      game.current.status = "ready";
      setStatus("ready");
    };

    const onPointer = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input, .gm-panel")) return;
      e.preventDefault();
      flap();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        flap();
      }
    };
    canvas.parentElement!.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    // empêche la page derrière de défiler pendant la partie
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const update = (dt: number) => {
      const g = game.current;
      g.t += dt;
      const W = g.W;
      const sx = W * SLEIGH_X_RATIO;

      if (g.status === "ready") {
        g.y = H * 0.45 + Math.sin(g.t * 3) * 10;
        return;
      }
      if (g.status === "over") {
        // le traîneau tombe jusqu'au sol
        if (g.y < H - GROUND - 10) {
          g.vy += GRAVITY * dt;
          g.y = Math.min(g.y + g.vy * dt, H - GROUND - 10);
        }
        return;
      }

      g.speed = Math.min(170 + g.traveled / 60, 270);
      const dx = g.speed * dt;
      g.traveled += dx;

      g.vy += GRAVITY * dt;
      g.y += g.vy * dt;
      if (g.y < 16) {
        g.y = 16;
        g.vy = 0;
      }

      // colonnes : cheminée en bas, glaçons en haut
      for (const c of g.cols) c.x -= dx;
      g.cols = g.cols.filter((c) => c.x > -COL_W - 20);
      const last = g.cols[g.cols.length - 1];
      if (!last || last.x < W - SPACING) {
        const gap = Math.max(205 - g.traveled / 80, 150);
        const minY = 70 + gap / 2;
        const maxY = H - GROUND - 50 - gap / 2;
        const gapY = minY + Math.random() * (maxY - minY);
        g.cols.push({
          x: last ? last.x + SPACING : W + 120,
          gapY,
          gap,
          passed: false,
          star: Math.random() < 0.55 ? { y: gapY + (Math.random() - 0.5) * gap * 0.4, taken: false } : null,
        });
      }

      // étincelles derrière le traîneau
      g.sparks.push({ x: sx - 22, y: g.y + 6, vx: -40 - Math.random() * 40, vy: (Math.random() - 0.5) * 30, life: 1 });
      for (const p of g.sparks) {
        p.x += (p.vx - g.speed * 0.2) * dt;
        p.y += p.vy * dt;
        p.life -= dt * 1.6;
      }
      g.sparks = g.sparks.filter((p) => p.life > 0);

      // collisions (boîte du traîneau)
      const bx1 = sx - 20, bx2 = sx + 20, by1 = g.y - 12, by2 = g.y + 12;
      if (by2 >= H - GROUND) return end();
      for (const c of g.cols) {
        const top = c.gapY - c.gap / 2;
        const bot = c.gapY + c.gap / 2;
        if (bx2 > c.x && bx1 < c.x + COL_W && (by1 < top || by2 > bot)) return end();
        if (c.star && !c.star.taken) {
          const stx = c.x + COL_W / 2;
          if (Math.abs(stx - sx) < 28 && Math.abs(c.star.y - g.y) < 28) {
            c.star.taken = true;
            g.stars++;
            navigator.vibrate?.(20);
          }
        }
      }
    };

    const star = (x: number, y: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.45 : r;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
    };

    const drawSleigh = (x: number, y: number, ang: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      // sac de cadeaux
      ctx.fillStyle = "#7a4a26";
      ctx.beginPath();
      ctx.ellipse(-8, -12, 12, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(-2, -26, 9, 9);
      ctx.fillStyle = "#4fc3f7";
      ctx.fillRect(-16, -24, 8, 8);
      // caisse
      ctx.fillStyle = "#c0161f";
      ctx.beginPath();
      ctx.moveTo(-22, -6);
      ctx.lineTo(14, -6);
      ctx.quadraticCurveTo(24, -6, 24, -16);
      ctx.lineTo(28, -16);
      ctx.quadraticCurveTo(28, 6, 12, 6);
      ctx.lineTo(-18, 6);
      ctx.quadraticCurveTo(-24, 6, -22, -6);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(-18, -2, 34, 3);
      // patins
      ctx.strokeStyle = "#f2c14e";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-24, 12);
      ctx.lineTo(22, 12);
      ctx.quadraticCurveTo(32, 12, 30, 3);
      ctx.moveTo(-12, 6);
      ctx.lineTo(-12, 12);
      ctx.moveTo(10, 6);
      ctx.lineTo(10, 12);
      ctx.stroke();
      ctx.restore();
    };

    const draw = () => {
      const g = game.current;
      const W = g.W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      // ciel
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#060b22");
      sky.addColorStop(0.7, "#14275a");
      sky.addColorStop(1, "#2a4a8a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#fff";
      for (const s of bgStars) {
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(g.t + s.x * 20));
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // lune
      ctx.fillStyle = "rgba(255,248,225,0.15)";
      ctx.beginPath();
      ctx.arc(W * 0.78, 110, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff8e1";
      ctx.beginPath();
      ctx.arc(W * 0.78, 110, 30, 0, Math.PI * 2);
      ctx.fill();

      // collines lointaines (parallaxe)
      ctx.fillStyle = "#1a2c58";
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 10; x += 10) {
        const wx = x + g.traveled * 0.15;
        ctx.lineTo(x, H - GROUND - 70 - Math.sin(wx / 90) * 25 - Math.sin(wx / 37) * 8);
      }
      ctx.lineTo(W, H);
      ctx.fill();

      // colonnes
      for (const c of g.cols) {
        const top = c.gapY - c.gap / 2;
        const bot = c.gapY + c.gap / 2;
        // glaçons (haut)
        const ice = ctx.createLinearGradient(c.x, 0, c.x + COL_W, 0);
        ice.addColorStop(0, "#9fd8ff");
        ice.addColorStop(0.5, "#e6f6ff");
        ice.addColorStop(1, "#8cc6f0");
        ctx.fillStyle = ice;
        ctx.beginPath();
        ctx.moveTo(c.x, 0);
        ctx.lineTo(c.x, top - 14);
        for (let i = 0; i <= 4; i++) {
          const px = c.x + (COL_W * i) / 4;
          ctx.lineTo(px, i % 2 ? top : top - 14);
        }
        ctx.lineTo(c.x + COL_W, 0);
        ctx.fill();
        // cheminée (bas)
        ctx.fillStyle = "#8a3a2a";
        ctx.fillRect(c.x, bot, COL_W, H - GROUND - bot);
        ctx.strokeStyle = "rgba(0,0,0,0.25)";
        ctx.lineWidth = 1.5;
        for (let y = bot + 14, row = 0; y < H - GROUND; y += 14, row++) {
          ctx.beginPath();
          ctx.moveTo(c.x, y);
          ctx.lineTo(c.x + COL_W, y);
          for (let bx = c.x + (row % 2 ? 14 : 28); bx < c.x + COL_W; bx += 28) {
            ctx.moveTo(bx, y - 14);
            ctx.lineTo(bx, y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = "#6e2c20";
        ctx.fillRect(c.x - 6, bot, COL_W + 12, 14);
        ctx.fillStyle = "#f4f8ff";
        ctx.beginPath();
        ctx.roundRect(c.x - 8, bot - 6, COL_W + 16, 10, 5);
        ctx.fill();
        // étoile à ramasser
        if (c.star && !c.star.taken) {
          const sy = c.star.y + Math.sin(g.t * 4 + c.x) * 4;
          ctx.fillStyle = "rgba(255,209,102,0.25)";
          ctx.beginPath();
          ctx.arc(c.x + COL_W / 2, sy, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffd166";
          star(c.x + COL_W / 2, sy, 12);
          ctx.fill();
        }
      }

      // sol enneigé + toits
      ctx.fillStyle = "#dfe9ff";
      ctx.fillRect(0, H - GROUND, W, GROUND);
      ctx.fillStyle = "#f6f9ff";
      ctx.beginPath();
      ctx.moveTo(0, H - GROUND + 6);
      for (let x = 0; x <= W + 10; x += 10) {
        ctx.lineTo(x, H - GROUND + 4 - Math.sin((x + g.traveled) / 40) * 4);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();

      // neige
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (const f of snow) {
        f.y += f.s * 0.8;
        if (f.y > H) f.y = -5;
        const fx = (((f.x * W - g.traveled * 0.3 * f.s) % W) + W) % W;
        ctx.beginPath();
        ctx.arc(fx, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // étincelles
      for (const p of g.sparks) {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = "#ffe08a";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2 * p.life + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const ang = Math.max(-0.45, Math.min(0.9, g.vy / 700));
      drawSleigh(W * SLEIGH_X_RATIO, g.y, g.status === "ready" ? 0 : ang);

      // score
      if (g.status !== "ready") {
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.font = "800 44px system-ui, sans-serif";
        ctx.shadowColor = "rgba(0,0,0,0.4)";
        ctx.shadowBlur = 8;
        ctx.fillText(`${Math.floor(g.traveled / 20)} m`, W / 2, 86);
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillStyle = "#ffd166";
        ctx.fillText(`★ ${g.stars}`, W / 2, 114);
        ctx.shadowBlur = 0;
      }
    };

    let last = performance.now();
    let raf = 0;
    const loop = (t: number) => {
      const dt = Math.min((t - last) / 1000, 1 / 30);
      last = t;
      update(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.parentElement?.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div className="tr-root">
      <button className="tr-close" onClick={onClose} aria-label="Quitter le jeu">
        ✕
      </button>
      <canvas ref={canvasRef} className="tr-canvas" />

      {status === "ready" && (
        <div className="tr-overlay">
          <h1>Traîneau volant</h1>
          <p>Touche l&apos;écran pour faire monter le traîneau.<br />Passe entre les cheminées et les glaçons, attrape les étoiles&nbsp;!</p>
          <div className="tr-cta">Touche pour décoller</div>
        </div>
      )}

      {status === "over" && (
        <GameOver
          game="traineau"
          score={result.score}
          detail={`${result.dist} m + ${result.stars} ★ × 10`}
          onReplay={() => restartRef.current()}
          onQuit={onClose}
        />
      )}

      <style jsx global>{`
        .tr-root {
          position: fixed;
          inset: 0;
          z-index: 200;
          background: #060b22;
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;
          overscroll-behavior: none;
        }
        .tr-close {
          position: absolute;
          top: max(0.75rem, env(safe-area-inset-top));
          left: 0.75rem;
          z-index: 40;
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          color: #fff;
          font-size: 1.2rem;
        }
        .tr-canvas {
          width: 100%;
          height: 100%;
          display: block;
        }
        .tr-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.6rem;
          padding: 1.5rem;
          text-align: center;
          color: #fff;
          background: rgba(6, 11, 34, 0.45);
          pointer-events: none;
          animation: tr-in 0.25s ease-out;
        }
        .tr-overlay h1 {
          font-size: clamp(2rem, 10vw, 3.2rem);
          font-weight: 800;
          background: linear-gradient(180deg, #fff6d5, #ffc94a);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .tr-overlay p {
          color: rgba(255, 255, 255, 0.8);
          max-width: 22rem;
        }
        .tr-score {
          font-size: 4.5rem;
          font-weight: 800;
          line-height: 1;
        }
        .tr-best {
          color: #ffd166 !important;
          font-weight: 600;
        }
        .tr-cta {
          margin-top: 1rem;
          padding: 0.8rem 1.4rem;
          border-radius: 999px;
          background: #c0161f;
          font-weight: 700;
          animation: tr-pulse 1.2s ease-in-out infinite;
        }
        @keyframes tr-pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.06); }
        }
        @keyframes tr-in {
          from { opacity: 0; }
        }
      `}</style>
    </div>
  );
}
