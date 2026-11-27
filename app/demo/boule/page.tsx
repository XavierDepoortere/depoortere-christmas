"use client";

import BackLink from "../_lib/BackLink";
import SnowGlobe from "../../components/snowglobe/SnowGlobe";

export default function Boule() {
  return (
    <main className="bn-root">
      <BackLink />
      <h1 className="bn-title">Joyeux Noël</h1>
      <p className="bn-sub">Famille Depoortere · 2026</p>
      <div className="bn-stage">
        <SnowGlobe />
      </div>

      <style jsx global>{`
        .bn-root {
          min-height: 100dvh;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 4.5rem 1rem 2rem;
          color: #fff;
          background:
            radial-gradient(circle at 50% 55%, rgba(255, 200, 120, 0.18), transparent 45%),
            linear-gradient(180deg, #120a1f, #2a0f1a 60%, #3a1410);
        }
        .bn-title {
          font-size: clamp(2.4rem, 11vw, 4.5rem);
          font-weight: 800;
          line-height: 1;
          background: linear-gradient(180deg, #fff6d5, #ffc94a 60%, #e89b2c);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .bn-sub {
          margin-top: 0.4rem;
          color: rgba(255, 255, 255, 0.7);
          letter-spacing: 0.08em;
          font-size: 0.95rem;
        }
        .bn-stage {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
        }
      `}</style>
    </main>
  );
}
