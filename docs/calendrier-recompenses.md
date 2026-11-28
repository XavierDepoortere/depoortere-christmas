# Calendrier de l'Avent — récompenses actuelles

Chaque case ouverte du calendrier (sur l'étagère de la cuisine de Noël) ajoute un élément de décor dans la cuisine.
Les cases ouvertes sont mémorisées sur l'appareil ; le nouvel objet apparaît en fondu en revenant dans la cuisine.

- Données : `app/components/advent/gifts.ts` (`READY_GIFT_DAYS`, `ADVENT_GIFTS`)
- Dessins dans la cuisine : `app/components/house/KitchenGifts.tsx`
- Gros plans : `app/components/house/KitchenCloseups.tsx`

## Cases définies

| Case | Cadeau | Emplacement dans la cuisine | Gros plan | Animation / détail |
|---|---|---|---|---|
| 1 | 🎄 Sapin nu (identique à celui du salon, sans décoration) | Tout à droite, après la table (arrêt « tout à droite » sur mobile) | — | — |
| 2 | 🎀 Décorations du sapin : guirlande dorée + 10 boules | Sur le sapin | — | Les boules scintillent doucement |
| 3 | ⭐ Étoile du sapin | Au sommet du sapin | — | Apparaît en tournoyant, brille |
| 4 | 🧦 Deux chaussettes tricotées (rouge / verte, revers en fourrure, bande jacquard à flocons, grelot) | Suspendues sous la hotte | ✅ | Se balancent doucement |
| 5 | ⛄ Bonhomme de neige en peluche | Au bout du plan de travail | ✅ | Fourrure duveteuse, yeux boutons, écharpe tricotée, étiquette « fait main » |
| 6 | 🎅 Saint Nicolas en pain d'épices | Étagère du haut, à droite (à la place de l'ancien bocal) | ✅ | Biscuit en relief, glaçage royal, mitre et chape rouges, crosse dorée |
| 7 | 🦌 Manique en forme de renne | Suspendue à la guirlande d'oranges de la hotte, entre les deux chaussettes | ✅ | Tissu matelassé, bois en feutrine, nez pompon, poignet vichy ; se balance doucement |
| 8 | 🔮 Boule à neige | Étagère basse, à droite du calendrier | ✅ interactif | Gros plan = la boule à neige de la démo : toucher / glisser / secouer le téléphone |
| 9 | 💌 Cartes de vœux sur une ficelle | Au-dessus de la table | ✅ | 5 cartes avec pinces à linge : Joyeux Noël, Meilleurs vœux, Douce nuit, Bonne année 2027, Paix et joie |
| 10 | 🪖 Casse-noisette en bois | Étagère du haut, au milieu (à la place de l'ancienne boîte verte) | ✅ | Shako à plumet, veste rouge à brandebourgs, mâchoire à grandes dents, sabre, levier dans le dos |
| 11 | 🎀 Gros nœuds rouges | Sur les dossiers des deux chaises | ✅ | Ruban satiné à surpiqûres dorées, pans en queue d'aronde, brin de houx |
| 12 | 🔔 Clochettes dorées | Au milieu de la tringle des rideaux | ✅ | Deux clochettes sur un nœud de velours ; tintent de temps en temps |
| 13 | 🪧 Pancarte « La cuisine du Père Noël » | Au-dessus de la fenêtre | ✅ | Planches de bois, cordes et clous, neige sur le dessus, houx, guirlande lumineuse qui clignote |
| 14 | 🐶 Chiot en bonnet qui dort dans son panier | Au sol, sous la table | ✅ | Panier en osier, coussin écossais, tête posée sur les pattes, bonnet de Père Noël ; il respire et fait des « z » |
| 15 | 🕯️ Lanterne de Sainte-Lucie | Sur le rebord de la fenêtre, à droite du poinsettia | ✅ | Lanterne noire en fer, bougie dont la flamme vacille, halo doré, nœud rouge, brin d'airelles |
| 16 | 🧣 Torchon de Noël | Plié sur la poignée du four (poignée passée en haut de la porte) | ✅ | Lin écru, renne rouge brodé, flocons verts, rayures rouge et vert, franges |
| 17 | 🚂 Petit train de Noël | Au sol, sur un circuit ovale entre la table et le sapin | ✅ | Locomotive qui fume, wagon cadeau, wagon sapin, fourgon de queue ; il tourne en continu |
| 18 | 🔴 Guirlande de canneberges | Deux festons sous l'étagère basse | ✅ | Canneberges sur un fil, attaches en houx avec petit nœud rouge |
| 19 | 💡 Guirlande lumineuse | Autour de la fenêtre (côtés et haut) | ✅ | Ampoules multicolores qui clignotent |
| 20 | 🍬 Pot de sucres d'orge | Étagère du haut, à gauche (le bocal ne fait plus partie du décor fixe) | ✅ | Bocal en verre, cannes rouges et vertes, bonbons à la menthe, ruban rouge, étiquette en kraft |
| 21 | 🏠 Maison en pain d'épices | Sur le plan de travail, sous les casseroles (ne fait plus partie du décor fixe) | ✅ | Toit en chocolat glacé, cheminée, fenêtres éclairées, porte à couronne, sucres d'orge, bonbons, sapin en meringue |

## Cases à définir

| Case | Cadeau |
|---|---|
| 22 → 24 | à définir (pour l'instant : message du jour, sans cadeau) |

## Notes

- Dans les gros plans, toucher l'objet ne ferme pas la vue (la boule à neige se manipule) : on ferme en touchant autour ou avec ✕.
- Pour tester avant décembre : le curseur « Aperçu (démo) » du calendrier simule la date ; le bouton « Réinitialiser (tests) » du tableau des scores (salon) referme aussi les cases.
