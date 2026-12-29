-- AlterTable
ALTER TABLE `users` ADD COLUMN `mpinExpiresAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `mpin_history` (
    `id` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `mpinHash` VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `mpin_history_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `mpin_history` ADD CONSTRAINT `mpin_history_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
