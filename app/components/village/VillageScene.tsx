"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rng } from "@/lib/rng";
import { playEffect } from "@/lib/sound";
import SecretStats from "./SecretStats";
import { ElfShape } from "../games/Elf";
import OldTree, { OLD_TREE_BOX } from "./OldTree";
import SleighShape from "./SleighShape";
import { CONSTELLATION } from "./constellation";
import type { GameId } from "../games/discovery";

// Scène dessinée dans un viewBox 1000x800, recadrée avec "slice" :
// sur mobile (portrait) on voit la bande centrale x≈310–690,
// sur ordinateur on voit toute la largeur et le bas de la scène.
const G = 700; // ligne du sol

const HOUSES = [
  { x: 40, w: 90, h: 80, c: "#5a2a27" },
  { x: 160, w: 70, h: 100, c: "#2f3d5c" },
  { x: 330, w: 84, h: 72, c: "#3d4a2f" },
  { x: 590, w: 92, h: 92, c: "#5a2a27" },
  { x: 715, w: 70, h: 70, c: "#2f3d5c" },
  { x: 830, w: 104, h: 86, c: "#4a3326" },
];

// Cheminée d'une maison : centre, largeur, haut du conduit (le chapeau de neige est juste au-dessus).
function chimneyOf({ x, w, h }: { x: number; w: number; h: number }) {
  const peak = G - h - w * 0.55;
  const cw = w * 0.2;
  return { cx: x + w * 0.72, cw, top: peak, bottom: peak + w * 0.45 };
}

function House({
  x,
  w,
  h,
  c,
  i,
  lights,
  onHit,
  onDoor,
  doorOpen,
  onSecretDoor,
}: (typeof HOUSES)[number] & {
  i: number;
  /** [fenêtre gauche, fenêtre droite] allumées ? (absent = allumées par défaut) */
  lights?: [boolean, boolean];
  onHit: (i: number, e: React.MouseEvent) => void;
  /** porte d'entrée cliquable (maison familiale) */
  onDoor?: (e: React.MouseEvent) => void;
  /** lumière chaude sous la porte : on peut entrer */
  doorOpen?: boolean;
  /** porte secrète (aucun indice visuel, pas de pointeur) */
  onSecretDoor?: (e: React.MouseEvent) => void;
}) {
  const ch = chimneyOf({ x, w, h });
  const top = G - h;
  const peak = top - w * 0.55;
  const winW = w * 0.22;
  const winH = h * 0.24;
  const winY = top + h * 0.2;
  return (
    <g onClick={(e) => onHit(i, e)}>
      {/* cheminée */}
      <rect x={ch.cx - ch.cw / 2} y={ch.top} width={ch.cw} height={ch.bottom - ch.top} fill="#3a1f1c" />
      <rect x={ch.cx - ch.cw / 2 - 3} y={ch.top - 4} width={ch.cw + 6} height={7} rx={3.5} fill="#eef4ff" />
      <rect x={x} y={top} width={w} height={h} fill={c} />
      <polygon points={`${x - 8},${top} ${x + w / 2},${peak} ${x + w + 8},${top}`} fill="#241a1a" />
      <path
        d={`M${x - 8} ${top} L${x + w / 2} ${peak} L${x + w + 8} ${top}`}
        fill="none"
        stroke="#eef4ff"
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {[x + w * 0.14, x + w * 0.64].map((wx, k) => (
        <rect
          key={k}
          className={!lights || lights[k] ? "vl-win" : "vl-win-off"}
          x={wx}
          y={winY}
          width={winW}
          height={winH}
          rx={2}
          filter="url(#vl-glow)"
          style={{ animationDelay: `${0.6 + ((i * 2 + k) * 0.37) % 3.4}s` }}
        />
      ))}
      <rect x={x + w * 0.4} y={G - h * 0.42} width={w * 0.2} height={h * 0.42} rx={2} fill="#1a1010" />
      {doorOpen && (
        <rect
          className="vl-doorlight"
          x={x + w * 0.4 + 1}
          y={G - 3}
          width={w * 0.2 - 2}
          height={2.5}
          fill="#ffcf6e"
          filter="url(#vl-glow)"
        />
      )}
      {onDoor && (
        // zone de toucher élargie autour de la porte
        <rect
          className={doorOpen ? "vl-door is-open" : "vl-door"}
          x={x + w * 0.5 - 18}
          y={G - h * 0.42 - 8}
          width={36}
          height={h * 0.42 + 10}
          fill="transparent"
          onClick={onDoor}
        />
      )}
      {onSecretDoor && (
        <rect x={x + w * 0.5 - 18} y={G - h * 0.42 - 8} width={36} height={h * 0.42 + 10} fill="transparent" onClick={onSecretDoor} />
      )}
    </g>
  );
}

// Un lutin par cheminée ; il ne sort que des maisons visibles à l'écran.
const ELF_SCALE = 0.3;
const SNOW_TO_PACK = 3; // nombre de touches sur la neige pour faire une boule
const ELF_SPOTS = HOUSES.map((h) => {
  const ch = chimneyOf(h);
  return { cx: ch.cx, lip: ch.top - 4 }; // lip = haut du chapeau de neige
});

// Sapin de l'an dernier : mis à l'échelle pour que sa pointe arrive sous l'étoile (y≈540)
// et sa base au sol (y≈736), centré sur x=500.
const TREE_K = (736 - 540) / (OLD_TREE_BOX.bottom - OLD_TREE_BOX.top);
const TREE_TRANSFORM = `translate(${500 - OLD_TREE_BOX.cx * TREE_K} ${540 - OLD_TREE_BOX.top * TREE_K}) scale(${TREE_K})`;

function FlyingSleigh() {
  return (
    <svg viewBox="0 0 200 80" className="vl-sleigh-svg" aria-hidden>
      <SleighShape />
    </svg>
  );
}

