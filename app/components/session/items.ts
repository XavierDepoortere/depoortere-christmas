// Objets du jeu sauvegardés sur le compte (colonne Participant.items), comme les cartes :
//  - "cle-porte" : la clé de remontoir (horloge), prise dans la boîte du bas de la bibliothèque
//    (ancien nom gardé pour les sauvegardes : ce n'est pas la clé du bureau) ;
//  - "horloge-remontee" : la clé en laiton a remonté l'horloge de la cuisine (la clé reste plantée
//    dans le cadran et quitte la poche ; la trappe du balancier est ouverte) ;
//  - "horloge-carte" : la carte (au hasard) cachée derrière la trappe de l'horloge a été prise ;
//  - "coffre-carte" : la carte spéciale 010 (Père Noël), dans le coffre-fort du salon, a été prise ;
//  - "bureau-tiroir-carte" : la carte (au hasard) du tiroir central du bureau a été prise ;
//  - "serviettes-carte" : la carte (au hasard) glissée entre les serviettes du meuble-lavabo a été prise ;
//  - "buffet-carte" : la carte (au hasard) cachée dans la boîte à biscuits du buffet de la cuisine a été prise ;
//  - "boite-carte" : la carte (au hasard) de la boîte du haut de la bibliothèque a été prise ;
//  - "cadeau-album" : la carte (au hasard) posée de dos sur la page de titre de l'album a été prise ;
//  - "tableau-ouvert" : le tableau du salon a été ouvert avec la clé en laiton (coffre-fort visible) ;
//  - "cle-bureau" : la clé dorée du bureau a été prise dans le coffre-fort du salon (elle est dans la poche) ;
//  - "coffre-ouvert" : le coffre-fort derrière le tableau du salon a été ouvert avec la bonne combinaison ;
//  - "ordinateur-deverrouille" : le bon mot de passe a été tapé sur l'ordinateur du bureau (plus demandé ensuite) ;
//  - "jeu-restaure" : le jeu sans nom (« .exe ») a été restauré de la corbeille vers Documents (ordinateur du bureau) ;
//  - "jeu-renomme" : ce fichier a reçu son vrai nom (Enclos) : l'icône du renne apparaît, le jeu se lance ;
//  - "corbeille-videe" : la corbeille de l'ordinateur du bureau a été vidée ;
//  - "jeu-supprime" : … alors que le jeu sans nom y était encore : il est perdu pour de bon ;
//  - "loupe" : la loupe a été prise dans le meuble d'angle du couloir (elle est dans la poche) ;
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
export const SAFE_CARD_ITEM = "coffre-carte";
export const DESK_CARD_ITEM = "bureau-tiroir-carte";
export const TOWEL_CARD_ITEM = "serviettes-carte";
export const PAINTING_OPEN_ITEM = "tableau-ouvert";
export const MAGNIFIER_ITEM = "loupe";
export const SAFE_OPEN_ITEM = "coffre-ouvert";
export const OFFICE_KEY_ITEM = "cle-bureau";
export const OFFICE_OPEN_ITEM = "bureau-ouvert";
export const PC_UNLOCKED_ITEM = "ordinateur-deverrouille";
export const GAME_RESTORED_ITEM = "jeu-restaure";
export const GAME_NAMED_ITEM = "jeu-renomme";
export const BIN_EMPTIED_ITEM = "corbeille-videe";
export const GAME_DELETED_ITEM = "jeu-supprime";
export const filedItem = (copyUid: string) => `rangee:${copyUid}`;
export const sachetItem = (name: string) => `sachet:${name}`;
export const sachetOpenedItem = (name: string) => `sachet-ouvert:${name}`;

const SACHET = /^sachet(-ouvert)?:[a-z0-9-]{1,24}$/;

/** objet connu (le serveur refuse le reste) */
export function validItem(x: unknown): x is string {
  if (typeof x !== "string") return false;
  if (x === DOOR_KEY_ITEM || x === BOX_CARD_ITEM || x === ALBUM_GIFT_ITEM || x === CLOCK_WOUND_ITEM || x === CLOCK_CARD_ITEM || x === BUFFET_CARD_ITEM || x === SAFE_CARD_ITEM || x === DESK_CARD_ITEM || x === TOWEL_CARD_ITEM || x === PAINTING_OPEN_ITEM || x === MAGNIFIER_ITEM || x === SAFE_OPEN_ITEM || x === OFFICE_KEY_ITEM || x === OFFICE_OPEN_ITEM || x === PC_UNLOCKED_ITEM || x === GAME_RESTORED_ITEM || x === GAME_NAMED_ITEM || x === BIN_EMPTIED_ITEM || x === GAME_DELETED_ITEM) return true;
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
export const SAFE_CARD_STORAGE = "salon-coffre-carte";
export const DESK_CARD_STORAGE = "bureau-tiroir-carte";
export const TOWEL_CARD_STORAGE = "sdb-serviettes-carte";
export const PAINTING_OPEN_STORAGE = "salon-tableau-ouvert";
export const MAGNIFIER_STORAGE = "couloir-loupe";
export const SAFE_OPEN_STORAGE = "salon-coffre-ouvert";
export const OFFICE_KEY_STORAGE = "salon-cle-bureau";
export const OFFICE_OPEN_STORAGE = "salon-bureau-ouvert";
export const PC_UNLOCKED_STORAGE = "bureau-ordinateur-deverrouille";
export const GAME_RESTORED_STORAGE = "bureau-jeu-restaure";
export const GAME_NAMED_STORAGE = "bureau-jeu-renomme";
export const BIN_EMPTIED_STORAGE = "bureau-corbeille-videe";
export const GAME_DELETED_STORAGE = "bureau-jeu-supprime";
export const FILED_STORAGE = "cartes-rangees";
export const SACHETS_STORAGE = "sachets-recus";
export const SACHETS_OPENED_STORAGE = "sachets-ouverts";
