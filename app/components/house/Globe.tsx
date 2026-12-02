"use client";

import { useEffect, useRef } from "react";
import { setGlobeSpin } from "@/lib/sound";
import { FLOOR, U, type Pt3, type Viewer } from "./Corridor";

// Globe terrestre ancien sur pied, posé au sol (bureau, mur de gauche). La sphère est un disque à l'écran
// (vue de loin, la perspective ne la déforme pas visiblement) : la carte, une image équirectangulaire
// (public/globe/carte.jpg, prompt dans docs/prompt-globe.md), y est enroulée point par point dans un petit
// canevas (vraie projection d'une sphère vue de face, axe incliné de 23,5°, ombrage), recopié en <image>.
// Tourner le globe = décaler la longitude : glisser le doigt dessus le fait tourner, avec de l'élan.
// Le pied (cercle d'horizon en bois, méridien en laiton, trois pieds, colonne) est dessiné en perspective.
// Tant que l'image n'existe pas, une carte provisoire est générée par le code (continents imaginaires).

const N_ROOM = 320; // côté du canevas de rendu dans la pièce (pixels)
const N_ZOOM = 600; // et en gros plan
const TILT = (23.5 * Math.PI) / 180;
const TEX_W = 1024;
const TEX_H = 512;
const START_ROT = -0.05; // au départ, l'Europe face à nous

type Tex = { w: number; h: number; data: Uint8ClampedArray };
let texPromise: Promise<Tex> | null = null;

function loadTexture(): Promise<Tex> {
  if (!texPromise)
    texPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = TEX_W;
        c.height = TEX_H;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0, TEX_W, TEX_H);
        resolve({ w: TEX_W, h: TEX_H, data: g.getImageData(0, 0, TEX_W, TEX_H).data });
      };
      img.onerror = () => resolve(placeholderTexture());
      img.src = "/globe/carte.jpg";
    });
  return texPromise;
}

// carte provisoire : terres et mers tirées d'un bruit calculé sur la sphère (donc sans couture), papier
// parchemin, mers bleu-vert passé, quadrillage tous les 15°
function placeholderTexture(): Tex {
  const w = 512;
  const h = 256;
  const data = new Uint8ClampedArray(w * h * 4);
  const waves = [
    [3.1, 1.7, -2.3, 0.4, 1],
    [-1.9, 4.2, 2.8, 2.1, 0.7],
    [5.3, -2.6, 1.4, 4.0, 0.45],
    [-4.4, -3.9, 5.1, 1.3, 0.35],
    [8.7, 6.1, -7.2, 0.9, 0.2],
  ];
  for (let j = 0; j < h; j++) {
    const lat = Math.PI / 2 - ((j + 0.5) / h) * Math.PI;
    for (let i = 0; i < w; i++) {
      const lon = ((i + 0.5) / w) * 2 * Math.PI - Math.PI;
      const x = Math.cos(lat) * Math.cos(lon);
      const y = Math.cos(lat) * Math.sin(lon);
      const z = Math.sin(lat);
      let f = 0;
      for (const [a, b, c, p, k] of waves) f += k * Math.sin(a * x + b * y + c * z + p);
      const land = f > 0.55;
      const coast = Math.abs(f - 0.55) < 0.06;
      let r: number, g: number, bl: number;
      if (land) {
        const t = Math.sin(7 * x + 3 * z) * 0.5 + 0.5;
        r = 214 - 20 * t;
        g = 196 - 6 * t;
        bl = 150 - 18 * t;
      } else {
        r = 118;
        g = 150;
        bl = 142;
      }
      if (coast) [r, g, bl] = [92, 70, 44];
      const latDeg = (lat * 180) / Math.PI;
      const lonDeg = (lon * 180) / Math.PI;
      const near = (v: number) => Math.abs(v - Math.round(v / 15) * 15) < 0.45;
      if (near(latDeg) || near(lonDeg)) [r, g, bl] = [r * 0.72, g * 0.68, bl * 0.62];
      const o = (j * w + i) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = bl;
      data[o + 3] = 255;
    }
  }
  return { w, h, data };
}

