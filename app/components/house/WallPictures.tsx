"use client";

import type { Pt3, Viewer } from "./Corridor";

// Mur d'entrée du bureau (d = 0), de part et d'autre de la porte : diplômes encadrés d'un côté, et de
// l'autre une galerie de photos de famille, d'une génération à l'autre (sépia des années 1900–1920, puis
// noir et blanc). Images dans public/frames/ (prompts : docs/prompt-photos-diplomes.md), recadrées au
// ratio de l'ouverture de leur cadre. Tourné vers le mur, toucher un cadre → gros plan (onOpen, PictureZoomArt).
//
// On regarde le mur depuis l'intérieur (vers d = 0) : +X est donc à GAUCHE à l'écran. Chaque cadre est
// dessiné en vraie perspective (baguette, passe-partout) ; l'image est plaquée par transformation affine
// (3 coins) et découpée par le contour exact de l'ouverture du passe-partout.

type WallPic = {
  x: number; // centre du cadre (X)
  y: number; // haut du cadre (Y)
  w: number;
  h: number;
  frame: "gold" | "black" | "wood";
  oval?: boolean;
  diploma?: boolean;
  src: string;
  title: string; // plaque du gros plan
  caption: string;
};

const FRAMES = {
  gold: { outer: "#a87a26", bevel: "#e2b955", width: 7 },
  black: { outer: "#141110", bevel: "#4a4540", width: 4 },
  wood: { outer: "#4e2c14", bevel: "#8a5a2e", width: 6 },
};

export const WALL_PICS: WallPic[] = [
  // à gauche de la porte (X > 0) : deux diplômes, et le portrait du diplômé
  { x: 300, y: -255, w: 150, h: 108, frame: "black", diploma: true, src: "/frames/diplome.jpg", title: "Le diplôme", caption: "Vers 1925" },
  { x: 300, y: -120, w: 150, h: 108, frame: "wood", diploma: true, src: "/frames/brevet.jpg", title: "Le brevet", caption: "Années 1950" },
  { x: 300, y: 18, w: 82, h: 104, frame: "black", src: "/frames/photo-diplome.jpg", title: "Le jeune diplômé", caption: "Photographie, années 1950" },
  // à droite (X < 0) : la famille, des arrière-grands-parents à aujourd'hui
  { x: -240, y: -265, w: 96, h: 124, frame: "gold", oval: true, src: "/frames/photo-mariage.jpg", title: "Le mariage", caption: "Photographie, vers 1905" },
  { x: -352, y: -245, w: 96, h: 74, frame: "gold", src: "/frames/photo-famille-studio.jpg", title: "La famille réunie", caption: "Photographie, vers 1920" },
  { x: -352, y: -140, w: 84, h: 104, frame: "wood", src: "/frames/photo-neige.jpg", title: "La luge", caption: "Photographie, années 1950" },
  { x: -240, y: -110, w: 96, h: 76, frame: "black", src: "/frames/photo-plage.jpg", title: "À la plage", caption: "Photographie, années 1960" },
  { x: -240, y: 0, w: 96, h: 80, frame: "black", src: "/frames/photo-sapin.jpg", title: "Noël autour du sapin", caption: "Photographie, années 1970" },
  { x: -352, y: 0, w: 84, h: 70, frame: "wood", src: "/frames/photo-maison.jpg", title: "Devant la maison", caption: "Photographie, années 1960" },
];

const Z = 0.004; // juste devant le mur d'entrée

// gros plan d'un cadre (même dessin, à plat, en unités X)
export function PictureZoomArt({ pic }: { pic: WallPic }) {
  const f = FRAMES[pic.frame];
  const m = pic.diploma ? 5 : 9;
  const { w, h } = pic;
  const ix = f.width + m;
  const iw = w - 2 * ix;
  const ih = h - 2 * ix;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-label={pic.title}>
      <defs>
        <clipPath id="of-piczoom">
          {pic.oval ? <ellipse cx={w / 2} cy={h / 2} rx={iw / 2} ry={ih / 2} /> : <rect x={ix} y={ix} width={iw} height={ih} />}
        </clipPath>
      </defs>
      <rect width={w} height={h} fill={f.outer} />
      <rect x={f.width * 0.45} y={f.width * 0.45} width={w - f.width * 0.9} height={h - f.width * 0.9} fill="none" stroke={f.bevel} strokeWidth="0.6" />
      <rect x={f.width} y={f.width} width={w - 2 * f.width} height={h - 2 * f.width} fill={pic.diploma ? "#1e1a16" : "#ece4d2"} />
      {pic.oval && <ellipse cx={w / 2} cy={h / 2} rx={iw / 2 + 1.2} ry={ih / 2 + 1.2} fill={f.bevel} />}
      <image href={pic.src} x={ix} y={ix} width={iw} height={ih} preserveAspectRatio="xMidYMid slice" clipPath="url(#of-piczoom)" />
      {/* reflet du verre */}
      <path d={`M${ix} ${ix} H${ix + iw * 0.3} L${ix + iw * 0.05} ${ix + ih} H${ix}Z`} fill="#fff" opacity="0.05" />
    </svg>
  );
}

