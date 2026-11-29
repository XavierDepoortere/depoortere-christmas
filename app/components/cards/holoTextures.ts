// Textures générées pour les effets holographiques des cartes (remplacent les images du projet
// d'origine, qui viennent de tiers). Chaque texture est un petit SVG en data-URI.

const svgUrl = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;

// paillettes : bruit seuillé (seuls les grains les plus clairs restent)
export const GLITTER = svgUrl(
  200,
  200,
  `<filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='1' seed='7'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  12 0 0 0 -8.6'/></filter><rect width='200' height='200' fill='#000'/><rect width='200' height='200' filter='url(#g)'/>`,
);

// feuille métallique : grain gris fin et doux (motif de fond de la Radiant)
export const FOIL = svgUrl(
  240,
  240,
  `<filter id='f'><feTurbulence type='fractalNoise' baseFrequency='0.08' numOctaves='2' seed='12'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncR type='linear' slope='0.7' intercept='0.15'/><feFuncG type='linear' slope='0.7' intercept='0.15'/><feFuncB type='linear' slope='0.7' intercept='0.15'/></feComponentTransfer></filter><rect width='240' height='240' filter='url(#f)'/>`,
);
