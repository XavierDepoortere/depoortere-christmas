-- Comptes invités : gardent leur progression, hors tirage au sort et idées cadeaux
ALTER TABLE "Participant" ADD COLUMN "isGuest" BOOLEAN NOT NULL DEFAULT false;
