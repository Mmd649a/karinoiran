-- Additive email-auth cutover. Existing User rows and phone values are preserved.
ALTER TABLE `User`
  MODIFY `phone` VARCHAR(191) NULL,
  ADD COLUMN `emailVerifiedAt` DATETIME(3) NULL;

CREATE TABLE `EmailVerification` (
  `id` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `purpose` ENUM('REGISTER', 'LOGIN') NOT NULL,
  `codeHash` CHAR(64) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `attempts` INTEGER NOT NULL DEFAULT 0,
  `usedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `EmailVerification_lookup_idx` (`email`, `purpose`, `usedAt`, `expiresAt`, `createdAt`),
  INDEX `EmailVerification_rate_idx` (`email`, `purpose`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
