# Prompt IA : mini-jeu « Les Rennes » sur l'ordinateur du bureau

Cahier des charges à donner à l'agent qui code le jeu. Les chemins et numéros de ligne viennent d'une
exploration rapide du code : **les vérifier avant de s'en servir**.

## Le jeu en une phrase

Un puzzle de logique en solo : on place des rennes sur une grille découpée en enclos de couleur. Il faut
**un renne par ligne, un par colonne et un par enclos**, et deux rennes ne doivent **jamais se toucher**.
On gagne des points pour chaque bonne pose et on en perd à chaque erreur. Le nombre de niveaux est
illimité et un classement compare les scores de toute la famille.

## Règles

Grille de **N × N** cases, découpée en **N enclos** (zones de couleur d'un seul tenant). Il faut placer
**N rennes** de sorte que :

1. il y a **exactement un renne par ligne** ;
2. il y a **exactement un renne par colonne** ;
3. il y a **exactement un renne par enclos** (couleur) ;
4. deux rennes ne sont **jamais voisins** : ni à l'horizontale, ni à la verticale, ni en diagonale (les
   8 cases autour d'un renne restent vides).

Chaque grille a **une solution unique**. C'est indispensable : une erreur se juge par rapport à cette
solution.

## Interaction

- **Clic simple** (ou toucher) : pose ou enlève une **croix** (simple note du joueur, ni comptée ni jugée).
- **Double clic** (ou double toucher) : pose un **renne**, que la case soit vide ou porte une croix.
  - Double clic = deux clics sur **la même case** en moins de ~300 ms (constante réglable). Gérer le
    toucher soi-même avec les événements pointer : ne pas compter sur l'événement `dblclick`, absent au
    doigt, et désactiver le zoom par double toucher sur la grille (`touch-action: manipulation`).
  - Pas de délai d'attente : le premier clic pose la croix tout de suite. Si un deuxième clic arrive à
    temps, la croix est remplacée par le renne. Le jeu reste ainsi réactif.
- Le renne posé est jugé immédiatement :
  - **la case est dans la solution** : le renne reste, il est verrouillé (les clics sur lui ne font plus
    rien) et on marque des points ;
  - **la case n'est pas dans la solution** : c'est une erreur. On perd des points, le renne tremble,
    devient rouge puis disparaît, et la case redevient une croix.
- Un bouton **« Effacer les croix »** vide toutes les croix du niveau en cours.
- Aucune aide automatique : le jeu ne grise pas les cases interdites, c'est au joueur de réfléchir.

## Score

- **Pas de temps**, ni chrono ni limite de temps.
- **+10 points** par renne bien placé.
- **−5 points** par erreur.
- Le **score total** s'additionne sur tous les niveaux joués. C'est ce score qui sert au classement.
- Le score total ne descend jamais sous 0.
- Les valeurs (+10 / −5) sont des constantes en tête du module, faciles à changer.

Pourquoi −5 : deviner au hasard doit coûter plus que réfléchir. Sur une ligne de 10 cases, un tir au hasard
rapporte en moyenne 0,1 × 10 − 0,9 × 5 = −3,5 points.

## Niveaux

- **Nombre de niveaux illimité**, aucune limite par jour. Quand un niveau est fini, on passe au suivant.
- **Même séquence pour tout le monde** : le niveau n est généré à partir d'une graine fixe (par exemple
  `rennes-<n>`) avec un générateur pseudo-aléatoire déterministe. Le niveau 12 est donc le même pour toute
  la famille, et le classement reste équitable.
- **La taille augmente** puis plafonne à **10 × 10** :

  | Niveaux | Taille |
  |---|---|
  | 1 à 3 | 5 × 5 |
  | 4 à 7 | 6 × 6 |
  | 8 à 12 | 7 × 7 |
  | 13 à 18 | 8 × 8 |
  | 19 à 25 | 9 × 9 |
  | 26 et + | 10 × 10 |

  (Barème indicatif, à mettre dans une table de constantes.)
- **Pas de passage de niveau** : un niveau commencé doit être fini. Sinon on pourrait sauter les niveaux
  difficiles.
- **Reprise** : si on quitte, on retrouve le niveau en cours tel qu'on l'a laissé (rennes posés, croix,
  score).

## Génération d'une grille (solution unique garantie)

1. **Placer les rennes** : tirer une permutation `p` de 0..N−1 (renne de la ligne i en colonne `p[i]`) avec
   `|p[i] − p[i+1]| > 1` pour toutes les lignes voisines. Cela suffit pour la règle « pas voisins »
   (les lignes et colonnes sont déjà distinctes).
2. **Faire pousser les enclos** : chaque renne est la graine d'un enclos. Agrandir les enclos case par case
   en tirant au hasard une case libre voisine d'un enclos, jusqu'à remplir la grille. Les enclos sont donc
   d'un seul tenant et contiennent chacun un renne.