export default function WallPictures({ V, onOpen }: { V: Viewer; onOpen?: (i: number) => void }) {
  const rect = (x: number, y1: number, hw: number, y2: number): Pt3[] => [
    [x + hw, y1, Z],
    [x - hw, y1, Z],
    [x - hw, y2, Z],
    [x + hw, y2, Z],
  ];
  const ellipse = (x: number, cy: number, a: number, b: number): Pt3[] =>
    Array.from({ length: 36 }, (_, k) => {
      const t = (k * Math.PI) / 18;
      return [x + a * Math.cos(t), cy + b * Math.sin(t), Z] as Pt3;
    });
  const poly = (key: string, pts: Pt3[], props: React.SVGProps<SVGPolygonElement>) => {
    const p = V.poly(pts);
    return p ? <polygon key={key} points={p} {...props} /> : null;
  };
  return (
    <g>
      {WALL_PICS.map((pic, i) => {
        const f = FRAMES[pic.frame];
        const m = pic.diploma ? 5 : 9; // passe-partout
        const hw = pic.w / 2;
        const y2 = pic.y + pic.h;
        // image : zone intérieure (en unités X), coins vus de face : haut-gauche (X le plus grand), haut-droit, bas-gauche
        const ix = hw - f.width - m;
        const iy1 = pic.y + f.width + m;
        const iy2 = y2 - f.width - m;
        const iw = 2 * ix;
        const ih = iy2 - iy1;
        const p00 = V.point([pic.x + ix, iy1, Z]);
        const p10 = V.point([pic.x - ix, iy1, Z]);
        const p01 = V.point([pic.x + ix, iy2, Z]);
        const p11 = V.point([pic.x - ix, iy2, Z]);
        // l'image n'est plaquée que si le cadre est bien devant nous : un coin près du plan de coupe donnerait
        // une transformation démesurée (le navigateur se fige à la rastériser), et une vue très rasante une
        // affine trop fausse
        const near = [p00, p10, p01, p11].some((q) => !q || q.z < 0.25);
        const opening = pic.oval ? ellipse(pic.x, (iy1 + iy2) / 2, ix, ih / 2) : rect(pic.x, iy1, ix, iy2);
        const clip = V.poly(opening);
        const zoomable = !!onOpen && !near;
        return (
          <g
            key={i}
            pointerEvents={zoomable ? undefined : "none"}
            style={zoomable ? { cursor: "zoom-in" } : undefined}
            role={zoomable ? "button" : undefined}
            aria-label={zoomable ? pic.title : undefined}
            onClick={
              zoomable
                ? (e) => {
                    e.stopPropagation();
                    onOpen(i);
                  }
                : undefined
            }
          >
            {/* ombre portée sur le mur */}
            {poly("sh", rect(pic.x - 3, pic.y + 5, hw, y2 + 5), { fill: "#000", opacity: 0.35, pointerEvents: "none" })}
            {/* baguette, filet, passe-partout */}
            {poly("fr", rect(pic.x, pic.y, hw, y2), { fill: f.outer })}
            {poly("bv", rect(pic.x, pic.y + f.width * 0.45, hw - f.width * 0.45, y2 - f.width * 0.45), { fill: "none", stroke: f.bevel, strokeWidth: 0.8, opacity: 0.8 })}
            {poly("mat", rect(pic.x, pic.y + f.width, hw - f.width, y2 - f.width), { fill: pic.diploma ? "#1e1a16" : "#ece4d2" })}
            {/* filet doré de l'ovale : un ovale plein un peu plus grand, sous la photo (un contour seul, sans
                remplissage, figeait le rendu de Chrome) */}
            {pic.oval && poly("ring", ellipse(pic.x, (iy1 + iy2) / 2, ix + 1.6, ih / 2 + 1.6), { fill: f.bevel })}
            {clip && p00 && p10 && p01 && !near && (
              <>
                <clipPath id={`of-pic-${i}`}>
                  <polygon points={clip} />
                </clipPath>
                <g clipPath={`url(#of-pic-${i})`}>
                  <image
                    href={pic.src}
                    x="0"
                    y="0"
                    width={iw}
                    height={ih}
                    preserveAspectRatio="xMidYMid slice"
                    transform={`matrix(${(p10.x - p00.x) / iw} ${(p10.y - p00.y) / iw} ${(p01.x - p00.x) / ih} ${(p01.y - p00.y) / ih} ${p00.x} ${p00.y})`}
                  />
                </g>
              </>
            )}
            {/* reflet du verre, et pénombre du mur d'entrée */}
            {poly("glass", [[pic.x + ix, iy1, Z], [pic.x + ix - iw * 0.3, iy1, Z], [pic.x + ix - iw * 0.05, iy2, Z], [pic.x + ix, iy2, Z]], { fill: "#fff", opacity: 0.05 })}
            {poly("dim", rect(pic.x, pic.y, hw, y2), { fill: "#000", opacity: 0.14 })}
          </g>
        );
      })}
    </g>
  );
}
