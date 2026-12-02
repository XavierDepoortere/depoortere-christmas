# Prompts IA : tableaux de la maison

Même principe que pour les cartes (docs/prompt-illustrations.md) : un prompt générique à coller tel
quel, puis la fiche du tableau à la fin. Une image par conversation.

## Mode d'emploi

1. Générer d'abord **T1** sans référence. Une fois validé, joindre T1 comme référence de style à
   toutes les suivantes (phrase d'intro à ajouter, voir plus bas), pour que la série soit cohérente.
2. Coller le prompt générique, puis la fiche du tableau.
3. Retouches dans la même conversation : « keep everything else exactly as it is, only change … ».
4. Livrer les images brutes ; je fais le recadrage et la compression (fichiers dans
   `public/paintings/<id>.jpg`, JPEG ~qualité 80).

Format demandé partout : **paysage 3:2 (1536 × 1024)**, sauf T6 (16:9) et T8 (portrait 4:5).
Les toiles réelles sont un peu moins larges (couloir 1,41 ; chalet 1,49 ; traîneau 1,6), d'où la
consigne de garder le sujet dans le centre : les bords peuvent être rognés.

Intro à ajouter en tête quand on joint T1 en référence :

```
I'm attaching a painting from the same series. Copy ONLY its painting style, brushwork, varnish and color mood. Do NOT copy its subject, setting or composition.
```

## Prompt générique

```
Make a painting that hangs, framed, in a cozy old family house at Christmas (it will be shown inside a web game). The image IS the painted canvas itself.

Style:
- Classic oil painting on canvas, in the manner of a late 19th-century European winter genre painting. Soft but visible brushstrokes, slightly aged warm varnish, very gentle darkening toward the edges.
- Winter / Christmas mood: deep blues and snowy whites, with warm golden lights (windows, lanterns, fire, candles) as the main accents. One clear, coherent light source.
- Not photorealistic, no digital or 3D look, no cartoon or anime look.
- People, if any, are small or seen from a distance or from behind, faces not detailed. No real or famous person. No existing franchise character.

Readability (it is seen two ways: small on the wall, sometimes in perspective, AND full-screen in a close-up view):
- Strong, simple silhouettes and a clear contrast between light and dark areas, so it reads at a glance when small.
- Rich, careful details that reward a close look in the full-screen view (textures, small figures, lit windows), without clutter.

Format:
- Landscape 3:2 (1536 × 1024), unless stated otherwise below.
- Keep the main subject within the central 80 % of the width and height: the edges may be cropped.
- The painting fills the whole image: NO frame, NO wall, NO gallery, NO hands, NO easel.
- No text, no signature, no watermark, no logo.

Painting for this image:
```

## Fiches

### Couloir (5 tableaux, cadre doré, toile ≈ 1,41 ; vus en perspective sur les murs, et de face en gros plan au toucher comme ceux du salon)

**T1 – `couloir-marche` — Le marché de Noël** (mur de droite, 1er tableau, avant la 1re porte)
```
"The Christmas market" (Le marché de Noël).
Subject: a small old town square at dusk, with a few wooden market stalls with snow on their roofs, strings of warm lanterns, a tall decorated fir tree in the middle, small figures in coats walking between the stalls.
Composition: square seen from slightly above, the fir tree just right of center, stalls on both sides leading the eye to it, old house facades with lit windows in the background.
Light: warm golden light from the lanterns and stalls against a deep blue dusk sky. Light snowfall.
```

**T2 – `couloir-sapin` — Le retour de la forêt** (mur de droite, entre les deux portes)
```
"Back from the forest" (Le retour de la forêt).
Subject: a small family seen from behind, pulling a wooden sled carrying a freshly cut fir tree along a snowy path through a forest, a dog running beside them.
Composition: the path curves from the bottom left toward a small house with a smoking chimney in the distance on the right; tall snowy fir trees frame both sides.
Light: late winter afternoon, low sun almost set, pink and orange glow behind the trees, long blue shadows on the snow; one warm lit window on the distant house.
```

**T3 – `couloir-patineurs` — Les patineurs** (mur de gauche, 1er tableau)
```
"The skaters" (Les patineurs).
Subject: a frozen pond in the countryside with several small figures ice-skating, one child being pulled on a little sled, a small bonfire on the bank with people warming their hands.
Composition: wide, calm horizontal composition; the pond across the lower half, a line of bare trees and a small village with a church steeple on the far bank.
Light: winter twilight, pale lemon and lavender sky; the bonfire gives the only strong warm light, reflected on the ice.
```

**T4 – `couloir-reveillon` — Le réveillon** (mur de gauche, en face de la 1re porte)
```
"Christmas Eve dinner" (Le réveillon).
Subject: an interior scene: a family gathered around a long table set for Christmas Eve, candles, a roast, a decorated tree in the corner, a fireplace with a fire. Figures seen from the side or the back, faces in soft shadow.
Composition: the table runs diagonally from the bottom left toward the fireplace at the back right; the tree on the left; a window on the back wall shows a snowy night.
Light: warm candlelight and firelight inside, cold blue night through the window; deep shadows in the corners.
```

**T5 – `couloir-rennes` — Rennes au clair de lune** (mur de gauche, dernier tableau, près de la 2e porte)
```
"Reindeer in the moonlight" (Rennes au clair de lune).
Subject: a small herd of reindeer grazing in a snowy clearing at night, one large reindeer with tall antlers standing and looking into the distance. Realistic adult reindeer anatomy.
Composition: the herd in the lower middle third, a dark pine forest behind, a wide open sky above.
Light: full moon high on the right and pale green northern lights across the sky; silver-blue snow; the only warm touch is a tiny lit cabin window far away on the left.
```

### Salon (2 tableaux, vus de face, gros plan au toucher)

**T6 – `salon-traineau` — La nuit du traîneau** (au-dessus de la cheminée ; toile ≈ 1,6)
```
"The night of the sleigh" (La nuit du traîneau).
Format override: landscape 16:9 (1376 × 768).
Subject: a sleigh pulled by a line of reindeer flying in silhouette across a huge full moon, above a sleeping snowy village with a church steeple and small lit windows.
Composition: the moon right of center in the upper half, the sleigh crossing it; the village and rolling snowy hills across the bottom; a few fir trees in the foreground on the left.
Light: big pale golden moon on a deep navy starry sky; warm tiny windows in the village.
```

**T7 – `salon-chalet` — Le chalet sous la neige** (mur à gauche de la porte du bureau ; toile ≈ 1,49 ; c'est le tableau qui pivote sur le coffre-fort)
```
"The chalet in the snow" (Le chalet sous la neige).
Subject: a lonely wooden mountain chalet with a deep snowy roof and one brightly lit window, smoke from the chimney, surrounded by fir trees, in front of tall snowy peaks.
Composition: the chalet slightly left of center in the lower half, a snowy plain in the foreground with a few footprints leading to the door, mountains across the background.
Light: night, thin crescent moon in the upper right, stars; the lit window is the warm focal point.
```

### Bibliothèque (optionnel, très petit)

**T8 – `biblio-photo` — Photo de famille** (cadre posé sur une étagère ; portrait ≈ 0,81)
```
Format override: this one is NOT a painting but an old sepia family photograph, portrait 4:5 (1024 × 1280), with slightly faded tones and soft grain. Keep the same rules otherwise (no frame, no text).
Subject: a small family standing in the snow in front of the front door of an old house decorated with a Christmas wreath, seen from a few meters away, faces small and not detailed.
```
