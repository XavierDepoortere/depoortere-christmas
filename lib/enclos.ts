import { prisma } from "@/lib/prisma";

// Classement d'Enclos (jeu caché de l'ordinateur du bureau) : un score total par compte (invités compris),
// stocké sur Participant et recalculé par le serveur (voir app/api/enclos/route.ts). Top 3 comme les autres
// mini-jeux ; à égalité, celui qui a atteint ce total le premier passe devant.

export const ENCLOS_TOP = 3;

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);

/** top 3, au format des autres jeux ({ pseudo, score }) : le prénom du compte sert de pseudo */
export async function enclosTop() {
  const rows = await prisma.participant.findMany({
    where: { enclosTotal: { gt: 0 } },
    orderBy: [{ enclosTotal: "desc" }, { enclosAt: "asc" }],
    take: ENCLOS_TOP,
    select: { name: true, enclosTotal: true },
  });
  return rows.map((r) => ({ pseudo: cap(r.name), score: r.enclosTotal }));
}
