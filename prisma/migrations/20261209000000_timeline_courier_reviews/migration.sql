-- AlterTable
ALTER TABLE "DeliveryZone" ADD COLUMN     "km" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "comebackDiscount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "courier" TEXT,
ADD COLUMN     "courierCost" DOUBLE PRECISION,
ADD COLUMN     "courierFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "courierLink" TEXT,
ADD COLUMN     "courierPay" TEXT,
ADD COLUMN     "distanceKm" DOUBLE PRECISION,
ADD COLUMN     "pickedUpAt" TIMESTAMP(3),
ADD COLUMN     "preparingAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "SectorEntry" ADD COLUMN     "orderId" TEXT;

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "customerId" TEXT,
    "rating" INTEGER NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Review_orderId_key" ON "Review"("orderId");

-- CreateIndex
CREATE INDEX "Review_createdAt_idx" ON "Review"("createdAt");

-- CreateIndex
CREATE INDEX "Review_rating_idx" ON "Review"("rating");

-- CreateIndex
CREATE INDEX "SectorEntry_orderId_idx" ON "SectorEntry"("orderId");

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

