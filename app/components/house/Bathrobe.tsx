// Peignoir en éponge accroché par sa bride à une patère en laiton, dessiné de face (« sprite » : origine
// sur la rosace de la patère, unités locales ≈ unités X à cette distance). Le dos pend sous la bride, les
// épaules retombent, les manches pendent de chaque côté avec leurs poignets, col châle et revers du liseré,
// ceinture nouée dont les pans retombent, poches plaquées, broderie de houx dorée sur la poitrine, grain
// éponge et plis (TOWEL_DEFS de FoldedTowels.tsx : ft-terry, ft-drape, ft-shadow ; et bt-gilt de la
// baignoire pour la patère).
import { mixHex } from "./FoldedTowels";

export function Bathrobe({ color, trim, length = 380, scale = 1.18 }: { color: string; trim: string; length?: number; scale?: number }) {
  const dark = mixHex(color, "#1b1414", 0.28);
  const deep = mixHex(color, "#1b1414", 0.45);
  const B = length; // bas du peignoir
  // corps : bride → épaules qui tombent → s'évase jusqu'à l'ourlet
  const body = `M-6 14 Q-30 18 -46 44 Q-52 60 -52 90 L-60 ${B - 10} Q0 ${B + 8} 60 ${B - 10} L52 90 Q52 60 46 44 Q30 18 6 14 Z`;
  // manches : de l'épaule, elles pendent un peu à l'écart du corps
  const sleeve = (s: 1 | -1) =>
    `M${s * 40} 40 Q${s * 62} 52 ${s * 66} 100 L${s * 72} 250 Q${s * 58} 258 ${s * 46} 250 L${s * 44} 110 Q${s * 42} 70 ${s * 40} 40 Z`;
  return (
    <g transform={`scale(${scale})`}>
      {/* ombre au mur */}
      <path d={body} transform="translate(7 6)" fill="#000" opacity="0.18" filter="url(#ft-shadow)" />
      {/* patère : rosace, crochet */}
      <circle cx="0" cy="0" r="7" fill="url(#bt-gilt)" stroke="#8a5e14" strokeWidth="0.8" />
      <path d="M0 2 Q0 12 6 12 Q11 12 11 6" fill="none" stroke="#8a5e14" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M0 2 Q0 12 6 12 Q11 12 11 6" fill="none" stroke="#e0b450" strokeWidth="2.8" strokeLinecap="round" />
      {/* bride (boucle de suspension) */}
      <path d="M-5 16 Q-3 4 5 5 Q8 9 5 16" fill="none" stroke={trim} strokeWidth="2.4" />

      {/* corps, plis, grain */}
      <path d={body} fill={color} />
      <path d={body} fill="url(#ft-drape)" />
      {/* bord du devant, qui croise (le pan gauche passe sur le droit) */}
      <path d={`M-14 150 Q-8 ${B * 0.6} -14 ${B - 2}`} fill="none" stroke={deep} strokeWidth="1.6" opacity="0.6" />
      {/* col châle : revers en liseré tout autour de l'encolure, jusqu'à la ceinture */}
      <path d="M-34 30 Q-12 40 -6 90 L0 150 L-14 150 Q-20 96 -44 46 Z" fill={trim} />
      <path d="M34 30 Q12 40 6 90 L0 150 L12 150 Q18 96 44 46 Z" fill={mixHex(trim, "#1b1414", 0.12)} />
      <path d="M-34 30 Q0 20 34 30 Q16 26 0 30 Q-16 26 -34 30 Z" fill={dark} />
      {/* poches plaquées, haut en liseré */}
      {[-1, 1].map((s) => (
        <g key={s}>
          <path d={`M${s * 18} 214 L${s * 48} 212 L${s * 50} 262 Q${s * 34} 268 ${s * 20} 264 Z`} fill={dark} opacity="0.35" />
          <path d={`M${s * 18} 212 L${s * 48} 210 L${s * 48} 218 L${s * 18} 220 Z`} fill={trim} />
        </g>
      ))}
      {/* broderie de houx dorée sur la poitrine (côté gauche du peignoir, à droite vu de face) */}
      <g transform="translate(26 92)">
        <path d="M-9 0 Q-5 -6 0 -2 Q-2 3 -9 0 Z M9 -1 Q5 -7 0 -2 Q3 3 9 -1 Z" fill="#d9a940" />
        <circle cx="-1.6" cy="1.8" r="2" fill="#c0202a" />
        <circle cx="1.8" cy="2.4" r="2" fill="#c0202a" />
      </g>
      {/* ceinture et nœud, pans qui retombent */}
      <path d="M-56 168 Q0 176 56 168 L56 182 Q0 190 -56 182 Z" fill={color} />
      <path d="M-56 168 Q0 176 56 168 L56 182 Q0 190 -56 182 Z" fill={dark} opacity="0.25" />
      <path d="M-4 182 Q-12 230 -16 288 L-6 290 Q-2 232 2 184 Z" fill={color} stroke={dark} strokeWidth="0.8" />
      <path d="M2 182 Q8 236 14 278 L22 274 Q16 230 8 182 Z" fill={color} stroke={dark} strokeWidth="0.8" />
      <ellipse cx="0" cy="178" rx="8" ry="7" fill={color} stroke={dark} strokeWidth="0.8" />
      {/* manches et poignets */}
      {([-1, 1] as const).map((s) => (
        <g key={`sl${s}`}>
          <path d={sleeve(s)} fill={mixHex(color, "#1b1414", 0.1)} stroke={deep} strokeWidth="1.2" strokeOpacity="0.45" />
          <path d={sleeve(s)} fill="url(#ft-drape)" opacity="0.8" />
          <path d={`M${s * 46} 236 L${s * 72} 236 L${s * 72} 250 Q${s * 58} 258 ${s * 46} 250 Z`} fill={trim} />
        </g>
      ))}
      {/* ourlet en liseré */}
      <path d={`M-60 ${B - 22} Q0 ${B - 4} 60 ${B - 22} L60 ${B - 10} Q0 ${B + 8} -60 ${B - 10} Z`} fill={trim} />
      {/* grain éponge sur tout le tissu */}
      <path d={body} fill="url(#ft-terry)" />
      {([-1, 1] as const).map((s) => (
        <path key={`tx${s}`} d={sleeve(s)} fill="url(#ft-terry)" />
      ))}
    </g>
  );
}
