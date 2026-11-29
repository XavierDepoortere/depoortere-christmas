# Licence et crédits

Ce projet est distribué sous la licence **GNU GPL version 3** (voir `LICENSE`).

## Code tiers

- **pokemon-cards-css** — Simon Goellner ([@simeydotme](https://github.com/simeydotme)),
  licence GPL-3.0 : https://github.com/simeydotme/pokemon-cards-css
  Repris et adapté dans `app/components/cards/XmasCard.tsx` : logique d'inclinaison à ressorts
  et effets holographiques « regular holo » (faisceaux) et « radiant holo ».
  Modifications (novembre 2026) : portage de Svelte vers React, ressorts réécrits sans
  dépendance, sélecteurs et zones adaptés à nos cartes. Les images de textures du projet
  d'origine ne sont **pas** reprises : elles sont remplacées par des textures générées
  (`app/components/cards/holoTextures.ts`).

Les dessins (renne, cuisine, salon, village…) sont originaux et propres à ce projet.
