-- AlterTable
-- Les assistants existants restent explicitement sur OpenRouter.
ALTER TABLE "personas" ADD COLUMN "llmProvider" TEXT NOT NULL DEFAULT 'openrouter';
