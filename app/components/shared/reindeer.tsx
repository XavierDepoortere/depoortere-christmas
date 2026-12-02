// Tête de renne de face, en SVG plat (bois, nez rouge). Module partagé : le bureau du PC (icône
// « Rennes ») et le jeu des Rennes utilisent le même dessin. Repère 24 × 24.
import { useEffect, useState } from "react";

/** vrai pendant un clignement : tirage aléatoire entre deux clignements (2 à 6 s), ~120 ms fermé */
function useBlink(): boolean {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let alive = true;
    let openTimer: number | undefined;
    let nextTimer: number | undefined;
    const schedule = () => {
      nextTimer = window.setTimeout(() => {
        setClosed(true);
        openTimer = window.setTimeout(() => {
          setClosed(false);
          if (alive) schedule();
        }, 120);
      }, 2000 + Math.random() * 4000);
    };
    schedule();
    return () => {
      alive = false;
      window.clearTimeout(nextTimer);
      window.clearTimeout(openTimer);
    };
  }, []);
  return closed;
}

/** les parties dessinées (à poser dans un <svg viewBox="0 0 24 24">, ou dans un <g>) */
export function ReindeerHeadParts({ antler = "#8a5a2b", face = "#b88a5a", nose = "#d8322f" }: { antler?: string; face?: string; nose?: string }) {
  const blinking = useBlink();
  return (
    <>
      {/* bois : deux ramures de part et d'autre du front */}
      <path d="M8.5 8.5 L5 2.8 M6.2 5.6 L2.6 5.2 M7.4 4.2 L5.2 1.6" stroke={antler} strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d="M15.5 8.5 L19 2.8 M17.8 5.6 L21.4 5.2 M16.6 4.2 L18.8 1.6" stroke={antler} strokeWidth="1.3" strokeLinecap="round" fill="none" />
      {/* oreilles */}
      <ellipse cx="5" cy="11" rx="2.5" ry="1.3" fill={face} transform="rotate(-20 5 11)" />
      <ellipse cx="19" cy="11" rx="2.5" ry="1.3" fill={face} transform="rotate(20 19 11)" />
      {/* tête */}
      <ellipse cx="12" cy="12.8" rx="6" ry="6.6" fill={face} />
      {/* museau clair */}
      <ellipse cx="12" cy="16.6" rx="3.2" ry="2.3" fill="#e8c9a0" />
      {/* yeux : s'aplatissent un instant pour cligner */}
      <g style={{ transformBox: "fill-box", transformOrigin: "center", transform: blinking ? "scaleY(0.1)" : "none" }}>
        <circle cx="9.3" cy="11" r="0.9" fill="#2a1a10" />
        <circle cx="14.7" cy="11" r="0.9" fill="#2a1a10" />
      </g>
      {/* nez */}
      <circle className="rn-nose" cx="12" cy="16" r="1.5" fill={nose} />
    </>
  );
}

/** silhouette pleine de la tête (une seule couleur), pour les indicateurs */
export function ReindeerSilhouette({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g fill={color} stroke={color}>
        <path d="M8.5 8.5 L5 2.8 M6.2 5.6 L2.6 5.2 M7.4 4.2 L5.2 1.6 M15.5 8.5 L19 2.8 M17.8 5.6 L21.4 5.2 M16.6 4.2 L18.8 1.6" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        <ellipse cx="5" cy="11" rx="2.5" ry="1.3" transform="rotate(-20 5 11)" />
        <ellipse cx="19" cy="11" rx="2.5" ry="1.3" transform="rotate(20 19 11)" />
        <ellipse cx="12" cy="12.8" rx="6" ry="6.6" />
      </g>
    </svg>
  );
}

/** la tête de renne en SVG autonome : taille `size` en px, ou celle que donne le CSS si absente */
export function ReindeerHead({ size, className, label }: { size?: number; className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <ReindeerHeadParts />
    </svg>
  );
}