// Maison de la famille : celle à gauche du sapin. Ses fenêtres s'allument avec les découvertes.
const MY_HOUSE = 2;
// 2e maison (à droite du sapin) : la cuisine de Noël, ouverte à tous.
const KITCHEN_HOUSE = 3;
// Maison tout à droite : trois tapes rapides sur sa porte ouvrent les statistiques cachées
const STATS_HOUSE = HOUSES.length - 1;
// Étoile du sapin (centre de rotation)
const STAR = { cx: 500, cy: 530 };

export default function VillageScene({
  onSleigh,
  onElf,
  paused = false,
  discovered = [],
  onEnterHouse,
  onEnterKitchen,
  clueFound = false,
  onMailbox,
  hasMail = false,
  playerName = null,
  statsAllowed = false,
}: {
  onSleigh?: () => void;
  onElf?: () => void;
  paused?: boolean;
  discovered?: GameId[];
  /** porte de la maison familiale touchée sans boule, avec au moins un jeu découvert */
  onEnterHouse?: () => void;
  /** porte de la 2e maison (à droite du sapin) : la cuisine, ouverte à tous */
  onEnterKitchen?: () => void;
  /** indice vu dans le salon : les étoiles de Cassiopée deviennent actives */
  clueFound?: boolean;
  /** boîte aux lettres du Père Noël (devant la maison familiale) : ouvre le tirage au sort */
  onMailbox?: () => void;
  /** un sachet de cartes attend dans la boîte aux lettres : seul le drapeau s'agite un peu (rien ne se voit de dehors) */
  hasMail?: boolean;
  /** prénom de la personne connectée : écrit dans la neige (null = invité) */
  playerName?: string | null;
  /** la porte de la maison tout à droite peut-elle ouvrir les statistiques ? */
  statsAllowed?: boolean;
}) {
  const [hatHop, setHatHop] = useState(0);
  const displayName = playerName ? playerName.charAt(0).toLocaleUpperCase("fr") + playerName.slice(1) : "";
  const canEnter = discovered.length > 0;
  // Étoile qui tourne sur son axe vertical (animée en JS : les rotations 3D CSS
  // ne sont pas fiables sur les éléments SVG, notamment sur Safari).
  const starRef = useRef<SVGGElement>(null);
  const starPolyRef = useRef<SVGPolygonElement>(null);
  const starRaf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(starRaf.current), []);
  const ref = useRef<HTMLDivElement>(null);
  const [sleighRun, setSleighRun] = useState<number | null>(null);
  // Le traîneau ne vient que si l'on a trouvé les 5 étoiles de Cassiopée (indice dans le salon).
  const [found, setFound] = useState<number[]>([]);
  const [sleighCalled, setSleighCalled] = useState(false);
  const [elf, setElf] = useState<{ spot: number; up: boolean; hit?: boolean }>({ spot: 0, up: false });
  // Le lutin dort tant que personne n'a lancé de boule de neige sur une maison.
  const [awake, setAwake] = useState(false);
  const firstSpot = useRef(0);
  const [packed, setPacked] = useState(0);
  const [fx, setFx] = useState<{ id: number; kind: "puff" | "ball" | "splat"; x: number; y: number; tx?: number; ty?: number }[]>([]);
  const fxId = useRef(0);

  // Une fois appelé, le traîneau repasse toutes les ~20 s pendant la visite.
  useEffect(() => {
    if (paused || !sleighCalled) return;
    const ids: number[] = [];
    const loop = (delay: number) =>
      ids.push(
        window.setTimeout(() => {
          setSleighRun(Date.now());
          loop(17000 + Math.random() * 8000);
        }, delay)
      );
    loop(18000);
    return () => ids.forEach(clearTimeout);
  }, [paused, sleighCalled]);

  // Recherche commencée mais abandonnée : on repart de zéro au bout de 12 s.
  useEffect(() => {
    if (found.length === 0 || found.length >= CONSTELLATION.length) return;
    const t = window.setTimeout(() => setFound([]), 12000);
    return () => clearTimeout(t);
  }, [found]);

  // Une fois réveillé, le lutin sort d'une cheminée visible toutes les ~10 s.
  useEffect(() => {
    if (paused || !awake) return;
    const ids: number[] = [];
    const after = (ms: number, fn: () => void) => ids.push(window.setTimeout(fn, ms));
    const visibleSpots = () => {
      const el = ref.current;
      if (!el) return ELF_SPOTS.map((_, i) => i);
      // la scène est recadrée (slice) : largeur visible en unités du viewBox
      const half = 500 * Math.min(1, (el.clientWidth / el.clientHeight) * 0.8);
      const vis = ELF_SPOTS.map((sp, i) => (Math.abs(sp.cx - 500) < half - 20 ? i : -1)).filter((i) => i >= 0);
      return vis.length ? vis : ELF_SPOTS.map((_, i) => i);
    };
    const show = (spot: number) => {
      setElf({ spot, up: true });
      // un lutin touché reste dehors (sonné) jusqu'au lancement du jeu
      after(2600, () => setElf((e) => (e.hit ? e : { ...e, up: false })));
    };
    const loop = (delay: number) =>
      after(delay, () => {
        const vis = visibleSpots();
        show(vis[Math.floor(Math.random() * vis.length)]);
        loop(8000 + Math.random() * 5000);
      });
    // première apparition : la maison qui vient de recevoir la boule de neige
    after(900, () => show(firstSpot.current));
    loop(9000);
    return () => ids.forEach(clearTimeout);
  }, [paused, awake]);

  const addFx = (f: Omit<(typeof fx)[number], "id">, life: number) => {
    const id = ++fxId.current;
    setFx((list) => [...list, { ...f, id }]);
    window.setTimeout(() => setFx((list) => list.filter((x) => x.id !== id)), life);
  };
  const local = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };

  // Toucher la neige au sol : on ramasse de quoi faire une boule (ou on lance si elle est prête).
  const gatherSnow = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (throwAt(e)) return;
    const p = local(e);
    addFx({ kind: "puff", x: p.x, y: p.y }, 600);
    playEffect("neige", packed + 1 >= SNOW_TO_PACK); // la dernière poignée tasse la boule
    setPacked((n) => Math.min(n + 1, SNOW_TO_PACK));
  };

  // Lance la boule prête vers le point touché ; renvoie false s'il n'y a pas de boule.
  // mark = laisser une marque de neige (seulement sur les maisons et le sapin)
  // impact = son à l'arrivée de la boule (mur d'une maison ou sapin)
  const throwAt = (e: React.MouseEvent, mark = false, impact?: "boule-mur" | "boule-sapin") => {
    if (packed < SNOW_TO_PACK) return false;
    if (impact) window.setTimeout(() => playEffect(impact), 330);
    const p = local(e);
    setPacked(0);
    addFx({ kind: "ball", x: p.w / 2, y: p.h - 40, tx: p.x - p.w / 2, ty: p.y - (p.h - 40) }, 380);
    if (mark) window.setTimeout(() => addFx({ kind: "splat", x: p.x, y: p.y }, 3500), 330);
    return true;
  };

  // Boule prête + toucher une maison : le lutin se réveille.
  const hitHouse = (i: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!throwAt(e, true, "boule-mur")) return;
    if (!awake) {
      firstSpot.current = i;
      window.setTimeout(() => setAwake(true), 330);
    }
  };

  // Boule prête + toucher le lutin : il est sonné, puis la bataille commence.
  const hitElf = (i: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (elf.hit || !throwAt(e, false, "boule-mur")) return;
    window.setTimeout(() => setElf({ spot: i, up: true, hit: true }), 330);
    window.setTimeout(() => {
      setElf({ spot: i, up: false });
      onElf?.();
    }, 1100);
  };

  // Bonus : une boule sur un côté de l'étoile la fait tourner sur son axe vertical
  // (comme une pièce sur la tranche), vite au début puis de plus en plus lentement.
  const spinStar = () => {
    const g = starRef.current;
    const poly = starPolyRef.current;
    if (!g || !poly) return;
    cancelAnimationFrame(starRaf.current);
    const TURNS = 6;
    const DURATION = 3400;
    let t0 = -1; // pris sur la première image
    const frame = (now: number) => {
      if (t0 < 0) t0 = now;
      const p = Math.min((now - t0) / DURATION, 1);
      const angle = TURNS * 2 * Math.PI * (1 - Math.pow(1 - p, 3)); // décélération progressive
      const c = Math.cos(angle);
      // largeur apparente = cos(angle) ; de profil l'étoile n'est plus qu'un trait
      g.setAttribute(
        "transform",
        `translate(${STAR.cx} ${STAR.cy}) scale(${c.toFixed(3)} 1) translate(${-STAR.cx} ${-STAR.cy})`
      );
      // un peu plus sombre quand elle est de biais
      const k = Math.abs(c);
      poly.setAttribute(
        "fill",
        `rgb(${Math.round(170 + 85 * k)}, ${Math.round(120 + 89 * k)}, ${Math.round(40 + 62 * k)})`
      );
      if (p < 1) starRaf.current = requestAnimationFrame(frame);
      else {
        g.removeAttribute("transform");
        poly.setAttribute("fill", "#ffd166");
      }
    };
    starRaf.current = requestAnimationFrame(frame);
  };

  const hitStar = (e: React.MouseEvent<SVGCircleElement>) => {
    e.stopPropagation();
    if (!throwAt(e, false, "boule-sapin")) return;
    window.setTimeout(() => {
      playEffect("etoile-tourne");
      spinStar();
    }, 330);
  };

  // Porte de la maison familiale : sans boule en main, on entre (si un jeu a été découvert).
  // Avec une boule prête, le clic remonte à la maison et la boule part sur la façade.
  const touchKitchenDoor = (e: React.MouseEvent) => {
    if (packed >= SNOW_TO_PACK) return;
    e.stopPropagation();
    onEnterKitchen?.();
  };

  // Porte de la maison tout à droite : 3 tapes en moins de 1,5 s → statistiques des secrets.
  // Avec une boule prête, le clic remonte à la maison (la boule part sur la façade).
  const [statsOpen, setStatsOpen] = useState(false);
  const secretTaps = useRef<number[]>([]);
  const touchSecretDoor = (e: React.MouseEvent) => {
    // en production, la porte n'ouvre les statistiques que pour Xavier (lib/statsAccess.ts)
    if (!statsAllowed || packed >= SNOW_TO_PACK) return;
    e.stopPropagation();
    const now = Date.now();
    secretTaps.current = [...secretTaps.current.filter((t) => now - t < 1500), now];
    if (secretTaps.current.length >= 3) {
      secretTaps.current = [];
      setStatsOpen(true);
    }
  };

  // Sapin : une boule prête y laisse sa marque.
  const hitTree = (e: React.MouseEvent) => {
    e.stopPropagation();
    throwAt(e, true, "boule-sapin");
  };

  const touchDoor = (e: React.MouseEvent) => {
    if (packed >= SNOW_TO_PACK) return;
    e.stopPropagation();
    if (canEnter) onEnterHouse?.();
  };

  // Partout ailleurs (ciel, collines…) : la boule part simplement à cet endroit.
  const throwAnywhere = (e: React.MouseEvent) => {
    throwAt(e);
  };

  // Étoiles de Cassiopée : à trouver toutes (dans n'importe quel ordre), sans boule en main.
  const tapConstellation = (i: number, e: React.MouseEvent) => {
    if (packed >= SNOW_TO_PACK) return; // boule prête : le clic part en lancer
    e.stopPropagation();
    if (sleighCalled || found.includes(i)) return;
    const next = [...found, i];
    setFound(next);
    if (next.length === CONSTELLATION.length) {
      setSleighCalled(true);
      window.setTimeout(() => setSleighRun(Date.now()), 900);
    }
  };


  const stars = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 110 }, () => ({
      x: r() * 1000,
      y: r() * 560,
      r: r() * 1.4 + 0.4,
      d: r() * 4,
    }));
  }, []);

  const flakes = useMemo(() => {
    const r = rng(42);
    return Array.from({ length: 70 }, () => ({
      left: r() * 100,
      size: r() * 4 + 2,
      dur: r() * 8 + 7,
      delay: -r() * 15,
      drift: (r() - 0.5) * 60,
      op: r() * 0.5 + 0.5,
    }));
  }, []);

  const lights = useMemo(() => {
    const r = rng(3);
    // guirlande en zig-zag sur le sapin
    return Array.from({ length: 26 }, (_, k) => {
      const t = k / 25;
      const y = 560 + t * 150;
      const half = 14 + t * 62;
      const side = Math.sin(k * 1.3) * half * 0.85;
      return {
        x: 500 + side,
        y,
        c: ["#ff5a5a", "#ffd166", "#6fe3ff", "#a7ff83"][k % 4],
        d: r() * 2,
      };
    });
  }, []);

  // Parallaxe : souris sur ordinateur, inclinaison sur téléphone (Android).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = (px: number, py: number) => {
      el.style.setProperty("--px", px.toFixed(3));
      el.style.setProperty("--py", py.toFixed(3));
    };
    const onMove = (e: PointerEvent) =>
      set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      set(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30)));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("deviceorientation", onTilt);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onTilt);
    };
  }, []);

  const layer = (depth: number) => ({
    transform: `translate(calc(var(--px) * ${-depth}px), calc(var(--py) * ${-depth / 2}px))`,
  });

  return (
    <div ref={ref} className={`vl-root ${paused ? "is-paused" : ""}`}>
      <svg
        className={`vl-svg ${packed >= SNOW_TO_PACK ? "is-armed" : ""}`}
        viewBox="0 0 1000 800"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden
        onClick={throwAnywhere}
      >
        <defs>
          <linearGradient id="vl-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#050a1f" />
            <stop offset="0.6" stopColor="#0d1b44" />
            <stop offset="1" stopColor="#1d3266" />
          </linearGradient>
          <linearGradient id="vl-aurora" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#2affc6" stopOpacity="0" />
            <stop offset="0.3" stopColor="#2affc6" stopOpacity="0.55" />
            <stop offset="0.6" stopColor="#7a5cff" stopOpacity="0.45" />
            <stop offset="1" stopColor="#7a5cff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="vl-moon" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.55" stopColor="#fff8e1" />
            <stop offset="0.62" stopColor="#fff8e1" stopOpacity="0.25" />
            <stop offset="1" stopColor="#fff8e1" stopOpacity="0" />
          </radialGradient>
          <filter id="vl-blur" x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <filter id="vl-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect width="1000" height="800" fill="url(#vl-sky)" />

        <g style={layer(2)} className="vl-layer">
          {stars.map((s, k) => (
            <circle key={k} cx={s.x} cy={s.y} r={s.r} fill="#fff" className="vl-star" style={{ animationDelay: `${s.d}s` }} />
          ))}
          {/* Cassiopée : traits entre les étoiles voisines du W déjà trouvées */}
          <g className={found.length >= CONSTELLATION.length ? "vl-trace is-done" : "vl-trace"}>
            {CONSTELLATION.slice(1).map((p, k) =>
              found.includes(k) && found.includes(k + 1) ? (
                <line
                  key={k}
                  x1={CONSTELLATION[k].x}
                  y1={CONSTELLATION[k].y}
                  x2={p.x}
                  y2={p.y}
                  stroke="#fff6c8"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  filter="url(#vl-glow)"
                />
              ) : null
            )}
          </g>
          {CONSTELLATION.map((p, i) => {
            const isFound = found.includes(i);
            return (
              <g key={i}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isFound ? 3.6 : 2.3}
                  fill={isFound ? "#fff6c8" : "#fff"}
                  className="vl-bigstar"
                  filter={isFound ? "url(#vl-glow)" : undefined}
                  style={{ animationDelay: `${i * 0.7}s` }}
                />
                {/* actives seulement une fois l'indice découvert dans le salon */}
                {clueFound && !sleighCalled && (
                  <circle cx={p.x} cy={p.y} r={22} fill="transparent" className="vl-bigstar-hit" onClick={(e) => tapConstellation(i, e)} />
                )}
              </g>
            );
          })}
        </g>

        <g style={layer(4)} className="vl-layer" filter="url(#vl-blur)">
          <path className="vl-aurora a1" d="M-50 330 C 200 240, 420 380, 620 290 S 950 260, 1050 320 L1050 380 C 850 330, 700 400, 500 360 S 150 330, -50 400 Z" fill="url(#vl-aurora)" />
          <path className="vl-aurora a2" d="M-50 420 C 250 340, 450 460, 700 380 S 980 360, 1050 410 L1050 450 C 800 420, 600 480, 400 440 S 100 430, -50 470 Z" fill="url(#vl-aurora)" />
        </g>

        <g style={layer(3)} className="vl-layer">
          <circle className="vl-moon" cx="610" cy="345" r="70" fill="url(#vl-moon)" />
        </g>

        <g style={layer(6)} className="vl-layer">
          <path d="M-20 650 Q 180 560 380 620 T 760 590 T 1020 610 L1020 800 L-20 800 Z" fill="#17254a" />
        </g>
        <g style={layer(10)} className="vl-layer">
          <path d="M-20 690 Q 250 620 500 670 T 1020 650 L1020 800 L-20 800 Z" fill="#20345f" />
          {[110, 270, 300, 690, 730, 900].map((px, k) => (
            <polygon key={k} points={`${px},${660 - (k % 2) * 8} ${px - 14},${700} ${px + 14},${700}`} fill="#142342" />
          ))}
        </g>

        <g style={layer(16)} className="vl-layer">
          {/* lutin farceur : un par cheminée, masqué sous le chapeau de neige */}
          <defs>
            {ELF_SPOTS.map((sp, i) => (
              <clipPath key={i} id={`vl-elf-clip-${i}`}>
                <rect x={sp.cx - 60} y={sp.lip - 80} width={120} height={80} />
              </clipPath>
            ))}
          </defs>
          {ELF_SPOTS.map((sp, i) => {
            const up = elf.up && elf.spot === i;
            return (
              <g key={i}>
                <g clipPath={`url(#vl-elf-clip-${i})`}>
                  <g
                    className="vl-elf"
                    style={{
                      transform: `translate(${sp.cx - 50 * ELF_SCALE}px, ${up ? sp.lip - 27 : sp.lip + 2}px) scale(${ELF_SCALE})`,
                    }}
                  >
                    <ElfShape dizzy={up && !!elf.hit} />
                  </g>
                </g>
              </g>
            );
          })}
          {HOUSES.map((h, i) => (
            <House
              key={i}
              {...h}
              i={i}
              onHit={hitHouse}
              onDoor={i === MY_HOUSE ? touchDoor : i === KITCHEN_HOUSE ? touchKitchenDoor : undefined}
              onSecretDoor={i === STATS_HOUSE ? touchSecretDoor : undefined}
              doorOpen={(i === MY_HOUSE && canEnter) || i === KITCHEN_HOUSE}
              lights={
                i === MY_HOUSE ? [discovered.includes("traineau"), discovered.includes("boules")] : undefined
              }
            />
          ))}
          {/* zones de toucher du lutin (au-dessus des maisons, élargies pour le doigt) */}
          {ELF_SPOTS.map((sp, i) => {
            const up = elf.up && elf.spot === i;
            return (
              <rect
                key={i}
                role="button"
                aria-label="Un lutin !"
                x={sp.cx - 35}
                y={sp.lip - 50}
                width={70}
                height={62}
                fill="transparent"
                className="vl-elf-hit"
                style={{ pointerEvents: up ? "auto" : "none" }}
                onClick={(e) => hitElf(i, e)}
              />
            );
          })}

          {/* sapin central : celui de l'an dernier, en vert */}
          <g onClick={hitTree}>
            <OldTree transform={TREE_TRANSFORM} />
          </g>
          {lights.map((l, k) => (
            <circle key={k} cx={l.x} cy={l.y} r="4" fill={l.c} className="vl-light" filter="url(#vl-glow)" style={{ animationDelay: `${l.d}s` }} />
          ))}
          <g ref={starRef}>
            <polygon
              ref={starPolyRef}
              className="vl-topstar"
              points="500,505 507,523 526,523 511,535 517,554 500,542 483,554 489,535 474,523 493,523"
              fill="#ffd166"
              filter="url(#vl-glow)"
            />
          </g>
          {/* zone de toucher de l'étoile (plus large que l'étoile elle-même) */}
          <circle cx={STAR.cx} cy={STAR.cy} r={32} fill="transparent" className="vl-star-hit" onClick={hitStar} />
        </g>

        <g style={layer(24)} className="vl-layer vl-ground" onClick={gatherSnow}>
          <path d="M-20 712 Q 260 690 500 716 T 1020 705 L1020 820 L-20 820 Z" fill="#dfe9ff" />
          <path d="M-20 750 Q 300 725 560 752 T 1020 740 L1020 820 L-20 820 Z" fill="#f4f8ff" />
        </g>

        {/* bonhomme de neige au premier plan, à droite du sapin devant la cuisine (retourné pour
            regarder vers le centre) : il salue ;
            le toucher fait sauter son chapeau */}
        <g style={layer(24)} className="vl-layer">
          <defs>
            <radialGradient id="vl-snowball" cx="0.35" cy="0.3" r="0.75">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.55" stopColor="#e6eeff" />
              <stop offset="1" stopColor="#aebfe6" />
            </radialGradient>
          </defs>
          <g
            className="vl-snowman"
            role="button"
            aria-label="Un bonhomme de neige"
            transform="translate(672 776) scale(-1 1)"
            onClick={(e) => {
              e.stopPropagation();
              setHatHop((n) => n + 1);
            }}
          >
            <ellipse cx="2" cy="1" rx="26" ry="5" fill="rgba(40,60,110,0.28)" />
            {/* bras (branches) : le gauche salue */}
            <g className="vl-snowman-wave">
              <path d="M-12 -52 L-30 -66 M-25 -62 l-2 -8 M-27 -64 l-8 -1" stroke="#5a3a20" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            </g>
            <path d="M12 -50 L30 -40 M25 -43 l6 -5 M27 -42 l3 6" stroke="#5a3a20" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            {/* trois boules */}
            <circle cx="0" cy="-20" r="21" fill="url(#vl-snowball)" />
            <circle cx="0" cy="-50" r="14.5" fill="url(#vl-snowball)" />
            <circle cx="0" cy="-71" r="10.5" fill="url(#vl-snowball)" />
            {/* neige tassée autour de la base */}
            <path d="M-24 -2 q6 -6 12 -2 q6 -5 12 0 q7 -5 13 -1 q5 -3 11 3z" fill="#f4f8ff" />
            {/* boutons */}
            {[-55, -47, -27, -16].map((y) => (
              <circle key={y} cx="0" cy={y} r="1.7" fill="#1b1b22" />
            ))}
            {/* visage : yeux, nez carotte, sourire */}
            <circle cx="-3.6" cy="-74" r="1.4" fill="#1b1b22" />
            <circle cx="3.6" cy="-74" r="1.4" fill="#1b1b22" />
            <path d="M0 -71 l9 1.8 l-9 1.8z" fill="#f07a1f" />
            <path d="M0 -71 l9 1.8" stroke="#c2581a" strokeWidth="0.5" />
            {[-4, -2, 0, 2, 4].map((x, k) => (
              <circle key={x} cx={x} cy={-66.5 + (k === 0 || k === 4 ? -0.6 : k === 2 ? 0.6 : 0.2)} r="0.8" fill="#1b1b22" />
            ))}
            {/* écharpe rouge, pan qui flotte */}
            <path d="M-11 -62 q11 5 22 0 l0.5 4 q-11.5 5 -23 0z" fill="#c0161f" />
            <g className="vl-snowman-scarf">
              <path d="M5 -59 l3 15 l-5 1 l-2 -15z" fill="#a8111a" />
              <path d="M3.5 -46 h4.5 M3 -44 h5" stroke="#ffd166" strokeWidth="0.8" />
            </g>
            {/* chapeau haut-de-forme avec du houx */}
            <g key={hatHop} className={hatHop ? "vl-snowman-hat is-hop" : "vl-snowman-hat"}>
              <rect x="-11" y="-82" width="22" height="3" rx="1.2" fill="#1b1b22" />
              <rect x="-7.5" y="-95" width="15" height="13.5" rx="1.5" fill="#26262e" />
              <rect x="-7.5" y="-85.5" width="15" height="3" fill="#c0161f" />
              <path d="M4 -86 l4 -2 l-1 3z M4 -86 l3 2.5 l-3.5 0.5z" fill="#1f6b45" />
              <circle cx="4" cy="-85.5" r="1.2" fill="#d01c2a" />
              <path d="M-6 -94 h5" stroke="#4a4a55" strokeWidth="1" strokeLinecap="round" />
            </g>
            {/* zone de toucher */}
            <rect x="-30" y="-98" width="60" height="102" fill="transparent" />
          </g>
        </g>

        {/* prénom de la personne connectée, tracé dans la neige du premier plan (sillon : bord
            haut dans l'ombre, bord bas éclairé). Simple décor : les touchers passent à la neige. */}
        {playerName && (
          <g style={layer(24)} className="vl-layer">
            <defs>
              <clipPath id="vl-name-reveal">
                <rect x="380" y="725" width="0" height="90">
                  <animate attributeName="width" from="0" to="400" dur="1.8s" begin="0.3s" fill="freeze" />
                </rect>
              </clipPath>
            </defs>
            <g className="vl-snowname" aria-label={`Connecté : ${displayName}`}>
              <g clipPath="url(#vl-name-reveal)" transform="rotate(-3 470 778)">
                {[
                  { dy: 1.4, fill: "#ffffff", opacity: 0.95 },
                  { dy: -1, fill: "#8fa6d6", opacity: 0.6 },
                  { dy: 0, fill: "#c3d2f0", opacity: 1 },
                ].map((t, k) => (
                  <text
                    key={k}
                    x="392"
                    y={788 + t.dy}
                    fontSize="37.5"
                    fontFamily="'Segoe Print','Bradley Hand','Comic Sans MS',cursive"
                    fill={t.fill}
                    opacity={t.opacity}
                  >
                    {displayName}
                  </text>
                ))}
              </g>
            </g>
          </g>
        )}

        {/* boîte aux lettres du Père Noël, devant la maison familiale : le tirage au sort */}
        {onMailbox && (
          <g style={layer(24)} className="vl-layer">
            <g
              className={`vl-mailbox ${hasMail ? "has-mail" : ""}`}
              role="button"
              aria-label={hasMail ? "La boîte aux lettres : un sachet de cartes t'attend !" : "La boîte aux lettres du Père Noël : tirage au sort"}
              transform="translate(406 724)"
              onClick={(e) => {
                e.stopPropagation();
                onMailbox();
              }}
            >
              <ellipse cx="1" cy="1" rx="13" ry="3" fill="rgba(40,60,110,0.28)" />
              {/* poteau */}
              <rect x="-1.8" y="-24" width="3.6" height="25" fill="#5a3a20" />
              <rect x="-1.8" y="-24" width="1.2" height="25" fill="#7a5230" />
              <path d="M-5 0 q5 -3 10 0z" fill="#f4f8ff" />
              {/* caisse rouge à toit bombé, éclairée à gauche */}
              <path d="M-11 -23 v-13 a11 8 0 0 1 22 0 v13z" fill="#c0161f" />
              <path d="M-11 -23 v-13 a11 8 0 0 1 6 -6.8 v19.8z" fill="#fff" opacity="0.18" />
              <path d="M6 -42.6 a11 8 0 0 1 5 6.6 v13 h-5z" fill="#000" opacity="0.18" />
              <rect x="-11" y="-24.5" width="22" height="2" fill="#8e0f17" />
              {/* fente, lettre qui dépasse, plaque dorée */}
              <rect x="-6.5" y="-36" width="13" height="2.4" rx="1" fill="#2a0a0c" />
              <g className="vl-mail-letter">
                <rect x="-4.5" y="-40" width="9" height="5" fill="#fffdf3" />
                <path d="M-4.5 -40 l4.5 3 l4.5 -3" stroke="#c0161f" strokeWidth="0.6" fill="none" />
              </g>
              <rect x="-6.5" y="-31" width="13" height="4.5" rx="1" fill="#e0b04a" />
              <path d="M-4.5 -28.6 h9" stroke="#8a6520" strokeWidth="0.7" strokeDasharray="1.2 0.8" />
              {/* drapeau */}
              <g className="vl-mail-flag">
                <rect x="11" y="-41" width="1.3" height="12" fill="#ffd166" />
                <path d="M12.3 -41 h5.5 l-1.5 2 l1.5 2 h-5.5z" fill="#ffd166" />
              </g>
              {/* chapeau de neige */}
              <path d="M-12 -36.5 a12 8.5 0 0 1 24 0 q-2 2.2 -4 0.4 q-2.5 2.4 -5 0.2 q-3 2.6 -6 0 q-2.5 2.2 -5 0.2 q-2 1.8 -4 -0.8z" fill="#f4f8ff" />
              <circle className="vl-mail-glint" cx="-8" cy="-44" r="1.3" fill="#fff" />
              {/* zone de toucher plus large que la boîte */}
              <rect x="-16" y="-50" width="36" height="54" fill="transparent" />
            </g>
          </g>
        )}
      </svg>

      <div className="vl-shooting" />

      {fx.map((f) =>
        f.kind === "puff" ? (
          <span key={f.id} className="vl-puff" style={{ left: f.x, top: f.y }}>
            {[0, 1, 2, 3, 4].map((k) => (
              <i key={k} style={{ "--a": `${k * 72 + 20}deg` } as React.CSSProperties} />
            ))}
          </span>
        ) : f.kind === "ball" ? (
          <span
            key={f.id}
            className="vl-ball"
            style={{ left: f.x, top: f.y, "--tx": `${f.tx}px`, "--ty": `${f.ty}px` } as React.CSSProperties}
          />
        ) : (
          <span key={f.id} className="vl-splat" style={{ left: f.x, top: f.y }} />
        )
      )}

      {/* la boule n'apparaît qu'une fois assez de neige ramassée */}
      {packed >= SNOW_TO_PACK && <span className="vl-held is-ready" aria-hidden />}

      {sleighRun !== null && (
        <button
          key={sleighRun}
          className="vl-sleigh"
          aria-label="Le traîneau du Père Noël !"
          onClick={() => onSleigh?.()}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setSleighRun(null);
          }}
        >
          <span className="vl-sleigh-bob">
            <FlyingSleigh />
          </span>
        </button>
      )}

      {statsOpen && <SecretStats onClose={() => setStatsOpen(false)} />}

      <div className="vl-snow" aria-hidden>
        {flakes.map((f, k) => (
          <span
            key={k}
            style={
              {
                left: `${f.left}%`,
                width: f.size,
                height: f.size,
                opacity: f.op,
                animationDuration: `${f.dur}s`,
                animationDelay: `${f.delay}s`,
                "--drift": `${f.drift}px`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>


      <style jsx global>{`
        .vl-root {
          --px: 0;
          --py: 0;
          position: absolute;
          inset: 0;
          overflow: hidden;
          background: #050a1f;
          touch-action: manipulation;
        }
        .vl-root.is-paused * {
          animation-play-state: paused !important;
        }
        /* écran large : la lune s'écarte du titre */
        @media (min-aspect-ratio: 1/1) {
          .vl-moon { cx: 800px; cy: 330px; }
        }
        @media (orientation: portrait) {
          .vl-sleigh { top: 37%; }
        }
        .vl-elf {
          transition: transform 0.35s cubic-bezier(0.3, 1.4, 0.5, 1);
        }
        .vl-snowname {
          pointer-events: none;
        }
        .vl-snowman {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .vl-snowman-wave {
          transform-box: fill-box;
          transform-origin: 100% 100%;
          animation: vl-snowman-wave 4s ease-in-out infinite;
        }
        .vl-snowman-scarf {
          transform-box: fill-box;
          transform-origin: 50% 0%;
          animation: vl-snowman-scarf 2.6s ease-in-out infinite;
        }
        .vl-snowman-hat.is-hop {
          animation: vl-snowman-hat 0.7s cubic-bezier(0.3, 1.6, 0.5, 1);
        }
        @keyframes vl-snowman-wave {
          0%, 55%, 100% { transform: rotate(0deg); }
          65% { transform: rotate(-16deg); }
          75% { transform: rotate(6deg); }
          85% { transform: rotate(-12deg); }
        }
        @keyframes vl-snowman-scarf {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-10deg); }
        }
        @keyframes vl-snowman-hat {
          0% { transform: translateY(0) rotate(0deg); }
          40% { transform: translateY(-16px) rotate(-12deg); }
          100% { transform: translateY(0) rotate(0deg); }
        }
        .vl-mailbox {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        /* drapeau immobile ; il ne s'agite (un peu) que quand un sachet attend dans la boîte */
        .vl-mail-flag {
          transform-box: fill-box;
          transform-origin: 0% 100%;
        }
        .vl-mailbox.has-mail .vl-mail-flag {
          animation: vl-mailflag 2.6s ease-in-out infinite;
        }
        .vl-mail-letter {
          animation: vl-mailletter 3s ease-in-out infinite;
        }
        .vl-mail-glint {
          animation: vl-bigtw 2.4s ease-in-out infinite;
        }
        .vl-mailbox:hover .vl-mail-letter {
          transform: translateY(-2px);
        }
        @keyframes vl-mailflag {
          0%, 70%, 100% { transform: rotate(0deg); }
          78% { transform: rotate(-14deg); }
          86% { transform: rotate(8deg); }
          92% { transform: rotate(-4deg); }
        }
        @keyframes vl-mailletter {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(1.5px); }
        }
        .vl-ground {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .vl-bigstar {
          animation: vl-bigtw 4s ease-in-out infinite;
          transition: r 0.3s;
        }
        @keyframes vl-bigtw {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.65; }
        }
        .vl-bigstar-hit {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .vl-trace.is-done {
          animation: vl-trace-done 2.5s ease-out forwards;
        }
        @keyframes vl-trace-done {
          0%, 40% { opacity: 1; }
          100% { opacity: 0; }
        }
        .vl-svg.is-armed {
          cursor: crosshair;
        }
        .vl-door.is-open {
          cursor: pointer;
        }
        .vl-doorlight {
          animation: vl-glowpulse 2.4s ease-in-out infinite;
        }
        @keyframes vl-glowpulse {
          0%, 100% { opacity: 0.7; }
          50% { opacity: 1; }
        }
        .vl-win-off {
          fill: #141a33;
        }
        .vl-star-hit {
          -webkit-tap-highlight-color: transparent;
        }
        .vl-puff {
          position: absolute;
          pointer-events: none;
          z-index: 6;
        }
        .vl-puff i {
          position: absolute;
          width: 8px;
          height: 8px;
          margin: -4px;
          border-radius: 50%;
          background: #fff;
          animation: vl-puff 0.6s ease-out forwards;
        }
        @keyframes vl-puff {
          from { transform: rotate(var(--a)) translateY(0) scale(1); opacity: 1; }
          to { transform: rotate(var(--a)) translateY(-26px) scale(0.3); opacity: 0; }
        }
        .vl-held {
          position: absolute;
          left: 50%;
          bottom: calc(18px + env(safe-area-inset-bottom));
          width: 44px;
          height: 44px;
          margin-left: -22px;
          border-radius: 50%;
          pointer-events: none;
          z-index: 6;
          background: radial-gradient(circle at 35% 30%, #fff, #d6e6fa 70%, #b9cfee);
          border: 2px solid #8fb0dc;
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.35);
        }
        .vl-held.is-ready {
          animation: vl-pop 0.35s cubic-bezier(0.3, 1.6, 0.5, 1), vl-ready 1.2s ease-in-out 0.35s infinite;
        }
        @keyframes vl-pop {
          from { transform: scale(0); }
          to { transform: scale(1); }
        }
        @keyframes vl-ready {
          0%, 100% { box-shadow: 0 4px 10px rgba(0, 0, 0, 0.35), 0 0 0 0 rgba(255, 255, 255, 0.5); }
          50% { box-shadow: 0 4px 10px rgba(0, 0, 0, 0.35), 0 0 0 10px rgba(255, 255, 255, 0); }
        }
        .vl-ball {
          position: absolute;
          width: 30px;
          height: 30px;
          margin: -15px;
          border-radius: 50%;
          pointer-events: none;
          z-index: 7;
          background: radial-gradient(circle at 35% 30%, #fff, #cfe0f5);
          animation: vl-throw 0.33s ease-out forwards;
        }
        @keyframes vl-throw {
          from { transform: translate(0, 0) scale(1.3); }
          to { transform: translate(var(--tx), var(--ty)) scale(0.45); }
        }
        .vl-splat {
          position: absolute;
          width: 34px;
          height: 34px;
          margin: -17px;
          pointer-events: none;
          z-index: 4;
          border-radius: 45% 55% 50% 50%;
          background: radial-gradient(circle, #fff 45%, rgba(255, 255, 255, 0.6) 60%, transparent 72%);
          animation: vl-splat 3.5s ease-out forwards;
        }
        @keyframes vl-splat {
          0% { transform: scale(0.3); opacity: 1; }
          8% { transform: scale(1.15); }
          15% { transform: scale(1); }
          70% { opacity: 0.9; }
          100% { opacity: 0; }
        }
        .vl-elf-hit {
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .vl-sleigh {
          position: absolute;
          top: 31%;
          left: 0;
          z-index: 5;
          padding: 10px;
          width: clamp(130px, 30vw, 210px);
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          animation: vl-fly 7s linear forwards;
        }
        @keyframes vl-fly {
          from { transform: translateX(-110%); }
          to { transform: translateX(calc(100vw + 10%)); }
        }
        .vl-sleigh-bob {
          display: block;
          animation: vl-bob 1.4s ease-in-out infinite;
          filter: drop-shadow(0 0 8px rgba(255, 220, 140, 0.45));
        }
        @keyframes vl-bob {
          0%, 100% { transform: translateY(0) rotate(-3deg); }
          50% { transform: translateY(-10px) rotate(2deg); }
        }
        .vl-sleigh-svg {
          width: 100%;
          height: auto;
          display: block;
        }
        .sleigh-spark {
          animation: vl-blink 0.6s ease-in-out infinite;
        }
        .vl-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
        }
        .vl-layer {
          transition: transform 0.4s ease-out;
        }
        .vl-star {
          animation: vl-twinkle 3.5s ease-in-out infinite;
        }
        @keyframes vl-twinkle {
          0%, 100% { opacity: 0.25; }
          50% { opacity: 1; }
        }
        .vl-aurora {
          animation: vl-aurora 14s ease-in-out infinite alternate;
          transform-box: fill-box;
        }
        .vl-aurora.a2 {
          animation-duration: 19s;
          animation-delay: -6s;
        }
        @keyframes vl-aurora {
          0% { transform: translateX(-60px) scaleY(0.8); opacity: 0.5; }
          50% { opacity: 1; }
          100% { transform: translateX(60px) scaleY(1.2); opacity: 0.7; }
        }
        .vl-win {
          fill: #141a33;
          animation: vl-on 0.8s ease-out forwards, vl-flicker 5s ease-in-out 4s infinite;
        }
        @keyframes vl-on {
          to { fill: #ffcf6e; }
        }
        @keyframes vl-flicker {
          0%, 100% { opacity: 1; }
          48% { opacity: 1; }
          50% { opacity: 0.75; }
          52% { opacity: 1; }
        }
        .vl-light {
          animation: vl-blink 1.6s ease-in-out infinite;
        }
        @keyframes vl-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.25; }
        }
        .vl-topstar {
          transform-origin: 500px 530px;
          animation: vl-pulse 2.4s ease-in-out infinite;
        }
        @keyframes vl-pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.15); }
        }
        .vl-shooting {
          position: absolute;
          top: 12%;
          right: -10%;
          width: 140px;
          height: 2px;
          border-radius: 2px;
          background: linear-gradient(90deg, #fff, transparent);
          transform: rotate(-25deg);
          opacity: 0;
          animation: vl-shoot 9s ease-in 3s infinite;
        }
        @keyframes vl-shoot {
          0% { transform: translate(0, 0) rotate(-25deg); opacity: 0; }
          2% { opacity: 1; }
          9% { transform: translate(-70vw, 33vw) rotate(-25deg); opacity: 0; }
          100% { opacity: 0; }
        }
        .vl-snow {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        .vl-snow span {
          position: absolute;
          top: -10px;
          border-radius: 50%;
          background: #fff;
          animation-name: vl-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        @keyframes vl-fall {
          to { transform: translate(var(--drift), 105dvh); }
        }
        @media (prefers-reduced-motion: reduce) {
          .vl-root *:not(.vl-sleigh), .vl-root { animation: none !important; transition: none !important; }
          .vl-win { fill: #ffcf6e; }
        }
      `}</style>
    </div>
  );
}
