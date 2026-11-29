// Objets du jeu sauvegardés sur le compte (colonne Participant.items), comme les cartes :
//  - "cle-porte" : la clé de remontoir (horloge), prise dans la boîte du bas de la bibliothèque
//    (ancien nom gardé pour les sauvegardes : ce n'est pas la clé du bureau) ;
//  - "horloge-remontee" : la clé en laiton a remonté l'horloge de la cuisine (la clé reste plantée
//    dans le cadran et quitte la poche ; la trappe du balancier est ouverte) ;
//  - "horloge-carte" : la carte (au hasard) cachée derrière la trappe de l'horloge a été prise ;
//  - "buffet-carte" : la carte (au hasard) cachée dans la boîte à biscuits du buffet de la cuisine a été prise ;
//  - "boite-carte" : la carte (au hasard) de la boîte du haut de la bibliothèque a été prise ;
//  - "cadeau-album" : la carte (au hasard) posée de dos sur la page de titre de l'album a été prise ;
//  - "rangee:<exemplaire>" : un exemplaire de carte rangé dans l'album (glissé depuis la poche) ;
//  - "sachet:<nom>" / "sachet-ouvert:<nom>" : sachet de cartes reçu dans la boîte aux lettres / ouvert.
// Fichier partagé navigateur / serveur : pas de "use client", pas d'accès au DOM au chargement.

import { validUid } from "../cards/collection";

export const DOOR_KEY_ITEM = "cle-porte";
export const BOX_CARD_ITEM = "boite-carte";
export const ALBUM_GIFT_ITEM = "cadeau-album";
export const CLOCK_WOUND_ITEM = "horloge-remontee";
export const CLOCK_CARD_ITEM = "horloge-carte";
export const BUFFET_CARD_ITEM = "buffet-carte";
export const filedItem = (copyUid: string) => `rangee:${copyUid}`;
export const sachetItem = (name: string) => `sachet:${name}`;
export const sachetOpenedItem = (name: string) => `sachet-ouvert:${name}`;

const SACHET = /^sachet(-ouvert)?:[a-z0-9-]{1,24}$/;

/** objet connu (le serveur refuse le reste) */
export function validItem(x: unknown): x is string {
  if (typeof x !== "string") return false;
  if (x === DOOR_KEY_ITEM || x === BOX_CARD_ITEM || x === ALBUM_GIFT_ITEM || x === CLOCK_WOUND_ITEM || x === CLOCK_CARD_ITEM || x === BUFFET_CARD_ITEM) return true;
  if (x.startsWith("rangee:")) return validUid(x.slice("rangee:".length));
  return SACHET.test(x);
}

// clés de l'appareil (localStorage) où le jeu lit ces objets
export const DOOR_KEY_STORAGE = "salon-cle-porte";
export const BOX_CARD_STORAGE = "salon-boite-carte";
export const ALBUM_GIFT_STORAGE = "album-cadeau";
export const CLOCK_WOUND_STORAGE = "cuisine-horloge-remontee";
export const CLOCK_CARD_STORAGE = "cuisine-horloge-carte";
export const BUFFET_CARD_STORAGE = "cuisine-buffet-carte";
export const FILED_STORAGE = "cartes-rangees";
export const SACHETS_STORAGE = "sachets-recus";
export const SACHETS_OPENED_STORAGE = "sachets-ouverts";
