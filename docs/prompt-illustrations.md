# Illustrations des cartes : le modèle de prompt (à réutiliser pour Noël prochain)

Les 9 illustrations des rennes (`public/cards/<id>.jpg`) ont été faites avec une IA d'image, à partir
de ce prompt. On le garde tel quel pour les prochaines cartes (carte spéciale, série de Noël 2027).

## Comment s'y prendre

1. **Joindre une image de référence de style** de la série « bon modèle » : `public/cards/tonnerre.jpg`,
   `eclair.jpg`, `fringant.jpg`, `danseur.jpg` ou `comete.jpg` (une seule suffit). Toujours avec le même
   modèle d'IA (celui des cartes de 2026) : un autre modèle change le style (contours, nuages).
2. Coller le **prompt principal** ci-dessous, puis remplacer le bloc « Reindeer for this image » par la
   fiche de la nouvelle carte : **physique**, **marque distinctive**, **pose**, **décor**, **touche de lumière**.
3. Pour une retouche, rester dans la même conversation et demander **seulement** le changement
   (« keep everything else exactly as it is… only change… »).
4. Intégration : recadrer sur toute la hauteur au format de la fenêtre de carte (222 × 142, rapport ≈ 1,56 :
   1200 × 768 dans une image 1376 × 768), centré sur le personnage, puis 800 px de large, JPEG qualité 78
   (sharp : `extract` → `resize(800)` → `jpeg({ quality: 78, mozjpeg: true })`), ~30-40 Ko.

## Leçons apprises

- Sans fiche physique, l'IA recopie le renne de la référence (carrure, collier, bois) : **toujours décrire
  le physique**, et donner un trait reconnaissable (cœur au front, éclair sur le chanfrein, étoiles sur le pelage…).
- Sans décor imposé, elle recopie le paysage de la référence : **un décor différent par carte**
  (déjà pris : montagnes / village, plateau d'orage, lac gelé + aurore, mer de nuages + comète, crête à l'aube,
  ruisseau gelé, forêt, etc.).
- **Une pose différente par carte** : vérifier la planche complète avant de valider (on avait trois rennes
  « debout, patte levée »).
- Anatomie de cerf (pattes fines, petits sabots) : préciser « sturdy reindeer legs, broad rounded reindeer hooves ».
- Une seule couleur saturée par image, liée au type de la carte.

## Prompt principal

```
I'm attaching an illustration from my collectible card series (9 reindeer, one per Santa's reindeer). Make a new illustration for the reindeer described at the end.

What to copy from the reference: ONLY the art style and rendering technique.
- Flat vector illustration with cel shading: clean shapes, 2 or 3 flat tones per area, no painterly texture, no photorealism, no 3D.
- A thin, light rim line along the reindeer's back and edges.
- A night atmosphere: dark navy sky, soft blurry clouds, falling snow drawn as small round dots and diagonal streaks.
- Muted colors everywhere except ONE saturated light accent linked to the reindeer's power.
- Semi-realistic, adult reindeer anatomy: serious look, small eye, no cartoon or "cute" look, no big eyes, no eyelashes. Front and hind legs are seen from the same angle as the body.

What NOT to copy (IMPORTANT):
- Do NOT reuse the reference's landscape: no copy of its setting or composition. Draw the NEW setting described below, in the same flat vector style.
- Do NOT copy the reindeer: its build, coat, neck mane and antlers must follow the physical description below.
- Do NOT reuse the same camera angle or placement: follow the pose given below.

Format:
- Landscape 16:9 (1376 × 768).
- The whole reindeer (antlers and hooves included) is inside the central 75 % of the width, and fills about 70 % of the image height.
- No text, no border, no frame, no logo, no signature, no watermark.
- Original design: do not imitate Pokémon or any existing franchise.

Reindeer for this image:
<NUMÉRO> <Nom> (<English name>), type <Type>, <trait>.
Physique: ...
Distinctive mark: ...
Pose: ...
Setting: ...
Light accent: ... It is the only saturated color.
```

Pour un personnage qui n'est pas un renne (Père Noël, lutin, ours…), remplacer « reindeer » par le
personnage dans tout le prompt et adapter la ligne d'anatomie.

## Exemples de fiches (cartes de 2026)

```
009 Éclair (Blitzen), type Light, brings light.
Physique: tall and athletic, the tallest of the series, with long but sturdy reindeer legs and broad, rounded reindeer hooves. Golden-tan coat. A bright, thick white neck mane. Very tall, pale antlers with many tines.
Distinctive mark: a clearly visible white zigzag blaze running down the middle of the face, like a small lightning bolt.
Pose: standing proudly on the edge of a snowy ridge, three-quarter view from the front, body and head turned toward the LEFT, facing the rising sun, chest out, head held high, one front hoof slightly raised.
Setting: a high, narrow snowy ridge just before dawn, with faceted snowy peaks and a deep valley far below. The sky is still dark navy at the top, with a thin band of golden light on the left horizon where the sun is rising. No sea of clouds.
Light accent: golden rays of the rising sun coming from the left, lighting the front of the reindeer, his antlers and the snow with a warm golden rim. It is the only saturated color.
```

