import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalize } from "@/lib/christmas";

export async function GET() {
  try {
    const drawsCount = await prisma.draw.count();

    return NextResponse.json({ drawsCount });
  } catch (error) {
    console.error("Erreur:", error);
    return NextResponse.json(
      { error: "Erreur lors du comptage des tirages" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { name } = await req.json();

    if (!name || typeof name !== "string") {
      return NextResponse.json({ error: "Prénom invalide" }, { status: 400 });
    }

    const providedName = normalize(name);

    // Récupérer le participant
    const participant = await prisma.participant.findUnique({
      where: { normalizedName: providedName },
      include: {
        drawsMade: {
          include: { drawn: true },
        },
      },
    });

    if (!participant) {
      return NextResponse.json(
        { error: "Ce prénom n'existe pas dans la liste" },
        { status: 404 }
      );
    }

    // Vérifier si la personne a déjà tiré
    if (participant.drawsMade.length > 0) {
      const drawsCount = await prisma.draw.count();

      return NextResponse.json(
        {
          error: "Vous avez déjà effectué votre tirage",
          drawnName: "",
          drawsCount,
        },
        { status: 400 }
      );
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
          { id: { not: participant.id } },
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

    // Enregistrer le tirage
    const draw = await prisma.draw.create({
      data: {
        drawerId: participant.id,
        drawnId: drawnParticipant.id,
      },
      include: { drawer: true, drawn: true },
    });

    // Compter les tirages après création
    const drawsCount = await prisma.draw.count();

    return NextResponse.json({
      success: true,
      drawnName: draw.drawn.name,
      drawerName: draw.drawer.name,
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
