CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'INITIATED', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED');

ALTER TABLE "Escrow" ADD COLUMN "offerId" TEXT;
ALTER TABLE "Escrow" ADD CONSTRAINT "Escrow_amountRial_positive" CHECK ("amountRial" > 0);
ALTER TABLE "Escrow" ADD CONSTRAINT "Escrow_platformFeeRial_nonnegative" CHECK ("platformFeeRial" >= 0);
-- Existing escrow rows (if any) are linked to the accepted offer for that project.
UPDATE "Escrow" e
SET "offerId" = (
  SELECT o."id" FROM "Offer" o
  WHERE o."projectId" = e."projectId" AND o."status" = 'ACCEPTED'
  ORDER BY o."createdAt" DESC LIMIT 1
);
-- Do not invent a relationship for legacy escrow records: fail migration visibly if any remain unlinked.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "Escrow" WHERE "offerId" IS NULL) THEN
    RAISE EXCEPTION 'Cannot migrate escrow rows: no accepted offer found for one or more projects';
  END IF;
END $$;
ALTER TABLE "Escrow" ALTER COLUMN "offerId" SET NOT NULL;
CREATE UNIQUE INDEX "Escrow_offerId_key" ON "Escrow"("offerId");
ALTER TABLE "Escrow" ADD CONSTRAINT "Escrow_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "PaymentIntent" (
  "id" TEXT NOT NULL,
  "escrowId" TEXT NOT NULL,
  "provider" TEXT,
  "authority" TEXT,
  "amountRial" BIGINT NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
  "idempotencyKey" TEXT NOT NULL,
  "paymentUrl" TEXT,
  "expiresAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaymentIntent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentIntent_amountRial_positive" CHECK ("amountRial" > 0)
);
CREATE UNIQUE INDEX "PaymentIntent_authority_key" ON "PaymentIntent"("authority");
CREATE UNIQUE INDEX "PaymentIntent_idempotencyKey_key" ON "PaymentIntent"("idempotencyKey");
CREATE INDEX "PaymentIntent_escrowId_status_idx" ON "PaymentIntent"("escrowId", "status");
ALTER TABLE "PaymentIntent" ADD CONSTRAINT "PaymentIntent_escrowId_fkey" FOREIGN KEY ("escrowId") REFERENCES "Escrow"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
