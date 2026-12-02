# Prompt IA : fond d'écran de l'ordinateur du bureau

L'ordinateur du bureau a deux formats d'écran :

| Mode | Quand | Proportions | Image à livrer |
|---|---|---|---|
| **Paysage** | ordinateur portable (souris) | **16:10** | 2560 × 1600 |
| **Portrait** | tablette (écran tactile, téléphone) | **2:3** | 1600 × 2400 |

Il faut **deux images**, avec la même scène recomposée pour chaque format. Recadrer une seule image ne
marche pas : en portrait, on perdrait les deux tiers du paysage.

## Ce qui se pose par-dessus l'image

Le fond doit rester calme à ces endroits, pour que les icônes et le texte blanc restent lisibles :

- **Colonne de gauche** (≈ 15 % de la largeur en paysage, ≈ 22 % en portrait) : icônes Internet, Documents,
  Photos en haut, **Corbeille en bas à gauche**.
- **Bande du bas** (≈ 7 % de la hauteur en paysage, ≈ 5 % en portrait) : la barre des tâches.
- **Centre, tiers supérieur** : écran de verrouillage (grande heure + date en blanc), puis la case du mot de passe.

Les éléments forts (lune, maisons éclairées, sapins) vont donc à **droite** et au **centre-bas**, et le ciel
reste sombre et uni derrière les icônes et l'heure.

## Mode d'emploi

1. Générer d'abord l'image **paysage** avec le prompt ci-dessous.
2. Pour le **portrait**, joindre l'image paysage comme référence de style et utiliser le second prompt.
3. Vérifier : pas de texte, pas de logo, pas de cadre, coin bas-gauche et colonne de gauche calmes et
   sombres, et un portrait qui ressemble bien au paysage.
4. Me livrer les deux images brutes. Je les redimensionne et les pose dans `public/pc/fond-paysage.jpg` et
   `public/pc/fond-portrait.jpg` (JPEG ~qualité 85), puis je les branche sur l'écran (le dessin actuel reste
   en secours si l'image manque).

## Prompt paysage (16:10)

```
A desktop wallpaper, landscape format, aspect ratio exactly 16:10 (2560 × 1600).

A peaceful Christmas Eve night over a small snowy mountain village. Deep midnight-blue sky with a gentle gradient, scattered soft stars, a large glowing full moon in the upper right with a faint halo. In the lower right and center, a cluster of old stone and timber houses with snow-covered roofs and warm golden lit windows, smoke curling from the chimneys, a tall decorated fir tree with tiny warm lights in the village square. Rolling snow-covered hills and dark fir forests in the middle distance, fresh untouched snow in the foreground with soft blue moonlight shadows. Far away, a tiny silhouette of a sleigh pulled by reindeer crossing in front of the moon.

Style: refined digital painting, soft and cozy, gentle light, rich but calm colours (midnight blue, snow white, warm amber), slightly painterly, high detail but not busy. Mood: quiet, magical, nostalgic.

Composition constraints (very important):
- Keep the LEFT 15% of the image calm, dark and low-detail (plain night sky above, soft snow below): desktop icons with white labels sit there, and one icon sits in the bottom-left corner.
- Keep the BOTTOM 7% calm (plain snow, no objects): a taskbar covers it.
- Keep the centre of the upper third plain sky: a big white clock is shown there.
- Main subjects (moon, village, tree) in the right half and lower centre.
- No text, no letters, no logo, no watermark, no frame, no border, no people in the foreground.
```

## Prompt portrait (2:3), avec l'image paysage en référence

```
Using the attached landscape image as the exact style and scene reference (same village, same moon, same colours, same painting style), recompose it as a tall phone/tablet wallpaper, portrait format, aspect ratio exactly 2:3 (1600 × 2400).

Vertical composition: a large calm midnight-blue starry sky in the top half with the full moon in the upper right and the tiny reindeer sleigh silhouette crossing it; the snowy village with warm lit windows, smoking chimneys and the decorated fir tree grouped in the lower-centre and lower-right; snowy hills and fir forests behind it; soft untouched snow at the very bottom.

Composition constraints (very important):
- Keep the LEFT 22% of the image calm, dark and low-detail from top to bottom: desktop icons with white labels sit there, and one icon sits in the bottom-left corner.
- Keep the BOTTOM 5% calm (plain snow): a taskbar covers it.
- Keep the centre of the upper third plain sky: a big white clock is shown there.
- No text, no letters, no logo, no watermark, no frame, no border.
```
