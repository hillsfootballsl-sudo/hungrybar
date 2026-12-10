-- Item builders: build or change fresh juices, mini subs and sandwiches like pizzas,
-- and kitchen screens per section (each section marks its own part of an order started / ready).

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "kitchen" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "builder" TEXT;

-- CreateTable
CREATE TABLE "BuildOption" (
    "id" TEXT NOT NULL,
    "builder" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "visual" TEXT NOT NULL,
    "ingredientId" TEXT,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "maxPortions" INTEGER NOT NULL DEFAULT 2,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isVeg" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "BuildOption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BuildOption_builder_idx" ON "BuildOption"("builder");

-- AddForeignKey
ALTER TABLE "BuildOption" ADD CONSTRAINT "BuildOption_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ───────── Starting data for a database that already has the menu ─────────
-- (a new database gets the same from prisma/seed.ts; both come from src/lib/buildDefaults.ts)

-- Builder choices, linked to stock items by name
INSERT INTO "BuildOption" ("id", "builder", "group", "name", "visual", "ingredientId", "quantity", "price", "maxPortions", "isDefault", "isVeg", "sortOrder")
SELECT v.id, v.builder, v.grp, v.name, v.visual, i."id", v.qty, v.price, v.maxp, v.def, v.veg, v.so
FROM (VALUES
  ('bo-juice-fruit-watermelon', 'JUICE', 'FRUIT', 'Watermelon', 'watermelon', 'Watermelon', 350::float8, 0::float8, 3, true, true, 0, 'fresh-juices'),
  ('bo-juice-fruit-papaya', 'JUICE', 'FRUIT', 'Papaya', 'papaya', 'Papaya', 300::float8, 0::float8, 3, false, true, 1, 'fresh-juices'),
  ('bo-juice-fruit-pineapple', 'JUICE', 'FRUIT', 'Pineapple', 'pineapple', 'Pineapple', 300::float8, 40::float8, 3, false, true, 2, 'fresh-juices'),
  ('bo-juice-fruit-mango', 'JUICE', 'FRUIT', 'Mango', 'mango', 'Mango', 250::float8, 140::float8, 3, false, true, 3, 'fresh-juices'),
  ('bo-juice-fruit-avocado', 'JUICE', 'FRUIT', 'Avocado', 'avocado', 'Avocado', 200::float8, 200::float8, 3, false, true, 4, 'fresh-juices'),
  ('bo-juice-fruit-passion', 'JUICE', 'FRUIT', 'Passion Fruit', 'passion', 'Passion Fruit', 120::float8, 100::float8, 3, false, true, 5, 'fresh-juices'),
  ('bo-juice-fruit-strawberry', 'JUICE', 'FRUIT', 'Strawberry', 'strawberry', 'Strawberry', 150::float8, 540::float8, 3, false, true, 6, 'fresh-juices'),
  ('bo-juice-sweet-sugar0', 'JUICE', 'SWEET', 'No sugar', 'sugar0', NULL, 0::float8, 0::float8, 1, false, true, 7, 'fresh-juices'),
  ('bo-juice-sweet-sugar1', 'JUICE', 'SWEET', 'Less sweet', 'sugar1', 'Sugar Syrup', 10::float8, 0::float8, 1, false, true, 8, 'fresh-juices'),
  ('bo-juice-sweet-sugar2', 'JUICE', 'SWEET', 'Normal sweet', 'sugar2', 'Sugar Syrup', 20::float8, 0::float8, 1, true, true, 9, 'fresh-juices'),
  ('bo-juice-sweet-sugar3', 'JUICE', 'SWEET', 'Extra sweet', 'sugar3', 'Sugar Syrup', 30::float8, 0::float8, 1, false, true, 10, 'fresh-juices'),
  ('bo-juice-ice-ice0', 'JUICE', 'ICE', 'No ice', 'ice0', NULL, 0::float8, 0::float8, 1, false, true, 11, 'fresh-juices'),
  ('bo-juice-ice-ice1', 'JUICE', 'ICE', 'Less ice', 'ice1', NULL, 0::float8, 0::float8, 1, false, true, 12, 'fresh-juices'),
  ('bo-juice-ice-ice2', 'JUICE', 'ICE', 'Normal ice', 'ice2', NULL, 0::float8, 0::float8, 1, true, true, 13, 'fresh-juices'),
  ('bo-juice-extra-mint', 'JUICE', 'EXTRA', 'Mint Leaves', 'mint', 'Mint Leaves', 5::float8, 30::float8, 2, false, true, 14, 'fresh-juices'),
  ('bo-juice-extra-lime', 'JUICE', 'EXTRA', 'Lime Squeeze', 'lime', 'Lime', 15::float8, 30::float8, 2, false, true, 15, 'fresh-juices'),
  ('bo-juice-extra-soda', 'JUICE', 'EXTRA', 'Soda Top-up', 'soda', 'Soda Water', 100::float8, 60::float8, 1, false, true, 16, 'fresh-juices'),
  ('bo-sub-bread-toasted', 'SUB', 'BREAD', 'Toasted', 'toasted', NULL, 0::float8, 0::float8, 1, true, true, 17, 'subs-sandwiches'),
  ('bo-sub-bread-soft', 'SUB', 'BREAD', 'Soft (not toasted)', 'soft', NULL, 0::float8, 0::float8, 1, false, true, 18, 'subs-sandwiches'),
  ('bo-sub-sauce-mayo', 'SUB', 'SAUCE', 'Mayonnaise', 'mayo', 'Mayonnaise', 20::float8, 0::float8, 2, false, true, 19, 'subs-sandwiches'),
  ('bo-sub-sauce-tomato_sauce', 'SUB', 'SAUCE', 'Tomato Sauce', 'tomato_sauce', 'Tomato Sauce (home-made)', 15::float8, 0::float8, 2, false, true, 20, 'subs-sandwiches'),
  ('bo-sub-meat-chicken', 'SUB', 'MEAT', 'Tandoori Chicken', 'chicken', 'Tandoori Chicken', 70::float8, 250::float8, 2, false, false, 21, 'subs-sandwiches'),
  ('bo-sub-meat-beef', 'SUB', 'MEAT', 'Beef', 'beef', 'Beef', 70::float8, 350::float8, 2, false, false, 22, 'subs-sandwiches'),
  ('bo-sub-meat-pepperoni', 'SUB', 'MEAT', 'Pepperoni', 'pepperoni', 'Pepperoni (beef)', 30::float8, 250::float8, 2, false, false, 23, 'subs-sandwiches'),
  ('bo-sub-cheese-cheese', 'SUB', 'CHEESE', 'Mozzarella', 'cheese', 'Mozzarella Cheese', 30::float8, 150::float8, 2, false, true, 24, 'subs-sandwiches'),
  ('bo-sub-veg-onion', 'SUB', 'VEG', 'Onion', 'onion', 'Onion', 10::float8, 0::float8, 2, false, true, 25, 'subs-sandwiches'),
  ('bo-sub-veg-pepper_green', 'SUB', 'VEG', 'Green Bell Pepper', 'pepper_green', 'Green Bell Pepper', 10::float8, 30::float8, 2, false, true, 26, 'subs-sandwiches'),
  ('bo-sub-veg-pepper_red', 'SUB', 'VEG', 'Red Bell Pepper', 'pepper_red', 'Red Bell Pepper', 10::float8, 30::float8, 2, false, true, 27, 'subs-sandwiches'),
  ('bo-sub-veg-capsicum', 'SUB', 'VEG', 'Capsicum', 'capsicum', 'Capsicum', 10::float8, 30::float8, 2, false, true, 28, 'subs-sandwiches'),
  ('bo-sandwich-bread-toasted', 'SANDWICH', 'BREAD', 'Toasted', 'toasted', NULL, 0::float8, 0::float8, 1, true, true, 29, 'subs-sandwiches'),
  ('bo-sandwich-bread-soft', 'SANDWICH', 'BREAD', 'Soft (not toasted)', 'soft', NULL, 0::float8, 0::float8, 1, false, true, 30, 'subs-sandwiches'),
  ('bo-sandwich-sauce-mayo', 'SANDWICH', 'SAUCE', 'Mayonnaise', 'mayo', 'Mayonnaise', 15::float8, 0::float8, 2, false, true, 31, 'subs-sandwiches'),
  ('bo-sandwich-sauce-tomato_sauce', 'SANDWICH', 'SAUCE', 'Tomato Sauce', 'tomato_sauce', 'Tomato Sauce (home-made)', 10::float8, 0::float8, 2, false, true, 32, 'subs-sandwiches'),
  ('bo-sandwich-meat-chicken', 'SANDWICH', 'MEAT', 'Tandoori Chicken', 'chicken', 'Tandoori Chicken', 60::float8, 250::float8, 2, false, false, 33, 'subs-sandwiches'),
  ('bo-sandwich-meat-beef', 'SANDWICH', 'MEAT', 'Beef', 'beef', 'Beef', 60::float8, 320::float8, 2, false, false, 34, 'subs-sandwiches'),
  ('bo-sandwich-meat-pepperoni', 'SANDWICH', 'MEAT', 'Pepperoni', 'pepperoni', 'Pepperoni (beef)', 25::float8, 220::float8, 2, false, false, 35, 'subs-sandwiches'),
  ('bo-sandwich-cheese-cheese', 'SANDWICH', 'CHEESE', 'Mozzarella', 'cheese', 'Mozzarella Cheese', 25::float8, 120::float8, 2, false, true, 36, 'subs-sandwiches'),
  ('bo-sandwich-veg-onion', 'SANDWICH', 'VEG', 'Onion', 'onion', 'Onion', 8::float8, 0::float8, 2, false, true, 37, 'subs-sandwiches'),
  ('bo-sandwich-veg-pepper_green', 'SANDWICH', 'VEG', 'Green Bell Pepper', 'pepper_green', 'Green Bell Pepper', 8::float8, 30::float8, 2, false, true, 38, 'subs-sandwiches'),
  ('bo-sandwich-veg-pepper_red', 'SANDWICH', 'VEG', 'Red Bell Pepper', 'pepper_red', 'Red Bell Pepper', 8::float8, 30::float8, 2, false, true, 39, 'subs-sandwiches'),
  ('bo-sandwich-veg-capsicum', 'SANDWICH', 'VEG', 'Capsicum', 'capsicum', 'Capsicum', 8::float8, 30::float8, 2, false, true, 40, 'subs-sandwiches')
) AS v(id, builder, grp, name, visual, ing, qty, price, maxp, def, veg, so, cat)
LEFT JOIN "Ingredient" i ON i."name" = v.ing
WHERE EXISTS (SELECT 1 FROM "Category" c WHERE c."slug" = v.cat)
ON CONFLICT DO NOTHING;

-- Build Your Own Juice
INSERT INTO "Product" ("id", "name", "slug", "description", "categoryId", "kind", "art", "isVeg", "tags", "featured", "active", "sortOrder", "builder")
SELECT 'byo-juice', 'Build Your Own Juice', 'build-your-own-juice', 'Mix up to 3 fresh fruits in one glass, then choose the sweetness and ice.', c."id", 'ITEM'::"ProductKind", 'juice:#FFA62B', true, ARRAY['new']::TEXT[], false, true, 0, 'JUICE'
FROM "Category" c WHERE c."slug" = 'fresh-juices'
ON CONFLICT DO NOTHING;
INSERT INTO "ProductVariant" ("id", "productId", "name", "price", "royalty", "charity", "sortOrder", "active")
SELECT 'byo-juice-v', p."id", 'Glass', 450, 0, 20, 0, true FROM "Product" p WHERE p."id" = 'byo-juice'
ON CONFLICT DO NOTHING;
INSERT INTO "RecipeLine" ("id", "variantId", "ingredientId", "quantity")
SELECT 'byo-juice-r' || '-' || i."id", v."id", i."id", r.qty
FROM (VALUES ('Juice Cup + Lid + Straw', 1::float8)) AS r(ing, qty)
JOIN "Ingredient" i ON i."name" = r.ing
JOIN "ProductVariant" v ON v."id" = 'byo-juice-v'
ON CONFLICT DO NOTHING;

-- Build Your Own Mini Sub
INSERT INTO "Product" ("id", "name", "slug", "description", "categoryId", "kind", "art", "isVeg", "tags", "featured", "active", "sortOrder", "builder")
SELECT 'byo-sub', 'Build Your Own Mini Sub', 'build-your-own-mini-sub', 'An 8 inch roll with your meats, cheese, veggies and sauces. Toasted or soft.', c."id", 'ITEM'::"ProductKind", 'sub', false, ARRAY['new']::TEXT[], false, true, 0, 'SUB'
FROM "Category" c WHERE c."slug" = 'subs-sandwiches'
ON CONFLICT DO NOTHING;
INSERT INTO "ProductVariant" ("id", "productId", "name", "price", "royalty", "charity", "sortOrder", "active")
SELECT 'byo-sub-v', p."id", '8 inch', 250, 0, 20, 0, true FROM "Product" p WHERE p."id" = 'byo-sub'
ON CONFLICT DO NOTHING;
INSERT INTO "RecipeLine" ("id", "variantId", "ingredientId", "quantity")
SELECT 'byo-sub-r' || '-' || i."id", v."id", i."id", r.qty
FROM (VALUES ('Sub Roll 8 inch', 1::float8), ('Sandwich Wrap Paper', 1::float8)) AS r(ing, qty)
JOIN "Ingredient" i ON i."name" = r.ing
JOIN "ProductVariant" v ON v."id" = 'byo-sub-v'
ON CONFLICT DO NOTHING;

-- Build Your Own Sandwich
INSERT INTO "Product" ("id", "name", "slug", "description", "categoryId", "kind", "art", "isVeg", "tags", "featured", "active", "sortOrder", "builder")
SELECT 'byo-sandwich', 'Build Your Own Sandwich', 'build-your-own-sandwich', 'Fresh sandwich bread with your meats, cheese, veggies and sauces.', c."id", 'ITEM'::"ProductKind", 'sandwich', false, ARRAY['new']::TEXT[], false, true, 0, 'SANDWICH'
FROM "Category" c WHERE c."slug" = 'subs-sandwiches'
ON CONFLICT DO NOTHING;
INSERT INTO "ProductVariant" ("id", "productId", "name", "price", "royalty", "charity", "sortOrder", "active")
SELECT 'byo-sandwich-v', p."id", 'Regular', 230, 0, 20, 0, true FROM "Product" p WHERE p."id" = 'byo-sandwich'
ON CONFLICT DO NOTHING;
INSERT INTO "RecipeLine" ("id", "variantId", "ingredientId", "quantity")
SELECT 'byo-sandwich-r' || '-' || i."id", v."id", i."id", r.qty
FROM (VALUES ('Sandwich Bread Slice', 2::float8), ('Sandwich Wrap Paper', 1::float8)) AS r(ing, qty)
JOIN "Ingredient" i ON i."name" = r.ing
JOIN "ProductVariant" v ON v."id" = 'byo-sandwich-v'
ON CONFLICT DO NOTHING;

-- Menu items that can now be changed in a builder (Mango Juice, Beef Mini Sub…):
-- items in the category whose recipe has one of the builder's base ingredients
UPDATE "Product" p SET "builder" = 'JUICE'
WHERE p."builder" IS NULL AND p."kind" = 'ITEM'
  AND p."categoryId" IN (SELECT "id" FROM "Category" WHERE "slug" = 'fresh-juices')
  AND EXISTS (
    SELECT 1 FROM "ProductVariant" v JOIN "RecipeLine" r ON r."variantId" = v."id" JOIN "Ingredient" i ON i."id" = r."ingredientId"
    WHERE v."productId" = p."id" AND i."name" IN ('Watermelon', 'Papaya', 'Pineapple', 'Mango', 'Avocado', 'Passion Fruit', 'Strawberry')
  );
UPDATE "Product" p SET "builder" = 'SUB'
WHERE p."builder" IS NULL AND p."kind" = 'ITEM'
  AND p."categoryId" IN (SELECT "id" FROM "Category" WHERE "slug" = 'subs-sandwiches')
  AND EXISTS (
    SELECT 1 FROM "ProductVariant" v JOIN "RecipeLine" r ON r."variantId" = v."id" JOIN "Ingredient" i ON i."id" = r."ingredientId"
    WHERE v."productId" = p."id" AND i."name" IN ('Sub Roll 8 inch')
  );
UPDATE "Product" p SET "builder" = 'SANDWICH'
WHERE p."builder" IS NULL AND p."kind" = 'ITEM'
  AND p."categoryId" IN (SELECT "id" FROM "Category" WHERE "slug" = 'subs-sandwiches')
  AND EXISTS (
    SELECT 1 FROM "ProductVariant" v JOIN "RecipeLine" r ON r."variantId" = v."id" JOIN "Ingredient" i ON i."id" = r."ingredientId"
    WHERE v."productId" = p."id" AND i."name" IN ('Sandwich Bread Slice')
  );