```
008 Tonnerre (Donner), type Lightning, the strongest.
Physique: powerful adult male, muscular and athletic (strong but not as massive as a bull). Warm medium-brown coat, slightly darker on the back. A big, thick white neck mane. Very large, wide antlers with many tines. Sturdy reindeer legs with dark lower legs and broad, rounded reindeer hooves.
Pose: rearing up on his hind legs, front legs raised and bent as if about to strike the ground, head thrown back, side view facing right.
Setting: a wide, windswept snowy plateau at night under a heavy storm, with dark, low, swirling storm clouds, snow blown sideways by the wind, a few dark rocks emerging from the snow. No mountain range.
Light accent: a bright yellow lightning bolt striking a rock nearby, lighting up the clouds and casting a yellow glow on the reindeer's rim and on the snow. It is the only saturated color.
```

```
003 Danseur (Dancer), type Grace, the most graceful.
Physique: slim and elegant adult reindeer, sturdy reindeer legs with broad rounded hooves. Light fawn / beige coat with white "socks" on the lower legs. Long, soft, flowing white mane. Thin, perfectly symmetrical lyre-shaped antlers: the two beams curve outward then inward at the top, like the frame of a lyre.
Pose: a true dancer's pose on the ice: rearing gracefully on his hind legs and turning, like a pirouette, front legs elegantly folded, neck arched, head tilted, mane flowing with the spin. Side view, facing RIGHT. NOT standing on four legs, NOT walking.
Setting: the middle of a frozen lake with a mirror-like surface reflecting the reindeer and the aurora, flat-style snowy spruce trees on the far shore, a thin spiral trail of snow drawn on the ice by his spin.
Light accent: a soft green aurora borealis ribbon in the sky, mirrored on the ice.
```

Carte spéciale (personnage, pas un renne : adapter le prompt principal, voir plus haut). Une retouche :
le traîneau du fond avait un conducteur alors que le Père Noël est sur le toit → « the sleigh must be EMPTY ».
Recadrage décalé de 150 px vers la droite (`extract({ left: 150, … })`) pour garder le traîneau entier.

```
010 Father Christmas (Père Noël), type Time, the keeper of Christmas Eve: he stops time to deliver every gift in a single night.
Physique: tall, broad-shouldered elderly man, sturdy but not fat. Long, thick white beard falling onto his chest, white eyebrows. A long deep-red winter coat, muted (not bright), with off-white fur trim, a wide dark leather belt with a plain brass buckle, dark leather boots, a long red hood-like hat with fur trim.
Distinctive mark: a large antique brass pocket watch on a long chain, held open in his raised hand.
Pose: standing still on a snowy rooftop next to a brick chimney, three-quarter view from the front, body turned toward the RIGHT, one arm raised holding the open pocket watch at eye level, the other hand resting on a big sack of gifts at his feet. Calm, focused expression, looking at the watch. NOT walking, NOT waving, NOT laughing.
Setting: snowy village rooftops at night, seen from above, with a few warm-lit windows below and a church steeple in the distance. TIME IS STOPPED: the snowflakes are frozen in mid-air (round dots only, no motion streaks), a puff of chimney smoke hangs motionless, and in the background a sleigh with reindeer is frozen in mid-leap, drawn only as a dark silhouette against the clouds.
Light accent: a warm golden glow radiating from the open pocket watch, forming a faint circular ring of light around it and lighting his beard, his hand and the nearest frozen snowflakes with a golden rim. It is the only saturated color.
```

## Idées gardées pour plus tard

- ~~Carte spéciale « 010 »~~ : faite (Père Noël, type Temps, cachée dans l'horloge de la cuisine), voir la fiche ci-dessous.
- **Cartes spéciales dans les tirages** (Noël 2027) : en plus de leur cachette garantie (comme l'horloge),
  les cartes spéciales peuvent sortir au hasard dans les sachets / boîtes, mais rarement : d'abord la carte
  (ex. 3 % de chance d'une spéciale, sinon un renne), puis la rareté habituelle (60/30/10). Un Père Noël
  Super rare ≈ 3 sur 1 000 tirages. Code : `REINDEER_IDS` (pool aléatoire) / `SPECIAL_CARD` dans
  collection.ts, tirages dans boxCard.ts et sachets.ts ; la pochette spéciale de l'album devra alors
  montrer les 3 raretés (aujourd'hui une seule, toujours Super rare).
- **Série « L'atelier du Père Noël »** (Noël 2027) : Mère Noël, Lutin chef, Lutin farceur, Bonhomme de
  neige, Ours polaire, Hibou des neiges ; même style et mêmes types. Prévoir ~6 cartes de plus par joueur
  (sinon la collection devient impossible à finir).
- À éviter : personnages protégés (Grinch, Frosty, Jack Skellington…).