3. **Vérifier l'unicité** avec un solveur (backtracking ligne par ligne, avec élagage sur colonnes, enclos
   et voisinage) qui s'arrête dès qu'il trouve **2 solutions**.
4. Si la grille a plusieurs solutions : retirer en tirant la suite du même générateur (rester déterministe),
   ou retoucher les frontières des enclos pour casser les solutions parasites, puis revérifier.
5. La génération d'un 10 × 10 doit rester **rapide** (moins de ~200 ms sur un téléphone). Si besoin, la faire
   hors du rendu (Web Worker ou découpage), ou pré-générer et mettre en cache.

**Tests unitaires obligatoires** pour le générateur :
- même graine = même grille (déterminisme) ;
- la solution respecte les 4 règles ;
- le solveur trouve exactement 1 solution ;
- chaque enclos est d'un seul tenant et il y a exactement N enclos.

## Écran de jeu

- En haut : **numéro du niveau**, **score total**, et le gain ou la perte sur le niveau en cours.
- Au centre : la grille, **carrée**, aussi grande que possible. Une case de 10 × 10 doit rester assez grande
  pour un doigt (minimum ~32 px sur téléphone).
- Enclos : **10 couleurs bien distinctes** en tons de Noël doux (rouge, vert sapin, or, bleu nuit, bordeaux,
  vert menthe, crème, cannelle, gris neige, prune). Les frontières entre enclos sont tracées en **trait
  épais**, pour qu'on ne dépende pas que de la couleur (daltonisme).
- **Renne** : petite tête de renne de face en SVG plat (bois, nez rouge), dans le style des jeux existants.
  Selon la règle du projet, le dessin va dans un **module partagé** (parts + composant). Si un renne
  existe déjà dans le village, le réutiliser au lieu de le redessiner.
- **Croix** : discrète, grise.
- **Fin de niveau** : les rennes sautillent, petite neige, son joyeux, puis le bouton « Niveau suivant ».
- Sons : pose réussie, erreur, niveau gagné (le projet a `@/lib/sound`, déjà utilisé par SnowballGame).
- Une petite **aide** (bouton « ? ») rappelle les 4 règles avec un schéma.

## Intégration dans le projet

Racine : `depoortere-christmas/app/`.

- **Ordinateur du bureau** :
  - `components/house/LaptopBrowser.tsx` : le bureau du PC a `DESK_ICONS = ["Internet", "Documents",
    "Photos", "Corbeille"]` (~l.19) et seule l'icône Internet fait quelque chose (~l.713). Ajouter une
    icône **« Rennes »** qui lance le jeu.
  - `components/house/Office.tsx` : composants `Laptop` (~l.787) et `LaptopZoomArt` (~l.1021), avec un état
    `pc` = lock | login | desktop. Le jeu n'est accessible qu'une fois le PC déverrouillé.
  - L'écran du PC est petit (160×100 en paysage, 100×150 en portrait, en unités SVG). Une grille 10 × 10 y
    serait illisible : ouvrir le jeu **en plein écran par-dessus la maison**, comme les autres jeux, et
    revenir au bureau du PC en quittant.
- **Registre des jeux** : `components/games/discovery.ts` (~l.6-11) déclare `traineau` et `boules`. Ajouter
  **`rennes`** (« Les Rennes »). Ouvrir le jeu doit appeler `discover` comme pour les autres jeux.
- **Lancement des autres jeux** : `app/page.tsx` (`openGame` ~l.85-90, rendu ~l.142-143). Réutiliser ce
  mécanisme plutôt qu'en créer un nouveau.
- **Scores et classement** : `components/games/GameOver.tsx`, `scoreRun.ts`, `ScoresBoard.tsx`. Pour les deux
  jeux existants, un score = une partie. Ici, le score est **cumulatif et sans fin** : adapter le classement
  pour qu'il montre le **score total** (et le niveau atteint) de chaque joueur. Vérifier d'abord si le
  classement est local ou partagé entre les membres de la famille (`pushProgress`), et l'utiliser pareil.
- **Sauvegarde** : niveau en cours, état de la grille (rennes, croix), score total. En `localStorage` comme
  les autres jeux, et dans la progression synchronisée si elle existe.
- Fichier principal suggéré : `components/games/RennesGame.tsx`, avec la logique pure (génération, solveur,
  score) à part dans `components/games/rennes/` pour pouvoir la tester sans interface.

## À ne pas faire

- Ne pas reprendre le nom, les chats, les graphismes ni le style d'un jeu existant du même genre
  (Meowdoku, Queens…). On reprend seulement la mécanique générale, habillée Noël.
- Pas de chrono, pas de limite de niveaux par jour, pas de publicité ni d'achat.
- Pas de grille au-delà de 10 × 10.
