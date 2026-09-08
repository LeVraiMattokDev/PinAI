-- Organisations, sièges et invitations. Un siège reste une ligne distincte
-- afin de pouvoir le réattribuer sans jamais déplacer les données du membre.
CREATE TYPE "OrganizationRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');
CREATE TYPE "OrganizationInvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');
CREATE TYPE "KnowledgeDocumentStatus" AS ENUM ('READY', 'FAILED');
CREATE TYPE "UsageSource" AS ENUM ('PINAI', 'API', 'PINCODE', 'INTEGRATION');

ALTER TABLE "messages" ADD COLUMN "sources" JSONB;
ALTER TABLE "token_usage" ADD COLUMN "source" "UsageSource" NOT NULL DEFAULT 'PINAI';

CREATE TABLE "organizations" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "settings" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_members" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "OrganizationRole" NOT NULL DEFAULT 'MEMBER',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_seats" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "planId" TEXT NOT NULL,
  "userId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organization_seats_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_invitations" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "role" "OrganizationRole" NOT NULL DEFAULT 'MEMBER',
  "plannedSeatId" TEXT,
  "tokenHash" TEXT NOT NULL,
  "status" "OrganizationInvitationStatus" NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "acceptedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organization_invitations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_billings" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "stripeCustomerId" TEXT,
  "stripeSubscriptionId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "currentPeriodEnd" TIMESTAMP(3),
  "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organization_billings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_workspaces" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organization_workspaces_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_knowledge_documents" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "workspaceId" TEXT,
  "name" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "pageCount" INTEGER,
  "status" "KnowledgeDocumentStatus" NOT NULL DEFAULT 'READY',
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organization_knowledge_documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_knowledge_chunks" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "page" INTEGER,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organization_knowledge_chunks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "api_keys" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "prefix" TEXT NOT NULL,
  "keyHash" TEXT NOT NULL,
  "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "lastUsedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_audit_events" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "actorId" TEXT,
  "action" TEXT NOT NULL,
  "targetType" TEXT,
  "targetId" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organization_audit_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "organization_members_organizationId_userId_key" ON "organization_members"("organizationId", "userId");
CREATE INDEX "organization_members_userId_idx" ON "organization_members"("userId");
CREATE UNIQUE INDEX "organization_seats_userId_key" ON "organization_seats"("userId");
CREATE INDEX "organization_seats_organizationId_planId_idx" ON "organization_seats"("organizationId", "planId");
CREATE UNIQUE INDEX "organization_invitations_tokenHash_key" ON "organization_invitations"("tokenHash");
CREATE INDEX "organization_invitations_organizationId_email_status_idx" ON "organization_invitations"("organizationId", "email", "status");
CREATE INDEX "organization_invitations_email_expiresAt_idx" ON "organization_invitations"("email", "expiresAt");
CREATE UNIQUE INDEX "organization_billings_organizationId_key" ON "organization_billings"("organizationId");
CREATE UNIQUE INDEX "organization_billings_stripeSubscriptionId_key" ON "organization_billings"("stripeSubscriptionId");
CREATE UNIQUE INDEX "organization_workspaces_organizationId_name_key" ON "organization_workspaces"("organizationId", "name");
CREATE INDEX "organization_workspaces_organizationId_isDefault_idx" ON "organization_workspaces"("organizationId", "isDefault");
CREATE INDEX "organization_knowledge_documents_organizationId_updatedAt_idx" ON "organization_knowledge_documents"("organizationId", "updatedAt" DESC);
CREATE INDEX "organization_knowledge_documents_workspaceId_idx" ON "organization_knowledge_documents"("workspaceId");
CREATE UNIQUE INDEX "organization_knowledge_chunks_documentId_position_key" ON "organization_knowledge_chunks"("documentId", "position");
CREATE INDEX "organization_knowledge_chunks_organizationId_documentId_idx" ON "organization_knowledge_chunks"("organizationId", "documentId");
CREATE UNIQUE INDEX "api_keys_keyHash_key" ON "api_keys"("keyHash");
CREATE INDEX "api_keys_userId_createdAt_idx" ON "api_keys"("userId", "createdAt" DESC);
CREATE INDEX "organization_audit_events_organizationId_createdAt_idx" ON "organization_audit_events"("organizationId", "createdAt" DESC);
CREATE INDEX "organizations_ownerId_updatedAt_idx" ON "organizations"("ownerId", "updatedAt" DESC);

ALTER TABLE "organizations" ADD CONSTRAINT "organizations_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_seats" ADD CONSTRAINT "organization_seats_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_seats" ADD CONSTRAINT "organization_seats_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "organization_seats" ADD CONSTRAINT "organization_seats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "organization_invitations" ADD CONSTRAINT "organization_invitations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_invitations" ADD CONSTRAINT "organization_invitations_plannedSeatId_fkey" FOREIGN KEY ("plannedSeatId") REFERENCES "organization_seats"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "organization_billings" ADD CONSTRAINT "organization_billings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_workspaces" ADD CONSTRAINT "organization_workspaces_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_knowledge_documents" ADD CONSTRAINT "organization_knowledge_documents_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_knowledge_documents" ADD CONSTRAINT "organization_knowledge_documents_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organization_workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "organization_knowledge_chunks" ADD CONSTRAINT "organization_knowledge_chunks_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "organization_knowledge_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_audit_events" ADD CONSTRAINT "organization_audit_events_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "organization_audit_events" ADD CONSTRAINT "organization_audit_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
