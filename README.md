# Depoortere's Christmas

Appli familiale de Noël : tirage au sort du Secret Santa, idées cadeaux et mini-jeu de flocons avec tableau des scores.

Extraite du dépôt `xavier-depoortere` (anciennement servie sur `/christmas`).

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Framer Motion · Prisma 6 + PostgreSQL

## Démarrage

1. Créer un fichier `.env` :
   ```
   DATABASE_URL="postgresql://user:password@host:5432/db"
   ```
2. Installer et préparer la base :
   ```bash
   npm install
   npx prisma migrate deploy
   ```
3. Lancer :
   ```bash
   npm run dev
   ```
   puis ouvrir http://localhost:3000

Les participants sont définis dans `app/api/christmas-participants/route.ts` et créés automatiquement au premier chargement si la base est vide.
