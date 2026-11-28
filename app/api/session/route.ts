import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalize } from "@/lib/christmas";
import {
  LOCK_MINUTES,
  MAX_FAILED_LOGINS,
  createSession,
  destroySession,
  getSessionParticipant,
  publicMe,
  verifyCode,
} from "@/lib/session";

// GET : qui suis-je ? (null pour un invité)
export async function GET() {
  const me = await getSessionParticipant();
  return NextResponse.json({ me: me ? publicMe(me) : null });
}

// POST { name, code } : connexion avec son prénom et son code personnel
export async function POST(req: Request) {
  try {
    const { name, code } = await req.json();
    if (typeof name !== "string" || typeof code !== "string" || !name.trim() || !code.trim()) {
      return NextResponse.json({ error: "Prénom et code requis" }, { status: 400 });
    }
    const participant = await prisma.participant.findUnique({ where: { normalizedName: normalize(name) } });
    // même réponse que pour un mauvais code : on ne révèle pas qui participe
    const refused = NextResponse.json({ error: "Prénom ou code incorrect" }, { status: 401 });
    if (!participant) return refused;

    if (participant.lockedUntil && participant.lockedUntil > new Date()) {
      return NextResponse.json({ error: `Trop d'essais : réessaie dans ${LOCK_MINUTES} minutes` }, { status: 429 });
    }
    if (!verifyCode(code, participant.codeHash)) {
      const failed = participant.failedLogins + 1;
      await prisma.participant.update({
        where: { id: participant.id },
        data:
          failed >= MAX_FAILED_LOGINS
            ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) }
            : { failedLogins: failed },
      });
      return refused;
    }

    const me = await prisma.participant.update({
      where: { id: participant.id },
      data: { failedLogins: 0, lockedUntil: null, ...(participant.firstSeenAt ? {} : { firstSeenAt: new Date() }) },
    });
    await createSession(me.id);
    return NextResponse.json({ me: publicMe(me) });
  } catch (error) {
    console.error("Erreur de connexion:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

// DELETE : déconnexion
export async function DELETE() {
  await destroySession();
  return NextResponse.json({ me: null });
}
