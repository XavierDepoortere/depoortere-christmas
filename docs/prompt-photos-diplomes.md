# Prompts IA : photos et diplômes du bureau

Même principe que pour les tableaux (docs/prompt-tableaux.md) : un prompt générique à coller tel
quel, puis la fiche de l'image à la fin. Une image par conversation.

Ces images sont dans des cadres accrochés au mur du bureau : elles sont vues petites (≈ 60 px) et
en perspective, d'où des silhouettes simples et des contrastes francs. Un gros plan plein écran
pourra exister plus tard.

## Mode d'emploi

1. Coller le prompt générique adapté (**PHOTOS** pour P1 à P7, **DIPLÔMES** pour D1 et D2), puis la fiche.
2. Une image par conversation. Retouches dans la même conversation : « keep everything else exactly as it is, only change … ».
3. Livrer les images brutes. Je fais le recadrage au ratio indiqué (et la compression).
   Fichiers dans `public/frames/<nom>.jpg`, JPEG ~qualité 80.

Format demandé pour chaque fiche : le ratio indiqué (paysage 3:2 = 1536 × 1024, portrait 2:3 = 1024 × 1536).
L'image sera recadrée au ratio indiqué : garder le sujet dans le centre, les bords peuvent être rognés.

## Prompt générique PHOTOS

```
Make a real vintage family photograph: a scanned silver-gelatin print of an old family snapshot or studio portrait, laid flat. It is a PHOTOGRAPH, not a painting, not an illustration. The photo fills the entire image, edge to edge.

Print and look:
- Real photographic print texture: fine film grain, a few dust specks, light scratches, faint wear and soft creases near the edges, slightly uneven fading, very gentle vignetting toward the corners.
- Sharp focus everywhere: the whole photo is crisp and well defined, NO blur, NO soft focus, NO depth-of-field blur, no motion blur. No modern HDR, no 3D or digital look.
- Sepia tones for 1900–1930 photos; black and white for later ones (stated in each card).

Forbidden in the image:
- NO frame, NO border, NO white mat, NO wall, NO album page, NO table, NO hands, NO easel.
- No text, no handwriting, no printed date, no signature, no watermark, no logo.
- No real or famous person. People are small in the frame or seen from a distance, so faces carry little detail (but they stay sharp, never blurred).

Composition:
- A French family, consistent from one generation to the next (same family type, period-correct clothes).
- Main subject within the central 80 % of the width and height: the edges may be cropped.

Photo for this image:
```

## Prompt générique DIPLÔMES

```
Make an old French diploma certificate: a printed certificate on thick cream, parchment-colored paper, seen straight on and flat, filling the entire image, edge to edge. It is a flat object photographed head-on, not a painting.

Design:
- Engraved ornamental border (double line with arabesque corners and small laurel motifs).
- A large title in capital letters at the top center (the title is given in the card).
- Several lines of calligraphic text in the middle block.
- A signature in ink with a fountain pen, lower right.
- A round wax seal or embossed seal, lower left, plain and generic.
- Aged paper: subtle fold lines, slight yellowing toward the edges, faint foxing, soft even light.

Text rule (very important):
- The ONLY readable text is the title given in the card, spelled exactly as given.
- All other text must be illegible: fine, crisp handwriting-like scribbles and ink lines that are not real words, with no readable word at all. The whole document is sharp, NO blur anywhere. Do not invent any readable name, date or sentence.

Forbidden:
- NO frame, NO wall, NO table, NO hands, NO background objects.
- No real person's name, no real school, university, company or institution.
- No official coat of arms, no national emblem, no Marianne, no logo, no watermark.

Format:
- The diploma fills the whole image; the main content stays within the central 80 %: edges may be cropped.

Diploma for this image:
```

## Fiches

### Bureau : diplômes (mur d'entrée, à gauche de la porte)

