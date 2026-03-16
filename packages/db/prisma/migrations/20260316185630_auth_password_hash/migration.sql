-- AlterTable
ALTER TABLE "OperatorUser"
ADD COLUMN "passwordHash" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "ClientUser"
ADD COLUMN "passwordHash" TEXT NOT NULL DEFAULT '';

-- CreateIndex
CREATE UNIQUE INDEX "ClientUser_email_key" ON "ClientUser"("email");

