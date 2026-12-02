"use client";

import { useSyncExternalStore } from "react";
import { PROGRESS_EVENT, pushProgress } from "../session/progressPush";
import { BUFFET_CARD_ITEM, BUFFET_CARD_STORAGE, SAFE_CARD_ITEM, SAFE_CARD_STORAGE, DESK_CARD_ITEM, DESK_CARD_STORAGE, TOWEL_CARD_ITEM, TOWEL_CARD_STORAGE, ALBUM_GIFT_ITEM, ALBUM_GIFT_STORAGE, BOX_CARD_ITEM, BOX_CARD_STORAGE, CLOCK_CARD_ITEM, CLOCK_CARD_STORAGE } from "../session/items";
import { REINDEER_IDS, SPECIAL_CARD, SPECIAL_RARITY, CARDS_KEY, firstUid, newUid, readCollection, rollRarity, type CardRarity } from "./collection";
import { addCopies, fileCopy } from "./pocket";

// Cartes cachées qu'on ne prend qu'une fois : une carte au hasard parmi celles qui existent (comme
// dans un sachet), avec la rareté habituelle, tirée au moment où on la prend.
//  - carte jamais trouvée : elle devient son premier exemplaire (rareté fixée) ;
//  - carte déjà trouvée : un doublon de plus.
// Mémorisé sur l'appareil et sur le compte (un objet par cachette).
//  - boîte du haut de la bibliothèque (objet "boite-carte") : la carte part dans la poche, à ranger ;
//  - carte de dos sur la page de titre de l'album (objet "cadeau-album") : rangée d'office dans l'album.

type Taken = { card: string; rarity: CardRarity; isNew: boolean };

// fixed : carte et/ou rareté imposées (carte spéciale, renne toujours radiant) ; sinon un renne au hasard,
// rareté habituelle
function hiddenCard(item: string, storage: string, fileInAlbum: boolean, fixed?: { card?: string; rarity?: CardRarity }) {
  const listeners = new Set<() => void>();
  const read = () => {
    try {
      return localStorage.getItem(storage) === "1";
    } catch {
      return false;
    }
  };
  const take = (): Taken => {
    const card = fixed?.card ?? REINDEER_IDS[Math.floor(Math.random() * REINDEER_IDS.length)];
    const rarity = fixed?.rarity ?? rollRarity();
    const mine = readCollection();
    const isNew = !mine[card];
    let u = firstUid(card);
    if (isNew) {
      try {
        localStorage.setItem(CARDS_KEY, JSON.stringify({ ...mine, [card]: rarity }));
      } catch {}
      pushProgress({ cards: { [card]: rarity } });
    } else {
      u = newUid();
      addCopies([{ u, id: card, r: rarity }]);
    }
    if (fileInAlbum) fileCopy(u);
    try {
      localStorage.setItem(storage, "1");
    } catch {}
    pushProgress({ items: [item] });
    listeners.forEach((f) => f());
    window.dispatchEvent(new Event(PROGRESS_EVENT));
    return { card, rarity, isNew };
  };
  /** la carte a-t-elle déjà été prise ? */
  const useTaken = () =>
    useSyncExternalStore(
      (f) => {
        listeners.add(f);
        window.addEventListener(PROGRESS_EVENT, f);
        return () => {
          listeners.delete(f);
          window.removeEventListener(PROGRESS_EVENT, f);
        };
      },
      read,
      () => false,
    );
  return { take, useTaken };
}

const box = hiddenCard(BOX_CARD_ITEM, BOX_CARD_STORAGE, false);
export const takeBoxCard = box.take;
export const useBoxCardTaken = box.useTaken;

const albumGift = hiddenCard(ALBUM_GIFT_ITEM, ALBUM_GIFT_STORAGE, true);
export const takeAlbumGift = albumGift.take;
export const useAlbumGiftTaken = albumGift.useTaken;

// derrière la porte de l'horloge de la cuisine (remontée avec la clé en laiton, à partir du 12/12) : un
// renne au hasard, toujours radiant, qui part dans la poche — en attendant une nouvelle carte spéciale
// (la 010 est désormais dans le coffre-fort du salon)
const clockCard = hiddenCard(CLOCK_CARD_ITEM, CLOCK_CARD_STORAGE, false, { rarity: "radiant" });
export const takeClockCard = clockCard.take;
export const useClockCardTaken = clockCard.useTaken;

// dans le coffre-fort du salon (derrière le tableau, combinaison) : la carte spéciale 010 (le Père Noël),
// toujours radiante, qui part dans la poche
const safeCard = hiddenCard(SAFE_CARD_ITEM, SAFE_CARD_STORAGE, false, { card: SPECIAL_CARD, rarity: SPECIAL_RARITY });
export const takeSafeCard = safeCard.take;
export const useSafeCardTaken = safeCard.useTaken;

// dans le tiroir central du bureau (le meuble, dans la pièce « bureau ») : un renne au hasard, rareté
// habituelle, qui part dans la poche
const deskCard = hiddenCard(DESK_CARD_ITEM, DESK_CARD_STORAGE, false);
export const takeDeskCard = deskCard.take;
export const useDeskCardTaken = deskCard.useTaken;

// glissée entre deux serviettes pliées du meuble-lavabo (salle de bain, porte de gauche) : seul un coin
// dépasse ; un renne au hasard, rareté habituelle, qui part dans la poche
const towelCard = hiddenCard(TOWEL_CARD_ITEM, TOWEL_CARD_STORAGE, false);
export const takeTowelCard = towelCard.take;
export const useTowelCardTaken = towelCard.useTaken;

// dans la boîte à biscuits du buffet de la cuisine (4e placard) : un renne au hasard, qui part dans la poche
const buffetCard = hiddenCard(BUFFET_CARD_ITEM, BUFFET_CARD_STORAGE, false);
export const takeBuffetCard = buffetCard.take;
export const useBuffetCardTaken = buffetCard.useTaken;
