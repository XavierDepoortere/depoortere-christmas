import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionParticipant } from "@/lib/session";
import { cardsOf, dropFiled, ownedCopies, restoreCards, sendParcel, takeCards } from "@/lib/trades";
import type { Copy } from "@/app/components/cards/collection";

// laBonneCarte : échanges de cartes entre joueurs (annonces et offres).
//
// Toute carte possédée peut être proposée (premier exemplaire compris). Elle quitte la collection dès le
// dépôt de l'annonce ou de l'offre (lib/trades.ts : takeCards) : impossible de la proposer deux fois ou de
// la perdre entre-temps. À la fin :
//  - offre acceptée : les cartes voyagent par la boîte aux lettres du village (colis) : celles de l'annonce
//    vers l'auteur de l'offre, celles de l'offre vers l'auteur de l'annonce ; les autres offres de l'annonce
//    sont refusées ;
//  - offre refusée ou retirée, annonce retirée : les cartes n'ont pas bougé, elles reviennent aussitôt
//    dans la collection de leur propriétaire (à leur place, poche ou album).
//
// GET  → { me, mine: mes cartes, listings: annonces ouvertes des autres (avec mon offre éventuelle),
//          myListings: mes annonces (avec leurs offres), myOffers: mes offres }
// POST { action: "list", uids, wants? }                → déposer une annonce
//      { action: "close", listingId }                  → retirer mon annonce
//      { action: "offer", listingId, uids }            → faire une offre sur l'annonce d'un autre
//      { action: "withdraw", offerId }                 → retirer mon offre
//      { action: "accept" | "refuse", offerId }        → répondre à une offre faite sur mon annonce

const MAX_CARDS = 6;
const MAX_OPEN_LISTINGS = 10;
const MAX_PENDING_OFFERS = 20;

type Tx = Prisma.TransactionClient;
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** mes cartes choisies (`uids`), retirées de ma collection ; ou un message d'erreur */
async function pick(tx: Tx, who: string, uids: unknown): Promise<Copy[] | string> {
  if (!Array.isArray(uids) || !uids.length) return "Choisis au moins une carte";
  if (uids.length > MAX_CARDS) return `${MAX_CARDS} cartes au plus`;
  if (new Set(uids).size !== uids.length || uids.some((u) => typeof u !== "string")) return "Sélection invalide";
  const p = await tx.participant.findUnique({ where: { id: who }, select: { cards: true, copies: true, tradedAway: true } });
  const owned = new Map(ownedCopies(p ?? {}).map((c) => [c.u, c]));
  const cards = (uids as string[]).map((u) => owned.get(u));
  if (cards.some((c) => !c) || !(await takeCards(tx, who, uids as string[]))) return "Tu n'as plus une de ces cartes";
  return cards.map((c) => ({ u: c!.u, id: c!.id, r: c!.r }));
}

const nameOf = async (tx: Tx, id: string) => (await tx.participant.findUnique({ where: { id }, select: { name: true } }))?.name ?? "";

/** clôt les offres en attente d'une annonce (statut donné) : chacun récupère aussitôt ses cartes */
async function returnPendingOffers(tx: Tx, listingId: string, status: "refused" | "void") {
  const offers = await tx.tradeOffer.findMany({ where: { listingId, status: "pending" } });
  for (const o of offers) {
    await tx.tradeOffer.update({ where: { id: o.id }, data: { status } });
    await restoreCards(tx, o.buyerId, cardsOf(o.cards));
  }
}

