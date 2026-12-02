-- Enclos (jeu caché de l'ordinateur du bureau) : progression et score total, classement par compte
ALTER TABLE "Participant" ADD COLUMN "enclosLevel" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Participant" ADD COLUMN "enclosTotal" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Participant" ADD COLUMN "enclosAt" TIMESTAMP(3);
CREATE INDEX "Participant_enclosTotal_idx" ON "Participant"("enclosTotal");
