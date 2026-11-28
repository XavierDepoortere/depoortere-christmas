-- Dates de découverte des secrets (statistiques de temps pour régler la difficulté)
ALTER TABLE "Participant" ADD COLUMN "firstSeenAt" TIMESTAMP(3);
ALTER TABLE "Participant" ADD COLUMN "clueFoundAt" TIMESTAMP(3);
ALTER TABLE "Participant" ADD COLUMN "traineauFoundAt" TIMESTAMP(3);
ALTER TABLE "Participant" ADD COLUMN "boulesFoundAt" TIMESTAMP(3);

-- Première connexion des comptes existants : leur plus ancienne session encore en base
UPDATE "Participant" p
SET "firstSeenAt" = s.first
FROM (SELECT "participantId", MIN("createdAt") AS first FROM "Session" GROUP BY "participantId") s
WHERE s."participantId" = p."id";
