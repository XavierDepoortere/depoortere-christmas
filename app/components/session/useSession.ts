"use client";

import { useCallback, useEffect, useState } from "react";
import { OPENED_KEY } from "../advent/gifts";
import { CLUE_KEY, DISCOVERY_KEY } from "../games/discovery";
import { PENDING_KEY as ENCLOS_PENDING_KEY, SAVE_KEY as ENCLOS_SAVE_KEY } from "../games/rennes/constants.ts";
import { CARDS_KEY, readCollection, validCopy, type Copy } from "../cards/collection";
import { COPIES_STORAGE, GONE_STORAGE, readFiled, readStoredCopies } from "../cards/pocket";
import { ALBUM_GIFT_ITEM, ALBUM_GIFT_STORAGE, BOX_CARD_ITEM, BUFFET_CARD_ITEM, BUFFET_CARD_STORAGE, SAFE_CARD_ITEM, SAFE_CARD_STORAGE, DESK_CARD_ITEM, DESK_CARD_STORAGE, TOWEL_CARD_ITEM, TOWEL_CARD_STORAGE, CLOCK_CARD_ITEM, CLOCK_CARD_STORAGE, CLOCK_WOUND_ITEM, CLOCK_WOUND_STORAGE, BOX_CARD_STORAGE, DOOR_KEY_ITEM, DOOR_KEY_STORAGE, FILED_STORAGE, MAGNIFIER_ITEM, MAGNIFIER_STORAGE, SAFE_OPEN_ITEM, SAFE_OPEN_STORAGE, OFFICE_KEY_ITEM, OFFICE_KEY_STORAGE, OFFICE_OPEN_ITEM, OFFICE_OPEN_STORAGE, PC_UNLOCKED_ITEM, PC_UNLOCKED_STORAGE, GAME_RESTORED_ITEM, GAME_RESTORED_STORAGE, GAME_NAMED_ITEM, GAME_NAMED_STORAGE, BIN_EMPTIED_ITEM, BIN_EMPTIED_STORAGE, GAME_DELETED_ITEM, GAME_DELETED_STORAGE, PAINTING_OPEN_ITEM, PAINTING_OPEN_STORAGE, SACHETS_OPENED_STORAGE, SACHETS_STORAGE, filedItem, sachetItem, sachetOpenedItem, validItem } from "./items";
import { PROGRESS_EVENT, pushProgress, setProgressLoggedIn } from "./progressPush";

export type Me = {
  id: string;
  name: string;
  openedDays: number[];
  discoveredGames: string[];
  clueFound: boolean;
  cards?: Record<string, string>;
  items?: string[];
  copies?: Copy[];
  /** compte invité : garde sa progression, hors tirage et idées cadeaux */
  isGuest?: boolean;
  /** exemplaires partis dans un échange (laBonneCarte) */
  gone?: string[];
};

/** à déclencher (window) pour relire le compte depuis le serveur, ex. après un échange de cartes */
export const SESSION_REFRESH_EVENT = "xmas-session-refresh";

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);

