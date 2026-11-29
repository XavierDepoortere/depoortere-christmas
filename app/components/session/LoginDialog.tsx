"use client";

import { useEffect, useState } from "react";

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);

type Mode = "family" | "guest-login" | "guest-create";

// Connexion :
//  - participant au tirage : son prénom (liste) + le code personnel reçu par message ;
//  - invité : il peut créer son compte (prénom + code qu'il choisit) pour garder sa progression
//    d'un appareil à l'autre — hors tirage au sort et idées cadeaux —, puis s'y reconnecter.
// Déjà connecté : qui on est, et se déconnecter.
export default function LoginDialog({
  names,
  me = null,
  onLogin,
  onCreateGuest,
  onLogout,
  onClose,
  initialMode = "family",
}: {
  names: string[];
  me?: { name: string; isGuest?: boolean } | null;
  onLogin: (name: string, code: string) => Promise<string | null>;
  onCreateGuest?: (name: string, code: string) => Promise<string | null>;
  onLogout?: () => void;
  onClose: () => void;
  initialMode?: Mode;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [code2, setCode2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const switchTo = (m: Mode) => {
    setMode(m);
    setError("");
    setCode("");
    setCode2("");
    if (m === "family") setName("");
  };

  const submit = async () => {
    if (!name.trim() || !code.trim()) {
      setError(mode === "family" ? "Choisis ton prénom et tape ton code" : "Écris ton prénom et ton code");
      return;
    }
    if (mode === "guest-create") {
      if (code.replace(/[^a-z0-9]/gi, "").length < 6) {
        setError("Ton code doit faire au moins 6 lettres ou chiffres");
        return;
      }
      if (code.trim().toUpperCase() !== code2.trim().toUpperCase()) {
        setError("Les deux codes ne sont pas pareils");
        return;
      }
    }
    setBusy(true);
    setError("");
    const err = mode === "guest-create" ? await (onCreateGuest?.(name.trim(), code) ?? "Indisponible") : await onLogin(name.trim(), code);
    setBusy(false);
    if (err) setError(err);
    else onClose();
  };

  // déjà connecté : qui on est, se déconnecter
  if (me) {
    return (
      <div className="lg-root" onClick={onClose}>
        <div className="lg-card" onClick={(e) => e.stopPropagation()}>
          <h2>Bonjour {cap(me.name)} !</h2>
          <p className="lg-intro">
            {me.isGuest
              ? "Tu es connecté avec ton compte invité : ta progression est gardée, sur tous tes appareils."
              : "Tu es connecté : ta progression est gardée, sur tous tes appareils."}
          </p>
          <div className="lg-actions">
            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
              >
                Se déconnecter
              </button>
            )}
            <button type="button" className="is-main" onClick={onClose}>
              Fermer
            </button>
          </div>
          {me.isGuest && <p className="lg-guest">Sur un autre appareil : « Je suis invité » → ton prénom et ton code.</p>}
        </div>
        <LoginStyles />
      </div>
    );
  }

  const guest = mode !== "family";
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
        <div className="lg-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!guest} className={!guest ? "is-on" : ""} onClick={() => switchTo("family")}>
            Je participe au tirage
          </button>
          <button type="button" role="tab" aria-selected={guest} className={guest ? "is-on" : ""} onClick={() => switchTo("guest-login")}>
            Je suis invité
          </button>
        </div>

        {mode === "family" && (
          <>
            <p className="lg-intro">Connecte-toi avec le code personnel que tu as reçu.</p>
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
          </>
        )}
        {guest && (
          <>
            <p className="lg-intro">
              {mode === "guest-create"
                ? "Crée ton compte pour garder ta progression, même sur un autre appareil. Ce que tu as déjà trouvé ici est gardé."
                : "Tu as déjà un compte invité ? Ton prénom et le code que tu as choisi."}
            </p>
            <label>
              Ton prénom
              <input className="lg-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="nickname" autoFocus />
            </label>
          </>
        )}
        <label>
          {mode === "guest-create" ? "Choisis ton code (6 lettres ou chiffres minimum)" : "Ton code"}
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={mode === "family" ? "ex. SAPIN-7K4Q" : mode === "guest-create" ? "ex. FLOCON42" : ""}
            autoComplete={mode === "guest-create" ? "new-password" : "current-password"}
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={30}
          />
        </label>
        {mode === "guest-create" && (
          <label>
            Retape ton code
            <input value={code2} onChange={(e) => setCode2(e.target.value)} autoComplete="new-password" autoCapitalize="characters" spellCheck={false} maxLength={30} />
          </label>
        )}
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
            {busy ? "…" : mode === "guest-create" ? "Créer mon compte" : "Entrer"}
          </button>
        </div>
        {mode === "family" && <p className="lg-guest">Tu es invité ? Pas besoin de code pour te promener dans le village.</p>}
        {mode === "guest-login" && (
          <button type="button" className="lg-link" onClick={() => switchTo("guest-create")}>
            Pas encore de compte ? Crée-le pour garder ta progression
          </button>
        )}
        {mode === "guest-create" && (
          <button type="button" className="lg-link" onClick={() => switchTo("guest-login")}>
            J&apos;ai déjà un compte invité
          </button>
        )}
      </form>
      <LoginStyles />
    </div>
  );
}

function LoginStyles() {
  return (
      <style jsx global>{`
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
        .lg-card h2 {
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
        .lg-card label {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          font-size: 0.9rem;
        }
        .lg-card select,
        .lg-card input {
          padding: 0.5rem 0.7rem;
          border: 2px solid #d8c49a;
          border-radius: 0.5rem;
          background: #fffdf6;
          color: #24345f;
          font: inherit;
          outline: none;
        }
        .lg-card select:focus,
        .lg-card input:focus {
          border-color: #c0161f;
        }
        .lg-card input {
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }
        .lg-card input::placeholder {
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
        .lg-tabs {
          display: flex;
          gap: 0.3rem;
          padding: 0.2rem;
          border-radius: 999px;
          background: rgba(201, 149, 50, 0.18);
        }
        .lg-tabs button {
          flex: 1;
          padding: 0.35rem 0.4rem;
          border-radius: 999px;
          border: none;
          background: transparent;
          color: #5a4a30;
          font: inherit;
          font-size: 0.8rem;
          cursor: pointer;
        }
        .lg-tabs button.is-on {
          background: #fffdf6;
          color: #c0161f;
          font-weight: 700;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
        }
        .lg-card input.lg-name {
          text-transform: none;
          letter-spacing: 0;
        }
        .lg-link {
          border: none;
          background: none;
          color: #24345f;
          font: inherit;
          font-size: 0.8rem;
          text-decoration: underline;
          cursor: pointer;
        }
      `}</style>
  );
}
