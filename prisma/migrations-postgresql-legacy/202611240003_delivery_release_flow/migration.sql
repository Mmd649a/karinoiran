ALTER TYPE "ProjectStatus" ADD VALUE IF NOT EXISTS 'AWAITING_PAYMENT';

CREATE TYPE "DeliveryStatus" AS ENUM ('SUBMITTED', 'REVISION_REQUESTED', 'APPROVED');

CREATE TABLE "DeliverySubmission" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "freelancerId" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "message" VARCHAR(8000) NOT NULL,
  "status" "DeliveryStatus" NOT NULL DEFAULT 'SUBMITTED',
  "response" VARCHAR(3000),
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewDeadlineAt" TIMESTAMP(3) NOT NULL,
  "reviewedAt" TIMESTAMP(3),
  CONSTRAINT "DeliverySubmission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliverySubmission_version_positive" CHECK ("version" > 0)
);
CREATE UNIQUE INDEX "DeliverySubmission_projectId_version_key" ON "DeliverySubmission"("projectId", "version");
CREATE INDEX "DeliverySubmission_projectId_submittedAt_idx" ON "DeliverySubmission"("projectId", "submittedAt");
CREATE INDEX "DeliverySubmission_freelancerId_submittedAt_idx" ON "DeliverySubmission"("freelancerId", "submittedAt");
ALTER TABLE "DeliverySubmission" ADD CONSTRAINT "DeliverySubmission_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliverySubmission" ADD CONSTRAINT "DeliverySubmission_freelancerId_fkey" FOREIGN KEY ("freelancerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "DeliverySubmission_status_reviewDeadlineAt_idx" ON "DeliverySubmission"("status", "reviewDeadlineAt");
