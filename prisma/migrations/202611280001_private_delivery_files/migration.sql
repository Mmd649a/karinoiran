CREATE TABLE `DeliveryFile` (
  `id` VARCHAR(191) NOT NULL,
  `deliveryId` VARCHAR(191) NOT NULL,
  `uploaderId` VARCHAR(191) NOT NULL,
  `originalName` VARCHAR(255) NOT NULL,
  `storageKey` VARCHAR(512) NOT NULL,
  `mimeType` VARCHAR(120) NOT NULL,
  `sizeBytes` INTEGER NOT NULL,
  `sha256` CHAR(64) NOT NULL,
  `scanStatus` ENUM('CLEAN', 'REJECTED') NOT NULL DEFAULT 'CLEAN',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `DeliveryFile_storageKey_key` (`storageKey`),
  INDEX `DeliveryFile_deliveryId_createdAt_idx` (`deliveryId`, `createdAt`),
  INDEX `DeliveryFile_uploaderId_createdAt_idx` (`uploaderId`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `DeliveryFile_deliveryId_fkey` FOREIGN KEY (`deliveryId`) REFERENCES `DeliverySubmission` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `DeliveryFile_uploaderId_fkey` FOREIGN KEY (`uploaderId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
