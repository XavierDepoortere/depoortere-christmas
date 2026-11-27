"use client";

import { useEffect, useState } from "react";

// Tirage au sort mis en scène : on écrit une lettre au Père Noël (son prénom), on la poste
// dans la boîte aux lettres du village, une enveloppe cachetée revient ; on brise le cachet
// pour découvrir à qui l'on offre un cadeau. Le tirage lui-même reste fait côté serveur
// (POST /api/christmas-draws) pour la personne CONNECTÉE : un invité doit d'abord se connecter.

// box : la boîte en gros plan ; lever son drapeau sort la lettre à écrire (write)
type Step = "box" | "write" | "posting" | "envelope" | "open";

// prénom écrit par un invité sur la plaque de la boîte (décoratif, gardé sur l'appareil)
const PLATE_KEY = "plaque-boite";

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function SantaLetter({
  me,
  total,
  onLogin,
  onClose,
}: {
  me: { name: string } | null;
  total: number;
  onLogin: () => void;
  onClose: () => void;
}) {
  // « loading » le temps de savoir si la lettre a déjà reçu sa réponse (pas de lettre qui clignote)
  const [step, setStep] = useState<Step | "loading">("loading");
  const [error, setError] = useState("");
  const [already, setAlready] = useState(false);
  const [sending, setSending] = useState(false);
  const [drawn, setDrawn] = useState("");
  const [count, setCount] = useState<number | null>(null);

  // Déjà tiré ? on arrive directement sur l'enveloppe de réponse (relu aussi après une
  // connexion faite depuis la lettre).
  const meName = me?.name ?? null;

  const [plate, setPlate] = useState("");
  useEffect(() => {
    setPlate(localStorage.getItem(PLATE_KEY) || "");
  }, []);
  const writePlate = (v: string) => {
    setPlate(v);
    if (v.trim()) localStorage.setItem(PLATE_KEY, v);
    else localStorage.removeItem(PLATE_KEY);
  };
  useEffect(() => {
    let alive = true;
    fetch("/api/christmas-draws")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return;
        if (d) setCount(d.drawsCount);
        // déjà tiré : la réponse revient quand on reposte la lettre (le serveur la renvoie)
        if (d?.myDrawnName) {
          setDrawn(cap(d.myDrawnName));
          setAlready(true);
        }
        setStep((s) => (s === "loading" ? "box" : s));
      })
      .catch(() => alive && setStep((s) => (s === "loading" ? "box" : s)));
    return () => {
      alive = false;
    };
  }, [meName]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const post = async () => {
    if (!me) return onLogin();
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/christmas-draws", { method: "POST" });
      const data = await res.json();
      if (typeof data.drawsCount === "number") setCount(data.drawsCount);
      if (res.status === 401) {
        setError("Ta connexion a expiré : reconnecte-toi pour poster ta lettre.");
        return;
      }
      if (!res.ok || !data.drawnName) {
        setError(data.error || "La lettre s'est perdue en route, réessaie !");
        return;
      }
      setAlready(!!data.alreadyDrawn);
      setDrawn(cap(data.drawnName));
      setStep("posting");
      await wait(1100);
      setStep("envelope");
    } catch {
      setError("La lettre s'est perdue en route, réessaie !");
    } finally {
      setSending(false);
    }
  };

  // le petit drapeau de la boîte : il se lève et la lettre au Père Noël apparaît
  // (un invité doit d'abord se connecter)
  const [flagUp, setFlagUp] = useState(false);
  const flag = () => {
    if (!me) return onLogin();
    if (flagUp || step !== "box") return;
    setFlagUp(true);
    // lettre déjà partie : le drapeau sort directement la réponse du Père Noël
    wait(500).then(() => setStep(already && drawn ? "envelope" : "write"));
  };

  return (
    <div className="sl-root" onClick={onClose}>
      <div className="sl-stage" onClick={(e) => e.stopPropagation()}>
        {/* la boîte aux lettres en gros plan (invité comme connecté) : on lève le petit drapeau
            pour écrire la lettre au Père Noël ; un invité est d'abord invité à se connecter */}
        {(!me || step === "box" || step === "loading") && (
          <div className="sl-box">
            <div className="sl-box-art">
              <svg viewBox="-10 0 240 270">
                <defs>
                  <linearGradient id="sl-red" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#e0353e" />
                    <stop offset="0.3" stopColor="#c0161f" />
                    <stop offset="1" stopColor="#7a0b12" />
                  </linearGradient>
                  <linearGradient id="sl-brass" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#f8e3a4" />
                    <stop offset="0.5" stopColor="#d4a446" />
                    <stop offset="1" stopColor="#8a6520" />
                  </linearGradient>
                  <linearGradient id="sl-wood" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#7a5230" />
                    <stop offset="1" stopColor="#4a2e18" />
                  </linearGradient>
                </defs>
                {/* neige au sol et poteau */}
                <ellipse cx="100" cy="258" rx="80" ry="10" fill="#dfe9ff" />
                <rect x="90" y="168" width="20" height="90" fill="url(#sl-wood)" />
                <path d="M94 180 v70 M104 175 v60" stroke="#3a2312" strokeWidth="0.8" opacity="0.5" />
                <path d="M70 258 q30 -16 60 0z" fill="#f4f8ff" />
                {/* caisse à toit bombé */}
                <path d="M30 172 V92 A70 52 0 0 1 170 92 V172Z" fill="url(#sl-red)" />
                <path d="M38 164 V94 A62 45 0 0 1 162 94 V164Z" fill="none" stroke="#8e0f17" strokeWidth="2" />
                <rect x="26" y="168" width="148" height="9" rx="2" fill="#8e0f17" />
                {/* fente à lettres et son cadre doré */}
                <rect x="62" y="86" width="76" height="16" rx="4" fill="url(#sl-brass)" />
                <rect x="68" y="91" width="64" height="6" rx="2" fill="#2a0a0c" />
                {/* plaque (le prénom est un champ posé par-dessus) */}
                <rect x="46" y="118" width="108" height="34" rx="5" fill="url(#sl-brass)" stroke="#7d5a1c" strokeWidth="1.5" />
                <rect x="50" y="122" width="100" height="26" rx="3" fill="none" stroke="#fff2c4" strokeWidth="0.8" opacity="0.7" />
                {[52, 148].map((x) => (
                  <g key={x}>
                    <circle cx={x} cy="135" r="2.2" fill="#8a6520" />
                    <path d={`M${x - 1.4} 135 h2.8`} stroke="#f8e3a4" strokeWidth="0.6" />
                  </g>
                ))}
                {/* chapeau de neige + houx */}
                <path d="M26 92 A74 56 0 0 1 174 92 q-6 8 -12 2 q-8 9 -16 1 q-9 8 -18 0 q-9 9 -19 1 q-9 8 -18 0 q-9 8 -17 0 q-7 9 -16 1 q-8 6 -14 -5z" fill="#f4f8ff" />
                <path d="M60 50 q10 -4 18 4 q-10 4 -18 -4z M78 54 q4 -10 14 -10 q-2 10 -14 10z" fill="#1f6b45" />
                <circle cx="78" cy="54" r="3.2" fill="#d01c2a" />
                <circle cx="82" cy="51" r="2.6" fill="#d01c2a" />
                {/* drapeau : baissé au repos, on le lève pour écrire la lettre */}
                <g transform="translate(172.5 128)">
                  <g
                    className={`sl-flag ${flagUp ? "is-up" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={me ? "Lever le drapeau pour écrire au Père Noël" : "Se connecter pour écrire au Père Noël"}
                    onClick={flag}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        flag();
                      }
                    }}
                  >
                    <rect x="-2.5" y="-56" width="5" height="58" rx="1" fill="#c99532" />
                    <path d="M2.5 -56 h22 l-6 9 l6 9 h-22z" fill="#ffd166" stroke="#c99532" strokeWidth="1" />
                    {/* zone de toucher plus large que le drapeau */}
                    <rect x="-10" y="-62" width="42" height="70" fill="transparent" />
                  </g>
                  <circle r="3" fill="#8a6520" />
                  <circle r="1.2" fill="#f8e3a4" />
                </g>
              </svg>
              <input
                className="sl-plate"
                value={me ? cap(me.name) : plate}
                readOnly={!!me}
                maxLength={14}
                placeholder="ton prénom"
                aria-label={me ? "Ton prénom sur la plaque" : "Écris ton prénom sur la plaque"}
                spellCheck={false}
                onChange={(e) => !me && writePlate(e.target.value)}
              />
            </div>
            {me ? (
              <p className="sl-box-text">
                {already ? "Tu as du courrier !" : "Lève le petit drapeau pour envoyer ta lettre au Père Noël !"}
              </p>
            ) : (
              <>
                <p className="sl-box-text">Écris ton prénom sur la plaque de la boîte aux lettres du Père Noël !</p>
                <button type="button" className="sl-box-login" onClick={onLogin}>
                  Tu participes au tirage ? Connecte-toi, puis lève le petit drapeau
                </button>
              </>
            )}
          </div>
        )}

        {/* la lettre au Père Noël, sortie par le drapeau : on la poste pour le tirage */}
        {me && (step === "write" || step === "posting") && (
          <form
            className={`sl-letter ${step === "posting" ? "is-posting" : ""}`}
            onSubmit={(e) => {
              e.preventDefault();
              post();
            }}
          >
            <span className="sl-stamp" aria-hidden>
              ★
            </span>
            <p className="sl-hello">Cher Père Noël,</p>
            <p>
              je m&apos;appelle <span className="sl-name">{cap(me.name)}</span>
            </p>
            <p>et j&apos;ai été très sage cette année.</p>
            <p>Peux-tu me dire à qui je dois offrir un cadeau ?</p>
            <p className="sl-sign">Merci, et joyeux Noël !</p>
            {error && (
              <p className="sl-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="sl-post" disabled={sending || step !== "write"}>
              {sending ? "En route…" : "✉ Poster ma lettre"}
            </button>
            {count !== null && total > 0 && (
              <p className="sl-count">
                {count} lettre{count > 1 ? "s" : ""} déjà postée{count > 1 ? "s" : ""} sur {total}
              </p>
            )}
          </form>
        )}

        {me && (step === "envelope" || step === "open") && (
          <div className={`sl-envelope ${step === "open" ? "is-open" : ""}`}>
            <div className="sl-env-back" />
            <div className="sl-card">
              <p>{already ? "Rappel : tu offres un cadeau à" : "Tu offres un cadeau à"}</p>
              <strong>{drawn}</strong>
              <p className="sl-secret">Chut… c&apos;est un secret !</p>
              <button type="button" className="sl-post" onClick={onClose}>
                Refermer
              </button>
            </div>
            <div className="sl-env-front" />
            <div className="sl-env-flap" />
            {step === "envelope" && (
              <button type="button" className="sl-seal" onClick={() => setStep("open")} aria-label="Briser le cachet">
                PN
              </button>
            )}
          </div>
        )}
        {me && step === "envelope" && <p className="sl-hint">Une réponse du Père Noël ! Touche le cachet pour l&apos;ouvrir.</p>}
      </div>

      <button className="sl-close" aria-label="Fermer" onClick={onClose}>
        ✕
      </button>

      <style jsx>{`
        .sl-root {
          position: absolute;
          inset: 0;
          z-index: 89;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: calc(var(--header-height) + 1rem) 1rem 1.5rem;
          background: radial-gradient(circle at 50% 40%, rgba(20, 30, 70, 0.7), rgba(5, 8, 25, 0.92));
          backdrop-filter: blur(3px);
          animation: sl-fade 0.3s ease-out;
          font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive;
        }
        .sl-stage {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1rem;
        }
        .sl-letter {
          --line: 1.9rem;
          position: relative;
          width: min(90vw, 400px);
          padding: 1.4rem 1.4rem 1rem 2.4rem;
          color: #24345f;
          line-height: var(--line);
          background-color: #fffdf3;
          background-image:
            linear-gradient(90deg, transparent 1.7rem, rgba(208, 28, 42, 0.45) 1.7rem, rgba(208, 28, 42, 0.45) calc(1.7rem + 2px), transparent 0),
            repeating-linear-gradient(180deg, transparent 0 calc(var(--line) - 1px), rgba(60, 110, 170, 0.25) calc(var(--line) - 1px) var(--line));
          background-position: 0 1.4rem;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.55);
          transform: rotate(-1deg);
          animation: sl-in 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.05);
        }
        .sl-letter.is-posting {
          animation: sl-post 1.1s ease-in forwards;
        }
        .sl-letter p {
          margin: 0;
        }
        .sl-hello {
          font-size: 1.3rem;
          color: #c0161f;
        }
        .sl-sign {
          text-align: right;
          padding-right: 0.5rem;
        }
        .sl-stamp {
          position: absolute;
          top: 0.8rem;
          right: 0.9rem;
          width: 2.6rem;
          height: 3rem;
          display: grid;
          place-items: center;
          color: #ffd166;
          font-size: 1.4rem;
          background: #1f6b45;
          outline: 3px dotted #fffdf3;
          outline-offset: -3px;
          transform: rotate(6deg);
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
        }
        .sl-name {
          padding: 0 0.3rem;
          border-bottom: 2px dashed #c0161f;
          font-weight: 700;
          color: #c0161f;
        }
        .sl-error {
          color: #c0161f;
          font-size: 0.9rem;
          line-height: 1.3rem;
          padding: 0.3rem 0;
        }
        .sl-post {
          display: block;
          margin: 0.6rem auto 0;
          padding: 0.45rem 1.2rem;
          border-radius: 999px;
          border: 0;
          background: linear-gradient(180deg, #e0333c, #a8111a);
          color: #fff;
          font: inherit;
          font-weight: 700;
          box-shadow: 0 4px 10px rgba(160, 17, 26, 0.45);
          cursor: pointer;
          transition: transform 0.15s;
        }
        .sl-post:hover:not(:disabled) {
          transform: scale(1.05);
        }
        .sl-post:disabled {
          opacity: 0.7;
          cursor: wait;
        }
        .sl-count {
          text-align: center;
          font-size: 0.8rem;
          color: #7a7590;
          line-height: 1.6rem;
        }

        /* enveloppe : dos, carte qui sort, devant, rabat qui s'ouvre */
        .sl-envelope {
          position: relative;
          width: min(86vw, 360px);
          aspect-ratio: 3 / 2;
          margin-top: 6rem;
          animation: sl-arrive 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.1);
          perspective: 800px;
        }
        .sl-env-back,
        .sl-env-front {
          position: absolute;
          inset: 0;
          border-radius: 6px;
        }
        .sl-env-back {
          background: #b8111b;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.55);
        }
        .sl-env-front {
          z-index: 2;
          background:
            linear-gradient(to top right, #d4202a 49.5%, transparent 50%) left / 50% 100% no-repeat,
            linear-gradient(to top left, #c81c26 49.5%, transparent 50%) right / 50% 100% no-repeat,
            linear-gradient(to top, #de2a33 0 45%, transparent 45%);
          pointer-events: none;
        }
        .sl-env-flap {
          position: absolute;
          z-index: 3;
          left: 0;
          right: 0;
          top: 0;
          height: 58%;
          background: linear-gradient(180deg, #e33a43, #c0161f);
          clip-path: polygon(0 0, 100% 0, 50% 100%);
          transform-origin: top;
          transition: transform 0.5s ease-in, z-index 0s 0.25s;
        }
        .is-open .sl-env-flap {
          transform: rotateX(180deg);
          z-index: 0;
        }
        .sl-seal {
          position: absolute;
          z-index: 4;
          left: 50%;
          top: 58%;
          width: 3.4rem;
          height: 3.4rem;
          margin: -1.7rem 0 0 -1.7rem;
          border-radius: 50%;
          border: 0;
          background: radial-gradient(circle at 35% 30%, #ffe08a, #c99532 60%, #8a6520);
          color: #6a4a10;
          font: 700 1.05rem Georgia, serif;
          box-shadow: 0 3px 8px rgba(0, 0, 0, 0.4), inset 0 0 0 3px rgba(255, 240, 190, 0.5);
          cursor: pointer;
          animation: sl-pulse 1.6s ease-in-out infinite;
        }
        .sl-card {
          position: absolute;
          z-index: 1;
          left: 7%;
          right: 7%;
          top: 6%;
          bottom: 6%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.2rem;
          padding: 1rem;
          border-radius: 4px;
          background: #fffdf3;
          color: #24345f;
          text-align: center;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
          transition: transform 0.7s cubic-bezier(0.3, 1.2, 0.4, 1) 0.35s, z-index 0s 0.7s;
        }
        .is-open .sl-card {
          transform: translateY(-62%);
          z-index: 5;
        }
        .sl-card p {
          margin: 0;
        }
        .sl-card strong {
          font-size: 2.1rem;
          line-height: 2.8rem;
          color: #1f6b45;
        }
        .sl-secret {
          font-size: 0.85rem;
          color: #c0161f;
        }
        .sl-card .sl-post {
          margin-top: 0.4rem;
          font-size: 0.85rem;
          padding: 0.3rem 1rem;
        }
        .sl-box {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.8rem;
          animation: sl-in 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.05);
        }
        .sl-box-art {
          position: relative;
          width: min(84vw, 360px, calc((100dvh - var(--header-height) - 12rem) * 0.89));
          filter: drop-shadow(0 18px 24px rgba(0, 0, 0, 0.5));
        }
        .sl-box-art svg {
          display: block;
          width: 100%;
          height: auto;
        }
        /* drapeau : couché sur le côté au repos, il se lève (rotation autour de son rivet) */
        .sl-flag {
          cursor: pointer;
          transform: rotate(90deg);
          transition: transform 0.45s cubic-bezier(0.3, 1.5, 0.5, 1);
          outline: none;
        }
        .sl-flag:not(.is-up) {
          animation: sl-wiggle 2.4s ease-in-out infinite;
        }
        .sl-flag:hover:not(.is-up),
        .sl-flag:focus-visible:not(.is-up) {
          animation: none;
          transform: rotate(70deg);
        }
        .sl-flag.is-up {
          transform: rotate(0deg);
        }
        .sl-flag.is-up {
          cursor: default;
        }
        /* champ posé exactement sur la plaque (x 46→154, y 118→152 du dessin -10…230 × 270) */
        .sl-plate {
          position: absolute;
          left: 23.33%;
          width: 45%;
          top: 45.2%;
          height: 10.4%;
          padding: 0;
          border: 0;
          outline: none;
          background: transparent;
          text-align: center;
          font: 700 clamp(1rem, 5vw, 1.45rem) Georgia, "Times New Roman", serif;
          font-style: italic;
          color: #4a3008;
          text-shadow: 0 1px 0 rgba(255, 242, 196, 0.8), 0 -1px 0 rgba(90, 60, 10, 0.35);
          caret-color: #c0161f;
        }
        .sl-plate::placeholder {
          color: rgba(74, 48, 8, 0.45);
          font-weight: 400;
        }
        .sl-plate:focus {
          background: rgba(255, 242, 196, 0.25);
          border-radius: 3px;
        }
        .sl-box-text {
          margin: 0;
          max-width: 22rem;
          color: #f4f8ff;
          text-align: center;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.6);
        }
        .sl-box-login {
          border: 0;
          background: none;
          color: #ffd166;
          font: inherit;
          font-size: 0.85rem;
          text-decoration: underline;
          text-underline-offset: 3px;
          cursor: pointer;
          opacity: 0.85;
        }
        .sl-hint {
          margin: 0;
          color: #f4f8ff;
          text-align: center;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.6);
        }
        .sl-close {
          position: absolute;
          top: calc(var(--header-height) + 0.75rem);
          right: 0.75rem;
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.5);
          color: #fff;
          font-size: 1.2rem;
        }
        @keyframes sl-fade {
          from {
            opacity: 0;
          }
        }
        @keyframes sl-in {
          from {
            transform: translateY(30%) scale(0.6) rotate(-6deg);
            opacity: 0;
          }
        }
        @keyframes sl-post {
          40% {
            transform: scale(0.55, 0.35) rotate(0deg);
            opacity: 1;
          }
          to {
            transform: translateY(70vh) scale(0.2, 0.12);
            opacity: 0;
          }
        }
        @keyframes sl-arrive {
          from {
            transform: translateY(-60vh) rotate(-12deg);
            opacity: 0;
          }
        }
        @keyframes sl-wiggle {
          0%,
          70%,
          100% {
            transform: rotate(90deg);
          }
          80% {
            transform: rotate(76deg);
          }
          90% {
            transform: rotate(86deg);
          }
        }
        @keyframes sl-pulse {
          50% {
            transform: scale(1.08);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .sl-flag,
          .sl-letter,
          .sl-envelope,
          .sl-seal {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
