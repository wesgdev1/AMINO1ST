-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "accountCreatedAt" TIMESTAMP(3),
ADD COLUMN     "accountEmail" TEXT,
ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "passwordHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Customer_accountEmail_key" ON "Customer"("accountEmail");

