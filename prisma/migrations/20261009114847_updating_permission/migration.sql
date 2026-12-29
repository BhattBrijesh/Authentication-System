/*
  Warnings:

  - You are about to drop the column `code` on the `permissions` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[module,action]` on the table `permissions` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `action` to the `permissions` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX `permissions_module_code_key` ON `permissions`;

-- AlterTable
ALTER TABLE `permissions` RENAME COLUMN `code` TO `action`;

-- CreateIndex
CREATE UNIQUE INDEX `permissions_module_action_key` ON `permissions`(`module`, `action`);
