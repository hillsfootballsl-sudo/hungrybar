-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "platformPayout" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "month" TEXT,
    "note" TEXT,
    "paidFrom" TEXT NOT NULL DEFAULT 'BANK',
    "payeeId" TEXT,
    "payeeName" TEXT,
    "billId" TEXT,
    "cashMoveId" TEXT,
    "byId" TEXT,
    "byName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyBill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dueDay" INTEGER NOT NULL DEFAULT 1,
    "paidFrom" TEXT NOT NULL DEFAULT 'BANK',
    "payeeId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonthlyBill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Expense_date_idx" ON "Expense"("date");

-- CreateIndex
CREATE INDEX "Expense_billId_month_idx" ON "Expense"("billId", "month");

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_payeeId_fkey" FOREIGN KEY ("payeeId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_billId_fkey" FOREIGN KEY ("billId") REFERENCES "MonthlyBill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyBill" ADD CONSTRAINT "MonthlyBill_payeeId_fkey" FOREIGN KEY ("payeeId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Owner's new rules (Dec 2026):
-- * Uber and PickMe both keep 33% of an order.
-- * Website delivery goes only by Uber / PickMe Flash, and the customer pays exactly their fare:
--   our own riders are switched off for online orders, no safety margin on the estimate, no "free delivery" line.
UPDATE "Setting" SET value = value || '{"platformCommission":{"UBER":33,"PICKME":33},"freeDeliveryNote":""}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE key = 'orders';
UPDATE "Setting" SET value = value || '{"ownRiders":false,"buffer":0}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE key = 'delivery';
