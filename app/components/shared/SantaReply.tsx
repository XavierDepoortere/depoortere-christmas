"use client";

import { useCallback, useEffect, useState } from "react";

// Réponse du Père Noël au tirage au sort : enveloppe rouge cachetée « PN » d'où sort la carte avec le prénom
// tiré. Le tirage est fait côté serveur (POST /api/christmas-draws) pour la personne CONNECTÉE et non invitée.
// Deux chemins, propres à chaque joueur :
// - bureau pas encore ouvert : lettre au Père Noël postée dans la boîte aux lettres du village, l'enveloppe
//   revient (village/SantaLetter.tsx) ;
// - bureau ouvert : l'enveloppe est posée sur le sous-main (house/Office.tsx) ; briser le cachet fait le tirage.
// Le dessin (SantaEnvelope) et la logique (useMyDraw) ne vivent qu'ici.

/** couleurs de l'enveloppe et du cachet (communes à la vue en perspective du bureau et au gros plan) */
export const SANTA_ENVELOPE = {
  red: "#c0161f",
  redLight: "#e33a43",
  redDark: "#8e0f17",
  paper: "#fffdf3",
  seal: "#c99532",
  sealLight: "#ffe08a",
  sealDark: "#8a6520",
};

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);

export type MyDraw = {
  /** le serveur a répondu (on sait si la personne a déjà tiré) */
  ready: boolean;
  /** prénom tiré ("" tant que rien n'est tiré) */
  drawn: string;
  /** le tirage date d'une visite précédente (la carte dit « Rappel ») */
  already: boolean;
  /** nombre de tirages déjà faits (toute la famille), null tant qu'inconnu */
  count: number | null;
  error: string;
  sending: boolean;
  /** fait le tirage (ou relit le résultat s'il existe déjà) ; renvoie le prénom, null en cas d'échec */
  draw: () => Promise<string | null>;
};

/** état du tirage de la personne connectée (relu quand elle change) */
export function useMyDraw(meId: string | null): MyDraw {
  const [ready, setReady] = useState(false);
  const [drawn, setDrawn] = useState("");
  const [already, setAlready] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    setReady(false);
    setDrawn("");
    setAlready(false);
    fetch("/api/christmas-draws")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return;
        if (typeof d?.drawsCount === "number") setCount(d.drawsCount);
        if (d?.myDrawnName) {
          setDrawn(cap(d.myDrawnName));
          setAlready(true);
        }
        setReady(true);
      })
      .catch(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [meId]);

  const draw = useCallback(async () => {
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/christmas-draws", { method: "POST" });
      const data = await res.json();
      if (typeof data.drawsCount === "number") setCount(data.drawsCount);
      if (res.status === 401) {
        setError("Ta connexion a expiré : reconnecte-toi.");
        return null;
      }
      if (!res.ok || !data.drawnName) {
        setError(data.error || "La lettre s'est perdue en route, réessaie !");
        return null;
      }
      const name = cap(data.drawnName);
      setAlready(!!data.alreadyDrawn);
      setDrawn(name);
      return name;
    } catch {
      setError("La lettre s'est perdue en route, réessaie !");
      return null;
    } finally {
      setSending(false);
    }
  }, []);

  return { ready, drawn, already, count, error, sending, draw };
}

