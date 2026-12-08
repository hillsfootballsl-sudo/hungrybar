-- When an accepted online order's receipt + kitchen tickets were printed (null = still to print)
ALTER TABLE "Order" ADD COLUMN "printedAt" TIMESTAMP(3);

-- Everything already past "waiting for confirmation" counts as printed, so nothing old prints again
UPDATE "Order" SET "printedAt" = "createdAt" WHERE "status" <> 'PENDING';
