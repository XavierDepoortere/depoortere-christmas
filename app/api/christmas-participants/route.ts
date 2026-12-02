import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalize } from "@/lib/christmas";

export async function GET() {
  try {
    // Route publique : ne JAMAIS y renvoyer les tirages (qui a tiré qui), sinon n'importe qui
    // les lit dans le navigateur. Seulement ce qu'affiche la liste d'idées cadeaux.
    // les comptes invités figurent dans les idées cadeaux (isGuest permet au client de les écarter du
    // tirage et de la connexion « famille ») ; le tirage lui-même les exclut côté serveur (christmas-draws)
    const participants = await prisma.participant.findMany({
      select: { id: true, name: true, isGuest: true, giftIdea1: true, giftIdea2: true, giftIdea3: true },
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

    const participants = await prisma.participant.findMany({
      select: { id: true, name: true, isGuest: true, giftIdea1: true, giftIdea2: true, giftIdea3: true },
    });
    return NextResponse.json(participants);
  } catch (error) {
    console.error("Erreur:", error);
    return NextResponse.json(
      { error: "Erreur lors de la création des participants" },
      { status: 500 }
    );
  }
}
