-- Objets du jeu (clé de la porte, cartes rangées dans l'album) : suivent la personne d'un appareil à l'autre
ALTER TABLE "Participant" ADD COLUMN "items" TEXT[] DEFAULT ARRAY[]::TEXT[];
