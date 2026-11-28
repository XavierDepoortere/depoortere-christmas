import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/stats → statistiques anonymes sur la découverte des secrets (aucun prénom renvoyé).
// Sert à jauger la difficulté pour l'an prochain ; ouvert par une triple-tape cachée sur une
// porte du village. Seule la progression des comptes connectés est connue du serveur.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [people, runs, scores] = await Promise.all([
      prisma.participant.findMany({
        select: {
          openedDays: true,
          discoveredGames: true,
          clueFound: true,
          firstSeenAt: true,
          clueFoundAt: true,
          traineauFoundAt: true,
          boulesFoundAt: true,
          _count: { select: { sessions: true } },
        },
      }),
      // parties lancées (tickets) : optionnel, la table peut manquer sur une base pas à jour
      prisma.gameRun.groupBy({ by: ["game"], _count: { _all: true } }).catch(() => null),
      prisma.highScore.groupBy({ by: ["game"], where: { game: { in: ["traineau", "boules"] } }, _count: { _all: true } }),
    ]);

    // « actif » : s'est connecté au moins une fois, ou a une progression enregistrée
    const active = people.filter((p) => p._count.sessions > 0 || p.openedDays.length > 0 || p.discoveredGames.length > 0 || p.clueFound);
    const has = (g: string) => active.filter((p) => p.discoveredGames.includes(g)).length;

    const days = Array.from({ length: 24 }, (_, k) => active.filter((p) => p.openedDays.includes(k + 1)).length);
    // Temps mis pour trouver un secret, depuis la 1re connexion : médiane, plus rapide, plus lent
    // (en millisecondes ; seulement les découvertes datées)
    const delays = (pick: (p: (typeof people)[number]) => Date | null) => {
      const ms = active
        .map((p) => {
          const at = pick(p);
          return at && p.firstSeenAt ? at.getTime() - p.firstSeenAt.getTime() : null;
        })
        .filter((d): d is number => d !== null && d >= 0)
        .sort((a, b) => a - b);
      if (!ms.length) return null;
      const mid = Math.floor(ms.length / 2);
      return { n: ms.length, median: ms.length % 2 ? ms[mid] : (ms[mid - 1] + ms[mid]) / 2, min: ms[0], max: ms[ms.length - 1] };
    };
    const game = (g: "traineau" | "boules") => ({
      discovered: has(g),
      runs: runs ? (runs.find((r) => r.game === g)?._count._all ?? 0) : null,
      scores: scores.find((x) => x.game === g)?._count._all ?? 0,
      time: delays((p) => (g === "traineau" ? p.traineauFoundAt : p.boulesFoundAt)),
    });

    return NextResponse.json({
      participants: people.length,
      active: active.length,
      clue: active.filter((p) => p.clueFound).length,
      clueTime: delays((p) => p.clueFoundAt),
      traineau: game("traineau"),
      boules: game("boules"),
      both: active.filter((p) => p.discoveredGames.includes("traineau") && p.discoveredGames.includes("boules")).length,
      none: active.filter((p) => p.discoveredGames.length === 0).length,
      days,
    });
  } catch (error) {
    console.error("Erreur stats:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