export async function GET() {
  const me = await getSessionParticipant();
  if (!me) return fail("Connexion requise", 401);
  const [listings, myListings, myOffers] = await Promise.all([
    prisma.listing.findMany({
      where: { status: "open", sellerId: { not: me.id } },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { seller: { select: { name: true } }, offers: { where: { buyerId: me.id }, orderBy: { createdAt: "desc" }, take: 1 } },
    }),
    prisma.listing.findMany({
      where: { sellerId: me.id, status: { in: ["open", "done"] } },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { offers: { where: { status: { in: ["pending", "accepted"] } }, orderBy: { createdAt: "asc" }, include: { buyer: { select: { name: true } } } } },
    }),
    prisma.tradeOffer.findMany({
      where: { buyerId: me.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { listing: { select: { cards: true, status: true, seller: { select: { name: true } } } } },
    }),
  ]);
  return NextResponse.json({
    me: { id: me.id, name: me.name },
    mine: ownedCopies(me),
    listings: listings.map((l) => ({
      id: l.id,
      seller: l.seller.name,
      cards: cardsOf(l.cards),
      wants: l.wants,
      at: l.createdAt,
      myOffer: l.offers[0] ? { id: l.offers[0].id, status: l.offers[0].status, cards: cardsOf(l.offers[0].cards) } : null,
    })),
    myListings: myListings.map((l) => ({
      id: l.id,
      cards: cardsOf(l.cards),
      wants: l.wants,
      status: l.status,
      at: l.createdAt,
      offers: l.offers.map((o) => ({ id: o.id, buyer: o.buyer.name, cards: cardsOf(o.cards), status: o.status })),
    })),
    myOffers: myOffers.map((o) => ({
      id: o.id,
      status: o.status,
      cards: cardsOf(o.cards),
      listing: { seller: o.listing.seller.name, cards: cardsOf(o.listing.cards), status: o.listing.status },
    })),
  });
}

export async function POST(req: Request) {
  const me = await getSessionParticipant();
  if (!me) return fail("Connexion requise", 401);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Requête invalide");
  }
  try {
    const result = await prisma.$transaction(
      async (tx): Promise<string | null> => {
        switch (body.action) {
          case "list": {
            const open = await tx.listing.count({ where: { sellerId: me.id, status: "open" } });
            if (open >= MAX_OPEN_LISTINGS) return `${MAX_OPEN_LISTINGS} annonces ouvertes au plus`;
            const cards = await pick(tx, me.id, body.uids);
            if (typeof cards === "string") return cards;
            const wants = typeof body.wants === "string" ? body.wants.trim().slice(0, 120) : "";
            await tx.listing.create({ data: { sellerId: me.id, cards: cards as Prisma.InputJsonValue, wants } });
            return null;
          }
          case "close": {
            const l = await tx.listing.findUnique({ where: { id: String(body.listingId) } });
            if (!l || l.sellerId !== me.id || l.status !== "open") return "Annonce introuvable";
            await tx.listing.update({ where: { id: l.id }, data: { status: "closed" } });
            await restoreCards(tx, me.id, cardsOf(l.cards));
            await returnPendingOffers(tx, l.id, "void");
            return null;
          }
          case "offer": {
            const l = await tx.listing.findUnique({ where: { id: String(body.listingId) } });
            if (!l || l.status !== "open") return "Cette annonce n'est plus disponible";
            if (l.sellerId === me.id) return "C'est ton annonce";
            const pending = await tx.tradeOffer.count({ where: { buyerId: me.id, status: "pending" } });
            if (pending >= MAX_PENDING_OFFERS) return `${MAX_PENDING_OFFERS} offres en attente au plus`;
            const already = await tx.tradeOffer.findFirst({ where: { listingId: l.id, buyerId: me.id, status: "pending" } });
            if (already) return "Tu as déjà une offre en attente sur cette annonce";
            const cards = await pick(tx, me.id, body.uids);
            if (typeof cards === "string") return cards;
            await tx.tradeOffer.create({ data: { listingId: l.id, buyerId: me.id, cards: cards as Prisma.InputJsonValue } });
            return null;
          }
          case "withdraw": {
            const o = await tx.tradeOffer.findUnique({ where: { id: String(body.offerId) } });
            if (!o || o.buyerId !== me.id || o.status !== "pending") return "Offre introuvable";
            await tx.tradeOffer.update({ where: { id: o.id }, data: { status: "withdrawn" } });
            await restoreCards(tx, me.id, cardsOf(o.cards));
            return null;
          }
          case "refuse":
          case "accept": {
            const o = await tx.tradeOffer.findUnique({ where: { id: String(body.offerId) }, include: { listing: true } });
            if (!o || o.listing.sellerId !== me.id || o.status !== "pending" || o.listing.status !== "open") return "Offre introuvable";
            if (body.action === "refuse") {
              await tx.tradeOffer.update({ where: { id: o.id }, data: { status: "refused" } });
              await restoreCards(tx, o.buyerId, cardsOf(o.cards));
              return null;
            }
            // échange : chacun reçoit les cartes de l'autre par la poste ; les autres offres sont refusées
            await tx.tradeOffer.update({ where: { id: o.id }, data: { status: "accepted" } });
            await tx.listing.update({ where: { id: o.listingId }, data: { status: "done" } });
            await sendParcel(tx, o.buyerId, "echange", me.name, cardsOf(o.listing.cards));
            await sendParcel(tx, me.id, "echange", await nameOf(tx, o.buyerId), cardsOf(o.cards));
            await dropFiled(tx, me.id, cardsOf(o.listing.cards));
            await dropFiled(tx, o.buyerId, cardsOf(o.cards));
            await returnPendingOffers(tx, o.listingId, "refused");
            return null;
          }
          default:
            return "Action inconnue";
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return result ? fail(result) : NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return fail("Échange en cours ailleurs, réessaie", 409);
    console.error("Erreur laBonneCarte:", error);
    return fail("Erreur serveur", 500);
  }
}
