"use client";

import { useState } from "react";
import BackLink from "../_lib/BackLink";
import XmasCard, { CARD_DEFS, type Rarity } from "../../components/cards/XmasCard";

// Page provisoire : les finitions de la carte à collectionner (pas encore dans le jeu)
const CARDS: { rarity: Rarity; label: string; hint: string }[] = [
  { rarity: "normale", label: "Commune", hint: "reflet de lumière" },
  { rarity: "faisceaux", label: "Rare", hint: "faisceaux holographiques sur l'illustration" },
  { rarity: "radiant", label: "Super rare", hint: "losanges radiants sur toute la carte" },
];

export default function CartePage() {
  const [card, setCard] = useState("rudolph");
  return (
    <main className="cp-root">
      <BackLink />
      <h1 className="cp-title">Carte à collectionner</h1>
      <p className="cp-sub">Glisse le doigt (ou la souris) sur une carte pour l&apos;incliner dans la lumière.</p>
      <p className="cp-sub">
        {Object.entries(CARD_DEFS).map(([id, d]) => (
          <button key={id} onClick={() => setCard(id)} style={{ margin: "0 0.3rem", padding: "0.3rem 0.8rem", borderRadius: 999, background: id === card ? "#e6c16a" : "rgba(255,255,255,0.15)", color: id === card ? "#000" : "#fff" }}>
            {d.num} · {d.name}
          </button>
        ))}
      </p>
      <div className="cp-grid">
        {CARDS.map((c) => (
          <figure key={c.rarity} className="cp-item">
            <XmasCard rarity={c.rarity} card={card} />
            <figcaption>
              <strong>{c.label}</strong>
              <span>{c.hint}</span>
            </figcaption>
          </figure>
        ))}
      </div>

      <style jsx global>{`
        .cp-root {
          min-height: 100dvh;
          padding: 4.5rem 1rem 3rem;
          color: #fff;
          background:
            radial-gradient(circle at 50% 30%, rgba(80, 110, 200, 0.25), transparent 55%),
            linear-gradient(180deg, #0b1430, #1a0f24);
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .cp-title {
          font-size: clamp(1.6rem, 6vw, 2.4rem);
          font-weight: 800;
          color: #ffd166;
        }
        .cp-sub {
          margin-top: 0.3rem;
          text-align: center;
          font-size: 0.9rem;
          color: rgba(255, 255, 255, 0.65);
        }
        .cp-grid {
          margin-top: 2rem;
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 2.5rem;
        }
        .cp-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.8rem;
        }
        .cp-item figcaption {
          display: flex;
          flex-direction: column;
          align-items: center;
          font-size: 0.85rem;
        }
        .cp-item figcaption span {
          color: rgba(255, 255, 255, 0.55);
          font-size: 0.78rem;
        }
      `}</style>
    </main>
  );
}
