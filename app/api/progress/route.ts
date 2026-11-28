import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionParticipant, publicMe } from "@/lib/session";

const GAMES = ["traineau", "boules"];

// Dernière case ouvrable selon la date de Paris (et non celle du navigateur, trop facile à
// changer) : jusqu'au jour J en décembre, toutes après Noël, aucune avant décembre (le mode
// aperçu du calendrier reste alors local à l'appareil).
function lastOpenableDay() {
  const parts = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", month: "numeric", day: "numeric" }).formatToParts(new Date());
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  if (month === 12) return Math.min(day, 24);
  if (month === 1) return 24;
  return 0;
}

// DELETE → PROVISOIRE (tests) : remet à zéro la progression du compte connecté.
// Uniquement en développement avec ENABLE_TEST_RESET=true : jamais en production.
export async function DELETE() {
  if (process.env.NODE_ENV === "production" || process.env.ENABLE_TEST_RESET !== "true") {
    return NextResponse.json({ error: "Désactivé" }, { status: 403 });
  }
  const me = await getSessionParticipant();
  if (!me) return NextResponse.json({ me: null });
  const updated = await prisma.participant.update({
    where: { id: me.id },
    data: { openedDays: [], discoveredGames: [], clueFound: false },
  });
  return NextResponse.json({ me: publicMe(updated) });
}

// POST { openedDays?, discoveredGames?, clueFound? } : ajoute à la progression de la personne
// connectée (union : on ne perd jamais une case ou un jeu déjà débloqué, même entre appareils).
export async function POST(req: Request) {
  const me = await getSessionParticipant();
  if (!me) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  try {
    const body = await req.json();
    const maxDay = lastOpenableDay();
    const days = Array.isArray(body.openedDays)
      ? body.openedDays.filter((d: unknown): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= maxDay)
      : [];
    const games = Array.isArray(body.discoveredGames)
      ? body.discoveredGames.filter((g: unknown): g is string => typeof g === "string" && GAMES.includes(g))
      : [];
    const discovered = [...new Set([...me.discoveredGames, ...games])];
    const clueFound = me.clueFound || body.clueFound === true;
    // dates de découverte : posées seulement au passage « pas trouvé → trouvé » (une découverte
    // antérieure à l'enregistrement des dates reste sans date plutôt qu'avec une date fausse)
    const now = new Date();
    const found = (g: string) => discovered.includes(g) && !me.discoveredGames.includes(g);
    const dates = {
      ...(me.firstSeenAt ? {} : { firstSeenAt: now }),
      ...(clueFound && !me.clueFound ? { clueFoundAt: now } : {}),
      ...(found("traineau") ? { traineauFoundAt: now } : {}),
      ...(found("boules") ? { boulesFoundAt: now } : {}),
    };
    const updated = await prisma.participant.update({
      where: { id: me.id },
      data: {
        openedDays: [...new Set([...me.openedDays, ...days])].sort((a, b) => a - b),
        discoveredGames: discovered,
        clueFound,
        ...dates,
      },
    });
    return NextResponse.json({ me: publicMe(updated) });
  } catch (error) {
    console.error("Erreur de sauvegarde de la progression:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
