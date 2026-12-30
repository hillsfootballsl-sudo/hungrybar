-- CreateTable
CREATE TABLE "FruitCheck" (
    "id" TEXT NOT NULL,
    "staffId" TEXT,
    "staffName" TEXT NOT NULL,
    "fruit" TEXT NOT NULL,
    "fruitName" TEXT NOT NULL,
    "today" TEXT NOT NULL,
    "tomorrow" TEXT NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "ripeness" TEXT,
    "good" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bad" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tip" TEXT,
    "confidence" TEXT,
    "place" TEXT,
    "supplierId" TEXT,
    "bought" BOOLEAN NOT NULL DEFAULT false,
    "photo" BYTEA,
    "model" TEXT,
    "ms" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FruitCheck_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FruitCheck_createdAt_idx" ON "FruitCheck"("createdAt");

-- CreateIndex
CREATE INDEX "FruitCheck_supplierId_createdAt_idx" ON "FruitCheck"("supplierId", "createdAt");

-- AddForeignKey
ALTER TABLE "FruitCheck" ADD CONSTRAINT "FruitCheck_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

