-- DropIndex
DROP INDEX "HighScore_score_idx";

-- AlterTable
ALTER TABLE "HighScore" ADD COLUMN     "game" TEXT NOT NULL DEFAULT 'flocons';

-- CreateIndex
CREATE INDEX "HighScore_game_score_idx" ON "HighScore"("game", "score");