/** gros plan de l'enveloppe posée sur le bureau : briser le cachet → tirage → la carte sort avec le prénom */
export function SantaReply({ me, state, onClose }: { me: { name: string } | null; state: MyDraw; onClose: () => void }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const breakSeal = async () => {
    if (!me || state.sending) return;
    if (state.drawn || (await state.draw())) setOpen(true);
  };

  return (
    <div className="sr-root" onClick={onClose}>
      <div className="sr-stage" onClick={(e) => e.stopPropagation()}>
        <SantaEnvelope
          to={me?.name ?? null}
          drawn={state.drawn}
          already={state.already}
          open={open}
          seal={{ onClick: breakSeal, disabled: !me || state.sending || !state.ready, busy: state.sending }}
          onClose={onClose}
        />
        {!open && (
          <p className="sr-hint" role={state.error ? "alert" : undefined}>
            {!me
              ? "Cette lettre du Père Noël est pour les participants du tirage : connecte-toi depuis le village pour l'ouvrir."
              : state.error || "Une lettre du Père Noël ! Touche le cachet pour l'ouvrir."}
          </p>
        )}
      </div>

      <button className="sr-close" aria-label="Fermer" onClick={onClose}>
        ✕
      </button>

      <style jsx>{`
        .sr-root {
          position: absolute;
          inset: 0;
          z-index: 89;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: calc(var(--header-height, 0px) + 1rem) 1rem 1.5rem;
          background: radial-gradient(circle at 50% 40%, rgba(20, 30, 70, 0.7), rgba(5, 8, 25, 0.92));
          backdrop-filter: blur(3px);
          animation: sr-fade 0.3s ease-out;
          font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive;
        }
        .sr-stage {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1rem;
        }
        .sr-hint {
          margin: 0;
          max-width: 22rem;
          color: #f4f8ff;
          text-align: center;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.6);
        }
        .sr-close {
          position: absolute;
          top: calc(var(--header-height, 0px) + 0.75rem);
          right: 0.75rem;
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.5);
          color: #fff;
          font-size: 1.2rem;
        }
        @keyframes sr-fade {
          from {
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}

/** l'enveloppe elle-même (dos, carte, devant, rabat, cachet) ; `open` la fait s'ouvrir et sortir la carte */
export function SantaEnvelope({
  to,
  drawn,
  already,
  open,
  seal,
  onClose,
}: {
  /** destinataire écrit sur l'enveloppe (null : « Pour toi ? ») */
  to: string | null;
  drawn: string;
  already: boolean;
  open: boolean;
  /** cachet à briser (absent une fois ouverte) */
  seal: { onClick: () => void; disabled?: boolean; busy?: boolean };
  onClose: () => void;
}) {
  return (
    <div className={`sr-envelope ${open ? "is-open" : ""}`}>
      <div className="sr-env-back" />
      <div className="sr-card">
        <p>{already ? "Rappel : tu offres un cadeau à" : "Tu offres un cadeau à"}</p>
        <strong>{drawn}</strong>
        <p className="sr-secret">Chut… c&apos;est un secret !</p>
        <button type="button" className="sr-button" onClick={onClose}>
          Refermer
        </button>
      </div>
      <div className="sr-env-front">
        <span className="sr-to">{to ? `Pour ${cap(to)}` : "Pour toi ?"}</span>
      </div>
      <div className="sr-env-flap" />
      {!open && (
        <button type="button" className="sr-seal" onClick={seal.onClick} disabled={seal.disabled} aria-label="Briser le cachet">
          {seal.busy ? "…" : "PN"}
        </button>
      )}

      <style jsx>{`
        /* enveloppe : dos, carte qui sort, devant, rabat qui s'ouvre */
        .sr-envelope {
          position: relative;
          width: min(86vw, 360px);
          aspect-ratio: 3 / 2;
          margin-top: 6rem;
          animation: sr-arrive 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.1);
          perspective: 800px;
        }
        .sr-env-back,
        .sr-env-front {
          position: absolute;
          inset: 0;
          border-radius: 6px;
        }
        .sr-env-back {
          background: #b8111b;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.55);
        }
        .sr-env-front {
          z-index: 2;
          background:
            linear-gradient(to top right, #d4202a 49.5%, transparent 50%) left / 50% 100% no-repeat,
            linear-gradient(to top left, #c81c26 49.5%, transparent 50%) right / 50% 100% no-repeat,
            linear-gradient(to top, #de2a33 0 45%, transparent 45%);
          pointer-events: none;
        }
        .sr-to {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 9%;
          text-align: center;
          color: #ffe9c4;
          font-size: 1rem;
          opacity: 0.9;
        }
        .is-open .sr-to {
          opacity: 0;
          transition: opacity 0.2s;
        }
        .sr-env-flap {
          position: absolute;
          z-index: 3;
          left: 0;
          right: 0;
          top: 0;
          height: 58%;
          background: linear-gradient(180deg, ${SANTA_ENVELOPE.redLight}, ${SANTA_ENVELOPE.red});
          clip-path: polygon(0 0, 100% 0, 50% 100%);
          transform-origin: top;
          transition: transform 0.5s ease-in, z-index 0s 0.25s;
        }
        .is-open .sr-env-flap {
          transform: rotateX(180deg);
          z-index: 0;
        }
        .sr-seal {
          position: absolute;
          z-index: 4;
          left: 50%;
          top: 58%;
          width: 3.4rem;
          height: 3.4rem;
          margin: -1.7rem 0 0 -1.7rem;
          border-radius: 50%;
          border: 0;
          background: radial-gradient(circle at 35% 30%, ${SANTA_ENVELOPE.sealLight}, ${SANTA_ENVELOPE.seal} 60%, ${SANTA_ENVELOPE.sealDark});
          color: #6a4a10;
          font: 700 1.05rem Georgia, serif;
          box-shadow: 0 3px 8px rgba(0, 0, 0, 0.4), inset 0 0 0 3px rgba(255, 240, 190, 0.5);
          cursor: pointer;
          animation: sr-pulse 1.6s ease-in-out infinite;
        }
        .sr-seal:disabled {
          cursor: default;
          animation: none;
        }
        .sr-card {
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
          background: ${SANTA_ENVELOPE.paper};
          color: #24345f;
          text-align: center;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
          /* cachée tant que l'enveloppe est fermée (sinon elle se devine entre le rabat et les plis) */
          opacity: 0;
          transition: transform 0.7s cubic-bezier(0.3, 1.2, 0.4, 1) 0.35s, z-index 0s 0.7s, opacity 0.2s 0.3s;
        }
        .is-open .sr-card {
          opacity: 1;
          transform: translateY(-62%);
          z-index: 5;
        }
        .sr-card p {
          margin: 0;
        }
        .sr-card strong {
          font-size: 2.1rem;
          line-height: 2.8rem;
          color: #1f6b45;
        }
        .sr-secret {
          font-size: 0.85rem;
          color: ${SANTA_ENVELOPE.red};
        }
        .sr-button {
          display: block;
          margin: 0.4rem auto 0;
          padding: 0.3rem 1rem;
          border-radius: 999px;
          border: 0;
          background: linear-gradient(180deg, #e0333c, #a8111a);
          color: #fff;
          font: inherit;
          font-size: 0.85rem;
          font-weight: 700;
          box-shadow: 0 4px 10px rgba(160, 17, 26, 0.45);
          cursor: pointer;
        }
        @keyframes sr-arrive {
          from {
            transform: translateY(20vh) scale(0.5) rotate(-8deg);
            opacity: 0;
          }
        }
        @keyframes sr-pulse {
          50% {
            transform: scale(1.08);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .sr-envelope,
          .sr-seal {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
