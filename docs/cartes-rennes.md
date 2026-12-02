# Cartes à collectionner — les 9 rennes du Père Noël

Série de 9 cartes (numérotées `00X/009`), une par renne. Page provisoire : `/demo/carte`
(pas encore intégrée au jeu). Code : `app/components/cards/XmasCard.tsx`.

## La série

| N° | Renne | Nom anglais | Trait |
|---|---|---|---|
| 001 | Rudolph | Rudolph | guide le traîneau grâce à son nez lumineux — ✅ carte faite |
| 002 | Tornade | Dasher | le plus rapide — ✅ carte faite |
| 003 | Danseur | Dancer | le plus gracieux — ✅ carte faite |
| 004 | Furie | Prancer | le plus puissant — ✅ carte faite |
| 005 | Fringant | Vixen | le plus beau et rusé — ✅ carte faite |
| 006 | Comète | Comet | apporte le bonheur — ✅ carte faite |
| 007 | Cupidon | Cupid | apporte l'amour — ✅ carte faite |
| 008 | Tonnerre | Donner | le plus fort — ✅ carte faite |
| 009 | Éclair | Blitzen | apporte la lumière — ✅ carte faite |

Les 8 rennes d'origine viennent du poème *A Visit from St. Nicholas* (1823, domaine public).
Rudolph est un personnage protégé (marque / droits) : dessin original, usage familial.

## Une couleur de fond par type

Comme sur les vraies cartes, la couleur du fond indique le type (icône ronde à côté des PV).
Même bordure argentée et même mise en page pour toute la série, seule la couleur change.

| N° | Renne | Type | Couleur du fond | Icône |
|---|---|---|---|---|
| 001 | Rudolph | Lumière | rouge (sa couleur, faite) | étoile blanche sur disque ambré |
| 002 | Tornade | Vent | gris-bleu (fait) | rafales blanches sur disque gris-bleu |
| 003 | Danseur | Grâce | vert sapin (fait) | flocon blanc sur disque vert |
| 004 | Furie | Force | brun / ocre (fait) | éclat d'impact blanc sur disque ocre |
| 005 | Fringant | Ruse | violet (fait) | croissant de lune blanc sur disque violet |
| 006 | Comète | Étoile | bleu nuit (fait) | étoile filante blanche sur disque bleu |
| 007 | Cupidon | Amour | rose (fait) | cœur blanc sur disque rose |
| 008 | Tonnerre | Foudre | jaune moutarde (fait) | éclair blanc sur disque jaune |
| 009 | Éclair | Lumière | doré pâle (fait) | étoile blanche sur disque ambré (comme Rudolph) |

## Ce qui est décidé (d'après la carte de Rudolph)

