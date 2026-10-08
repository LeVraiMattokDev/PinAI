-- Textes anglais des forfaits et des assistants, à côté des textes français.
ALTER TABLE "plans" ADD COLUMN "taglineEn" TEXT;
ALTER TABLE "plans" ADD COLUMN "featuresEn" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "plans" ADD COLUMN "badgeEn" TEXT;
ALTER TABLE "personas" ADD COLUMN "taglineEn" TEXT;
ALTER TABLE "personas" ADD COLUMN "descriptionEn" TEXT;
