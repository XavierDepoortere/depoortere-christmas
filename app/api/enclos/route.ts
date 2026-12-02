import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionParticipant } from "@/lib/session";
import { scoresClosed } from "@/lib/scoresClose";
import { enclosTop } from "@/lib/enclos";
import { replayLevel } from "@/app/components/games/rennes/board.ts";

// Enclos (le jeu des rennes caché dans l'ordinateur du bureau) : progression et score par compte.
// Le score envoyé par le navigateur n'est jamais cru : à la fin de chaque niveau, le jeu envoie les cases
// de ses doubles clics, le serveur regénère la même grille (graine du niveau) et rejoue la partie
// (+10 / −10 / bonus sans faute, voir components/games/rennes). Les niveaux doivent se suivre.

// GET → { me: { level, total } | null, top, closed }
export async function GET() {
  const me = await getSessionParticipant();
  return NextResponse.json({
    me: me ? { level: me.enclosLevel, total: me.enclosTotal } : null,
    top: await enclosTop(),
    closed: scoresClosed(),
  });
}

// POST { level, moves } → niveau terminé : { me: { level, total } } ; 409 + { me } si ce n'est pas le
// niveau attendu (déjà envoyé, ou joué ailleurs) ; 400 si les coups ne finissent pas le niveau.
export async function POST(req: Request) {
  const me = await getSessionParticipant();
  if (!me) return NextResponse.json({ error: "Connecte-toi pour être classé" }, { status: 401 });
  // après le 24 décembre à minuit, le classement est figé
  if (scoresClosed()) {
    return NextResponse.json({ error: "Les records sont figés", me: { level: me.enclosLevel, total: me.enclosTotal } }, { status: 403 });
  }
  let body: { level?: unknown; moves?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }
  const level = body?.level;
  if (level !== me.enclosLevel + 1) {
    return NextResponse.json({ error: "Ce n'est pas le niveau attendu", me: { level: me.enclosLevel, total: me.enclosTotal } }, { status: 409 });
  }
  let board;
  try {
    board = replayLevel(level, me.enclosTotal, body.moves);
  } catch {
    board = null;
  }
  if (!board) return NextResponse.json({ error: "Niveau refusé" }, { status: 400 });

  const total = board.score.total;
  // mise à jour atomique : seulement si personne n'a envoyé ce niveau entre-temps (deux appareils)
  const { count } = await prisma.participant.updateMany({
    where: { id: me.id, enclosLevel: me.enclosLevel },
    data: {
      enclosLevel: level,
      enclosTotal: total,
      // l'heure ne change que si le total change : à égalité, le premier à l'avoir atteint garde l'avantage
      ...(total !== me.enclosTotal ? { enclosAt: new Date() } : {}),
    },
  });
  if (count === 0) {
    const fresh = await prisma.participant.findUnique({ where: { id: me.id }, select: { enclosLevel: true, enclosTotal: true } });
    return NextResponse.json({ error: "Ce n'est pas le niveau attendu", me: fresh && { level: fresh.enclosLevel, total: fresh.enclosTotal } }, { status: 409 });
  }
  return NextResponse.json({ me: { level, total } });
}
