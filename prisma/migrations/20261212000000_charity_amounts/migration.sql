-- Charity on everything Hungry Bar sells (the owner's amounts, Dec 2026):
--   pizzas: 1 Person Rs 50 · 2 Person Rs 75 · 4 Person Rs 100
--   fresh juices Rs 20 each · subs & sandwiches Rs 20 each
--   everything else: 3.8% of its price (the share the amounts above come to), to the nearest Rs 5, at least Rs 5
--   deals: the total of the items inside (worked out per order, nothing to store)
UPDATE "PizzaSize" SET "charity" = 50 WHERE "short" = '1P';
UPDATE "PizzaSize" SET "charity" = 75 WHERE "short" = '2P';
UPDATE "PizzaSize" SET "charity" = 100 WHERE "short" = '4P';

-- Other pizza sizes (the Detroit Box): 3.8% of the average price of the pizzas sold in that size
UPDATE "PizzaSize" s
SET "charity" = GREATEST(5, ROUND((sub.avg_price * 0.038 / 5)::numeric) * 5)
FROM (
  SELECT v."sizeId", AVG(v."price") AS avg_price
  FROM "ProductVariant" v JOIN "Product" p ON p."id" = v."productId"
  WHERE v."active" AND p."active" AND p."kind" = 'PIZZA' AND v."sizeId" IS NOT NULL AND v."price" > 0
  GROUP BY v."sizeId"
) sub
WHERE sub."sizeId" = s."id" AND s."short" NOT IN ('1P', '2P', '4P');

-- Fresh juices, subs & sandwiches: Rs 20 each
UPDATE "ProductVariant" v
SET "charity" = 20
FROM "Product" p JOIN "Category" c ON c."id" = p."categoryId"
WHERE v."productId" = p."id" AND p."kind" = 'ITEM' AND c."slug" IN ('fresh-juices', 'subs-sandwiches');

-- Every other item that had no amount yet: 3.8% of price
UPDATE "ProductVariant" v
SET "charity" = GREATEST(5, ROUND((v."price" * 0.038 / 5)::numeric) * 5)
FROM "Product" p JOIN "Category" c ON c."id" = p."categoryId"
WHERE v."productId" = p."id" AND p."kind" = 'ITEM' AND v."charity" = 0 AND v."price" > 0
  AND c."slug" NOT IN ('fresh-juices', 'subs-sandwiches');
