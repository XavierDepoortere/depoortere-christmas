-- Cartes à collectionner trouvées : { "<id>": { "rarity": "normale|faisceaux|radiant", "at": "<date ISO>" } }
ALTER TABLE "Participant" ADD COLUMN "cards" JSONB NOT NULL DEFAULT '{}';
