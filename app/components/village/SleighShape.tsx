// Traîneau tiré par deux rennes, dessiné dans un repère 200×80.
// Utilisé dans le ciel du village et dans les fenêtres du salon.

function Reindeer({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-10 46 l-6 14 M-4 47 l4 13 M10 46 l-2 14 M15 45 l8 12" stroke="#5a3a22" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="2" cy="42" rx="17" ry="8" fill="#8a5a3a" />
      <path d="M14 38 Q 20 30 24 26" stroke="#8a5a3a" strokeWidth="7" strokeLinecap="round" fill="none" />
      <ellipse cx="28" cy="24" rx="7" ry="5" fill="#8a5a3a" />
      <path d="M24 20 l-3 -10 m1 4 l-6 -3 M28 19 l2 -10 m-1 4 l6 -4" stroke="#e8d3a8" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="30" cy="22" r="1.4" fill="#1a1010" />
      <path d="M-15 40 l-6 -4" stroke="#8a5a3a" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

export default function SleighShape() {
  return (
    <>
      {[8, 18, 4, 26].map((x, k) => (
        <circle
          key={k}
          cx={x}
          cy={40 + (k % 2 ? 10 : 0)}
          r={2 + (k % 3)}
          fill="#ffe08a"
          className="sleigh-spark"
          style={{ animationDelay: `${k * 0.15}s` }}
        />
      ))}
      {/* sac de cadeaux */}
      <ellipse cx="52" cy="28" rx="15" ry="13" fill="#7a4a26" />
      <rect x="56" y="12" width="11" height="11" fill="#ffd166" />
      <rect x="42" y="14" width="10" height="10" fill="#4fc3f7" />
      {/* caisse */}
      <path d="M32 36 L78 36 Q90 36 90 24 L95 24 Q95 52 76 52 L38 52 Q30 52 32 36 Z" fill="#c0161f" />
      <rect x="36" y="41" width="44" height="3" fill="#ffd166" />
      <path d="M30 60 L88 60 Q100 60 98 50 M44 52 L44 60 M76 52 L76 60" stroke="#f2c14e" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {/* rênes */}
      <path d="M92 32 Q 118 40 140 38 M140 38 Q 160 40 176 38" stroke="#f2c14e" strokeWidth="1.5" fill="none" />
      <Reindeer x={135} />
      <Reindeer x={172} />
    </>
  );
}
