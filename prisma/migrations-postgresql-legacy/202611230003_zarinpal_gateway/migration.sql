ALTER TABLE "PaymentIntent" ADD COLUMN "referenceId" TEXT;
CREATE UNIQUE INDEX "PaymentIntent_referenceId_key" ON "PaymentIntent"("referenceId");
