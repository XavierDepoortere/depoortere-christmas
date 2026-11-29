import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionParticipant } from "@/lib/session";

// GET : nombre de tirages (public) + le résultat de la personne CONNECTÉE si elle a déjà
// tiré (jamais celui des autres) : sa lettre a déjà reçu une réponse.
export async function GET() {
  try {
    const drawsCount = await prisma.draw.count();
    const me = await getSessionParticipant();
    const mine = me
      ? await prisma.draw.findUnique({ where: { drawerId: me.id }, include: { drawn: true } })
      : null;

    return NextResponse.json({ drawsCount, myDrawnName: mine?.drawn.name ?? null });
  } catch (error) {
    console.error("Erreur:", error);
    return NextResponse.json(
      { error: "Erreur lors du comptage des tirages" },
      { status: 500 }
    );
  }
}

// POST : tirage de la personne CONNECTÉE (le prénom vient de la session, jamais du
// navigateur : un invité ou un autre participant ne peut pas tirer à sa place).
// Si elle a déjà tiré, on lui redonne son résultat : il n'est visible que par elle.
export async function POST() {
  try {
    const me = await getSessionParticipant();
    if (!me) {
      return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
    }
    if (me.isGuest) {
      return NextResponse.json({ error: "Le tirage est réservé aux participants" }, { status: 403 });
    }

    const existing = await prisma.draw.findUnique({
      where: { drawerId: me.id },
      include: { drawn: true },
    });
    if (existing) {
      const drawsCount = await prisma.draw.count();
      return NextResponse.json({
        success: true,
        alreadyDrawn: true,
        drawnName: existing.drawn.name,
        drawsCount,
      });
    }

    // Récupérer les participants déjà tirés
    const alreadyDrawnResults: { drawnId: string }[] =
      await prisma.draw.findMany({
        select: { drawnId: true },
      });

    const drawnIds = new Set(alreadyDrawnResults.map((d) => d.drawnId));

    // Trouver les participants disponibles
    const availableParticipants = await prisma.participant.findMany({
      where: {
        AND: [
          { isGuest: false },
          { id: { not: me.id } },
          { id: { notIn: Array.from(drawnIds) } },
        ],
      },
    });

    if (availableParticipants.length === 0) {
      return NextResponse.json(
        { error: "Aucun participant disponible pour le tirage" },
        { status: 400 }
      );
    }

    // Tirage au sort
    const randomIndex = Math.floor(
      Math.random() * availableParticipants.length
    );
    const drawnParticipant = availableParticipants[randomIndex];

    // Enregistrer le tirage (drawerId unique : deux clics simultanés ne font qu'un tirage)
    const draw = await prisma.draw.create({
      data: {
        drawerId: me.id,
        drawnId: drawnParticipant.id,
      },
      include: { drawn: true },
    });

    const drawsCount = await prisma.draw.count();

    return NextResponse.json({
      success: true,
      alreadyDrawn: false,
      drawnName: draw.drawn.name,
      drawsCount,
    });
  } catch (error) {
    console.error("Erreur:", error);
    return NextResponse.json(
      { error: "Erreur lors du tirage au sort" },
      { status: 500 }
    );
  }
}
