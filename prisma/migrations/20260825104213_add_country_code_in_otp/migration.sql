/*
  Warnings:

  - You are about to drop the column `userName` on the `users` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `otps` ADD COLUMN `countryCode` VARCHAR(10) NULL;

-- AlterTable
ALTER TABLE `users` DROP COLUMN `userName`,
    ADD COLUMN `fullname` VARCHAR(100) NULL;