// géométrie de chaque pixel du disque, calculée une fois : longitude « vue » (avant rotation), ligne de
// la carte (latitude), ombrage (lumière du plafonnier, en haut à gauche, et bord assombri)
type Geo = { inside: Uint8Array; lon: Float32Array; lat: Float32Array; shade: Float32Array };
const geos = new Map<number, Geo>();
function sphereGeo(N: number): Geo {
  const cached = geos.get(N);
  if (cached) return cached;
  const inside = new Uint8Array(N * N);
  const lon = new Float32Array(N * N);
  const lat = new Float32Array(N * N);
  const shade = new Float32Array(N * N);
  const L = [-0.4, -0.6, 0.69];
  const cos = Math.cos(TILT);
  const sin = Math.sin(TILT);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const nx = ((i + 0.5) / N) * 2 - 1;
      const ny = ((j + 0.5) / N) * 2 - 1;
      const d2 = nx * nx + ny * ny;
      const k = j * N + i;
      if (d2 > 1) continue;
      inside[k] = 1;
      const nz = Math.sqrt(1 - d2);
      // repère du globe : axe des pôles incliné (le pôle Nord penche vers la droite)
      const x = nx * cos + ny * sin;
      const y = -nx * sin + ny * cos;
      lat[k] = Math.asin(Math.max(-1, Math.min(1, -y)));
      lon[k] = Math.atan2(x, nz);
      const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      shade[k] = (0.42 + 0.78 * diff) * (0.55 + 0.45 * nz);
    }
  const geo = { inside, lon, lat, shade };
  geos.set(N, geo);
  return geo;
}

