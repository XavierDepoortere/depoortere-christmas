-- Exemplaires de cartes en plus du premier (doublons des sachets de cartes, plus tard échanges entre joueurs)
ALTER TABLE "Participant" ADD COLUMN "copies" JSONB NOT NULL DEFAULT '[]';
