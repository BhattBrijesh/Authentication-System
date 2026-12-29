-- CreateTable
CREATE TABLE `users` (
    `id` CHAR(36) NOT NULL,
    `mobileNumber` VARCHAR(15) NOT NULL,
    `isMobileVerified` BOOLEAN NOT NULL DEFAULT false,
    `firstName` VARCHAR(100) NULL,
    `lastName` VARCHAR(100) NULL,
    `email` VARCHAR(150) NULL,
    `isEmailVerified` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('INACTIVE', 'ACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `preferredLanguageId` CHAR(36) NULL,
    `mpinHash` VARCHAR(255) NULL,
    `mpinSetAt` DATETIME(3) NULL,
    `mpinFailedAttempts` INTEGER NOT NULL DEFAULT 0,
    `mpinLockedUntil` DATETIME(3) NULL,
    `biometricEnabled` BOOLEAN NOT NULL DEFAULT false,
    `profileImageUrl` VARCHAR(500) NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `lastLoginIp` VARCHAR(45) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `users_mobileNumber_key`(`mobileNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `otps` (
    `id` CHAR(36) NOT NULL,
    `identifier` VARCHAR(150) NOT NULL,
    `purpose` ENUM('REGISTRATION', 'NEW_DEVICE_LOGIN', 'FORGOT_MPIN', 'EMAIL_VERIFY') NOT NULL,
    `otpHash` VARCHAR(255) NOT NULL,
    `userId` CHAR(36) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `maxAttempts` INTEGER NOT NULL DEFAULT 3,
    `isUsed` BOOLEAN NOT NULL DEFAULT false,
    `verifiedAt` DATETIME(3) NULL,
    `resendCount` INTEGER NOT NULL DEFAULT 0,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `otps_identifier_purpose_isUsed_expiresAt_idx`(`identifier`, `purpose`, `isUsed`, `expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_sessions` (
    `id` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `deviceId` VARCHAR(255) NULL,
    `deviceType` ENUM('ANDROID', 'IOS', 'WEB') NOT NULL,
    `deviceName` VARCHAR(255) NULL,
    `appVersion` VARCHAR(50) NULL,
    `osVersion` VARCHAR(50) NULL,
    `fcmToken` VARCHAR(500) NULL,
    `ipAddress` VARCHAR(45) NULL,
    `loginAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastActiveAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `logoutAt` DATETIME(3) NULL,
    `status` ENUM('ACTIVE', 'EXPIRED', 'REVOKED') NOT NULL DEFAULT 'ACTIVE',

    INDEX `user_sessions_userId_idx`(`userId`),
    INDEX `user_sessions_deviceId_idx`(`deviceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `auth_tokens` (
    `id` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `sessionId` CHAR(36) NOT NULL,
    `refreshTokenHash` VARCHAR(255) NOT NULL,
    `accessTokenJti` VARCHAR(255) NOT NULL,
    `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `revoked` BOOLEAN NULL DEFAULT false,
    `revokedReason` VARCHAR(255) NULL,

    INDEX `auth_tokens_userId_idx`(`userId`),
    INDEX `auth_tokens_sessionId_idx`(`sessionId`),
    INDEX `auth_tokens_accessTokenJti_idx`(`accessTokenJti`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `audit_id` CHAR(36) NOT NULL,
    `date_time` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `user_id` CHAR(36) NULL,
    `user_role` VARCHAR(50) NULL,
    `institution` CHAR(36) NULL,
    `module` VARCHAR(50) NOT NULL,
    `action` VARCHAR(150) NOT NULL,
    `previous_value` JSON NULL,
    `new_value` JSON NULL,
    `ip_address` VARCHAR(45) NULL,
    `request` JSON NULL,
    `response` JSON NULL,
    `result` ENUM('SUCCESS', 'FAILURE') NOT NULL DEFAULT 'SUCCESS',

    INDEX `audit_logs_user_id_idx`(`user_id`),
    INDEX `audit_logs_institution_idx`(`institution`),
    INDEX `audit_logs_module_idx`(`module`),
    INDEX `audit_logs_date_time_idx`(`date_time`),
    INDEX `audit_logs_result_idx`(`result`),
    PRIMARY KEY (`audit_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `otps` ADD CONSTRAINT `otps_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_sessions` ADD CONSTRAINT `user_sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `auth_tokens` ADD CONSTRAINT `auth_tokens_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `auth_tokens` ADD CONSTRAINT `auth_tokens_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `user_sessions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
