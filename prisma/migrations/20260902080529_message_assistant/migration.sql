-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "personaId" TEXT;
-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "personas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
