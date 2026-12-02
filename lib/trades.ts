import { Prisma } from "@prisma/client";
import { firstUid, newUid, validCopy, type Copy } from "@/app/components/cards/collection";
import { cardRarities, storedCopies } from "@/lib/session";

// Possession des cartes côté serveur, pour laBonneCarte et les colis de la boîte aux lettres.
//
// Une carte proposée (annonce, offre) est mise de côté : elle quitte la collection ; si l'échange ne se
// fait pas, elle revient aussitôt (restoreCards) ; s'il se fait, l'autre la reçoit par la poste (colis).
//
// Une personne possède : le premier exemplaire de chaque carte découverte (cards → "first-<carte>") et ses
// doublons (copies), moins les exemplaires partis (tradedAway). Un premier exemplaire parti laisse la
// carte « découverte » (cards, qui sert aux statistiques), mais il n'est plus dans la collection.

type Tx = Prisma.TransactionClient;
export const cardsOf = (v: unknown): Copy[] => (Array.isArray(v) ? v.filter(validCopy) : []);

/** exemplaires possédés (premiers + doublons, sans ceux partis) */
export function ownedCopies(p: { cards?: unknown; copies?: unknown; tradedAway?: string[] }): Copy[] {
  const gone = new Set(p.tradedAway ?? []);
  const firsts = Object.entries(cardRarities(p.cards)).map(([id, r]) => ({ u: firstUid(id), id, r }) as Copy);
  return [...firsts, ...storedCopies(p.copies)].filter((c) => !gone.has(c.u));
}

/** met de côté des exemplaires possédés (dépôt d'une annonce ou d'une offre) ; faux si l'un n'est plus là.
 *  Leur place dans l'album (objet "rangee:…") est gardée : s'ils reviennent, ils y retournent. */
export async function takeCards(tx: Tx, who: string, uids: string[]) {
  const p = await tx.participant.findUnique({ where: { id: who }, select: { cards: true, copies: true, tradedAway: true } });
  if (!p) return false;
  const owned = new Set(ownedCopies(p).map((c) => c.u));
  if (uids.some((u) => !owned.has(u))) return false;
  const out = new Set(uids);
  await tx.participant.update({
    where: { id: who },
    data: {
      copies: storedCopies(p.copies).filter((c) => !out.has(c.u)) as Prisma.InputJsonValue,
      tradedAway: [...new Set([...p.tradedAway, ...uids])],
    },
  });
  return true;
}

/** rend tout de suite des exemplaires mis de côté (offre refusée ou retirée, annonce retirée : ils ne sont
 *  jamais partis), mêmes identifiants, même place (poche ou album) */
export async function restoreCards(tx: Tx, who: string, cards: Copy[]) {
  if (!cards.length) return;
  const p = await tx.participant.findUnique({ where: { id: who }, select: { copies: true, tradedAway: true } });
  if (!p) return;
  const back = new Set(cards.map((c) => c.u));
  const copies = storedCopies(p.copies);
  const known = new Set(copies.map((c) => c.u));
  const add = cards.filter((c) => !c.u.startsWith("first-") && !known.has(c.u)).map(({ u, id, r }) => ({ u, id, r }));
  await tx.participant.update({
    where: { id: who },
    data: { copies: [...copies, ...add] as Prisma.InputJsonValue, tradedAway: p.tradedAway.filter((u) => !back.has(u)) },
  });
}

/** échange fait : les exemplaires donnés quittent aussi l'album */
export async function dropFiled(tx: Tx, who: string, cards: Copy[]) {
  const p = await tx.participant.findUnique({ where: { id: who }, select: { items: true } });
  if (!p) return;
  const out = new Set(cards.map((c) => c.u));
  await tx.participant.update({ where: { id: who }, data: { items: p.items.filter((i) => !(i.startsWith("rangee:") && out.has(i.slice("rangee:".length)))) } });
}

/** poste un colis de cartes dans la boîte aux lettres de `to` */
export async function sendParcel(tx: Tx, to: string, kind: "echange", fromName: string, cards: Copy[]) {
  if (!cards.length) return;
  await tx.parcel.create({ data: { toId: to, kind, fromName, cards: cards.map(({ id, r }) => ({ id, r })) as Prisma.InputJsonValue } });
}

/** ouvre un colis : ses cartes entrent dans la collection (nouveaux exemplaires) ; renvoie les cartes */
export async function openParcel(tx: Tx, who: string, parcelId: string): Promise<Copy[] | null> {
  const parcel = await tx.parcel.findUnique({ where: { id: parcelId } });
  if (!parcel || parcel.toId !== who || parcel.openedAt) return null;
  const p = await tx.participant.findUnique({ where: { id: who }, select: { cards: true, copies: true } });
  if (!p) return null;
  const cards = { ...((p.cards as Record<string, unknown>) ?? {}) };
  const copies = storedCopies(p.copies);
  const at = new Date().toISOString();
  const got: Copy[] = [];
  for (const c of Array.isArray(parcel.cards) ? (parcel.cards as { id: string; r: Copy["r"] }[]) : []) {
    // carte jamais découverte : elle devient son premier exemplaire ; sinon un doublon
    if (!(c.id in cards)) {
      cards[c.id] = { rarity: c.r, at, via: "echange" };
      got.push({ u: firstUid(c.id), id: c.id, r: c.r });
    } else {
      const copy = { u: newUid(), id: c.id, r: c.r };
      copies.push(copy);
      got.push(copy);
    }
  }
  await tx.participant.update({ where: { id: who }, data: { cards: cards as Prisma.InputJsonValue, copies: copies as Prisma.InputJsonValue } });
  await tx.parcel.update({ where: { id: parcel.id }, data: { openedAt: new Date() } });
  return got;
}
