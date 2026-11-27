"use client";

import { useEffect, useState } from "react";

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);

// Connexion d'un participant : son prénom (liste) + le code personnel reçu par message.
export default function LoginDialog({
  names,
  onLogin,
  onClose,
}: {
  names: string[];
  onLogin: (name: string, code: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async () => {
    if (!name || !code.trim()) {
      setError("Choisis ton prénom et tape ton code");
      return;
    }
    setBusy(true);
    setError("");
    const err = await onLogin(name, code);
    setBusy(false);
    if (err) setError(err);
    else onClose();
  };

  return (
    <div className="lg-root" onClick={onClose}>
      <form
        className="lg-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2>Qui es-tu ?</h2>
        <p className="lg-intro">Participants au tirage : connecte-toi avec le code personnel que tu as reçu.</p>
        <label>
          Ton prénom
          <select value={name} onChange={(e) => setName(e.target.value)} autoFocus>
            <option value="">— choisir —</option>
            {names.map((n) => (
              <option key={n} value={n}>
                {cap(n)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ton code
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="ex. SAPIN-7K4Q"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={30}
          />
        </label>
        {error && (
          <p className="lg-error" role="alert">
            {error}
          </p>
        )}
        <div className="lg-actions">
          <button type="button" onClick={onClose}>
            Plus tard
          </button>
          <button type="submit" className="is-main" disabled={busy}>
            {busy ? "…" : "Entrer"}
          </button>
        </div>
        <p className="lg-guest">Tu es invité ? Pas besoin de code : promène-toi dans le village !</p>
      </form>

      <style jsx>{`
        .lg-root {
          position: fixed;
          inset: 0;
          z-index: 95;
          display: grid;
          place-items: center;
          padding: 1rem;
          background: rgba(5, 8, 25, 0.75);
          backdrop-filter: blur(3px);
          animation: lg-fade 0.25s ease-out;
        }
        .lg-card {
          width: min(92vw, 360px);
          display: flex;
          flex-direction: column;
          gap: 0.8rem;
          padding: 1.5rem 1.4rem 1.1rem;
          border-radius: 1rem;
          background: radial-gradient(circle at 50% 0%, #fffaf0, #f1e2c0);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5), inset 0 0 0 3px #c99532;
          color: #3a2508;
          font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive;
        }
        h2 {
          margin: 0;
          text-align: center;
          font-size: 1.5rem;
          color: #c0161f;
        }
        .lg-intro,
        .lg-guest {
          margin: 0;
          font-size: 0.85rem;
          text-align: center;
        }
        .lg-guest {
          color: #7a6a50;
          font-size: 0.78rem;
        }
        label {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          font-size: 0.9rem;
        }
        select,
        input {
          padding: 0.5rem 0.7rem;
          border: 2px solid #d8c49a;
          border-radius: 0.5rem;
          background: #fffdf6;
          color: #24345f;
          font: inherit;
          outline: none;
        }
        select:focus,
        input:focus {
          border-color: #c0161f;
        }
        input {
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }
        input::placeholder {
          text-transform: none;
          letter-spacing: 0;
          color: #b7a98c;
        }
        .lg-error {
          margin: 0;
          color: #c0161f;
          font-size: 0.85rem;
          text-align: center;
        }
        .lg-actions {
          display: flex;
          justify-content: flex-end;
          gap: 0.6rem;
        }
        .lg-actions button {
          padding: 0.4rem 1rem;
          border-radius: 999px;
          border: 1px solid #c9bfa8;
          background: #fffaf0;
          color: #5a4a30;
          font: inherit;
          cursor: pointer;
        }
        .lg-actions button.is-main {
          border-color: #9e0f18;
          background: linear-gradient(180deg, #e0333c, #a8111a);
          color: #fff;
          font-weight: 700;
        }
        .lg-actions button:disabled {
          opacity: 0.7;
          cursor: wait;
        }
        @keyframes lg-fade {
          from {
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
