# Prompt IA : carte du globe terrestre du bureau

La carte est enroulée sur le globe par le code (house/Globe.tsx) : elle doit être une projection
**équirectangulaire** (« plate carrée ») exacte, sinon les continents se déforment ou une couture apparaît.

## Mode d'emploi

1. Joindre une **vraie carte du monde équirectangulaire** comme référence de géographie (par exemple
   une carte du domaine public, en 2:1, sans texte). Les IA d'image inventent la géographie sans référence.
2. Coller le prompt ci-dessous.
3. Vérifier : bords gauche et droit qui se raccordent (même océan Pacifique des deux côtés), pôles
   tout en haut et tout en bas, aucun cadre ni marge.
4. Livrer l'image brute ; je la redimensionne en **2048 × 1024** et la pose dans
   `public/globe/carte.jpg` (JPEG ~qualité 85). Tant que le fichier n'existe pas, le globe affiche une
   carte provisoire générée par le code.

## Prompt

```
I'm attaching a real world map in equirectangular projection. Use it ONLY for the exact shape and position of the continents, islands and coastlines: keep the geography and the projection exactly the same, pixel-aligned.

Repaint it as the paper map of an antique 19th-century library globe (the kind found in an old family study): aged cream parchment land with soft hand-painted pastel country tints (pale ochre, faded rose, sage green, light terracotta), oceans in a faded blue-green with a gentle sepia patina, thin ink coastlines with delicate hachure shading along the coasts, a fine sepia graticule (latitude and longitude lines every 15 degrees), the equator and the tropics a little stronger. Subtle varnish yellowing and very light age stains, but no tears, no folds.

Very important technical constraints:
- Exact equirectangular projection, aspect ratio exactly 2:1 (2048 × 1024), covering the whole world: longitude -180° to +180° left to right, North Pole at the very top edge, South Pole at the very bottom edge.
- The left and right edges must join seamlessly (same ocean, same lines) because the image is wrapped around a sphere.
- No frame, no border, no margin, no title cartouche, no compass rose, no legend, no sea monsters, no ships.
- Little or no text: at most a few tiny, faint ocean names in old italic lettering, never across the left/right edges or the poles.
- Flat, evenly lit: no shadow, no curvature, no lighting effects (the game adds the shading).
```
