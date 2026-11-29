"use client";

import { useMemo, useRef, useState } from "react";
import { rng } from "@/lib/rng";
import { ReindeerArt, CardBack } from "../../components/cards/XmasCard";
import { GingerbreadHouseArt, MiniSnowGlobeArt } from "../../components/house/KitchenCloseups";

// Affiche « bande-annonce » à partager dans le groupe de la famille (page provisoire).
// Format portrait 1080 × 1350 (4:5), dessinée entièrement en SVG avec les dessins du site.

// largeur de texte disponible dans un encart (à droite de l'image) : on resserre si besoin
const TEXT_W = 156;
const fit = (t: string, size: number, ratio: number) =>
  t.length * size * ratio > TEXT_W ? { textLength: TEXT_W, lengthAdjust: "spacingAndGlyphs" as const } : {};

function Feature({ x, title, text, children }: { x: number; title: string; text: [string, string]; children: React.ReactNode }) {
  return (
    <g transform={`translate(${x} 1000)`}>
      <rect x="0" y="0" width="316" height="190" rx="22" fill="rgba(255,255,255,0.06)" stroke="rgba(230,193,106,0.45)" strokeWidth="2" />
      <g transform="translate(20 22)">{children}</g>
      {[title.split("|")[0], title.split("|")[1]].map((t, k) => (
        <text key={k} x="146" y={70 + k * 34} fontSize="27" fontWeight="800" fill="#f6e2a8" fontFamily="Georgia, serif" {...fit(t, 27, 0.56)}>
          {t}
        </text>
      ))}
      {text.map((t, k) => (
        <text key={`t${k}`} x="146" y={140 + k * 26} fontSize="20" fill="#cfd8ea" {...fit(t, 20, 0.5)}>
          {t}
        </text>
      ))}
    </g>
  );
}

