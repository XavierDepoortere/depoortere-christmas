// Petite plaque en laiton gravée (« Bureau », « W.C. », « Salle de bain »…), en haut du battant des portes.
// Un seul dessin, dans le repère de la porte du salon (WallDoor : haut du cadre à y = 250, sol à 600) :
// - BrassPlate : à plat (portes du salon) ;
// - CorridorDoor (Corridor.tsx) projette les mêmes pièces (brassPlateParts) sur le mur du couloir.

export const PLATE = { y: 298, h: 20, textY: 311.6, fontSize: 10.5 };
export const PLATE_FONT = { fontWeight: 700, fontStyle: "italic", fontFamily: "Georgia, serif", fill: "#4a2a10" } as const;

// demi-largeur : 31 pour un mot court (« Bureau »), plus large pour un texte long
export const plateHalfWidth = (label: string) => Math.max(31, Math.round(label.length * 2.8 + 12));

export type PlateRect = { x: number; y: number; w: number; h: number; fill: string; opacity?: number; dx?: number; dy?: number };

// rectangles (ombre, cadre, fond, reflet) et vis, centrés en cx
export function brassPlateParts(cx: number, label: string) {
  const hw = plateHalfWidth(label);
  const { y, h } = PLATE;
  const rects: PlateRect[] = [
    { x: cx - hw, y, w: 2 * hw, h, fill: "rgba(0,0,0,0.35)", dx: 1.5, dy: 2 },
    { x: cx - hw, y, w: 2 * hw, h, fill: "#a8792a" },
    { x: cx - hw + 2, y: y + 2, w: 2 * hw - 4, h: h - 4, fill: "#e0b04a" },
    { x: cx - hw + 3, y: y + 3, w: 2 * hw - 6, h: 1, fill: "#fff3c2", opacity: 0.6 },
  ];
  const screws = [cx - hw + 6, cx + hw - 6].map((sx) => ({ x: sx, y: y + 10, r: 1.3, fill: "#7d5a1c" }));
  return { hw, rects, screws };
}

export function BrassPlate({ cx, label }: { cx: number; label: string }) {
  const { rects, screws } = brassPlateParts(cx, label);
  return (
    <g>
      {rects.map((r, i) => (
        <rect
          key={i}
          x={r.x + (r.dx ?? 0)}
          y={r.y + (r.dy ?? 0)}
          width={r.w}
          height={r.h}
          rx={i < 2 ? 3 : i === 2 ? 2 : 0}
          fill={r.fill}
          opacity={r.opacity}
        />
      ))}
      {screws.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.fill} />
      ))}
      <text x={cx} y={PLATE.textY} textAnchor="middle" fontSize={PLATE.fontSize} {...PLATE_FONT}>
        {label}
      </text>
    </g>
  );
}
