# Image de production (Coolify : Build Pack « Dockerfile »).
# Le client Prisma est généré dans l'image (Alpine) : il a donc le bon moteur pour Linux.

FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
# adresse factice : seulement pour que Prisma accepte de générer son client pendant le build
# (la vraie DATABASE_URL est fournie par Coolify au démarrage)
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build /app ./
EXPOSE 3000
# applique les migrations en attente, puis démarre Next
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start"]