function renderSphere(ctx: CanvasRenderingContext2D, img: ImageData, tex: Tex, rot: number, N: number) {
  const { inside, lon, lat, shade } = sphereGeo(N);
  const out = img.data;
  const TWO_PI = Math.PI * 2;
  for (let k = 0; k < N * N; k++) {
    const o = k * 4;
    if (!inside[k]) {
      out[o] = 20;
      out[o + 1] = 14;
      out[o + 2] = 8;
      out[o + 3] = 255;
      continue;
    }
    let u = (lon[k] - rot) / TWO_PI + 0.5;
    u -= Math.floor(u);
    const tx = Math.min(tex.w - 1, Math.floor(u * tex.w));
    const ty = Math.min(tex.h - 1, Math.floor((0.5 - lat[k] / Math.PI) * tex.h));
    const t = (ty * tex.w + tx) * 4;
    const s = shade[k];
    out[o] = tex.data[t] * s;
    out[o + 1] = tex.data[t + 1] * s;
    out[o + 2] = tex.data[t + 2] * s;
    out[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

// rotation du globe, partagée entre la pièce et le gros plan (on retrouve le globe comme on l'a laissé) ;
// une seule animation d'élan à la fois
let globeRot = START_ROT;
const rotListeners = new Set<() => void>();
function setGlobeRot(r: number) {
  globeRot = r;
  rotListeners.forEach((f) => f());
}
let spinRaf = 0;

// rendu du disque, hors de React : l'image du canevas est recopiée directement dans l'élément <image> (au
// plus une fois par image d'écran). Passer par l'état React (rotation puis image) faisait deux rendus par
// image d'animation et React finissait par bloquer (« Maximum update depth exceeded ») pendant l'élan.
// live = false : ne suit plus la rotation (globe de la pièce caché par le gros plan), redessiné au retour.
function useGlobeImage(N: number, live = true) {
  const el = useRef<SVGImageElement | null>(null);
  const url = useRef<string | null>(null);
  const pending = useRef(0);
  const canvas = useRef<{ c: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData } | null>(null);
  const texRef = useRef<Tex | null>(null);

  useEffect(() => {
    if (!live) return;
    let alive = true;
    const draw = () => {
      const t = texRef.current;
      if (!t) return;
      if (!canvas.current) {
        const c = document.createElement("canvas");
        c.width = N;
        c.height = N;
        const ctx = c.getContext("2d")!;
        canvas.current = { c, ctx, img: ctx.createImageData(N, N) };
      }
      const { c, ctx, img } = canvas.current;
      renderSphere(ctx, img, t, globeRot, N);
      url.current = c.toDataURL("image/jpeg", 0.88);
      el.current?.setAttribute("href", url.current);
    };
    const schedule = () => {
      if (!pending.current)
        pending.current = requestAnimationFrame(() => {
          pending.current = 0;
          draw();
        });
    };
    rotListeners.add(schedule);
    loadTexture().then((t) => {
      if (!alive) return;
      texRef.current = t;
      draw();
    });
    return () => {
      alive = false;
      rotListeners.delete(schedule);
      cancelAnimationFrame(pending.current);
      pending.current = 0;
    };
  }, [N, live]);

  // l'élément <image> peut être recréé (globe sorti puis revenu à l'écran) : on lui remet la dernière image
  const imageRef = (node: SVGImageElement | null) => {
    el.current = node;
    if (node && url.current) node.setAttribute("href", url.current);
  };
  return imageRef;
}

// glisser : la surface suit le doigt ; lâché, il continue sur son élan et ralentit. Un toucher bref sans
// glisser = onTap (ouvrir le gros plan). r = rayon du globe à l'écran, en unités du SVG.
function useSpin({ active, r, onTap }: { active: boolean; r: number; onTap?: () => void }) {
  const drag = useRef<{ x: number; x0: number; y0: number; t0: number; t: number; v: number; r: number; id: number } | null>(null);
  // un toucher bref ouvre le gros plan au CLIC qui suit, pas au doigt levé : sur téléphone, le clic
  // émis après le toucher tombait sinon sur le gros plan tout juste ouvert et le refermait aussitôt
  const tapped = useRef(false);
  useEffect(
    () => () => {
      cancelAnimationFrame(spinRaf);
      setGlobeSpin(0);
    },
    [],
  );
  const onPointerDown = (e: React.PointerEvent) => {
    if (!active) return;
    e.stopPropagation();
    cancelAnimationFrame(spinRaf);
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      // pointeur déjà relâché : on suit quand même le glissé tant qu'il reste sur le globe
    }
    setGlobeSpin(0); // rattrapé à la main : il s'arrête
    const now = performance.now();
    drag.current = { x: e.clientX, x0: e.clientX, y0: e.clientY, t0: now, t: now, v: 0, r: globeRot, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    e.stopPropagation();
    // l'écran peut être mis à l'échelle : on passe des pixels écran aux unités SVG
    const svg = (e.currentTarget as SVGGraphicsElement).ownerSVGElement;
    const k = svg ? 1 / (svg.getScreenCTM()?.a || 1) : 1;
    const now = performance.now();
    const dr = ((e.clientX - g.x) * k) / r; // un déplacement d'un rayon = un radian
    g.v = dr / Math.max(1, now - g.t);
    g.x = e.clientX;
    g.t = now;
    g.r += dr;
    setGlobeRot(g.r);
    setGlobeSpin(g.v);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    e.stopPropagation();
    drag.current = null;
    cancelAnimationFrame(spinRaf);
    const moved = Math.hypot(e.clientX - g.x0, e.clientY - g.y0);
    tapped.current = !!onTap && moved < 8 && performance.now() - g.t0 < 450;
    if (tapped.current) return setGlobeSpin(0);
    // élan : pas de nouvelle impulsion si le doigt s'est arrêté avant d'être levé
    let v = performance.now() - g.t > 120 ? 0 : Math.max(-0.03, Math.min(0.03, g.v)); // radians par ms
    let r0 = g.r;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.max(0, now - last);
      last = now;
      r0 += v * dt;
      v *= Math.pow(0.9985, dt); // frottement faible : il tourne longtemps, comme sur un pivot bien huilé
      setGlobeRot(r0);
      setGlobeSpin(v);
      if (Math.abs(v) > 0.00002) spinRaf = requestAnimationFrame(step);
      else setGlobeSpin(0);
    };
    if (Math.abs(v) > 0.00002) spinRaf = requestAnimationFrame(step);
  };
  const onClick = (e: React.MouseEvent) => {
    if (!tapped.current) return;
    tapped.current = false;
    e.stopPropagation();
    onTap?.();
  };
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClick };
}

export default function Globe({
  V,
  at,
  R,
  active,
  cam,
  paused = false,
  onOpen,
}: {
  V: Viewer;
  /** centre du globe [X, Y, d] */
  at: Pt3;
  /** rayon du globe (unités de X) */
  R: number;
  /** tourné vers lui : on peut le faire tourner */
  active: boolean;
  /** profondeur d de la caméra (en X = 0, Y = 0) */
  cam: number;
  /** caché par le gros plan : ne suit plus la rotation */
  paused?: boolean;
  /** toucher bref sur le globe : gros plan */
  onOpen?: () => void;
}) {
  const imageRef = useGlobeImage(N_ROOM, !paused);
  const C0 = V.point(at);
  const spin = useSpin({ active, r: C0 ? R * C0.s : 1, onTap: onOpen });

  const [cx, cy, cd] = at;
  const C = V.point(at);
  if (!C || C.z < 0.3) return null;
  const r = R * C.s;
  // projection locale, comme si on regardait le globe droit dans les yeux : seul le centre est placé en
  // vraie perspective ; le pied est projeté autour de lui sans l'étirement du grand-angle (sinon, vu de
  // biais près du bord de l'écran, le cercle d'horizon s'étire alors que la sphère reste ronde).
  // Repère (en unités de X) : f = de la caméra vers le globe, rt = droite de l'écran, dn = bas.
  const A = [cx, cy, cd * U];
  const fl = Math.hypot(A[0], A[1], A[2] - cam * U);
  const f = [A[0] / fl, A[1] / fl, (A[2] - cam * U) / fl];
  const hl = Math.hypot(f[2], f[0]);
  const rt = [f[2] / hl, 0, -f[0] / hl];
  const dn = [f[1] * rt[2] - f[2] * rt[1], f[2] * rt[0] - f[0] * rt[2], f[0] * rt[1] - f[1] * rt[0]];
  const P = (p: Pt3) => {
    const q = [p[0] - A[0], p[1] - A[1], p[2] * U - A[2]];
    const dot = (v: number[]) => q[0] * v[0] + q[1] * v[1] + q[2] * v[2];
    return { x: C.x + C.s * dot(rt), y: C.y + C.s * dot(dn), s: C.s, depth: dot(f) };
  };
  const poly = (pts: Pt3[]) =>
    pts
      .map(P)
      .map((q) => `${q.x},${q.y}`)
      .join(" ");
  // pied en acajou verni : cercle d'horizon à hauteur de l'équateur (dessus en papier gradué entre deux
  // filets de bois, tranche éclairée selon son orientation), trois pieds galbés (deux contre le mur, un vers
  // nous), colonne tournée et entretoises ; méridien en laiton gradué, pivots aux pôles
  const ring = (rr: number, a: number, dy = 0): Pt3 => [cx + rr * Math.cos(a), cy + dy, cd + (rr * Math.sin(a)) / U];
  const R1 = R * 1.12; // bord intérieur
  const R2 = R * 1.38; // bord extérieur
  const LIP = R * 0.045; // filets de bois autour du papier
  const EDGE = 11; // épaisseur de la tranche
  const SEG = 72;
  // lumière : plafonnier, un peu à gauche et vers nous (angle 0 = vers la caméra, côté +X)
  const lit = (a: number) => 0.35 + 0.65 * Math.max(0, Math.cos(a + 0.5));
  const quads = Array.from({ length: SEG }, (_, k) => {
    const a0 = (k / SEG) * Math.PI * 2;
    const a1 = ((k + 1) / SEG) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const band = (r0: number, r1: number) => poly([ring(r0, a0), ring(r1, a0), ring(r1, a1), ring(r0, a1)]);
    const tl = k % 6 === 0 ? R * 0.13 : R * 0.06;
    return {
      k,
      front: P(ring((R1 + R2) / 2, am)).depth < 0,
      l: lit(am),
      // tranche extérieure (visible seulement à l'avant) ; tranche intérieure (visible seulement au fond,
      // à travers l'anneau) : dessiner les deux partout faisait une bosse sur les côtés
      edge: poly([ring(R2, a0), ring(R2, a1), ring(R2, a1, EDGE), ring(R2, a0, EDGE)]),
      inEdge: poly([ring(R1, a0), ring(R1, a1), ring(R1, a1, EDGE), ring(R1, a0, EDGE)]),
      inner: band(R1, R1 + LIP),
      paper: band(R1 + LIP, R2 - LIP),
      outer: band(R2 - LIP, R2),
      // graduations : un trait tous les 10°, plus long tous les 30°
      tick: poly([
        ring(R2 - LIP, a0 - 0.004),
        ring(R2 - LIP, a0 + 0.004),
        ring(R2 - LIP - tl, a0 + 0.004),
        ring(R2 - LIP - tl, a0 - 0.004),
      ]),
    };
  });
  const ringPart = (front: boolean) =>
    quads
      .filter((q) => q.front === front)
      .map((q) => (
        <g key={q.k}>
          {front ? (
            <polygon points={q.edge} fill={mix("#2e0d05", "#7a2c16", q.l)} />
          ) : (
            <polygon points={q.inEdge} fill={mix("#1e0803", "#4a1a0c", 1 - q.l)} />
          )}
          <polygon points={q.inner} fill={mix("#3a1208", "#8a3a1e", q.l)} />
          <polygon points={q.paper} fill={mix("#a89468", "#efe2bf", q.l)} />
          {q.k % 2 === 0 && <polygon points={q.tick} fill="#5a3a1a" opacity="0.8" />}
          <polygon points={q.outer} fill={mix("#3a1208", "#94421f", q.l)} />
        </g>
      ));
  // pièce de bois tournée / galbée, modelée sans contour : corps, côté ombre (à droite), reflet de vernis
  // (à gauche, côté lumière)
  const woodStroke = (key: string, d: string, w: number) => (
    <g key={key} fill="none" strokeLinecap="round">
      <path d={d} stroke="#5a1e0e" strokeWidth={w} />
      <path d={d} stroke="#3a1007" strokeWidth={w * 0.4} opacity="0.75" transform={`translate(${w * 0.28} 0)`} />
      <path d={d} stroke="#7e3218" strokeWidth={w * 0.4} opacity="0.8" transform={`translate(${-w * 0.16} 0)`} />
      <path d={d} stroke="#c07048" strokeWidth={w * 0.13} opacity="0.5" transform={`translate(${-w * 0.24} 0)`} />
    </g>
  );
  const LEG_ANGLES = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]; // 0 = vers nous ; les deux autres contre le mur
  const legs = LEG_ANGLES.map((a) => {
    const top = P(ring(R * 1.25, a, EDGE));
    const knee = P(ring(R * 1.62, a, (FLOOR - cy) * 0.4));
    const foot = P(ring(R * 1.5, a, FLOOR - cy));
    return {
      front: top.depth < 0,
      el: woodStroke(`leg${a}`, `M${top.x} ${top.y} Q${knee.x} ${knee.y} ${foot.x} ${foot.y}`, Math.max(2, 14 * knee.s)),
    };
  });
  const STRETCH_Y = FLOOR - 150;
  const colTop = P([cx, cy + R * 0.92, cd]);
  const colBot = P([cx, STRETCH_Y, cd]);
  const stretchers = LEG_ANGLES.map((a) => {
    const p = P(ring(R * 1.56, a, STRETCH_Y - cy));
    return { front: p.depth < 0, el: woodStroke(`st${a}`, `M${colBot.x} ${colBot.y} L${p.x} ${p.y}`, Math.max(1.5, 8 * p.s)) };
  });
  // bagues de la colonne tournée (renflements)
  const beads = [0.15, 0.5, 0.85].map((t) => ({ x: colTop.x + (colBot.x - colTop.x) * t, y: colTop.y + (colBot.y - colTop.y) * t }));
  const colW = Math.max(2, 17 * colBot.s);
  // méridien en laiton : anneau plein en dégradé, filet clair, graduations tous les 10°, pivots aux pôles
  const tiltDeg = (TILT * 180) / Math.PI;
  const MR0 = r * 1.035;
  const MR1 = r * 1.105;
  const annulus = (r0: number, r1: number) =>
    `M${C.x - r1} ${C.y} a${r1} ${r1} 0 1 0 ${r1 * 2} 0 a${r1} ${r1} 0 1 0 ${-r1 * 2} 0 Z M${C.x - r0} ${C.y} a${r0} ${r0} 0 1 1 ${r0 * 2} 0 a${r0} ${r0} 0 1 1 ${-r0 * 2} 0 Z`;
  const pole = (k: number) => ({ x: C.x + k * Math.sin(TILT) * (MR0 + MR1) * 0.5, y: C.y - k * Math.cos(TILT) * (MR0 + MR1) * 0.5 });
  const capR = Math.max(1.2, r * 0.075);

  return (
    <g>
      <defs>
        <clipPath id="gl-disc">
          <circle cx={C.x} cy={C.y} r={r} />
        </clipPath>
        <radialGradient id="gl-spec" cx="0.34" cy="0.28" r="0.42">
          <stop offset="0" stopColor="#fff8e0" stopOpacity="0.38" />
          <stop offset="1" stopColor="#fff8e0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gl-varnish" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.7" stopColor="#3a2000" stopOpacity="0" />
          <stop offset="1" stopColor="#2a1400" stopOpacity="0.45" />
        </radialGradient>
        <linearGradient id="gl-brass" gradientUnits="userSpaceOnUse" x1={C.x - r} y1={C.y - r} x2={C.x + r} y2={C.y + r}>
          <stop offset="0" stopColor="#f6dc8a" />
          <stop offset="0.35" stopColor="#d4a43e" />
          <stop offset="0.7" stopColor="#9a6a1c" />
          <stop offset="1" stopColor="#6a4410" />
        </linearGradient>
        <radialGradient id="gl-cap" cx="0.35" cy="0.35" r="0.65">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="0.5" stopColor="#d4a43e" />
          <stop offset="1" stopColor="#6a4410" />
        </radialGradient>
      </defs>
      {/* ombre au sol */}
      <polygon points={poly(Array.from({ length: 24 }, (_, k) => ring(R * 1.75, (k / 24) * Math.PI * 2, FLOOR - cy)))} fill="#000" opacity="0.3" />
      {legs.filter((l) => !l.front).map((l) => l.el)}
      {stretchers.filter((l) => !l.front).map((l) => l.el)}
      {woodStroke("col", `M${colTop.x} ${colTop.y} L${colBot.x} ${colBot.y}`, colW)}
      {beads.map((b, i) => (
        <g key={i}>
          <ellipse cx={b.x} cy={b.y} rx={colW * 0.8} ry={colW * 0.3} fill="#4a1709" />
          <ellipse cx={b.x - colW * 0.12} cy={b.y - colW * 0.06} rx={colW * 0.58} ry={colW * 0.19} fill="#8a3a1e" />
        </g>
      ))}
      {stretchers.filter((l) => l.front).map((l) => l.el)}
      {ringPart(false)}
      {/* le globe, qu'on fait tourner du doigt */}
      <g
        {...spin}
        style={{ cursor: active ? "grab" : undefined, touchAction: "none" }}
      >
        <circle cx={C.x} cy={C.y} r={r} fill="#6f7d70" />
        <image ref={imageRef} x={C.x - r} y={C.y - r} width={2 * r} height={2 * r} clipPath="url(#gl-disc)" preserveAspectRatio="none" />
        <circle cx={C.x} cy={C.y} r={r} fill="url(#gl-varnish)" />
        <circle cx={C.x} cy={C.y} r={r} fill="url(#gl-spec)" />
        {/* méridien : anneau plein (pas de trait sur un polygone, voir piège Chrome) */}
        <g transform={`rotate(${tiltDeg} ${C.x} ${C.y})`}>
          <path d={annulus(MR0 - r * 0.006, MR1 + r * 0.006)} fill="#3a2406" fillRule="evenodd" opacity="0.6" />
          <path d={annulus(MR0, MR1)} fill="url(#gl-brass)" fillRule="evenodd" />
          <circle cx={C.x} cy={C.y} r={MR1 - r * 0.012} fill="none" stroke="#fff3c4" strokeWidth={Math.max(0.4, r * 0.01)} opacity="0.55" />
          {Array.from({ length: 36 }, (_, k) => {
            const t = (k / 36) * Math.PI * 2;
            const r0 = MR0 + (k % 3 === 0 ? 0 : (MR1 - MR0) * 0.45);
            return (
              <line
                key={k}
                x1={C.x + r0 * Math.cos(t)}
                y1={C.y + r0 * Math.sin(t)}
                x2={C.x + MR1 * 0.985 * Math.cos(t)}
                y2={C.y + MR1 * 0.985 * Math.sin(t)}
                stroke="#5a3a0c"
                strokeWidth={Math.max(0.3, r * 0.007)}
                opacity="0.7"
              />
            );
          })}
        </g>
        {[pole(1), pole(-1)].map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={capR * 1.25} fill="#4a2e08" opacity="0.6" />
            <circle cx={p.x} cy={p.y} r={capR} fill="url(#gl-cap)" />
          </g>
        ))}
      </g>
      {ringPart(true)}
      {legs.filter((l) => l.front).map((l) => l.el)}
    </g>
  );
}

