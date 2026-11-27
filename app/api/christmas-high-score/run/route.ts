import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST { game } : ouvre une partie et renvoie son ticket (à rendre avec le score).
export async function POST(req: Request) {
  try {
    const { game } = await req.json();
    if (game !== "traineau" && game !== "boules") {
      return NextResponse.json({ error: "Jeu inconnu" }, { status: 400 });
    }
    // ménage : les tickets de plus d'un jour ne servent plus
    await prisma.gameRun.deleteMany({ where: { startedAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
    const run = await prisma.gameRun.create({ data: { game } });
    return NextResponse.json({ runId: run.id });
  } catch (error) {
    console.error("Erreur GameRun:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
