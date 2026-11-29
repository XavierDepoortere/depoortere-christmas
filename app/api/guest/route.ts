import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalize } from "@/lib/christmas";
import { createSession, hashCode, normalizeCode, publicMe } from "@/lib/session";

// POST { name, code } : un invité crée son compte pour garder sa progression (cartes, objets,
// calendrier…) d'un appareil à l'autre. Il choisit lui-même son prénom et son code.
// Un compte invité ne participe ni au tirage au sort ni aux idées cadeaux (isGuest).
// La progression déjà faite sur l'appareil est envoyée ensuite par le navigateur (fusion habituelle
// à la connexion) : rien n'est perdu.
const NAME = /^[\p{L}][\p{L}\s'.-]{1,19}$/u;

export async function POST(req: Request) {
  try {
    const { name, code } = await req.json();
    const clean = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
    if (!NAME.test(clean)) {
      return NextResponse.json({ error: "Prénom : 2 à 20 lettres (espaces, tirets et points permis)" }, { status: 400 });
    }
    const key = typeof code === "string" ? normalizeCode(code) : "";
    if (key.length < 6 || key.length > 30) {
      return NextResponse.json({ error: "Ton code doit faire au moins 6 lettres ou chiffres" }, { status: 400 });
    }
    const normalizedName = normalize(clean);
    const taken = await prisma.participant.findUnique({ where: { normalizedName }, select: { isGuest: true } });
    if (taken) {
      return NextResponse.json(
        {
          error: taken.isGuest
            ? "Ce prénom est déjà pris : ajoute une initiale (ex. « Paul D. »), ou connecte-toi si c'est toi"
            : "Ce prénom est celui d'un participant au tirage : connecte-toi avec ton code, ou choisis un autre prénom",
        },
        { status: 409 },
      );
    }
    const me = await prisma.participant.create({
      data: { name: clean, normalizedName, isGuest: true, codeHash: hashCode(code), firstSeenAt: new Date() },
    });
    await createSession(me.id);
    return NextResponse.json({ me: publicMe(me) });
  } catch (error) {
    console.error("Erreur de création de compte invité:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
