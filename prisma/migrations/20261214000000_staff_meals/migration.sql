-- Staff meals: food eaten by the team comes off stock like a sale and is reported as an expense.

-- AlterEnum
ALTER TYPE "StockReason" ADD VALUE 'STAFF_MEAL';

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN "mealId" TEXT;

-- CreateTable
CREATE TABLE "StaffMeal" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "staffId" TEXT,
    "staffName" TEXT NOT NULL,
    "byId" TEXT,
    "byName" TEXT,
    "shiftId" TEXT,
    "items" JSONB NOT NULL,
    "menuValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "foodCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "packagingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "usage" JSONB NOT NULL DEFAULT '{}',
    "note" TEXT,
    "removedAt" TIMESTAMP(3),
    "removedBy" TEXT,
    "removeReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffMeal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StaffMeal_createdAt_idx" ON "StaffMeal"("createdAt");

-- CreateIndex
CREATE INDEX "StaffMeal_staffId_createdAt_idx" ON "StaffMeal"("staffId", "createdAt");

-- AddForeignKey
ALTER TABLE "StaffMeal" ADD CONSTRAINT "StaffMeal_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