// Convertit l'affiche (SVG) en image PNG 1080 × 1350 et la télécharge
async function downloadPng(svg: SVGSVGElement) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", "1080");
  clone.setAttribute("height", "1350");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, ko) => {
      img.onload = () => ok();
      img.onerror = () => ko(new Error("image"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    canvas.getContext("2d")!.drawImage(img, 0, 0, 1080, 1350);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!png) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(png);
    a.download = "noel-depoortere-2026.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Affiche() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [busy, setBusy] = useState(false);
  const stars = useMemo(() => {
    const r = rng(2026);
    return Array.from({ length: 140 }, () => ({ x: r() * 1080, y: r() * 420, s: 0.6 + r() * 1.8, o: 0.35 + r() * 0.6 }));
  }, []);
  return (
    <main className="af-root">
      <svg ref={svgRef} viewBox="0 0 1080 1350" className="af-poster" aria-label="Le Noël Depoortere 2026">
        <defs>
          <linearGradient id="af-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#04081a" />
            <stop offset="0.5" stopColor="#0d1a3a" />
            <stop offset="1" stopColor="#1a1030" />
          </linearGradient>
          <linearGradient id="af-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff3c4" />
            <stop offset="0.5" stopColor="#e6c16a" />
            <stop offset="1" stopColor="#a8792a" />
          </linearGradient>
          <linearGradient id="af-aurora" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3cd6a0" stopOpacity="0" />
            <stop offset="0.35" stopColor="#3cd6a0" stopOpacity="0.35" />
            <stop offset="0.7" stopColor="#7a5cff" stopOpacity="0.3" />
            <stop offset="1" stopColor="#7a5cff" stopOpacity="0" />
          </linearGradient>
          <clipPath id="af-hero">
            <rect x="60" y="360" width="960" height="600" rx="34" />
          </clipPath>
        </defs>

        {/* ciel, étoiles, aurore, lune */}
        <rect width="1080" height="1350" fill="url(#af-sky)" />
        {stars.map((s, k) => (
          <circle key={k} cx={s.x} cy={s.y} r={s.s} fill="#eef3ff" opacity={s.o} />
        ))}
        <path d="M-40 170 C 220 90, 420 240, 640 150 S 980 110, 1120 190 L1120 260 C 900 200, 700 290, 480 240 S 120 210, -40 290Z" fill="url(#af-aurora)" opacity="0.8" />
        <circle cx="905" cy="105" r="80" fill="#f3f6ff" opacity="0.08" />
        <circle cx="905" cy="105" r="46" fill="#f3f6ff" opacity="0.95" />

        {/* titre */}
        <text x="540" y="118" textAnchor="middle" fontSize="44" letterSpacing="14" fill="#cfd8ea" fontFamily="Georgia, serif">
          LE NOËL
        </text>
        <text x="540" y="232" textAnchor="middle" fontSize="118" fontWeight="800" fill="url(#af-gold)" fontFamily="Georgia, serif">
          Depoortere
        </text>
        <g transform="translate(540 300)">
          <path d="M-210 0 H-70 M70 0 H210" stroke="#e6c16a" strokeWidth="2" opacity="0.7" />
          <text x="0" y="14" textAnchor="middle" fontSize="44" fontWeight="700" letterSpacing="10" fill="#e6c16a" fontFamily="Georgia, serif">
            2026
          </text>
        </g>

        {/* scène principale : Rudolph en pleine charge */}
        <g clipPath="url(#af-hero)">
          <svg x="60" y="360" width="960" height="600" viewBox="0 0 222 142" preserveAspectRatio="xMidYMid slice">
            <ReindeerArt id="af-r" />
          </svg>
          <rect x="60" y="820" width="960" height="140" fill="url(#af-sky)" opacity="0.0" />
        </g>
        <rect x="60" y="360" width="960" height="600" rx="34" fill="none" stroke="url(#af-gold)" strokeWidth="4" />
        <g transform="translate(540 932)">
          <rect x="-330" y="-34" width="660" height="52" rx="26" fill="rgba(4,8,26,0.72)" stroke="rgba(230,193,106,0.6)" strokeWidth="2" />
          <text x="0" y="1" textAnchor="middle" fontSize="26" fontWeight="700" fill="#f6e2a8" letterSpacing="1" textLength="590" lengthAdjust="spacingAndGlyphs">
            Le village de Noël rouvre ses portes
          </text>
        </g>

        {/* trois encarts */}
        <Feature x={40} title="Calendrier|de l'Avent" text={["une surprise", "chaque jour"]}>
          <svg x="0" y="0" width="116" height="116" viewBox="0 0 160 140">
            <GingerbreadHouseArt />
          </svg>
        </Feature>
        <Feature x={382} title="Une maison|à explorer" text={["cuisine, salon,", "musique, feu…"]}>
          <svg x="6" y="0" width="104" height="114" viewBox="0 0 120 130">
            <MiniSnowGlobeArt />
          </svg>
        </Feature>
        <Feature x={724} title="Secrets &|mini-jeux" text={["et peut-être", "plus encore…"]}>
          <g transform="rotate(-8 50 60)">
            <CardBack x={14} y={0} w={86} id="af-cb" />
          </g>
          <text x="57" y="74" textAnchor="middle" fontSize="44" fontWeight="800" fill="#fff" opacity="0.9">
            ?
          </text>
        </Feature>

        {/* pied : date + adresse */}
        <text x="540" y="1252" textAnchor="middle" fontSize="40" fontWeight="800" fill="url(#af-gold)" fontFamily="Georgia, serif">
          Le calendrier s&apos;ouvre le 1er décembre
        </text>
        <text x="540" y="1306" textAnchor="middle" fontSize="28" fill="#cfd8ea" letterSpacing="1">
          christmas2026.xavier-depoortere.fr
        </text>
      </svg>

      <button
        className="af-dl"
        disabled={busy}
        onClick={async () => {
          if (!svgRef.current) return;
          setBusy(true);
          try {
            await downloadPng(svgRef.current);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Préparation…" : "⬇ Télécharger l'image"}
      </button>

      <style jsx global>{`
        .af-dl {
          position: fixed;
          right: 1rem;
          bottom: 1rem;
          padding: 0.7rem 1.1rem;
          border-radius: 999px;
          background: #e6c16a;
          color: #1a1030;
          font-weight: 800;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4);
        }
        .af-root {
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #04081a;
        }
        .af-poster {
          display: block;
          height: 100dvh;
          width: auto;
          max-width: 100vw;
          aspect-ratio: 1080 / 1350;
        }
      `}</style>
    </main>
  );
}