// mélange de deux couleurs #rrggbb (t = 0 → a, 1 → b)
function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(",")})`;
}

// Gros plan du globe (toucher bref sur le globe de la pièce) : même carte en plus grande définition, même
// rotation (partagée), qu'on fait tourner du doigt. Le cercle d'horizon est vu un peu de dessus.
export function GlobeZoomArt() {
  const W = 400;
  const cx = 200;
  const cy = 196;
  const r = 128;
  const imageRef = useGlobeImage(N_ZOOM);
  const spin = useSpin({ active: true, r });
  const tiltDeg = (TILT * 180) / Math.PI;
  const MR0 = r * 1.035;
  const MR1 = r * 1.105;
  const annulus = (r0: number, r1: number) =>
    `M${cx - r1} ${cy} a${r1} ${r1} 0 1 0 ${r1 * 2} 0 a${r1} ${r1} 0 1 0 ${-r1 * 2} 0 Z M${cx - r0} ${cy} a${r0} ${r0} 0 1 1 ${r0 * 2} 0 a${r0} ${r0} 0 1 1 ${-r0 * 2} 0 Z`;
  const pole = (k: number) => ({ x: cx + k * Math.sin(TILT) * (MR0 + MR1) * 0.5, y: cy - k * Math.cos(TILT) * (MR0 + MR1) * 0.5 });
  // cercle d'horizon : ellipse aplatie (vu de dessus), en deux moitiés autour de la sphère
  const R1 = r * 1.1;
  const R2 = r * 1.36;
  const SQ = 0.2;
  const LIP = r * 0.04;
  const EDGE = 9;
  const at = (rr: number, a: number, dy = 0) => `${cx + rr * Math.cos(a)},${cy + rr * SQ * Math.sin(a) + dy}`;
  const SEG = 72;
  const lit = (a: number) => 0.35 + 0.65 * Math.max(0, Math.cos(a - 2.1));
  const half = (front: boolean) =>
    Array.from({ length: SEG / 2 }, (_, i) => {
      const k = front ? i : i + SEG / 2;
      const a0 = (k / SEG) * Math.PI * 2;
      const a1 = ((k + 1) / SEG) * Math.PI * 2;
      const l = lit((a0 + a1) / 2);
      const band = (r0: number, r1: number) => `${at(r0, a0)} ${at(r1, a0)} ${at(r1, a1)} ${at(r0, a1)}`;
      const tl = k % 6 === 0 ? r * 0.12 : r * 0.055;
      return (
        <g key={k}>
          {front ? (
            <polygon points={`${at(R2, a0)} ${at(R2, a1)} ${at(R2, a1, EDGE)} ${at(R2, a0, EDGE)}`} fill={mix("#2e0d05", "#7a2c16", l)} />
          ) : (
            <polygon points={`${at(R1, a0)} ${at(R1, a1)} ${at(R1, a1, EDGE)} ${at(R1, a0, EDGE)}`} fill={mix("#1e0803", "#4a1a0c", 1 - l)} />
          )}
          <polygon points={band(R1, R1 + LIP)} fill={mix("#3a1208", "#8a3a1e", l)} />
          <polygon points={band(R1 + LIP, R2 - LIP)} fill={mix("#a89468", "#efe2bf", l)} />
          {k % 2 === 0 && (
            <polygon
              points={`${at(R2 - LIP, a0 - 0.003)} ${at(R2 - LIP, a0 + 0.003)} ${at(R2 - LIP - tl, a0 + 0.003)} ${at(R2 - LIP - tl, a0 - 0.003)}`}
              fill="#5a3a1a"
              opacity="0.8"
            />
          )}
          <polygon points={band(R2 - LIP, R2)} fill={mix("#3a1208", "#94421f", l)} />
        </g>
      );
    });
  return (
    <svg viewBox={`0 0 ${W} ${W}`} style={{ touchAction: "none" }} onClick={(e) => e.stopPropagation()}>
      <defs>
        <radialGradient id="glz-bg" cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#24392c" />
          <stop offset="1" stopColor="#0c140f" />
        </radialGradient>
        <clipPath id="glz-disc">
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
        <radialGradient id="glz-spec" cx="0.34" cy="0.28" r="0.42">
          <stop offset="0" stopColor="#fff8e0" stopOpacity="0.38" />
          <stop offset="1" stopColor="#fff8e0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="glz-varnish" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.7" stopColor="#3a2000" stopOpacity="0" />
          <stop offset="1" stopColor="#2a1400" stopOpacity="0.45" />
        </radialGradient>
        <linearGradient id="glz-brass" gradientUnits="userSpaceOnUse" x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r}>
          <stop offset="0" stopColor="#f6dc8a" />
          <stop offset="0.35" stopColor="#d4a43e" />
          <stop offset="0.7" stopColor="#9a6a1c" />
          <stop offset="1" stopColor="#6a4410" />
        </linearGradient>
        <radialGradient id="glz-cap" cx="0.35" cy="0.35" r="0.65">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="0.5" stopColor="#d4a43e" />
          <stop offset="1" stopColor="#6a4410" />
        </radialGradient>
      </defs>
      <rect width={W} height={W} fill="url(#glz-bg)" />
      {half(false)}
      <g {...spin} style={{ cursor: "grab" }}>
        <circle cx={cx} cy={cy} r={r} fill="#6f7d70" />
        <image ref={imageRef} x={cx - r} y={cy - r} width={2 * r} height={2 * r} clipPath="url(#glz-disc)" preserveAspectRatio="none" />
        <circle cx={cx} cy={cy} r={r} fill="url(#glz-varnish)" />
        <circle cx={cx} cy={cy} r={r} fill="url(#glz-spec)" />
        <g transform={`rotate(${tiltDeg} ${cx} ${cy})`}>
          <path d={annulus(MR0 - 0.8, MR1 + 0.8)} fill="#3a2406" fillRule="evenodd" opacity="0.6" />
          <path d={annulus(MR0, MR1)} fill="url(#glz-brass)" fillRule="evenodd" />
          <circle cx={cx} cy={cy} r={MR1 - 1.5} fill="none" stroke="#fff3c4" strokeWidth="1.2" opacity="0.55" />
          {Array.from({ length: 72 }, (_, k) => {
            const t = (k / 72) * Math.PI * 2;
            const r0 = MR0 + (k % 6 === 0 ? 0 : k % 2 === 0 ? (MR1 - MR0) * 0.35 : (MR1 - MR0) * 0.6);
            return (
              <line
                key={k}
                x1={cx + r0 * Math.cos(t)}
                y1={cy + r0 * Math.sin(t)}
                x2={cx + MR1 * 0.99 * Math.cos(t)}
                y2={cy + MR1 * 0.99 * Math.sin(t)}
                stroke="#5a3a0c"
                strokeWidth="0.8"
                opacity="0.75"
              />
            );
          })}
        </g>
        {[pole(1), pole(-1)].map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={r * 0.09} fill="#4a2e08" opacity="0.6" />
            <circle cx={p.x} cy={p.y} r={r * 0.075} fill="url(#glz-cap)" />
          </g>
        ))}
      </g>
      {half(true)}
    </svg>
  );
}