**D1 – `diplome.jpg` — DIPLÔME** (mur d'entrée, à gauche de la porte, en haut ; ratio 1,47 → paysage 3:2, 1536 × 1024)
```
Format override: landscape 3:2 (1536 × 1024).
Document: an old French diploma, with the large title in capitals "DIPLÔME" as the only readable text. Spell the title exactly like this, with the Ô.
Ornament: engraved double border with arabesque corners; a red wax seal with two ribbons (red and gold) hanging from the lower left.
Lines: five or six lines of calligraphic text in the middle block, all illegible faded scribbles; a fountain-pen signature, illegible, lower right.
Era: 1920–1930 style, sober engraved lettering on cream paper.
Light: even soft light, slightly warmer toward the top, no hard shadows.
```

**D2 – `brevet.jpg` — BREVET** (mur d'entrée, sous D1 ; ratio 1,49 → paysage 3:2, 1536 × 1024)
```
Format override: landscape 3:2 (1536 × 1024).
Document: an old French certificate, with the large title in capitals "BREVET" as the only readable text. Spell the title exactly like this.
Ornament: a thinner, more sober border with simple corner rosettes; a gold seal (embossed gold foil with ribbons) at the lower left.
Lines: four or five lines of text in the middle block, all illegible faded scribbles; a signature in ink, illegible, lower right.
Era: 1950s printed style, cream paper with a slightly stiffer finish, clean serif capitals.
Light: even soft light, a little brighter than D1, no hard shadows.
```

### Bureau : photos

**P1 – `photo-diplome.jpg` — Le diplômé en 1950** (mur d'entrée, sous les diplômes ; noir et blanc ; ratio 0,72 → portrait 2:3, 1024 × 1536)
```
Format override: portrait 2:3 (1024 × 1536). Black and white, no sepia.
Subject: a young man of about 22, full-length standing studio portrait, dark suit, white shirt, narrow tie, hair neatly combed. Arms relaxed at his sides, hands small and not detailed.
Setting: plain studio backdrop, soft gray gradient, no props, no furniture.
Composition: the figure centered, head in the upper third, feet near the bottom edge; face small and sharp.
Light: a single soft studio light from the left, gentle shadow on the right side of the backdrop, 1950s studio portrait look.
```

**P2 – `photo-mariage.jpg` — Mariage vers 1905** (mur d'entrée, à droite de la porte, en haut ; sépia ; fenêtre OVALE : couple bien centré ; ratio 0,70 → portrait 2:3, 1024 × 1536)
```
Format override: portrait 2:3 (1024 × 1536). Sepia tones.
Subject: a wedding portrait around 1905, in a photo studio. The groom stands upright on the left-center, in a dark formal suit with a high collar. The bride stands beside him, slightly right of center, in a long white gown with a white veil. Both figures are the clear focus.
Composition: keep both people in the central 60 % of the width and the middle 70 % of the height, heads near the middle third, so they stay visible inside an oval window; the corners are not important. The bride holds a small bouquet; hands small and not detailed.
Setting: studio backdrop with a painted garden and a low balustrade, sharp and in focus.
Light: soft studio light from the upper left, gentle falloff; faces small and sharp.
```

**P3 – `photo-famille-studio.jpg` — Portrait de famille vers 1925** (ratio 1,52 → paysage 3:2, 1536 × 1024 ; sépia)
```
Format override: landscape 3:2 (1536 × 1024). Sepia tones.
Subject: a family group portrait in a studio, around 1925. An elderly grandmother seated in a wooden chair, center-left, in a dark dress and a lace collar. Behind her, a couple standing: the man in a dark suit, the woman in a long dress with her hair up. In front, a boy in short trousers and a girl in a pinafore dress. Hands small and not detailed.
Setting: studio backdrop with a painted garden and a small column, sharp and in focus.
Composition: the group arranged in a loose pyramid, the grandmother at the left-center, the couple at the back center-right, the children in front; faces small and not detailed.
Light: soft studio light from the left, gentle vignetting toward the corners.
```

**P4 – `photo-neige.jpg` — Les enfants dans la neige, années 1950** (ratio 0,73 → portrait 2:3, 1024 × 1536 ; noir et blanc, pris de loin)
```
Format override: portrait 2:3 (1024 × 1536). Black and white, no sepia.
Subject: three children in the snow, years 1950: two boys and a girl in wool coats, knitted hats and scarves, pulling a wooden sled. A tall spruce tree stands behind them on the right.
Composition: photographed from a few meters away, the children small in the lower half of the frame, the sled in front of them; the spruce on the right edge, the snowy field filling the rest.
Light: overcast winter daylight, soft shadows on the snow, a little grain.
Faces are small and not detailed; no close-up of hands.
```

**P5 – `photo-plage.jpg` — Été à la plage, années 1960** (ratio 1,40 → paysage 3:2, 1536 × 1024 ; noir et blanc)
```
Format override: landscape 3:2 (1536 × 1024). Black and white, no sepia.
Subject: a father, a mother and a little girl on a sandy beach, summer, years 1960. The father in rolled-up trousers and a short-sleeved shirt; the mother in a belted cotton dress and a sun hat; the girl in a striped swimsuit, holding a small bucket. Hands small and not detailed.
Composition: the three figures in the lower-middle part of the frame, the sea and the horizon behind them at about middle height, the sky on top with a few light clouds.
Light: bright summer sun from the upper right, slightly overexposed sand, crisp shadows; faces small and sharp.
```

**P6 – `photo-sapin.jpg` — Noël autour du sapin, années 1970** (ratio 1,30 → paysage 3:2, 1536 × 1024 ; noir et blanc ; guirlandes lumineuses visibles)
```
Format override: landscape 3:2 (1536 × 1024). Black and white, no sepia.
Subject: the whole family in a living room around a decorated Christmas tree, years 1970. An elderly person seated in an armchair on the left; a couple, the woman in a long knit dress, the man in a wide-collared shirt and a knit vest; a little girl in a dress; a baby held in arms; another man standing at the right. Hands small and not detailed.
Decor: a tall fir with ornaments and tinsel, fairy lights (small glowing dots) across the branches, a wrapped present at the foot of the tree, a window with curtains in the background.
Composition: the tree at the center-right, the family arranged around it in a loose arc; faces small and not detailed.
Light: warm light from the fairy lights and a table lamp, soft room shadows.
```

**P7 – `photo-maison.jpg` — Devant la maison de famille, années 1960–70** (ratio 1,35 → paysage 3:2, 1536 × 1024 ; noir et blanc)
```
Format override: landscape 3:2 (1536 × 1024). Black and white, no sepia.
Subject: a father, a mother, a boy and a girl standing together in front of a family house, years 1960–70. The father in a light jacket and tie, the mother in a knee-length dress, the boy in short trousers, the girl in a pleated skirt. Hands small and not detailed.
Setting: an old house with a steep pitched roof, stone walls, shuttered windows, a small garden path in front.
Composition: the family in the lower-middle part of the frame, the house filling the background and rising to the top edge; faces small and not detailed.
Light: soft overcast daylight, gentle shadows, a little grain.
```
