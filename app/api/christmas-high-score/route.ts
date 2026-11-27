import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const highScores = await prisma.highScore.findMany({
      orderBy: {
        score: "desc",
      },
    });

    return NextResponse.json(highScores);
  } catch (error) {
    console.error("Erreur:", error);
    return NextResponse.json(
      { error: "Erreur lors de la récupération des highScores" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { pseudo, score } = await req.json();

    if (!pseudo || typeof score !== "number") {
      return NextResponse.json(
        { error: "Pseudo et score sont requis" },
        { status: 400 }
      );
    }

    // 🧩 Vérifie combien d’entrées existent déjà
    const count = await prisma.highScore.count();

    if (count < 3) {
      // ➕ Moins de 3 scores → on ajoute directement
      await prisma.highScore.create({
        data: { pseudo, score },
      });
    } else {
      // 🔍 On récupère le score le plus bas
      const lowest = await prisma.highScore.findFirst({
        orderBy: { score: "asc" },
      });

      // 🏆 Si le nouveau score est meilleur → on remplace le plus petit
      if (lowest && score > lowest.score) {
        await prisma.highScore.update({
          where: { id: lowest.id },
          data: { pseudo, score },
        });
      }
    }

    // 🏅 Récupère le top 3 mis à jour
    const topScores = await prisma.highScore.findMany({
      orderBy: { score: "desc" },
      take: 3,
    });

    return NextResponse.json({ success: true, topScores });
  } catch (err) {
    console.error("Erreur HighScore POST:", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de la sauvegarde du score" },
      { status: 500 }
    );
  }
}
