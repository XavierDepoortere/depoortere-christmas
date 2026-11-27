import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalize } from "@/lib/christmas";

export async function GET() {
  try {
    const participants = await prisma.participant.findMany({
      include: {
        drawsMade: {
          include: {
            drawn: true,
          },
        },
        drawsReceived: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json(participants);
  } catch (error) {
    console.error("Erreur:", error);
    return NextResponse.json(
      { error: "Erreur lors de la récupération des participants" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    // Initialiser les 8 participants
    const names = [
      "audrey",
      "nicolas",
      "max",
      "mayko",
      "jeanne",
      "xavier",
      "maïré",
    ];

    // Créer les nouveaux participants
    await prisma.participant.createMany({
      data: names.map((name) => ({ name, normalizedName: normalize(name) })),
      skipDuplicates: true,
    });

    const participants = await prisma.participant.findMany();
    return NextResponse.json(participants);
  } catch (error) {
    console.error("Erreur:", error);
    return NextResponse.json(
      { error: "Erreur lors de la création des participants" },
      { status: 500 }
    );
  }
}
