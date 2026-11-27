-- CreateTable
CREATE TABLE "Participant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "giftIdea1" TEXT,
    "giftIdea2" TEXT,
    "giftIdea3" TEXT,

    CONSTRAINT "Participant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HighScore" (
    "id" SERIAL NOT NULL,
    "pseudo" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HighScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Draw" (
    "id" TEXT NOT NULL,
    "drawerId" TEXT NOT NULL,
    "drawnId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Draw_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Participant_name_key" ON "Participant"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Participant_normalizedName_key" ON "Participant"("normalizedName");

-- CreateIndex
CREATE INDEX "HighScore_score_idx" ON "HighScore"("score");

-- CreateIndex
CREATE UNIQUE INDEX "Draw_drawerId_key" ON "Draw"("drawerId");

-- AddForeignKey
ALTER TABLE "Draw" ADD CONSTRAINT "Draw_drawerId_fkey" FOREIGN KEY ("drawerId") REFERENCES "Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Draw" ADD CONSTRAINT "Draw_drawnId_fkey" FOREIGN KEY ("drawnId") REFERENCES "Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
