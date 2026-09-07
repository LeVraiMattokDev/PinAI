-- Les ajustements sont séparés de token_usage : le compteur d'images reste
-- explicable sans supprimer les générations qui ont réellement eu lieu.
CREATE TABLE "image_quota_adjustments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "image_quota_adjustments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "image_quota_adjustments_userId_createdAt_idx"
ON "image_quota_adjustments"("userId", "createdAt");

ALTER TABLE "image_quota_adjustments"
ADD CONSTRAINT "image_quota_adjustments_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
