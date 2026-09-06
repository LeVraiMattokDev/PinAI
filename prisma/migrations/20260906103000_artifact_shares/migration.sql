CREATE TABLE "artifact_shares" (
    "id" TEXT NOT NULL,
    "artifactId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "artifact_shares_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "artifact_shares_artifactId_key" ON "artifact_shares"("artifactId");
CREATE UNIQUE INDEX "artifact_shares_token_key" ON "artifact_shares"("token");
CREATE INDEX "artifact_shares_token_idx" ON "artifact_shares"("token");
ALTER TABLE "artifact_shares" ADD CONSTRAINT "artifact_shares_artifactId_fkey" FOREIGN KEY ("artifactId") REFERENCES "artifacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
