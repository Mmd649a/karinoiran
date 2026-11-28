CREATE TYPE "UserRole" AS ENUM ('CLIENT', 'FREELANCER', 'ADMIN');
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'PENDING', 'SUSPENDED');
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'OPEN', 'IN_PROGRESS', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'DISPUTED');
CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');
CREATE TYPE "WalletStatus" AS ENUM ('ACTIVE', 'FROZEN');
CREATE TYPE "LedgerType" AS ENUM ('DEPOSIT', 'WITHDRAWAL', 'ESCROW_HOLD', 'ESCROW_RELEASE', 'REFUND', 'PLATFORM_FEE', 'ADJUSTMENT');
CREATE TYPE "EscrowStatus" AS ENUM ('AWAITING_PAYMENT', 'FUNDED', 'RELEASED', 'REFUNDED', 'DISPUTED');

CREATE TABLE "User" (
  "id" TEXT NOT NULL, "phone" TEXT NOT NULL, "email" TEXT, "passwordHash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'FREELANCER', "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Profile" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "displayName" TEXT, "bio" VARCHAR(2000), "city" TEXT,
  "skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "avatarUrl" TEXT,
  CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Project" (
  "id" TEXT NOT NULL, "clientId" TEXT NOT NULL, "title" VARCHAR(120) NOT NULL, "description" VARCHAR(10000) NOT NULL,
  "category" TEXT NOT NULL, "budgetMinRial" BIGINT NOT NULL, "budgetMaxRial" BIGINT NOT NULL,
  "deadline" TIMESTAMP(3), "status" "ProjectStatus" NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Offer" (
  "id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "freelancerId" TEXT NOT NULL, "priceRial" BIGINT NOT NULL,
  "deliveryDays" INTEGER NOT NULL, "coverLetter" VARCHAR(3000) NOT NULL, "status" "OfferStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Wallet" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "balanceRial" BIGINT NOT NULL DEFAULT 0,
  "status" "WalletStatus" NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "LedgerEntry" (
  "id" TEXT NOT NULL, "walletId" TEXT NOT NULL, "type" "LedgerType" NOT NULL, "amountRial" BIGINT NOT NULL,
  "reference" TEXT NOT NULL, "idempotencyKey" TEXT NOT NULL, "description" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Escrow" (
  "id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "clientId" TEXT NOT NULL, "freelancerId" TEXT NOT NULL,
  "amountRial" BIGINT NOT NULL, "platformFeeRial" BIGINT NOT NULL DEFAULT 0, "status" "EscrowStatus" NOT NULL DEFAULT 'AWAITING_PAYMENT',
  "provider" TEXT, "providerRef" TEXT, "fundedAt" TIMESTAMP(3), "releasedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Escrow_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PaymentEvent" (
  "id" TEXT NOT NULL, "provider" TEXT NOT NULL, "eventId" TEXT NOT NULL, "eventType" TEXT NOT NULL,
  "payloadHash" TEXT NOT NULL, "processedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");
CREATE INDEX "Project_status_category_createdAt_idx" ON "Project"("status", "category", "createdAt");
CREATE INDEX "Project_clientId_createdAt_idx" ON "Project"("clientId", "createdAt");
CREATE UNIQUE INDEX "Offer_projectId_freelancerId_key" ON "Offer"("projectId", "freelancerId");
CREATE INDEX "Offer_projectId_status_idx" ON "Offer"("projectId", "status");
CREATE UNIQUE INDEX "Wallet_userId_key" ON "Wallet"("userId");
CREATE UNIQUE INDEX "LedgerEntry_idempotencyKey_key" ON "LedgerEntry"("idempotencyKey");
CREATE INDEX "LedgerEntry_walletId_createdAt_idx" ON "LedgerEntry"("walletId", "createdAt");
CREATE INDEX "LedgerEntry_reference_idx" ON "LedgerEntry"("reference");
CREATE UNIQUE INDEX "Escrow_projectId_key" ON "Escrow"("projectId");
CREATE UNIQUE INDEX "Escrow_providerRef_key" ON "Escrow"("providerRef");
CREATE INDEX "Escrow_clientId_status_idx" ON "Escrow"("clientId", "status");
CREATE INDEX "Escrow_freelancerId_status_idx" ON "Escrow"("freelancerId", "status");
CREATE UNIQUE INDEX "PaymentEvent_eventId_key" ON "PaymentEvent"("eventId");

ALTER TABLE "Profile" ADD CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Project" ADD CONSTRAINT "Project_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_freelancerId_fkey" FOREIGN KEY ("freelancerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Escrow" ADD CONSTRAINT "Escrow_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