function readArr<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// Fusionne la progression du compte et celle de l'appareil (union), dans les deux sens :
// le calendrier et les jeux continuent de lire le localStorage, et le serveur apprend ce
// qui avait été débloqué ici avant la connexion.
function mergeProgress(me: Me) {
  const days = [...new Set([...readArr<number>(OPENED_KEY), ...me.openedDays])];
  const games = [...new Set([...readArr<string>(DISCOVERY_KEY), ...me.discoveredGames])];
  const clue = me.clueFound || localStorage.getItem(CLUE_KEY) === "1";
  // cartes : celles du compte priment (leur rareté est déjà fixée), on ajoute celles de l'appareil
  const cards = { ...readCollection(), ...(me.cards ?? {}) };
  localStorage.setItem(CARDS_KEY, JSON.stringify(cards));
  // doublons de cartes : union par identifiant d'exemplaire (ceux du compte priment)
  const serverCopies = (me.copies ?? []).filter(validCopy).filter((c) => !c.u.startsWith("first-"));
  // (ceux partis dans un échange sont oubliés : l'appareil ne les rend pas au compte)
  // (la liste du compte fait foi : une carte rendue après une offre refusée en sort)
  const gone = new Set(me.gone ?? []);
  localStorage.setItem(GONE_STORAGE, JSON.stringify([...gone]));
  const known = new Set([...serverCopies.map((c) => c.u), ...gone]);
  const copies = [...serverCopies, ...readStoredCopies().filter((c) => !known.has(c.u))];
  localStorage.setItem(COPIES_STORAGE, JSON.stringify(copies));
  // objets (clé, cartes rangées, sachets) : union de l'appareil et du compte
  const localItems = [
    ...(localStorage.getItem(DOOR_KEY_STORAGE) === "1" ? [DOOR_KEY_ITEM] : []),
    ...(localStorage.getItem(BOX_CARD_STORAGE) === "1" ? [BOX_CARD_ITEM] : []),
    ...(localStorage.getItem(ALBUM_GIFT_STORAGE) === "1" ? [ALBUM_GIFT_ITEM] : []),
    ...(localStorage.getItem(CLOCK_WOUND_STORAGE) === "1" ? [CLOCK_WOUND_ITEM] : []),
    ...(localStorage.getItem(CLOCK_CARD_STORAGE) === "1" ? [CLOCK_CARD_ITEM] : []),
    ...(localStorage.getItem(BUFFET_CARD_STORAGE) === "1" ? [BUFFET_CARD_ITEM] : []),
    ...(localStorage.getItem(SAFE_CARD_STORAGE) === "1" ? [SAFE_CARD_ITEM] : []),
    ...(localStorage.getItem(DESK_CARD_STORAGE) === "1" ? [DESK_CARD_ITEM] : []),
    ...(localStorage.getItem(TOWEL_CARD_STORAGE) === "1" ? [TOWEL_CARD_ITEM] : []),
    ...(localStorage.getItem(PAINTING_OPEN_STORAGE) === "1" ? [PAINTING_OPEN_ITEM] : []),
    ...(localStorage.getItem(MAGNIFIER_STORAGE) === "1" ? [MAGNIFIER_ITEM] : []),
    ...(localStorage.getItem(SAFE_OPEN_STORAGE) === "1" ? [SAFE_OPEN_ITEM] : []),
    ...(localStorage.getItem(OFFICE_KEY_STORAGE) === "1" ? [OFFICE_KEY_ITEM] : []),
    ...(localStorage.getItem(OFFICE_OPEN_STORAGE) === "1" ? [OFFICE_OPEN_ITEM] : []),
    ...(localStorage.getItem(PC_UNLOCKED_STORAGE) === "1" ? [PC_UNLOCKED_ITEM] : []),
    ...(localStorage.getItem(GAME_RESTORED_STORAGE) === "1" ? [GAME_RESTORED_ITEM] : []),
    ...(localStorage.getItem(GAME_NAMED_STORAGE) === "1" ? [GAME_NAMED_ITEM] : []),
    ...(localStorage.getItem(BIN_EMPTIED_STORAGE) === "1" ? [BIN_EMPTIED_ITEM] : []),
    ...(localStorage.getItem(GAME_DELETED_STORAGE) === "1" ? [GAME_DELETED_ITEM] : []),
    ...readFiled().map(filedItem),
    ...readArr<string>(SACHETS_STORAGE).map(sachetItem),
    ...readArr<string>(SACHETS_OPENED_STORAGE).map(sachetOpenedItem),
  ];
  const items = [...new Set([...localItems, ...(me.items ?? [])])]
    .filter(validItem)
    .filter((i) => !(i.startsWith("rangee:") && gone.has(i.slice("rangee:".length))));
  const after = (prefix: string) => items.filter((i) => i.startsWith(prefix)).map((i) => i.slice(prefix.length));
  if (items.includes(DOOR_KEY_ITEM)) localStorage.setItem(DOOR_KEY_STORAGE, "1");
  if (items.includes(BOX_CARD_ITEM)) localStorage.setItem(BOX_CARD_STORAGE, "1");
  if (items.includes(ALBUM_GIFT_ITEM)) localStorage.setItem(ALBUM_GIFT_STORAGE, "1");
  if (items.includes(CLOCK_WOUND_ITEM)) localStorage.setItem(CLOCK_WOUND_STORAGE, "1");
  if (items.includes(CLOCK_CARD_ITEM)) localStorage.setItem(CLOCK_CARD_STORAGE, "1");
  if (items.includes(BUFFET_CARD_ITEM)) localStorage.setItem(BUFFET_CARD_STORAGE, "1");
  if (items.includes(SAFE_CARD_ITEM)) localStorage.setItem(SAFE_CARD_STORAGE, "1");
  if (items.includes(DESK_CARD_ITEM)) localStorage.setItem(DESK_CARD_STORAGE, "1");
  if (items.includes(TOWEL_CARD_ITEM)) localStorage.setItem(TOWEL_CARD_STORAGE, "1");
  if (items.includes(PAINTING_OPEN_ITEM)) localStorage.setItem(PAINTING_OPEN_STORAGE, "1");
  if (items.includes(MAGNIFIER_ITEM)) localStorage.setItem(MAGNIFIER_STORAGE, "1");
  if (items.includes(SAFE_OPEN_ITEM)) localStorage.setItem(SAFE_OPEN_STORAGE, "1");
  if (items.includes(OFFICE_KEY_ITEM)) localStorage.setItem(OFFICE_KEY_STORAGE, "1");
  if (items.includes(OFFICE_OPEN_ITEM)) localStorage.setItem(OFFICE_OPEN_STORAGE, "1");
  if (items.includes(PC_UNLOCKED_ITEM)) localStorage.setItem(PC_UNLOCKED_STORAGE, "1");
  if (items.includes(GAME_RESTORED_ITEM)) localStorage.setItem(GAME_RESTORED_STORAGE, "1");
  if (items.includes(GAME_NAMED_ITEM)) localStorage.setItem(GAME_NAMED_STORAGE, "1");
  if (items.includes(BIN_EMPTIED_ITEM)) localStorage.setItem(BIN_EMPTIED_STORAGE, "1");
  if (items.includes(GAME_DELETED_ITEM)) localStorage.setItem(GAME_DELETED_STORAGE, "1");
  localStorage.setItem(FILED_STORAGE, JSON.stringify(after("rangee:")));
  localStorage.setItem(SACHETS_STORAGE, JSON.stringify(after("sachet:")));
  localStorage.setItem(SACHETS_OPENED_STORAGE, JSON.stringify(after("sachet-ouvert:")));
  localStorage.setItem(OPENED_KEY, JSON.stringify(days));
  localStorage.setItem(DISCOVERY_KEY, JSON.stringify(games));
  if (clue) localStorage.setItem(CLUE_KEY, "1");
  if (!localStorage.getItem("pseudo")) localStorage.setItem("pseudo", cap(me.name));
  pushProgress({ openedDays: days, discoveredGames: games, clueFound: clue, cards, items, copies });
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

// À la déconnexion, l'appareil oublie la progression (elle est gardée sur le compte) :
// la personne suivante sur ce téléphone ne récupère pas les jeux débloqués par la précédente.
function clearLocalProgress() {
  [OPENED_KEY, DISCOVERY_KEY, CLUE_KEY, CARDS_KEY, DOOR_KEY_STORAGE, BOX_CARD_STORAGE, ALBUM_GIFT_STORAGE, CLOCK_WOUND_STORAGE, CLOCK_CARD_STORAGE, BUFFET_CARD_STORAGE, SAFE_CARD_STORAGE, DESK_CARD_STORAGE, TOWEL_CARD_STORAGE, PAINTING_OPEN_STORAGE, MAGNIFIER_STORAGE, SAFE_OPEN_STORAGE, OFFICE_KEY_STORAGE, OFFICE_OPEN_STORAGE, PC_UNLOCKED_STORAGE, GAME_RESTORED_STORAGE, GAME_NAMED_STORAGE, BIN_EMPTIED_STORAGE, GAME_DELETED_STORAGE, FILED_STORAGE, COPIES_STORAGE, GONE_STORAGE, SACHETS_STORAGE, SACHETS_OPENED_STORAGE, ENCLOS_SAVE_KEY, ENCLOS_PENDING_KEY].forEach((k) =>
    localStorage.removeItem(k),
  );
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

export function useSession() {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const apply = useCallback((next: Me | null) => {
    setMe(next);
    setProgressLoggedIn(!!next);
    if (next) mergeProgress(next);
  }, []);

  useEffect(() => {
    const load = () =>
      fetch("/api/session")
        .then((r) => r.json())
        .then((d) => apply(d.me ?? null))
        .catch(() => {})
        .finally(() => setReady(true));
    load();
    window.addEventListener(SESSION_REFRESH_EVENT, load);
    return () => window.removeEventListener(SESSION_REFRESH_EVENT, load);
  }, [apply]);

  /** renvoie null si la connexion a réussi, sinon le message d'erreur */
  const login = useCallback(
    async (name: string, code: string): Promise<string | null> => {
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, code }),
        });
        const d = await res.json();
        if (!res.ok || !d.me) return d.error || "Connexion impossible";
        apply(d.me);
        return null;
      } catch {
        return "Connexion impossible, réessaie";
      }
    },
    [apply],
  );

  /** invité : crée son compte (prénom + code choisis) ; sa progression de l'appareil y est reprise */
  const createGuest = useCallback(
    async (name: string, code: string): Promise<string | null> => {
      try {
        const res = await fetch("/api/guest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, code }),
        });
        const d = await res.json();
        if (!res.ok || !d.me) return d.error || "Création impossible";
        apply(d.me);
        return null;
      } catch {
        return "Création impossible, réessaie";
      }
    },
    [apply],
  );

  const logout = useCallback(async () => {
    await fetch("/api/session", { method: "DELETE" }).catch(() => {});
    setMe(null);
    setProgressLoggedIn(false);
    clearLocalProgress();
  }, []);

  return { me, ready, login, createGuest, logout };
}
