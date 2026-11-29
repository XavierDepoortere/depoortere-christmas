import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionParticipant } from "@/lib/session";

const clean = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 120) : null);

// POST : chacun ne modifie QUE ses propres idées (personne connectée)
export async function POST(req: Request) {
  try {
    const me = await getSessionParticipant();
    if (!me) {
      return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
    }
    if (me.isGuest) {
      return NextResponse.json({ error: "Les idées cadeaux sont réservées aux participants" }, { status: 403 });
    }
    const { participantId, giftIdea1, giftIdea2, giftIdea3 } = await req.json();
    if (participantId && participantId !== me.id) {
      return NextResponse.json({ error: "Tu ne peux modifier que tes idées" }, { status: 403 });
    }

    const updatedParticipant = await prisma.participant.update({
      where: { id: me.id },
      data: { giftIdea1: clean(giftIdea1), giftIdea2: clean(giftIdea2), giftIdea3: clean(giftIdea3) },
      select: { id: true, name: true, giftIdea1: true, giftIdea2: true, giftIdea3: true },
    });

    return NextResponse.json(updatedParticipant);
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const participantId = searchParams.get("participantId");

    if (!participantId) {
      return NextResponse.json(
        { error: "Participant ID requis" },
        { status: 400 }
      );
    }

    const participant = await prisma.participant.findUnique({
      where: { id: participantId },
      select: {
        id: true,
        name: true,
        giftIdea1: true,
        giftIdea2: true,
        giftIdea3: true,
      },
    });

    if (!participant) {
      return NextResponse.json(
        { error: "Participant non trouvé" },
        { status: 404 }
      );
    }

    return NextResponse.json(participant);
  } catch (error) {
    console.error("Erreur lors de la récupération des idées cadeaux:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
