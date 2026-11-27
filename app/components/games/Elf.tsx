// Lutin dessiné dans un repère 100×110, réutilisé dans le village et dans le jeu.
export function ElfShape({ dizzy = false }: { dizzy?: boolean }) {
  return (
    <g>
      <path d="M22 46 L4 34 L24 58 Z" fill="#f2c9a0" />
      <path d="M78 46 L96 34 L76 58 Z" fill="#f2c9a0" />
      <circle cx="50" cy="62" r="30" fill="#f6d2ae" />
      <path d="M18 46 Q 50 -20 86 30 Q 84 40 82 46 Z" fill="#1f8a4c" />
      <circle cx="86" cy="28" r="7" fill="#fff" />
      <rect x="16" y="40" width="68" height="10" rx="5" fill="#e53935" />
      {dizzy ? (
        <>
          <path
            d="M34 56 l10 10 M44 56 l-10 10 M56 56 l10 10 M66 56 l-10 10"
            stroke="#3a2a20"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <ellipse cx="50" cy="80" rx="6" ry="5" fill="#7a2a2a" />
        </>
      ) : (
        <>
          <circle cx="39" cy="61" r="4" fill="#3a2a20" />
          <circle cx="61" cy="61" r="4" fill="#3a2a20" />
          <path d="M38 76 Q 50 86 62 76" stroke="#7a2a2a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </>
      )}
      <circle cx="31" cy="71" r="5" fill="#ff9a9a" opacity="0.6" />
      <circle cx="69" cy="71" r="5" fill="#ff9a9a" opacity="0.6" />
      <path d="M30 92 Q 50 104 70 92 L72 110 L28 110 Z" fill="#1f8a4c" />
    </g>
  );
}

export default function Elf({ dizzy = false, className }: { dizzy?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 100 110" className={className} aria-hidden>
      <ElfShape dizzy={dizzy} />
    </svg>
  );
}
