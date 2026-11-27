import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const GAMES = ["traineau", "boules"] as const;
type Game = (typeof GAMES)[number];
const TOP = 3;

// Score maximal atteignable après `seconds` de partie (large, mais un score inventé de
// toutes pièces est refusé) :
//  - traîneau : au plus ~13,5 m/s (vitesse plafonnée) + des étoiles à 10 points ;
//  - boules : partie de 30 s après un compte à rebours de 2,7 s, +1 par lutin touché.
const LIMITS: Record<Game, { minSeconds: number; max: (seconds: number) => number }> = {
  traineau: { minSeconds: 1, max: (s) => Math.floor(s * 45) + 30 },
  boules: { minSeconds: 32, max: () => 150 },
};
const RUN_MAX_AGE = 60 * 60 * 1000; // un ticket vaut une heure

function parseGame(value: unknown): Game | null {
  return GAMES.includes(value as Game) ? (value as Game) : null;
}

function topScores(game: Game) {
  return prisma.highScore.findMany({
    where: { game },
    orderBy: [{ score: "desc" }, { createdAt: "asc" }],
    take: TOP,
    select: { pseudo: true, score: true },
  });
}

// GET /api/christmas-high-score?game=traineau → top 3 du jeu
export async function GET(req: Request) {
  const game = parseGame(new URL(req.url).searchParams.get("game"));
  if (!game) {
    return NextResponse.json({ error: "Jeu inconnu" }, { status: 400 });
  }
  try {
    return NextResponse.json(await topScores(game));
  } catch (error) {
    console.error("Erreur HighScore GET:", error);
    return NextResponse.json({ error: "Erreur lors de la récupération des scores" }, { status: 500 });
  }
}

// DELETE → PROVISOIRE (tests) : efface tous les scores des mini-jeux.
// Uniquement en développement avec ENABLE_TEST_RESET=true : jamais en production.
export async function DELETE() {
  if (process.env.NODE_ENV === "production" || process.env.ENABLE_TEST_RESET !== "true") {
    return NextResponse.json({ error: "Désactivé" }, { status: 403 });
  }
  try {
    const { count } = await prisma.highScore.deleteMany({ where: { game: { in: [...GAMES] } } });
    return NextResponse.json({ success: true, deleted: count });
  } catch (err) {
    console.error("Erreur HighScore DELETE:", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

// POST { pseudo, score, game, runId } → enregistre le score s'il entre dans le top 3, à
// condition de venir d'une vraie partie (ticket valide, jamais utilisé) et d'être plausible.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const game = parseGame(body?.game);
    const pseudo = typeof body?.pseudo === "string" ? body.pseudo.trim().slice(0, 20) : "";
    const score = body?.score;

    const runId = typeof body?.runId === "string" ? body.runId : "";

    if (!game || !pseudo || !Number.isInteger(score) || score <= 0 || score > 100000 || !runId) {
      return NextResponse.json({ error: "Pseudo, score et jeu sont requis" }, { status: 400 });
    }

    const run = await prisma.gameRun.findUnique({ where: { id: runId } });
    const seconds = run ? (Date.now() - run.startedAt.getTime()) / 1000 : 0;
    if (
      !run ||
      run.game !== game ||
      run.usedAt ||
      seconds * 1000 > RUN_MAX_AGE ||
      seconds < LIMITS[game].minSeconds ||
      score > LIMITS[game].max(seconds)
    ) {
      return NextResponse.json({ error: "Score refusé" }, { status: 400 });
    }
    // ticket consommé de façon atomique : deux envois du même score n'en font qu'un
    const { count } = await prisma.gameRun.updateMany({ where: { id: runId, usedAt: null }, data: { usedAt: new Date() } });
    if (count === 0) {
      return NextResponse.json({ error: "Score refusé" }, { status: 400 });
    }

    const current = await topScores(game);
    const enters = current.length < TOP || score > current[current.length - 1].score;

    if (enters) {
      await prisma.highScore.create({ data: { game, pseudo, score } });
      // ne garder que le top 3 de ce jeu
      const keep = await prisma.highScore.findMany({
        where: { game },
        orderBy: [{ score: "desc" }, { createdAt: "asc" }],
        take: TOP,
        select: { id: true },
      });
      await prisma.highScore.deleteMany({
        where: { game, id: { notIn: keep.map((k) => k.id) } },
      });
    }

    return NextResponse.json({ success: true, entered: enters, topScores: await topScores(game) });
  } catch (err) {
    console.error("Erreur HighScore POST:", err);
    return NextResponse.json({ error: "Erreur serveur lors de la sauvegarde du score" }, { status: 500 });
  }
}
