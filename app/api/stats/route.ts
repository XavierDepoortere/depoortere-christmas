import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionParticipant } from "@/lib/session";
import { canSeeStats } from "@/lib/statsAccess";
import { CARD_IDS, REINDEER_IDS, SPECIAL_CARD, RARITY_ORDER, firstUid, validCopy, type Copy } from "@/app/components/cards/collection";

// GET /api/stats → statistiques anonymes sur la découverte des secrets (aucun prénom renvoyé).
// Sert à jauger la difficulté pour l'an prochain ; ouvert par une triple-tape cachée sur une
// porte du village. Seule la progression des comptes connectés est connue du serveur.
// En production, réservé à Xavier (lib/statsAccess.ts).
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!canSeeStats(await getSessionParticipant())) return NextResponse.json({ error: "Accès réservé" }, { status: 403 });
    const [people, runs, scores, offers, listings] = await Promise.all([
      prisma.participant.findMany({
        select: {
          openedDays: true,
          discoveredGames: true,
          clueFound: true,
          firstSeenAt: true,
          clueFoundAt: true,
          traineauFoundAt: true,
          boulesFoundAt: true,
          cards: true,
          copies: true,
          items: true,
          enclosLevel: true,
          enclosTotal: true,
          _count: { select: { sessions: true } },
        },
      }),
      // parties lancées (tickets) : optionnel, la table peut manquer sur une base pas à jour
      prisma.gameRun.groupBy({ by: ["game"], _count: { _all: true } }).catch(() => null),
      prisma.highScore.groupBy({ by: ["game"], where: { game: { in: ["traineau", "boules"] } }, _count: { _all: true } }),
      // échanges de cartes : offres par statut, annonces ouvertes ou closes
      prisma.tradeOffer.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.listing.count(),
    ]);
    const offerStatus = (s: string) => offers.find((o) => o.status === s)?._count._all ?? 0;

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
      card: (() => {
        // cartes à collectionner : joueurs qui en ont trouvé au moins une (la 1re est en général celle
        // posée sur la page de titre de l'album), raretés des premiers exemplaires, temps jusqu'à la 1re
        const firsts = (p: (typeof people)[number]) => Object.values((p.cards as Record<string, { rarity?: string; at?: string }> | null) ?? {});
        const got = active.filter((p) => firsts(p).length > 0);
        const all = got.flatMap(firsts);
        const by = (r: string) => all.filter((c) => c.rarity === r).length;
        return {
          found: got.length,
          normale: by("normale"),
          faisceaux: by("faisceaux"),
          radiant: by("radiant"),
          time: delays((p) => {
            const at = firsts(p)
              .map((c) => (c.at ? new Date(c.at).getTime() : NaN))
              .filter((t) => !Number.isNaN(t));
            return at.length ? new Date(Math.min(...at)) : null;
          }),
        };
      })(),
      collection: (() => {
        // exemplaires de chaque joueur : le premier de chaque carte trouvée + les doublons
        const copiesOf = (p: (typeof people)[number]): Copy[] => {
          const cards = (p.cards as Record<string, { rarity?: string }> | null) ?? {};
          const firsts = Object.entries(cards)
            .filter(([id, c]) => CARD_IDS.includes(id) && RARITY_ORDER.includes(c?.rarity as Copy["r"]))
            .map(([id, c]) => ({ u: firstUid(id), id, r: c.rarity as Copy["r"] }));
          const more = (Array.isArray(p.copies) ? p.copies : []).filter(validCopy).filter((c) => !c.u.startsWith("first-"));
          return [...firsts, ...more];
        };
        const players = active.map((p) => {
          const copies = copiesOf(p);
          const filed = new Set(p.items.filter((i) => i.startsWith("rangee:")).map((i) => i.slice("rangee:".length)));
          return {
            copies,
            // rennes différents (la carte spéciale est comptée à part)
            distinct: new Set(copies.filter((c) => REINDEER_IDS.includes(c.id)).map((c) => c.id)).size,
            special: copies.some((c) => c.id === SPECIAL_CARD),
            unfiled: copies.filter((c) => !filed.has(c.u)).length,
            received: p.items.filter((i) => i.startsWith("sachet:")).length,
            opened: p.items.filter((i) => i.startsWith("sachet-ouvert:")).length,
            box: p.items.includes("boite-carte"),
          };
        });
        const withCards = players.filter((x) => x.copies.length > 0);
        const total = withCards.reduce((n, x) => n + x.copies.length, 0);
        return {
          // 1. progression : nombre de joueurs selon le nombre de rennes différents (0 à 9)
          distinct: Array.from({ length: REINDEER_IDS.length + 1 }, (_, k) => players.filter((x) => x.distinct === k).length),
          // joueurs qui ont trouvé la carte spéciale (Père Noël, dans le coffre-fort du salon)
          special: players.filter((x) => x.special).length,
          // 2. exemplaires en circulation par renne : [communes, rares, super rares]
          perCard: REINDEER_IDS.map((id) => ({
            id,
            n: RARITY_ORDER.map((r) => players.reduce((s, x) => s + x.copies.filter((c) => c.id === id && c.r === r).length, 0)),
          })),
          // 3. total des cartes (doublons compris)
          total,
          players: withCards.length,
          // 4. sachets et boîte
          sachetsReceived: players.reduce((s, x) => s + x.received, 0),
          sachetsOpened: players.reduce((s, x) => s + x.opened, 0),
          box: players.filter((x) => x.box).length,
          // 5. cartes pas encore rangées (dans la poche)
          unfiled: players.reduce((s, x) => s + x.unfiled, 0),
          unfiledPlayers: players.filter((x) => x.unfiled > 0).length,
        };
      })(),
      clueTime: delays((p) => p.clueFoundAt),
      traineau: game("traineau"),
      boules: game("boules"),
      enclos: (() => {
        // Enclos (jeu caché des rennes) : découvert, joué (au moins un niveau fini), meilleur niveau fini
        const played = active.filter((p) => p.enclosLevel > 1 || p.enclosTotal > 0);
        return {
          discovered: has("rennes"),
          played: played.length,
          maxLevel: played.reduce((m, p) => Math.max(m, p.enclosLevel - 1), 0),
          top: played.reduce((m, p) => Math.max(m, p.enclosTotal), 0),
        };
      })(),
      path: (() => {
        // chemin vers Enclos, étape par étape (objets du compte) : où les joueurs bloquent
        const it = (i: string) => active.filter((p) => p.items.includes(i)).length;
        return {
          painting: it("tableau-ouvert"),
          safe: it("coffre-ouvert"),
          safeCard: it("coffre-carte"),
          officeKey: it("cle-bureau"),
          office: it("bureau-ouvert"),
          pc: it("ordinateur-deverrouille"),
          restored: it("jeu-restaure"),
          named: it("jeu-renomme"),
          deleted: it("jeu-supprime"),
          deskCard: it("bureau-tiroir-carte"),
          towelCard: it("serviettes-carte"),
        };
      })(),
      exchange: {
        // annonces publiées ; offres par statut (acceptée = échange fait)
        listings,
        offers: offers.reduce((s, o) => s + o._count._all, 0),
        accepted: offerStatus("accepted"),
        pending: offerStatus("pending"),
      },
      both: active.filter((p) => p.discoveredGames.includes("traineau") && p.discoveredGames.includes("boules")).length,
      none: active.filter((p) => p.discoveredGames.length === 0).length,
      days,
    });
  } catch (error) {
    console.error("Erreur stats:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