- **Trois raretés, même illustration** : commune (reflet de lumière), rare (« faisceaux »,
  effet holo sur l'illustration), super rare (« radiant », losanges sur toute la carte).
  Symbole en bas : ● commune, ★ rare, ★★ super rare. Tirage de la rareté : hasard pur, décidé
  par le serveur une seule fois.
- **Mise en page « carte récente »** : bordure argentée fine, fond de la couleur du type
  (le même pour les trois raretés d'une carte), nom en haut à gauche (pas de « DE BASE »), PV + icône de type à droite,
  grande illustration, pastille d'infos (`N° 00X · espèce · taille · poids`), deux attaques
  sur le fond, bande faiblesse / résistance / retraite, texte d'ambiance encadré, pied de
  carte « Illus. Famille Depoortere » + `00X/009` + symbole de rareté.
- **Illustration** : images fournies (générées par une IA d'image), dans `public/cards/<carte>.jpg`,
  allégées (800 px de large, ~25-30 Ko) et affichées par `PictureArt` (XmasCard.tsx). Style commun,
  celui de Tonnerre : illustration vectorielle en aplats, ciel nuit bleu marine, montagnes en facettes,
  plaine enneigée, neige en points et traits diagonaux, une seule touche de lumière vive liée au type.
  Chaque renne a un physique différent (carrure, pelage, collier de poils, bois). Faits : Rudolph, Tornade, Danseur, Furie, Fringant, Comète, Cupidon, Éclair,
  Tonnerre (plus aucun dessin SVG fait à la main).
- **Effets holo** : adaptés de pokemon-cards-css (Simon Goellner, GPL-3.0), voir `NOTICE.md`.
  Le projet est sous GPL-3.0.

## Dans le jeu : l'album de collection

- **Où** : l'album est un livre de la bibliothèque du salon — **le livre violet sans liseré
  doré, 3e étagère** (le même pour tout le monde). Gros plan de la bibliothèque → glisser le
  doigt jusqu'à lui → lâcher : couverture « Album de collection » → toucher : il s'ouvre.
- **Dedans** : trois pages, **une par rareté** — « Communes ● », « Rares ★ », « Super rares ★★ »
  (onglets sous le compteur de la page de titre). Chaque page a les 9 pochettes des rennes ; un
  exemplaire rangé va dans la pochette de son renne **sur la page de sa rareté**. Un doublon exact
  (même renne, même rareté) s'empile dans la même pochette : petit badge « ×2 », « ×3 »…
  **Toucher une carte rangée la ressort en grand** (inclinable, effets holo) pour la regarder ;
  toucher à côté la range.
  À la première ouverture, une **carte de dos** est posée en bas à gauche de la page de titre : la
  toucher tire **un renne au hasard** (rareté habituelle) et le sort en grand ; il est rangé d'office
  sur la page de sa rareté (l'album s'y ouvre). Si c'est un renne déjà trouvé, c'est un doublon rangé.
  Ne se prend qu'une fois (objet `cadeau-album`). Les pochettes pas encore remplies sont vides (`?` + numéro).
- **Rareté** : tirée une seule fois, au hasard — 60 % commune, 30 % rare, 10 % super rare.
  Invités acceptés : tirée sur l'appareil (`cartes-collection` dans le localStorage), puis
  rattachée au compte à la connexion ; la première rareté reçue par le serveur est définitive.
- **Exemplaires** : on peut avoir plusieurs exemplaires d'une carte. Chacun a un identifiant unique
  (`u`) : le premier d'une carte est `first-<carte>` (sa rareté est celle de `cards`, fixée une fois),
  les suivants `c` + 12 caractères aléatoires. La fusion appareil / compte se fait par identifiant
  (rien n'est compté deux fois). Pensé pour les **échanges entre joueurs** (version future) : on
  transférera un exemplaire précis (son `u`) d'un compte à l'autre.
- **Données** : colonnes `Participant.cards` (JSON `{ id: { rarity, at } }`, premier exemplaire,
  migration `20261129100000_cards`), `Participant.copies` (JSON `[{ u, id, r }]`, exemplaires
  suivants, migration `20261129300000_copies`) et `Participant.items` (texte[], migration
  `20261129200000_items` : `cle-porte`, `boite-carte`, `rangee:<u>`, `sachet:<nom>`, `sachet-ouvert:<nom>`).
  Sur l'appareil : `cartes-collection`, `cartes-exemplaires`, `cartes-rangees`, `sachets-recus`,
  `sachets-ouverts` (effacés à la déconnexion, fusionnés à la connexion).
  Code : `app/components/cards/collection.ts` (liste, tirage, exemplaires), `boxCard.ts` (cartes cachées : boîte, page de titre),
  `pocket.ts` (exemplaires, poche, rangement), `sachets.ts`, `BoosterOpen.tsx` ; album dans
  `app/components/house/Bookcase.tsx`, poche dans `house/Pocket.tsx`.
- **Sachets de cartes** : la **première fois qu'on ouvre l'album**, un sachet neuf de 3 cartes arrive
  dans la **boîte aux lettres du village** (rien ne se voit de dehors : seul le petit drapeau s'agite un peu). La toucher
  ouvre le sachet (sinon elle ouvre la lettre au Père Noël, comme avant) : on le déchire, les
  3 cartes se révèlent une par une (« Nouvelle ! » ou « Doublon »), tirées au hasard parmi les
  cartes créées, avec la rareté habituelle. Elles vont dans la poche, à ranger dans l'album.
  Tout est enregistré dès la déchirure. Une carte jamais trouvée sortie d'un sachet devient son
  premier exemplaire. Pour offrir un autre sachet plus tard : `grantSachet("<nom>")` (sachets.ts)
  au bon moment du jeu (un nom = un sachet, reçu une seule fois).
- **Statistiques** : le panneau caché du village (3 tapes sur la porte de la maison tout à droite),
  **réservé à Xavier en production** (`lib/statsAccess.ts`, vérifié aussi par `/api/stats`), ouvert à
  tous en développement. Côté cartes : joueurs ayant au moins une carte et temps jusqu'à la 1re,
  raretés, nombre de joueurs par nombre de rennes différents (0 à 9) et collections complètes,
  exemplaires en circulation par renne et par rareté (le moins répandu en rouge), total des cartes,
  sachets reçus / ouverts, carte de la boîte prise, cartes pas encore rangées (poche). Chiffres anonymes.
- **Où trouver chaque carte** :
  - **Page de titre de l'album** : une carte de dos, **un renne au hasard**, rangée d'office (voir plus haut).
    Rudolph n'est plus offert d'office : avec les échanges, ça laisse plus de chances de compléter les collections ;
  - **Petite boîte du haut** de la pile de trois boîtes (2e étagère de la bibliothèque, à droite) :
    **une carte au hasard** parmi celles qui existent (comme dans un sachet), rareté habituelle, tirée
    au moment où on la prend. Gros plan de la bibliothèque → glisser jusqu'à la boîte → lâcher →
    toucher : elle s'ouvre, la carte est posée de dos sur le velours → la toucher la sort en grand
    (carte jamais trouvée : premier exemplaire ; sinon un doublon). Elle ne va **pas toute seule dans
    l'album** : elle part dans la **poche** (rond en haut à gauche, sous la clé), à faire glisser sur
    l'**album ouvert** ; lâchée ailleurs, elle revient dans la poche. La boîte ne se prend qu'une fois
    (objet `boite-carte`, code `cards/boxCard.ts`). « Rangée » est mémorisé sur l'appareil et sur le
    compte (objet `rangee:<exemplaire>`).
  - Les 9 rennes (001 Rudolph, 002 Tornade, 003 Danseur, 004 Furie, 005 Fringant, 006 Comète, 007 Cupidon, 008 Tonnerre, 009 Éclair) : dans les **sachets de cartes**
    ou la **boîte du haut** (au hasard).
  - **Buffet de la cuisine** : les 5 portes s'ouvrent (décor). Dans le 4e placard, la **boîte à biscuits**
    a le couvercle un peu soulevé, un coin de carte dépasse : toucher le haut du placard ouvre la boîte
    (la carte sort de dos), toucher encore la prend (**un renne au hasard**, part dans la poche) ; ensuite
    la boîte ne contient que des biscuits. Objet `buffet-carte` (`cards/boxCard.ts`).
  - **Horloge de la cuisine** : dans la boîte du bas de la bibliothèque, une **clé en laiton** (clé de
    remontoir, elle n'ouvre pas la porte du bureau). L'horloge marche jusqu'au **12 décembre** : ce jour-là
    elle s'arrête pour tout le monde (aiguilles figées sur 9 h 12, balancier immobile, plus de tic-tac).
    Avant, la clé glissée sur le cadran est refusée (« L'horloge est déjà remontée. »). Arrêtée, la clé se
    plante dans le trou de remontoir et tourne trois fois, l'horloge sonne trois coups et repart, **un renne
    au hasard, toujours Super rare** (en attendant une nouvelle carte spéciale prévue pour le 12/12) tombe au
    fond du coffre du balancier et la porte vitrée s'ouvre.
    En développement, un bouton « ⏸ Horloge » (cuisine, à gauche du son) simule l'arrêt et remet
    l'horloge à zéro pour le compte (`DELETE /api/progress?only=horloge`).
    La toucher la sort en grand ; elle part dans la poche. La porte se referme alors et la clé, restée
    plantée dans le cadran (elle a quitté la poche), disparaît.
    Objets `horloge-remontee` et `horloge-carte` (code `house/clock.ts`, `cards/boxCard.ts`).
  - **Coffre-fort du salon** (derrière le tableau pivotant, combinaison) : sur l'étagère, la clé dorée du
    bureau et, debout de dos, **la carte spéciale 010 Père Noël** (type Temps, toujours Super rare, bordure
    dorée). Jamais tirée au hasard (sachets, boîtes), elle se range dans sa pochette dorée en haut de la
    **page de titre** de l'album (`SPECIAL_CARD`, collection.ts). Objet `coffre-carte` (`cards/boxCard.ts`).
  (Le dessin de clé en argent `DoorKeyArt` est gardé pour la future clé du bureau.)
- **Ajouter une carte** (id en lettres a-z seulement) : son id dans `REINDEER_IDS` et à sa place dans `ALBUM` (collection.ts) ;
  elle sort alors au hasard comme les autres (sachets, boîte, page de titre de l'album) ;
  ses textes et couleurs dans `CARD_DEFS` (`XmasCard.tsx`), son icône de type dans `TypeIcon`, son
  illustration dans `public/cards/<id>.jpg` (800 px de large, recadrée au format de la carte). Page de démo : `/demo/carte` (boutons pour changer de carte).
