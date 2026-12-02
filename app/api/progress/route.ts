import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionParticipant, publicMe, storedCopies } from "@/lib/session";
import { Prisma } from "@prisma/client";
import { CARD_IDS, RARITIES, validCopy } from "@/app/components/cards/collection";
import { BUFFET_CARD_ITEM, CLOCK_CARD_ITEM, CLOCK_WOUND_ITEM, validItem } from "@/app/components/session/items";

const GAMES = ["traineau", "boules", "rennes"];

// Dernière case ouvrable selon la date de Paris (et non celle du navigateur, trop facile à
// changer) : jusqu'au jour J en décembre, toutes après Noël, aucune avant décembre (le mode
// aperçu du calendrier reste alors local à l'appareil).
function lastOpenableDay() {
  const parts = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", month: "numeric", day: "numeric" }).formatToParts(new Date());
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  if (month === 12) return Math.min(day, 24);
  if (month === 1) return 24;
  return 0;
}

// DELETE → PROVISOIRE (tests) : remet à zéro la progression du compte connecté
// (?only=horloge : seulement l'horloge de la cuisine — remontée et carte prise ;
//  ?only=buffet : seulement la carte de la boîte à biscuits du buffet).
// Uniquement en développement avec ENABLE_TEST_RESET=true : jamais en production.
export async function DELETE(req: Request) {
  if (process.env.NODE_ENV === "production" || process.env.ENABLE_TEST_RESET !== "true") {
    return NextResponse.json({ error: "Désactivé" }, { status: 403 });
  }
  const me = await getSessionParticipant();
  if (!me) return NextResponse.json({ me: null });
  const only = new URL(req.url).searchParams.get("only");
  if (only === "horloge" || only === "buffet") {
    const drop = only === "horloge" ? [CLOCK_WOUND_ITEM, CLOCK_CARD_ITEM] : [BUFFET_CARD_ITEM];
    const items = (me.items ?? []).filter((i) => !drop.includes(i));
    const updated = await prisma.participant.update({ where: { id: me.id }, data: { items } });
    return NextResponse.json({ me: publicMe(updated) });
  }
  const updated = await prisma.participant.update({
    where: { id: me.id },
    data: { openedDays: [], discoveredGames: [], clueFound: false, cards: {}, items: [], copies: [] },
  });
  return NextResponse.json({ me: publicMe(updated) });
}

// POST { openedDays?, discoveredGames?, clueFound?, cards?, items?, copies? } : ajoute à la progression de la personne
// connectée (union : on ne perd jamais une case ou un jeu déjà débloqué, même entre appareils).
export async function POST(req: Request) {
  const me = await getSessionParticipant();
  if (!me) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  try {
    const body = await req.json();
    const maxDay = lastOpenableDay();
    const days = Array.isArray(body.openedDays)
      ? body.openedDays.filter((d: unknown): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= maxDay)
      : [];
    const games = Array.isArray(body.discoveredGames)
      ? body.discoveredGames.filter((g: unknown): g is string => typeof g === "string" && GAMES.includes(g))
      : [];
    const discovered = [...new Set([...me.discoveredGames, ...games])];
    const clueFound = me.clueFound || body.clueFound === true;
    // dates de découverte : posées seulement au passage « pas trouvé → trouvé » (une découverte
    // antérieure à l'enregistrement des dates reste sans date plutôt qu'avec une date fausse)
    const now = new Date();
    const found = (g: string) => discovered.includes(g) && !me.discoveredGames.includes(g);
    const dates = {
      ...(me.firstSeenAt ? {} : { firstSeenAt: now }),
      ...(clueFound && !me.clueFound ? { clueFoundAt: now } : {}),
      ...(found("traineau") ? { traineauFoundAt: now } : {}),
      ...(found("boules") ? { boulesFoundAt: now } : {}),
    };
    // cartes : la première rareté reçue pour une carte est définitive (on ne peut pas retenter)
    const cards = { ...((me.cards as Record<string, unknown>) ?? {}) };
    let cardsChanged = false;
    if (body.cards && typeof body.cards === "object") {
      for (const [id, rarity] of Object.entries(body.cards as Record<string, unknown>)) {
        if (!CARD_IDS.includes(id) || typeof rarity !== "string" || !RARITIES.includes(rarity) || id in cards) continue;
        cards[id] = { rarity, at: now.toISOString() };
        cardsChanged = true;
      }
    }
    // objets (clé, cartes rangées) : union, on n'en perd jamais
    const traded = new Set(me.tradedAway ?? []);
    const newItems = Array.isArray(body.items)
      ? body.items.filter(validItem).filter((i: string) => !(i.startsWith("rangee:") && traded.has(i.slice("rangee:".length))))
      : [];
    const items = [...new Set([...(me.items ?? []), ...newItems])];
    // doublons de cartes : union par identifiant d'exemplaire (renvoyer deux fois le même ne compte pas
    // double) ; les premiers exemplaires (« first-… ») sont déduits de cards, jamais stockés ici
    const copies = storedCopies(me.copies);
    // (sauf ceux partis dans un échange, que l'appareil peut garder en mémoire : jamais réacceptés)
    const knownCopies = new Set([...copies.map((c) => c.u), ...(me.tradedAway ?? [])]);
    const newCopies = (Array.isArray(body.copies) ? body.copies : [])
      .filter(validCopy)
      .filter((c: { u: string }) => !c.u.startsWith("first-") && !knownCopies.has(c.u) && (knownCopies.add(c.u), true))
      .slice(0, Math.max(0, 500 - copies.length))
      .map(({ u, id, r }: { u: string; id: string; r: string }) => ({ u, id, r }));
    const updated = await prisma.participant.update({
      where: { id: me.id },
      data: {
        ...(items.length !== (me.items ?? []).length ? { items } : {}),
        ...(newCopies.length ? { copies: [...copies, ...newCopies] as Prisma.InputJsonValue } : {}),
        openedDays: [...new Set([...me.openedDays, ...days])].sort((a, b) => a - b),
        discoveredGames: discovered,
        clueFound,
        ...dates,
        ...(cardsChanged ? { cards: cards as Prisma.InputJsonValue } : {}),
      },
    });
    return NextResponse.json({ me: publicMe(updated) });
  } catch (error) {
    console.error("Erreur de sauvegarde de la progression:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
