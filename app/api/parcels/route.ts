import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionParticipant } from "@/lib/session";
import { openParcel } from "@/lib/trades";

// Colis de la boîte aux lettres du village (cartes reçues ou rendues par laBonneCarte).
// GET  → { parcels: [{ id, kind, fromName, cards: [{ id, r }] }] (non ouverts, du plus ancien au plus récent),
//          gone: exemplaires mis de côté (si l'appareil n'en a pas la même liste, il relit le compte) }
// POST { id } → ouvre le colis : ses cartes entrent dans la collection → { cards: [{ u, id, r }] }

export async function GET() {
  const me = await getSessionParticipant();
  if (!me) return NextResponse.json({ parcels: [], gone: null });
  const parcels = await prisma.parcel.findMany({ where: { toId: me.id, openedAt: null }, orderBy: { createdAt: "asc" }, take: 50 });
  return NextResponse.json({ parcels: parcels.map((p) => ({ id: p.id, kind: p.kind, fromName: p.fromName, cards: p.cards })), gone: me.tradedAway });
}

export async function POST(req: Request) {
  const me = await getSessionParticipant();
  if (!me) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  try {
    const { id } = await req.json();
    const cards = await prisma.$transaction((tx) => openParcel(tx, me.id, String(id)), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!cards) return NextResponse.json({ error: "Colis introuvable" }, { status: 400 });
    return NextResponse.json({ cards });
  } catch (error) {
    console.error("Erreur colis:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
