-- The owner's premium drinks, slices and gym menu (Dec 2026), from prisma/menuGuide.ts:
-- pizza slices, Regular 350 ml / Large 450 ml juices, Monin mojitos (+ Lychee Rose, Green Apple),
-- milkshakes, iced coffee, falooda, protein shakes (with and without whey), gym food, a protein
-- pizza, add-ons (whey scoop, milk protein boost, extra chicken, boiled egg) and two deals.
-- New stock items start at 0. Everything is skipped on an empty database (the seed adds it there),
-- and running it twice changes nothing.

-- Builder sizes: a Large juice uses 1.3x the fruit and sugar
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "buildScale" DOUBLE PRECISION NOT NULL DEFAULT 1;

DO $$
DECLARE
  vid text;
  s12 text;
  dough12 float8;
  dough_ing text;
  dough_factor float8;
  s7 text;
  s7name text;
  kv jsonb;
  stations jsonb;
  cid text;
  place record;
BEGIN
  -- an empty database: the seed adds all of this
  IF NOT EXISTS (SELECT 1 FROM "Category" WHERE slug = 'pizzas') THEN RETURN; END IF;

  -- the juice cup is the 350 ml one now
  UPDATE "Ingredient" SET name = 'Cup 350 ml + Lid + Straw', "updatedAt" = now()
  WHERE name = 'Juice Cup + Lid + Straw' AND NOT EXISTS (SELECT 1 FROM "Ingredient" WHERE lower(name) = lower('Cup 350 ml + Lid + Straw'));

  INSERT INTO "Ingredient" (id, name, unit, category, stock, "lowStock", "costPerUnit", "isPackaging", active, "supplierId", "createdAt", "updatedAt")
  SELECT 'mg-ing-' || v.k, v.name, v.unit, v.category, 0, v.low, v.cost, v.pack, true, (SELECT id FROM "Supplier" s WHERE s.name = v.sup ORDER BY s."createdAt" LIMIT 1), now(), now()
  FROM (VALUES
    ('cup-350-ml-lid-straw', 'Cup 350 ml + Lid + Straw', 'pcs', 'PACKAGING', 60::float8, 22::float8, true, 'Packaging Supplier'),
    ('cup-450-ml-dome-lid-straw', 'Cup 450 ml + Dome Lid + Straw', 'pcs', 'PACKAGING', 60::float8, 27::float8, true, 'Packaging Supplier'),
    ('pizza-slice-tray', 'Pizza Slice Tray', 'pcs', 'PACKAGING', 40::float8, 20::float8, true, 'Packaging Supplier'),
    ('falooda-spoon', 'Falooda Spoon', 'pcs', 'PACKAGING', 30::float8, 10::float8, true, 'Packaging Supplier'),
    ('meal-bowl-lid-fork', 'Meal Bowl + Lid + Fork', 'pcs', 'PACKAGING', 20::float8, 40::float8, true, 'Packaging Supplier'),
    ('meal-box-fork', 'Meal Box + Fork', 'pcs', 'PACKAGING', 20::float8, 40::float8, true, 'Packaging Supplier'),
    ('fresh-milk', 'Fresh Milk', 'ml', 'BEVERAGE', 3000::float8, 0.55::float8, false, 'Cheese & Dairy Supplier'),
    ('low-fat-milk', 'Low-fat Milk', 'ml', 'BEVERAGE', 2000::float8, 0.55::float8, false, 'Cheese & Dairy Supplier'),
    ('vanilla-ice-cream', 'Vanilla Ice Cream', 'ml', 'OTHER', 2000::float8, 0.8::float8, false, 'Cheese & Dairy Supplier'),
    ('whipped-cream', 'Whipped Cream', 'g', 'OTHER', 300::float8, 1::float8, false, 'Cheese & Dairy Supplier'),
    ('plain-curd', 'Plain Curd', 'g', 'OTHER', 1000::float8, 1.1::float8, false, 'Cheese & Dairy Supplier'),
    ('full-cream-milk-powder', 'Full-cream Milk Powder', 'g', 'OTHER', 400::float8, 2.9::float8, false, 'Cheese & Dairy Supplier'),
    ('skim-milk-powder', 'Skim Milk Powder', 'g', 'OTHER', 400::float8, 3.5::float8, false, 'Cheese & Dairy Supplier'),
    ('condensed-milk', 'Condensed Milk', 'g', 'OTHER', 390::float8, 1.7::float8, false, 'Cheese & Dairy Supplier'),
    ('whey-protein-chocolate', 'Whey Protein (chocolate)', 'g', 'OTHER', 600::float8, 10::float8, false, NULL),
    ('whey-protein-vanilla', 'Whey Protein (vanilla)', 'g', 'OTHER', 600::float8, 10::float8, false, NULL),
    ('eggs', 'Eggs', 'pcs', 'OTHER', 30::float8, 50::float8, false, NULL),
    ('peanut-butter', 'Peanut Butter', 'g', 'OTHER', 340::float8, 2.6::float8, false, NULL),
    ('rolled-oats', 'Rolled Oats', 'g', 'OTHER', 500::float8, 1.2::float8, false, NULL),
    ('cold-brew-coffee', 'Cold Brew Coffee', 'ml', 'BEVERAGE', 1000::float8, 0.7::float8, false, NULL),
    ('cocoa-powder', 'Cocoa Powder', 'g', 'OTHER', 200::float8, 2::float8, false, NULL),
    ('chocolate-sauce', 'Chocolate Sauce', 'g', 'SAUCE', 500::float8, 3.5::float8, false, NULL),
    ('oreo-cookies', 'Oreo Cookies', 'pcs', 'BAKERY', 24::float8, 30::float8, false, NULL),
    ('monin-mojito-mint-syrup', 'Monin Mojito Mint Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-passion-fruit-syrup', 'Monin Passion Fruit Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-watermelon-syrup', 'Monin Watermelon Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-strawberry-syrup', 'Monin Strawberry Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-blue-curacao-syrup-non-alc', 'Monin Blue Curacao Syrup (non-alc)', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-lychee-syrup', 'Monin Lychee Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-rose-syrup', 'Monin Rose Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-green-apple-syrup', 'Monin Green Apple Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-vanilla-syrup', 'Monin Vanilla Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-caramel-syrup', 'Monin Caramel Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('monin-hazelnut-syrup', 'Monin Hazelnut Syrup', 'ml', 'BEVERAGE', 300::float8, 7.1::float8, false, NULL),
    ('rose-syrup-falooda', 'Rose Syrup (falooda)', 'ml', 'BEVERAGE', 500::float8, 1.2::float8, false, NULL),
    ('kithul-treacle', 'Kithul Treacle', 'ml', 'BEVERAGE', 300::float8, 1.5::float8, false, NULL),
    ('banana', 'Banana', 'pcs', 'FRUIT', 12::float8, 35::float8, false, 'Dehiwala Market (Veg & Fruit)'),
    ('lychee-tinned', 'Lychee (tinned)', 'pcs', 'FRUIT', 20::float8, 21::float8, false, NULL),
    ('green-apple', 'Green Apple', 'g', 'FRUIT', 300::float8, 2::float8, false, 'Dehiwala Market (Veg & Fruit)'),
    ('ginger', 'Ginger', 'g', 'VEG', 100::float8, 1::float8, false, 'Dehiwala Market (Veg & Fruit)'),
    ('salad-mix-lettuce-cucumber-tomato', 'Salad Mix (lettuce, cucumber, tomato)', 'g', 'VEG', 500::float8, 0.8::float8, false, 'Dehiwala Market (Veg & Fruit)'),
    ('glace-cherries', 'Glace Cherries', 'pcs', 'OTHER', 20::float8, 8::float8, false, NULL),
    ('basil-seeds-sabja', 'Basil Seeds (sabja)', 'g', 'OTHER', 100::float8, 2::float8, false, NULL),
    ('falooda-sev', 'Falooda Sev', 'g', 'OTHER', 300::float8, 0.5::float8, false, NULL),
    ('jelly-cubes', 'Jelly Cubes', 'g', 'OTHER', 300::float8, 0.5::float8, false, NULL),
    ('cashew-nuts', 'Cashew Nuts', 'g', 'OTHER', 200::float8, 5.5::float8, false, NULL),
    ('almond-slivers', 'Almond Slivers', 'g', 'OTHER', 100::float8, 4.5::float8, false, NULL),
    ('pistachios', 'Pistachios', 'g', 'OTHER', 100::float8, 9::float8, false, NULL),
    ('raisins', 'Raisins', 'g', 'OTHER', 100::float8, 2::float8, false, NULL),
    ('tutti-frutti', 'Tutti Frutti', 'g', 'OTHER', 100::float8, 2::float8, false, NULL)
  ) AS v(k, name, unit, category, low, cost, pack, sup)
  WHERE NOT EXISTS (SELECT 1 FROM "Ingredient" x WHERE lower(x.name) = lower(v.name))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO "Category" (id, name, slug, tagline, icon, "showOnHome", "availableFrom", "availableTo", "sortOrder", active)
  SELECT 'mg-cat-' || v.slug, v.name, v.slug, v.tagline, v.icon, true, p."availableFrom", p."availableTo", 0, true
  FROM (VALUES
    ('pizza-slices', 'Pizza Slices', 'Grab & go · a slice of our 12 inch', 'slice'),
    ('milkshakes', 'Milkshakes', 'Thick and creamy · 450 ml', 'shake'),
    ('iced-coffee', 'Iced Coffee', 'Cold brewed in-house · 450 ml', 'coffee'),
    ('falooda', 'Falooda', 'Layered, with ice cream and nuts', 'falooda'),
    ('protein-shakes', 'Protein Shakes', 'Gym corner · with or without whey', 'protein'),
    ('gym-food', 'Gym Food', 'Gym corner · high protein, made fresh', 'bowl')
  ) AS v(slug, name, tagline, icon)
  JOIN "Category" p ON p.slug = 'pizzas'
  WHERE NOT EXISTS (SELECT 1 FROM "Category" x WHERE x.slug = v.slug)
  ON CONFLICT (id) DO NOTHING;
  -- menu order: the new sections sit between the old ones, drinks last
  UPDATE "Category" c SET "sortOrder" = o.n
  FROM (VALUES ('deals', 1), ('pizzas', 2), ('pizza-slices', 3), ('detroit', 4), ('subs-sandwiches', 5), ('sides', 6), ('fresh-juices', 7), ('mojitos', 8), ('milkshakes', 9), ('iced-coffee', 10), ('falooda', 11), ('protein-shakes', 12), ('gym-food', 13), ('drinks', 14)) AS o(slug, n)
  WHERE c.slug = o.slug;

  -- fruit for a Regular 350 ml glass and sugar from the guide (only where still at the old defaults)
  UPDATE "BuildOption" SET quantity = 330 WHERE id = 'bo-juice-fruit-watermelon' AND quantity = 350;
  UPDATE "BuildOption" SET quantity = 250 WHERE id = 'bo-juice-fruit-papaya' AND quantity = 300;
  UPDATE "BuildOption" SET quantity = 170 WHERE id = 'bo-juice-fruit-mango' AND quantity = 250;
  UPDATE "BuildOption" SET quantity = 130 WHERE id = 'bo-juice-fruit-avocado' AND quantity = 200;
  UPDATE "BuildOption" SET quantity = 5 WHERE id = 'bo-juice-sweet-sugar1' AND quantity = 10;
  UPDATE "BuildOption" SET quantity = 10 WHERE id = 'bo-juice-sweet-sugar2' AND quantity = 20;
  UPDATE "BuildOption" SET quantity = 20 WHERE id = 'bo-juice-sweet-sugar3' AND quantity = 30;
  INSERT INTO "BuildOption" (id, builder, "group", name, visual, "ingredientId", quantity, price, "maxPortions", "isDefault", "isVeg", "sortOrder", active)
  SELECT v.id, 'JUICE', 'EXTRA', v.name, v.visual, (SELECT id FROM "Ingredient" WHERE lower(name) = lower(v.ing) ORDER BY "createdAt" LIMIT 1), v.qty, v.price, 2, false, true,
         (SELECT COALESCE(MAX("sortOrder"), 0) FROM "BuildOption" WHERE builder = 'JUICE') + v.n, true
  FROM (VALUES
    ('bo-juice-extra-whey', 'Whey Protein Scoop', 'whey', 'Whey Protein (vanilla)', 30::float8, 500::float8, 1),
    ('bo-juice-extra-cashew', 'Cashew Crumble', 'cashew', 'Cashew Nuts', 15::float8, 100::float8, 2)
  ) AS v(id, name, visual, ing, qty, price, n)
  WHERE NOT EXISTS (SELECT 1 FROM "BuildOption" x WHERE x.id = v.id);

  UPDATE "ProductVariant" SET name = 'Regular 350 ml' WHERE id = 'byo-juice-v' AND name = 'Glass';
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
  SELECT 'byo-juice-v-l', 'byo-juice', 'Large 450 ml', 550, 0, v.charity, 1.3, 1, true
  FROM "ProductVariant" v WHERE v.id = 'byo-juice-v'
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'byo-juice-v-l') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'byo-juice-v-l';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'byo-juice-v-l', i.id, r.qty
    FROM (VALUES
      ('mg-r-byo-juice-l-1', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- watermelon-juice
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'watermelon-juice' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = 'Regular 350 ml' WHERE id = vid AND name IN ('Glass', 'Regular');
    UPDATE "Product" SET description = 'Fresh watermelon blended with mint leaves and a pinch of black salt' WHERE slug = 'watermelon-juice';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-watermelon-juice-r-1', 'Watermelon', 330),
      ('mg-r-watermelon-juice-r-2', 'Sugar Syrup', 10),
      ('mg-r-watermelon-juice-r-3', 'Mint Leaves', 5),
      ('mg-r-watermelon-juice-r-4', 'Cup 350 ml + Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
    SELECT 'mg-v-watermelon-juice-l', v."productId", 'Large 450 ml', 550, 0, v.charity, 1.3, 1, true
    FROM "ProductVariant" v WHERE v.id = vid
    ON CONFLICT (id) DO NOTHING;
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-watermelon-juice-l';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-watermelon-juice-l', i.id, r.qty
    FROM (VALUES
      ('mg-r-watermelon-juice-l-1', 'Watermelon', 429),
      ('mg-r-watermelon-juice-l-2', 'Sugar Syrup', 13),
      ('mg-r-watermelon-juice-l-3', 'Mint Leaves', 5),
      ('mg-r-watermelon-juice-l-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- pineapple-juice
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'pineapple-juice' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = 'Regular 350 ml' WHERE id = vid AND name IN ('Glass', 'Regular');
    UPDATE "Product" SET description = 'Sweet pineapple with a little fresh ginger' WHERE slug = 'pineapple-juice';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-pineapple-juice-r-1', 'Pineapple', 300),
      ('mg-r-pineapple-juice-r-2', 'Sugar Syrup', 10),
      ('mg-r-pineapple-juice-r-3', 'Ginger', 4),
      ('mg-r-pineapple-juice-r-4', 'Cup 350 ml + Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
    SELECT 'mg-v-pineapple-juice-l', v."productId", 'Large 450 ml', 590, 0, v.charity, 1.3, 1, true
    FROM "ProductVariant" v WHERE v.id = vid
    ON CONFLICT (id) DO NOTHING;
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-pineapple-juice-l';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-pineapple-juice-l', i.id, r.qty
    FROM (VALUES
      ('mg-r-pineapple-juice-l-1', 'Pineapple', 390),
      ('mg-r-pineapple-juice-l-2', 'Sugar Syrup', 13),
      ('mg-r-pineapple-juice-l-3', 'Ginger', 5),
      ('mg-r-pineapple-juice-l-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- mango-juice
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'mango-juice' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = 'Regular 350 ml' WHERE id = vid AND name IN ('Glass', 'Regular');
    UPDATE "Product" SET description = 'Thick and smooth like a lassi: ripe mango blended with a little milk' WHERE slug = 'mango-juice';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-mango-juice-r-1', 'Mango', 170),
      ('mg-r-mango-juice-r-2', 'Fresh Milk', 50),
      ('mg-r-mango-juice-r-3', 'Sugar Syrup', 10),
      ('mg-r-mango-juice-r-4', 'Cup 350 ml + Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
    SELECT 'mg-v-mango-juice-l', v."productId", 'Large 450 ml', 690, 0, v.charity, 1.3, 1, true
    FROM "ProductVariant" v WHERE v.id = vid
    ON CONFLICT (id) DO NOTHING;
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-mango-juice-l';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-mango-juice-l', i.id, r.qty
    FROM (VALUES
      ('mg-r-mango-juice-l-1', 'Mango', 221),
      ('mg-r-mango-juice-l-2', 'Fresh Milk', 70),
      ('mg-r-mango-juice-l-3', 'Sugar Syrup', 13),
      ('mg-r-mango-juice-l-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- papaya-juice
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'papaya-juice' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = 'Regular 350 ml' WHERE id = vid AND name IN ('Glass', 'Regular');
    UPDATE "Product" SET description = 'Ripe papaya with a squeeze of fresh lime' WHERE slug = 'papaya-juice';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-papaya-juice-r-1', 'Papaya', 250),
      ('mg-r-papaya-juice-r-2', 'Sugar Syrup', 10),
      ('mg-r-papaya-juice-r-3', 'Lime', 15),
      ('mg-r-papaya-juice-r-4', 'Cup 350 ml + Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
    SELECT 'mg-v-papaya-juice-l', v."productId", 'Large 450 ml', 550, 0, v.charity, 1.3, 1, true
    FROM "ProductVariant" v WHERE v.id = vid
    ON CONFLICT (id) DO NOTHING;
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-papaya-juice-l';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-papaya-juice-l', i.id, r.qty
    FROM (VALUES
      ('mg-r-papaya-juice-l-1', 'Papaya', 325),
      ('mg-r-papaya-juice-l-2', 'Sugar Syrup', 13),
      ('mg-r-papaya-juice-l-3', 'Lime', 15),
      ('mg-r-papaya-juice-l-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- avocado-juice
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'avocado-juice' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = 'Regular 350 ml' WHERE id = vid AND name IN ('Glass', 'Regular');
    UPDATE "Product" SET description = 'Creamy avocado blended with milk, with kithul treacle drizzled on top' WHERE slug = 'avocado-juice';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-avocado-juice-r-1', 'Avocado', 130),
      ('mg-r-avocado-juice-r-2', 'Fresh Milk', 110),
      ('mg-r-avocado-juice-r-3', 'Sugar Syrup', 10),
      ('mg-r-avocado-juice-r-4', 'Kithul Treacle', 10),
      ('mg-r-avocado-juice-r-5', 'Cup 350 ml + Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
    SELECT 'mg-v-avocado-juice-l', v."productId", 'Large 450 ml', 790, 0, v.charity, 1.3, 1, true
    FROM "ProductVariant" v WHERE v.id = vid
    ON CONFLICT (id) DO NOTHING;
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-avocado-juice-l';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-avocado-juice-l', i.id, r.qty
    FROM (VALUES
      ('mg-r-avocado-juice-l-1', 'Avocado', 169),
      ('mg-r-avocado-juice-l-2', 'Fresh Milk', 140),
      ('mg-r-avocado-juice-l-3', 'Sugar Syrup', 13),
      ('mg-r-avocado-juice-l-4', 'Kithul Treacle', 12),
      ('mg-r-avocado-juice-l-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- lime-juice
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'lime-juice' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = 'Regular 350 ml' WHERE id = vid AND name IN ('Glass', 'Regular');
    UPDATE "Product" SET description = 'Fresh lime with a little mint and a pinch of salt' WHERE slug = 'lime-juice';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-lime-juice-r-1', 'Lime', 50),
      ('mg-r-lime-juice-r-2', 'Sugar Syrup', 20),
      ('mg-r-lime-juice-r-3', 'Mint Leaves', 1),
      ('mg-r-lime-juice-r-4', 'Cup 350 ml + Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
    SELECT 'mg-v-lime-juice-l', v."productId", 'Large 450 ml', 420, 0, v.charity, 1.3, 1, true
    FROM "ProductVariant" v WHERE v.id = vid
    ON CONFLICT (id) DO NOTHING;
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-lime-juice-l';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-lime-juice-l', i.id, r.qty
    FROM (VALUES
      ('mg-r-lime-juice-l-1', 'Lime', 65),
      ('mg-r-lime-juice-l-2', 'Sugar Syrup', 25),
      ('mg-r-lime-juice-l-3', 'Mint Leaves', 1.5),
      ('mg-r-lime-juice-l-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- classic-mint-mojito
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'classic-mint-mojito' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = '450 ml' WHERE id = vid AND name = 'Glass';
    UPDATE "Product" SET description = 'Monin mojito mint, fresh lime, mint and soda over crushed ice', "sortOrder" = 1 WHERE slug = 'classic-mint-mojito';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-classic-mint-mojito-1', 'Mint Leaves', 6),
      ('mg-r-classic-mint-mojito-2', 'Lime', 35),
      ('mg-r-classic-mint-mojito-3', 'Soda Water', 180),
      ('mg-r-classic-mint-mojito-4', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-classic-mint-mojito-5', 'Monin Mojito Mint Syrup', 15),
      ('mg-r-classic-mint-mojito-6', 'Sugar Syrup', 10)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- passion-fruit-mojito
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'passion-fruit-mojito' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = '450 ml' WHERE id = vid AND name = 'Glass';
    UPDATE "Product" SET description = 'Monin passion fruit with fresh passion fruit pulp, lime, mint and soda', "sortOrder" = 2 WHERE slug = 'passion-fruit-mojito';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-passion-fruit-mojito-1', 'Mint Leaves', 6),
      ('mg-r-passion-fruit-mojito-2', 'Lime', 35),
      ('mg-r-passion-fruit-mojito-3', 'Soda Water', 180),
      ('mg-r-passion-fruit-mojito-4', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-passion-fruit-mojito-5', 'Monin Passion Fruit Syrup', 15),
      ('mg-r-passion-fruit-mojito-6', 'Sugar Syrup', 5),
      ('mg-r-passion-fruit-mojito-7', 'Passion Fruit', 30)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- strawberry-mojito
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'strawberry-mojito' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = '450 ml' WHERE id = vid AND name = 'Glass';
    UPDATE "Product" SET description = 'Monin strawberry with a sliced strawberry, lime, mint and soda', "sortOrder" = 3 WHERE slug = 'strawberry-mojito';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-strawberry-mojito-1', 'Mint Leaves', 6),
      ('mg-r-strawberry-mojito-2', 'Lime', 35),
      ('mg-r-strawberry-mojito-3', 'Soda Water', 180),
      ('mg-r-strawberry-mojito-4', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-strawberry-mojito-5', 'Monin Strawberry Syrup', 15),
      ('mg-r-strawberry-mojito-6', 'Sugar Syrup', 5),
      ('mg-r-strawberry-mojito-7', 'Strawberry', 15)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- watermelon-mojito
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'watermelon-mojito' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = '450 ml' WHERE id = vid AND name = 'Glass';
    UPDATE "Product" SET description = 'Monin watermelon with muddled fresh watermelon, lime, mint and soda', "sortOrder" = 4 WHERE slug = 'watermelon-mojito';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-watermelon-mojito-1', 'Mint Leaves', 6),
      ('mg-r-watermelon-mojito-2', 'Lime', 35),
      ('mg-r-watermelon-mojito-3', 'Soda Water', 180),
      ('mg-r-watermelon-mojito-4', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-watermelon-mojito-5', 'Monin Watermelon Syrup', 15),
      ('mg-r-watermelon-mojito-6', 'Watermelon', 80)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- blue-lagoon-mojito
  SELECT pv.id INTO vid FROM "ProductVariant" pv JOIN "Product" p ON p.id = pv."productId"
  WHERE p.slug = 'blue-lagoon-mojito' AND pv.active ORDER BY pv."sortOrder", pv.id LIMIT 1;
  IF vid IS NOT NULL THEN
    UPDATE "ProductVariant" SET name = '450 ml' WHERE id = vid AND name = 'Glass';
    UPDATE "Product" SET description = 'Monin blue curaçao (alcohol-free), lime, mint and soda', "sortOrder" = 5 WHERE slug = 'blue-lagoon-mojito';
    DELETE FROM "RecipeLine" WHERE "variantId" = vid;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, vid, i.id, r.qty
    FROM (VALUES
      ('mg-r-blue-lagoon-mojito-1', 'Mint Leaves', 6),
      ('mg-r-blue-lagoon-mojito-2', 'Lime', 35),
      ('mg-r-blue-lagoon-mojito-3', 'Soda Water', 180),
      ('mg-r-blue-lagoon-mojito-4', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-blue-lagoon-mojito-5', 'Monin Blue Curacao Syrup (non-alc)', 15),
      ('mg-r-blue-lagoon-mojito-6', 'Sugar Syrup', 10)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- lychee-rose-mojito (new)
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-lychee-rose-mojito', 'Lychee Rose Mojito', 'lychee-rose-mojito', 'Monin lychee and rose with whole lychees, lime, mint and soda', c.id, 'ITEM', 'mojito:#F7B7CF', true, ARRAY['veg', 'new']::text[], false, true, 6, now()
  FROM "Category" c WHERE c.slug = 'mojitos' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'lychee-rose-mojito')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-lychee-rose-mojito', 'mg-p-lychee-rose-mojito', '450 ml', 690, 0, 25, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-lychee-rose-mojito')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-lychee-rose-mojito') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-lychee-rose-mojito';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-lychee-rose-mojito', i.id, r.qty
    FROM (VALUES
      ('mg-r-lychee-rose-mojito-1', 'Mint Leaves', 6),
      ('mg-r-lychee-rose-mojito-2', 'Lime', 35),
      ('mg-r-lychee-rose-mojito-3', 'Soda Water', 180),
      ('mg-r-lychee-rose-mojito-4', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-lychee-rose-mojito-5', 'Monin Lychee Syrup', 10),
      ('mg-r-lychee-rose-mojito-6', 'Monin Rose Syrup', 5),
      ('mg-r-lychee-rose-mojito-7', 'Sugar Syrup', 5),
      ('mg-r-lychee-rose-mojito-8', 'Lychee (tinned)', 2)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- green-apple-mojito (new)
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-green-apple-mojito', 'Green Apple Mojito', 'green-apple-mojito', 'Monin green apple with thin apple slices, lime, mint and soda', c.id, 'ITEM', 'mojito:#9BD770', true, ARRAY['veg', 'new']::text[], false, true, 7, now()
  FROM "Category" c WHERE c.slug = 'mojitos' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'green-apple-mojito')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-green-apple-mojito', 'mg-p-green-apple-mojito', '450 ml', 650, 0, 25, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-green-apple-mojito')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-green-apple-mojito') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-green-apple-mojito';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-green-apple-mojito', i.id, r.qty
    FROM (VALUES
      ('mg-r-green-apple-mojito-1', 'Mint Leaves', 6),
      ('mg-r-green-apple-mojito-2', 'Lime', 35),
      ('mg-r-green-apple-mojito-3', 'Soda Water', 180),
      ('mg-r-green-apple-mojito-4', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-green-apple-mojito-5', 'Monin Green Apple Syrup', 15),
      ('mg-r-green-apple-mojito-6', 'Sugar Syrup', 5),
      ('mg-r-green-apple-mojito-7', 'Green Apple', 15)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- banana-kithul-shake
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-banana-kithul-shake', 'Banana Kithul Shake', 'banana-kithul-shake', 'Ripe ambul banana, milk, vanilla ice cream and kithul treacle, with a dust of cinnamon', c.id, 'ITEM', 'shake:#F4D35E', true, ARRAY['veg', 'new']::text[], false, true, 1, NULL, now()
  FROM "Category" c WHERE c.slug = 'milkshakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'banana-kithul-shake')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-banana-kithul-shake', 'mg-p-banana-kithul-shake', '450 ml', 750, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-banana-kithul-shake')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-banana-kithul-shake') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-banana-kithul-shake') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-banana-kithul-shake';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-banana-kithul-shake', i.id, r.qty
    FROM (VALUES
      ('mg-r-banana-kithul-shake-1', 'Banana', 1),
      ('mg-r-banana-kithul-shake-2', 'Fresh Milk', 230),
      ('mg-r-banana-kithul-shake-3', 'Vanilla Ice Cream', 75),
      ('mg-r-banana-kithul-shake-4', 'Kithul Treacle', 10),
      ('mg-r-banana-kithul-shake-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- classic-vanilla-shake
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-classic-vanilla-shake', 'Classic Vanilla Shake', 'classic-vanilla-shake', 'Vanilla ice cream, milk and Monin vanilla, topped with a whipped cream swirl', c.id, 'ITEM', 'shake:#F7E7C6', true, ARRAY['veg']::text[], false, true, 2, NULL, now()
  FROM "Category" c WHERE c.slug = 'milkshakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'classic-vanilla-shake')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-classic-vanilla-shake', 'mg-p-classic-vanilla-shake', '450 ml', 850, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-classic-vanilla-shake')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-classic-vanilla-shake') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-classic-vanilla-shake') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-classic-vanilla-shake';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-classic-vanilla-shake', i.id, r.qty
    FROM (VALUES
      ('mg-r-classic-vanilla-shake-1', 'Vanilla Ice Cream', 150),
      ('mg-r-classic-vanilla-shake-2', 'Fresh Milk', 200),
      ('mg-r-classic-vanilla-shake-3', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-classic-vanilla-shake-4', 'Monin Vanilla Syrup', 5),
      ('mg-r-classic-vanilla-shake-5', 'Whipped Cream', 20)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- mango-shake
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-mango-shake', 'Mango Shake', 'mango-shake', 'Ripe mango blended with vanilla ice cream and milk', c.id, 'ITEM', 'shake:#FFB347', true, ARRAY['veg']::text[], false, true, 3, NULL, now()
  FROM "Category" c WHERE c.slug = 'milkshakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'mango-shake')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-mango-shake', 'mg-p-mango-shake', '450 ml', 890, 0, 35, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-mango-shake')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-mango-shake') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-mango-shake') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-mango-shake';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-mango-shake', i.id, r.qty
    FROM (VALUES
      ('mg-r-mango-shake-1', 'Vanilla Ice Cream', 150),
      ('mg-r-mango-shake-2', 'Fresh Milk', 200),
      ('mg-r-mango-shake-3', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-mango-shake-4', 'Mango', 100)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- chocolate-fudge-shake
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-chocolate-fudge-shake', 'Chocolate Fudge Shake', 'chocolate-fudge-shake', 'Vanilla ice cream, milk and chocolate sauce, with sauce drizzled inside the cup', c.id, 'ITEM', 'shake:#6B3A1F', true, ARRAY['veg']::text[], false, true, 4, NULL, now()
  FROM "Category" c WHERE c.slug = 'milkshakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'chocolate-fudge-shake')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-chocolate-fudge-shake', 'mg-p-chocolate-fudge-shake', '450 ml', 890, 0, 35, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-chocolate-fudge-shake')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-chocolate-fudge-shake') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-chocolate-fudge-shake') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-chocolate-fudge-shake';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-chocolate-fudge-shake', i.id, r.qty
    FROM (VALUES
      ('mg-r-chocolate-fudge-shake-1', 'Vanilla Ice Cream', 150),
      ('mg-r-chocolate-fudge-shake-2', 'Fresh Milk', 200),
      ('mg-r-chocolate-fudge-shake-3', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-chocolate-fudge-shake-4', 'Chocolate Sauce', 20),
      ('mg-r-chocolate-fudge-shake-5', 'Cocoa Powder', 2)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- cookies-cream-shake
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-cookies-cream-shake', 'Cookies & Cream Shake', 'cookies-cream-shake', 'Vanilla ice cream, milk and Oreo cookies, with a cookie crumb crown', c.id, 'ITEM', 'shake:#D9D2C5', true, ARRAY['veg']::text[], false, true, 5, NULL, now()
  FROM "Category" c WHERE c.slug = 'milkshakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'cookies-cream-shake')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-cookies-cream-shake', 'mg-p-cookies-cream-shake', '450 ml', 990, 0, 40, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-cookies-cream-shake')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-cookies-cream-shake') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-cookies-cream-shake') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-cookies-cream-shake';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-cookies-cream-shake', i.id, r.qty
    FROM (VALUES
      ('mg-r-cookies-cream-shake-1', 'Vanilla Ice Cream', 150),
      ('mg-r-cookies-cream-shake-2', 'Fresh Milk', 200),
      ('mg-r-cookies-cream-shake-3', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-cookies-cream-shake-4', 'Oreo Cookies', 3)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- ceylon-kopi
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-ceylon-kopi', 'Ceylon Kopi', 'ceylon-kopi', 'Vietnamese-style iced coffee: cold brew, condensed milk and milk over coffee ice', c.id, 'ITEM', 'coffee:#5A3A22', true, ARRAY['veg', 'new']::text[], false, true, 1, NULL, now()
  FROM "Category" c WHERE c.slug = 'iced-coffee' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'ceylon-kopi')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-ceylon-kopi', 'mg-p-ceylon-kopi', '450 ml', 690, 0, 25, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-ceylon-kopi')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-ceylon-kopi') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-ceylon-kopi') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-ceylon-kopi';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-ceylon-kopi', i.id, r.qty
    FROM (VALUES
      ('mg-r-ceylon-kopi-1', 'Cold Brew Coffee', 100),
      ('mg-r-ceylon-kopi-2', 'Condensed Milk', 30),
      ('mg-r-ceylon-kopi-3', 'Fresh Milk', 150),
      ('mg-r-ceylon-kopi-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- iced-latte
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-iced-latte', 'Iced Latte', 'iced-latte', 'Cold brew poured over cold milk and coffee ice', c.id, 'ITEM', 'coffee:#6F4426', true, ARRAY['veg']::text[], false, true, 2, NULL, now()
  FROM "Category" c WHERE c.slug = 'iced-coffee' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'iced-latte')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-iced-latte', 'mg-p-iced-latte', '450 ml', 750, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-iced-latte')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-iced-latte') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-latte') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-latte';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-iced-latte', i.id, r.qty
    FROM (VALUES
      ('mg-r-iced-latte-1', 'Cold Brew Coffee', 130),
      ('mg-r-iced-latte-2', 'Fresh Milk', 230),
      ('mg-r-iced-latte-3', 'Sugar Syrup', 15),
      ('mg-r-iced-latte-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- coffee-frappe
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-coffee-frappe', 'Coffee Frappe', 'coffee-frappe', 'Cold brew blended with vanilla ice cream, milk and ice', c.id, 'ITEM', 'shake:#A57548', true, ARRAY['veg']::text[], false, true, 3, NULL, now()
  FROM "Category" c WHERE c.slug = 'iced-coffee' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'coffee-frappe')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-coffee-frappe', 'mg-p-coffee-frappe', '450 ml', 790, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-coffee-frappe')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-coffee-frappe') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-coffee-frappe') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-coffee-frappe';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-coffee-frappe', i.id, r.qty
    FROM (VALUES
      ('mg-r-coffee-frappe-1', 'Cold Brew Coffee', 90),
      ('mg-r-coffee-frappe-2', 'Vanilla Ice Cream', 150),
      ('mg-r-coffee-frappe-3', 'Fresh Milk', 130),
      ('mg-r-coffee-frappe-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- iced-caramel-latte
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-iced-caramel-latte', 'Iced Caramel Latte', 'iced-caramel-latte', 'Cold brew, milk and Monin caramel over coffee ice', c.id, 'ITEM', 'coffee:#B07A3C', true, ARRAY['veg']::text[], false, true, 4, NULL, now()
  FROM "Category" c WHERE c.slug = 'iced-coffee' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'iced-caramel-latte')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-iced-caramel-latte', 'mg-p-iced-caramel-latte', '450 ml', 850, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-iced-caramel-latte')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-iced-caramel-latte') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-caramel-latte') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-caramel-latte';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-iced-caramel-latte', i.id, r.qty
    FROM (VALUES
      ('mg-r-iced-caramel-latte-1', 'Cold Brew Coffee', 130),
      ('mg-r-iced-caramel-latte-2', 'Fresh Milk', 200),
      ('mg-r-iced-caramel-latte-3', 'Monin Caramel Syrup', 10),
      ('mg-r-iced-caramel-latte-4', 'Sugar Syrup', 5),
      ('mg-r-iced-caramel-latte-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- iced-hazelnut-latte
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-iced-hazelnut-latte', 'Iced Hazelnut Latte', 'iced-hazelnut-latte', 'Cold brew, milk and Monin hazelnut over coffee ice', c.id, 'ITEM', 'coffee:#8A5A35', true, ARRAY['veg']::text[], false, true, 5, NULL, now()
  FROM "Category" c WHERE c.slug = 'iced-coffee' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'iced-hazelnut-latte')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-iced-hazelnut-latte', 'mg-p-iced-hazelnut-latte', '450 ml', 850, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-iced-hazelnut-latte')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-iced-hazelnut-latte') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-hazelnut-latte') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-hazelnut-latte';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-iced-hazelnut-latte', i.id, r.qty
    FROM (VALUES
      ('mg-r-iced-hazelnut-latte-1', 'Cold Brew Coffee', 130),
      ('mg-r-iced-hazelnut-latte-2', 'Fresh Milk', 200),
      ('mg-r-iced-hazelnut-latte-3', 'Monin Hazelnut Syrup', 10),
      ('mg-r-iced-hazelnut-latte-4', 'Sugar Syrup', 5),
      ('mg-r-iced-hazelnut-latte-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- iced-vanilla-latte
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-iced-vanilla-latte', 'Iced Vanilla Latte', 'iced-vanilla-latte', 'Cold brew, milk and Monin vanilla over coffee ice', c.id, 'ITEM', 'coffee:#9C6B43', true, ARRAY['veg']::text[], false, true, 6, NULL, now()
  FROM "Category" c WHERE c.slug = 'iced-coffee' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'iced-vanilla-latte')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-iced-vanilla-latte', 'mg-p-iced-vanilla-latte', '450 ml', 850, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-iced-vanilla-latte')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-iced-vanilla-latte') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-vanilla-latte') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-vanilla-latte';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-iced-vanilla-latte', i.id, r.qty
    FROM (VALUES
      ('mg-r-iced-vanilla-latte-1', 'Cold Brew Coffee', 130),
      ('mg-r-iced-vanilla-latte-2', 'Fresh Milk', 200),
      ('mg-r-iced-vanilla-latte-3', 'Monin Vanilla Syrup', 10),
      ('mg-r-iced-vanilla-latte-4', 'Sugar Syrup', 5),
      ('mg-r-iced-vanilla-latte-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- iced-mocha
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-iced-mocha', 'Iced Mocha', 'iced-mocha', 'Cold brew, milk and chocolate sauce over coffee ice', c.id, 'ITEM', 'coffee:#4A2C1A', true, ARRAY['veg']::text[], false, true, 7, NULL, now()
  FROM "Category" c WHERE c.slug = 'iced-coffee' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'iced-mocha')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-iced-mocha', 'mg-p-iced-mocha', '450 ml', 850, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-iced-mocha')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-iced-mocha') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-mocha') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-mocha';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-iced-mocha', i.id, r.qty
    FROM (VALUES
      ('mg-r-iced-mocha-1', 'Cold Brew Coffee', 130),
      ('mg-r-iced-mocha-2', 'Fresh Milk', 200),
      ('mg-r-iced-mocha-3', 'Chocolate Sauce', 20),
      ('mg-r-iced-mocha-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- classic-falooda
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-classic-falooda', 'Classic Falooda', 'classic-falooda', 'Rose syrup, basil seeds, falooda noodles, jelly, chilled sweet milk and vanilla ice cream. Contains milk.', c.id, 'ITEM', 'falooda:#F9C5D5', true, ARRAY['veg', 'new']::text[], false, true, 1, NULL, now()
  FROM "Category" c WHERE c.slug = 'falooda' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'classic-falooda')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-classic-falooda', 'mg-p-classic-falooda', '450 ml', 750, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-classic-falooda')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-classic-falooda') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-classic-falooda') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-classic-falooda';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-classic-falooda', i.id, r.qty
    FROM (VALUES
      ('mg-r-classic-falooda-1', 'Rose Syrup (falooda)', 20),
      ('mg-r-classic-falooda-2', 'Basil Seeds (sabja)', 3),
      ('mg-r-classic-falooda-3', 'Falooda Sev', 20),
      ('mg-r-classic-falooda-4', 'Jelly Cubes', 25),
      ('mg-r-classic-falooda-5', 'Fresh Milk', 170),
      ('mg-r-classic-falooda-6', 'Sugar Syrup', 10),
      ('mg-r-classic-falooda-7', 'Vanilla Ice Cream', 75),
      ('mg-r-classic-falooda-8', 'Glace Cherries', 1),
      ('mg-r-classic-falooda-9', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-classic-falooda-10', 'Falooda Spoon', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- royal-dry-fruit-falooda
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-royal-dry-fruit-falooda', 'Royal Dry Fruit Falooda', 'royal-dry-fruit-falooda', 'Cardamom milk, toasted cashews, almonds and pistachios, raisins and tutti frutti, with rose syrup, basil seeds, noodles, jelly and vanilla ice cream. Contains milk and nuts.', c.id, 'ITEM', 'falooda:#F3D9B1', true, ARRAY['veg', 'new']::text[], false, true, 2, NULL, now()
  FROM "Category" c WHERE c.slug = 'falooda' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'royal-dry-fruit-falooda')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-royal-dry-fruit-falooda', 'mg-p-royal-dry-fruit-falooda', '450 ml', 1090, 0, 40, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-royal-dry-fruit-falooda')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-royal-dry-fruit-falooda') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-royal-dry-fruit-falooda') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-royal-dry-fruit-falooda';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-royal-dry-fruit-falooda', i.id, r.qty
    FROM (VALUES
      ('mg-r-royal-dry-fruit-falooda-1', 'Rose Syrup (falooda)', 20),
      ('mg-r-royal-dry-fruit-falooda-2', 'Basil Seeds (sabja)', 3),
      ('mg-r-royal-dry-fruit-falooda-3', 'Falooda Sev', 20),
      ('mg-r-royal-dry-fruit-falooda-4', 'Jelly Cubes', 25),
      ('mg-r-royal-dry-fruit-falooda-5', 'Fresh Milk', 255),
      ('mg-r-royal-dry-fruit-falooda-6', 'Sugar Syrup', 5),
      ('mg-r-royal-dry-fruit-falooda-7', 'Vanilla Ice Cream', 75),
      ('mg-r-royal-dry-fruit-falooda-8', 'Cashew Nuts', 6),
      ('mg-r-royal-dry-fruit-falooda-9', 'Almond Slivers', 4),
      ('mg-r-royal-dry-fruit-falooda-10', 'Pistachios', 3),
      ('mg-r-royal-dry-fruit-falooda-11', 'Raisins', 5),
      ('mg-r-royal-dry-fruit-falooda-12', 'Tutti Frutti', 5),
      ('mg-r-royal-dry-fruit-falooda-13', 'Cup 450 ml + Dome Lid + Straw', 1),
      ('mg-r-royal-dry-fruit-falooda-14', 'Falooda Spoon', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- lean-choco-protein
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-lean-choco-protein', 'Lean Choco Protein', 'lean-choco-protein', '1 scoop chocolate whey, low-fat milk and cocoa. About 35 g protein.', c.id, 'ITEM', 'protein:#4A2C1A', true, ARRAY['veg', 'new']::text[], false, true, 1, NULL, now()
  FROM "Category" c WHERE c.slug = 'protein-shakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'lean-choco-protein')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-lean-choco-protein', 'mg-p-lean-choco-protein', '450 ml', 1090, 0, 40, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-lean-choco-protein')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-lean-choco-protein') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-lean-choco-protein') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-lean-choco-protein';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-lean-choco-protein', i.id, r.qty
    FROM (VALUES
      ('mg-r-lean-choco-protein-1', 'Whey Protein (chocolate)', 30),
      ('mg-r-lean-choco-protein-2', 'Low-fat Milk', 300),
      ('mg-r-lean-choco-protein-3', 'Cocoa Powder', 5),
      ('mg-r-lean-choco-protein-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- banana-power-shake
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-banana-power-shake', 'Banana Power Shake', 'banana-power-shake', 'For gains: 1 scoop vanilla whey, banana, peanut butter, oats and milk. About 41 g protein.', c.id, 'ITEM', 'protein:#C99A2E', true, ARRAY['veg', 'new']::text[], false, true, 2, NULL, now()
  FROM "Category" c WHERE c.slug = 'protein-shakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'banana-power-shake')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-banana-power-shake', 'mg-p-banana-power-shake', '450 ml', 1190, 0, 45, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-banana-power-shake')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-banana-power-shake') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-banana-power-shake') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-banana-power-shake';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-banana-power-shake', i.id, r.qty
    FROM (VALUES
      ('mg-r-banana-power-shake-1', 'Whey Protein (vanilla)', 30),
      ('mg-r-banana-power-shake-2', 'Banana', 1),
      ('mg-r-banana-power-shake-3', 'Peanut Butter', 15),
      ('mg-r-banana-power-shake-4', 'Rolled Oats', 25),
      ('mg-r-banana-power-shake-5', 'Fresh Milk', 250),
      ('mg-r-banana-power-shake-6', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- protein-iced-coffee
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-protein-iced-coffee', 'Protein Iced Coffee', 'protein-iced-coffee', 'Cold brew, 1 scoop vanilla whey and low-fat milk over coffee ice. About 32 g protein.', c.id, 'ITEM', 'protein:#6F4426', true, ARRAY['veg', 'new']::text[], false, true, 3, NULL, now()
  FROM "Category" c WHERE c.slug = 'protein-shakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'protein-iced-coffee')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-protein-iced-coffee', 'mg-p-protein-iced-coffee', '450 ml', 1190, 0, 45, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-protein-iced-coffee')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-protein-iced-coffee') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-protein-iced-coffee') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-protein-iced-coffee';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-protein-iced-coffee', i.id, r.qty
    FROM (VALUES
      ('mg-r-protein-iced-coffee-1', 'Cold Brew Coffee', 110),
      ('mg-r-protein-iced-coffee-2', 'Whey Protein (vanilla)', 30),
      ('mg-r-protein-iced-coffee-3', 'Low-fat Milk', 230),
      ('mg-r-protein-iced-coffee-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- mango-protein-smoothie
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-mango-protein-smoothie', 'Mango Protein Smoothie', 'mango-protein-smoothie', '1 scoop vanilla whey, ripe mango, plain curd and milk. About 34 g protein.', c.id, 'ITEM', 'protein:#E8922E', true, ARRAY['veg', 'new']::text[], false, true, 4, NULL, now()
  FROM "Category" c WHERE c.slug = 'protein-shakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'mango-protein-smoothie')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-mango-protein-smoothie', 'mg-p-mango-protein-smoothie', '450 ml', 1290, 0, 50, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-mango-protein-smoothie')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-mango-protein-smoothie') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-mango-protein-smoothie') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-mango-protein-smoothie';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-mango-protein-smoothie', i.id, r.qty
    FROM (VALUES
      ('mg-r-mango-protein-smoothie-1', 'Whey Protein (vanilla)', 30),
      ('mg-r-mango-protein-smoothie-2', 'Mango', 140),
      ('mg-r-mango-protein-smoothie-3', 'Plain Curd', 120),
      ('mg-r-mango-protein-smoothie-4', 'Fresh Milk', 120),
      ('mg-r-mango-protein-smoothie-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- peanut-banana-gainer
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-peanut-banana-gainer', 'Peanut Banana Gainer', 'peanut-banana-gainer', 'No whey: milk, milk powder, peanut butter, oats and banana. About 26 g protein.', c.id, 'ITEM', 'shake:#D9B77E', true, ARRAY['veg', 'new']::text[], false, true, 5, NULL, now()
  FROM "Category" c WHERE c.slug = 'protein-shakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'peanut-banana-gainer')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-peanut-banana-gainer', 'mg-p-peanut-banana-gainer', '450 ml', 950, 0, 35, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-peanut-banana-gainer')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-peanut-banana-gainer') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-peanut-banana-gainer') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-peanut-banana-gainer';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-peanut-banana-gainer', i.id, r.qty
    FROM (VALUES
      ('mg-r-peanut-banana-gainer-1', 'Fresh Milk', 250),
      ('mg-r-peanut-banana-gainer-2', 'Full-cream Milk Powder', 30),
      ('mg-r-peanut-banana-gainer-3', 'Peanut Butter', 20),
      ('mg-r-peanut-banana-gainer-4', 'Rolled Oats', 25),
      ('mg-r-peanut-banana-gainer-5', 'Banana', 1),
      ('mg-r-peanut-banana-gainer-6', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- lean-chocolate-milk
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-lean-chocolate-milk', 'Lean Chocolate Milk', 'lean-chocolate-milk', 'No whey: low-fat milk, skim milk powder and cocoa. About 24 g protein.', c.id, 'ITEM', 'shake:#7B4A2A', true, ARRAY['veg', 'new']::text[], false, true, 6, NULL, now()
  FROM "Category" c WHERE c.slug = 'protein-shakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'lean-chocolate-milk')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-lean-chocolate-milk', 'mg-p-lean-chocolate-milk', '450 ml', 850, 0, 30, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-lean-chocolate-milk')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-lean-chocolate-milk') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-lean-chocolate-milk') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-lean-chocolate-milk';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-lean-chocolate-milk', i.id, r.qty
    FROM (VALUES
      ('mg-r-lean-chocolate-milk-1', 'Low-fat Milk', 300),
      ('mg-r-lean-chocolate-milk-2', 'Skim Milk Powder', 35),
      ('mg-r-lean-chocolate-milk-3', 'Cocoa Powder', 5),
      ('mg-r-lean-chocolate-milk-4', 'Sugar Syrup', 5),
      ('mg-r-lean-chocolate-milk-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- peanut-coffee-protein
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-peanut-coffee-protein', 'Peanut Coffee Protein', 'peanut-coffee-protein', 'No whey: cold brew, low-fat milk, skim milk powder and peanut butter. About 24 g protein.', c.id, 'ITEM', 'coffee:#7A5230', true, ARRAY['veg', 'new']::text[], false, true, 7, NULL, now()
  FROM "Category" c WHERE c.slug = 'protein-shakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'peanut-coffee-protein')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-peanut-coffee-protein', 'mg-p-peanut-coffee-protein', '450 ml', 950, 0, 35, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-peanut-coffee-protein')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-peanut-coffee-protein') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-peanut-coffee-protein') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-peanut-coffee-protein';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-peanut-coffee-protein', i.id, r.qty
    FROM (VALUES
      ('mg-r-peanut-coffee-protein-1', 'Cold Brew Coffee', 100),
      ('mg-r-peanut-coffee-protein-2', 'Low-fat Milk', 220),
      ('mg-r-peanut-coffee-protein-3', 'Skim Milk Powder', 35),
      ('mg-r-peanut-coffee-protein-4', 'Peanut Butter', 15),
      ('mg-r-peanut-coffee-protein-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- tandoori-chicken-protein-bowl
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-tandoori-chicken-protein-bowl', 'Tandoori Chicken Protein Bowl', 'tandoori-chicken-protein-bowl', '120 g tandoori chicken, pan-tossed peppers and onion, fresh salad and mint-yogurt dressing. About 38 g protein.', c.id, 'ITEM', 'bowl:#C8662B', false, ARRAY['new']::text[], false, true, 1, NULL, now()
  FROM "Category" c WHERE c.slug = 'gym-food' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'tandoori-chicken-protein-bowl')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-tandoori-chicken-protein-bowl', 'mg-p-tandoori-chicken-protein-bowl', 'Bowl', 1290, 20, 10, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-tandoori-chicken-protein-bowl')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-tandoori-chicken-protein-bowl') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-tandoori-chicken-protein-bowl') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-tandoori-chicken-protein-bowl';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-tandoori-chicken-protein-bowl', i.id, r.qty
    FROM (VALUES
      ('mg-r-tandoori-chicken-protein-bowl-1', 'Tandoori Chicken', 120),
      ('mg-r-tandoori-chicken-protein-bowl-2', 'Green Bell Pepper', 25),
      ('mg-r-tandoori-chicken-protein-bowl-3', 'Red Bell Pepper', 25),
      ('mg-r-tandoori-chicken-protein-bowl-4', 'Capsicum', 15),
      ('mg-r-tandoori-chicken-protein-bowl-5', 'Onion', 15),
      ('mg-r-tandoori-chicken-protein-bowl-6', 'Salad Mix (lettuce, cucumber, tomato)', 80),
      ('mg-r-tandoori-chicken-protein-bowl-7', 'Plain Curd', 45),
      ('mg-r-tandoori-chicken-protein-bowl-8', 'Mint Leaves', 3),
      ('mg-r-tandoori-chicken-protein-bowl-9', 'Lime', 10),
      ('mg-r-tandoori-chicken-protein-bowl-10', 'Meal Bowl + Lid + Fork', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- gym-breakfast-box
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-gym-breakfast-box', 'Gym Breakfast Box', 'gym-breakfast-box', '3 boiled eggs, 100 g tandoori chicken, fresh salad and mint-yogurt dressing. About 48 g protein.', c.id, 'ITEM', 'box:#C8662B', false, ARRAY['new']::text[], false, true, 2, NULL, now()
  FROM "Category" c WHERE c.slug = 'gym-food' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'gym-breakfast-box')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-gym-breakfast-box', 'mg-p-gym-breakfast-box', 'Box', 1190, 20, 10, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-gym-breakfast-box')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-gym-breakfast-box') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-gym-breakfast-box') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-gym-breakfast-box';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-gym-breakfast-box', i.id, r.qty
    FROM (VALUES
      ('mg-r-gym-breakfast-box-1', 'Eggs', 3),
      ('mg-r-gym-breakfast-box-2', 'Tandoori Chicken', 100),
      ('mg-r-gym-breakfast-box-3', 'Salad Mix (lettuce, cucumber, tomato)', 80),
      ('mg-r-gym-breakfast-box-4', 'Plain Curd', 36),
      ('mg-r-gym-breakfast-box-5', 'Mint Leaves', 4),
      ('mg-r-gym-breakfast-box-6', 'Lime', 10),
      ('mg-r-gym-breakfast-box-7', 'Meal Box + Fork', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- chicken-egg-protein-sandwich
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-chicken-egg-protein-sandwich', 'Chicken & Egg Protein Sandwich', 'chicken-egg-protein-sandwich', '2-egg omelette, tandoori chicken, onion and peppers with mint-yogurt instead of mayonnaise. About 34 g protein.', c.id, 'ITEM', 'sandwich', false, ARRAY['new']::text[], false, true, 3, 'SANDWICH', now()
  FROM "Category" c WHERE c.slug = 'gym-food' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'chicken-egg-protein-sandwich')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-chicken-egg-protein-sandwich', 'mg-p-chicken-egg-protein-sandwich', 'Regular', 790, 20, 10, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-chicken-egg-protein-sandwich')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-chicken-egg-protein-sandwich') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-chicken-egg-protein-sandwich') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-chicken-egg-protein-sandwich';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-chicken-egg-protein-sandwich', i.id, r.qty
    FROM (VALUES
      ('mg-r-chicken-egg-protein-sandwich-1', 'Sandwich Bread Slice', 2),
      ('mg-r-chicken-egg-protein-sandwich-2', 'Eggs', 2),
      ('mg-r-chicken-egg-protein-sandwich-3', 'Tandoori Chicken', 60),
      ('mg-r-chicken-egg-protein-sandwich-4', 'Onion', 8),
      ('mg-r-chicken-egg-protein-sandwich-5', 'Green Bell Pepper', 8),
      ('mg-r-chicken-egg-protein-sandwich-6', 'Plain Curd', 25),
      ('mg-r-chicken-egg-protein-sandwich-7', 'Mint Leaves', 2),
      ('mg-r-chicken-egg-protein-sandwich-8', 'Sandwich Wrap Paper', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- double-chicken-lean-sub
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-double-chicken-lean-sub', 'Double Chicken Lean Sub', 'double-chicken-lean-sub', '8 inch sub with double tandoori chicken, onion and peppers, mint-yogurt instead of mayonnaise, no cheese. About 44 g protein.', c.id, 'ITEM', 'sub', false, ARRAY['new']::text[], false, true, 4, 'SUB', now()
  FROM "Category" c WHERE c.slug = 'gym-food' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'double-chicken-lean-sub')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-double-chicken-lean-sub', 'mg-p-double-chicken-lean-sub', '8 inch', 820, 20, 10, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-double-chicken-lean-sub')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-double-chicken-lean-sub') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-double-chicken-lean-sub') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-double-chicken-lean-sub';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-double-chicken-lean-sub', i.id, r.qty
    FROM (VALUES
      ('mg-r-double-chicken-lean-sub-1', 'Sub Roll 8 inch', 1),
      ('mg-r-double-chicken-lean-sub-2', 'Tandoori Chicken', 140),
      ('mg-r-double-chicken-lean-sub-3', 'Onion', 10),
      ('mg-r-double-chicken-lean-sub-4', 'Green Bell Pepper', 10),
      ('mg-r-double-chicken-lean-sub-5', 'Plain Curd', 30),
      ('mg-r-double-chicken-lean-sub-6', 'Mint Leaves', 2),
      ('mg-r-double-chicken-lean-sub-7', 'Sandwich Wrap Paper', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  SELECT id, "doughGrams" INTO s12, dough12 FROM "PizzaSize" WHERE name = '12 inch' OR short = '12"' ORDER BY (name = '12 inch') DESC LIMIT 1;
  SELECT "doughId", "doughFactor" INTO dough_ing, dough_factor FROM "Crust" WHERE active AND "doughId" IS NOT NULL ORDER BY "sortOrder" LIMIT 1;

  -- margherita-slice
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-margherita-slice', p.name || ' Slice', 'margherita-slice', 'A slice of our 12 inch ' || p.name || ', ready to grab and go', c.id, 'ITEM', 'slice:#3F9D45', p."isVeg",
         ARRAY(SELECT t FROM unnest(p.tags) t WHERE t IN ('veg', 'spicy')) || ARRAY['new']::text[], false, true, 1, now()
  FROM "Product" p JOIN "Category" c ON c.slug = 'pizza-slices'
  WHERE p.slug = (SELECT slug FROM "Product" WHERE slug IN ('margherita') ORDER BY array_position(ARRAY['margherita']::text[], slug) LIMIT 1) AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'margherita-slice')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-margherita-slice', 'mg-p-margherita-slice', '1 slice', 390, 25, 12.5, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-margherita-slice')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-margherita-slice') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-margherita-slice') AND s12 IS NOT NULL THEN
    IF dough_ing IS NOT NULL THEN
      INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity) VALUES ('mg-r-margherita-slice-dough', 'mg-v-margherita-slice', dough_ing, round((dough12 * COALESCE(dough_factor, 1) / 8)::numeric, 1)) ON CONFLICT (id) DO NOTHING;
    END IF;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-margherita-slice-t-' || tp.id, 'mg-v-margherita-slice', tp."ingredientId", round((ts.grams * pt.portions / 8)::numeric, 1)
    FROM "ProductTopping" pt
    JOIN "Topping" tp ON tp.id = pt."toppingId" AND tp."ingredientId" IS NOT NULL
    JOIN "ToppingSize" ts ON ts."toppingId" = tp.id AND ts."sizeId" = s12
    WHERE pt."productId" = (SELECT id FROM "Product" WHERE slug = (SELECT slug FROM "Product" WHERE slug IN ('margherita') ORDER BY array_position(ARRAY['margherita']::text[], slug) LIMIT 1)) AND ts.grams > 0
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-margherita-slice-tray', 'mg-v-margherita-slice', (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1), 1
    WHERE (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1) IS NOT NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- double-cheese-slice
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-double-cheese-slice', p.name || ' Slice', 'double-cheese-slice', 'A slice of our 12 inch ' || p.name || ', ready to grab and go', c.id, 'ITEM', 'slice:#F7D57A', p."isVeg",
         ARRAY(SELECT t FROM unnest(p.tags) t WHERE t IN ('veg', 'spicy')) || ARRAY['new']::text[], false, true, 2, now()
  FROM "Product" p JOIN "Category" c ON c.slug = 'pizza-slices'
  WHERE p.slug = (SELECT slug FROM "Product" WHERE slug IN ('double-cheese') ORDER BY array_position(ARRAY['double-cheese']::text[], slug) LIMIT 1) AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'double-cheese-slice')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-double-cheese-slice', 'mg-p-double-cheese-slice', '1 slice', 490, 25, 12.5, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-double-cheese-slice')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-double-cheese-slice') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-double-cheese-slice') AND s12 IS NOT NULL THEN
    IF dough_ing IS NOT NULL THEN
      INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity) VALUES ('mg-r-double-cheese-slice-dough', 'mg-v-double-cheese-slice', dough_ing, round((dough12 * COALESCE(dough_factor, 1) / 8)::numeric, 1)) ON CONFLICT (id) DO NOTHING;
    END IF;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-double-cheese-slice-t-' || tp.id, 'mg-v-double-cheese-slice', tp."ingredientId", round((ts.grams * pt.portions / 8)::numeric, 1)
    FROM "ProductTopping" pt
    JOIN "Topping" tp ON tp.id = pt."toppingId" AND tp."ingredientId" IS NOT NULL
    JOIN "ToppingSize" ts ON ts."toppingId" = tp.id AND ts."sizeId" = s12
    WHERE pt."productId" = (SELECT id FROM "Product" WHERE slug = (SELECT slug FROM "Product" WHERE slug IN ('double-cheese') ORDER BY array_position(ARRAY['double-cheese']::text[], slug) LIMIT 1)) AND ts.grams > 0
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-double-cheese-slice-tray', 'mg-v-double-cheese-slice', (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1), 1
    WHERE (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1) IS NOT NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- veg-loaded-slice
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-veg-loaded-slice', p.name || ' Slice', 'veg-loaded-slice', 'A slice of our 12 inch ' || p.name || ', ready to grab and go', c.id, 'ITEM', 'slice:#4E9A3A', p."isVeg",
         ARRAY(SELECT t FROM unnest(p.tags) t WHERE t IN ('veg', 'spicy')) || ARRAY['new']::text[], false, true, 3, now()
  FROM "Product" p JOIN "Category" c ON c.slug = 'pizza-slices'
  WHERE p.slug = (SELECT slug FROM "Product" WHERE slug IN ('veg-loaded') ORDER BY array_position(ARRAY['veg-loaded']::text[], slug) LIMIT 1) AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'veg-loaded-slice')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-veg-loaded-slice', 'mg-p-veg-loaded-slice', '1 slice', 460, 25, 12.5, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-veg-loaded-slice')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-veg-loaded-slice') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-veg-loaded-slice') AND s12 IS NOT NULL THEN
    IF dough_ing IS NOT NULL THEN
      INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity) VALUES ('mg-r-veg-loaded-slice-dough', 'mg-v-veg-loaded-slice', dough_ing, round((dough12 * COALESCE(dough_factor, 1) / 8)::numeric, 1)) ON CONFLICT (id) DO NOTHING;
    END IF;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-veg-loaded-slice-t-' || tp.id, 'mg-v-veg-loaded-slice', tp."ingredientId", round((ts.grams * pt.portions / 8)::numeric, 1)
    FROM "ProductTopping" pt
    JOIN "Topping" tp ON tp.id = pt."toppingId" AND tp."ingredientId" IS NOT NULL
    JOIN "ToppingSize" ts ON ts."toppingId" = tp.id AND ts."sizeId" = s12
    WHERE pt."productId" = (SELECT id FROM "Product" WHERE slug = (SELECT slug FROM "Product" WHERE slug IN ('veg-loaded') ORDER BY array_position(ARRAY['veg-loaded']::text[], slug) LIMIT 1)) AND ts.grams > 0
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-veg-loaded-slice-tray', 'mg-v-veg-loaded-slice', (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1), 1
    WHERE (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1) IS NOT NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- spicy-chicken-slice
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-spicy-chicken-slice', p.name || ' Slice', 'spicy-chicken-slice', 'A slice of our 12 inch ' || p.name || ', ready to grab and go', c.id, 'ITEM', 'slice:#C0392B', p."isVeg",
         ARRAY(SELECT t FROM unnest(p.tags) t WHERE t IN ('veg', 'spicy')) || ARRAY['new']::text[], false, true, 4, now()
  FROM "Product" p JOIN "Category" c ON c.slug = 'pizza-slices'
  WHERE p.slug = (SELECT slug FROM "Product" WHERE slug IN ('spicy-chicken') ORDER BY array_position(ARRAY['spicy-chicken']::text[], slug) LIMIT 1) AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'spicy-chicken-slice')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-spicy-chicken-slice', 'mg-p-spicy-chicken-slice', '1 slice', 530, 25, 12.5, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-spicy-chicken-slice')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-spicy-chicken-slice') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-spicy-chicken-slice') AND s12 IS NOT NULL THEN
    IF dough_ing IS NOT NULL THEN
      INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity) VALUES ('mg-r-spicy-chicken-slice-dough', 'mg-v-spicy-chicken-slice', dough_ing, round((dough12 * COALESCE(dough_factor, 1) / 8)::numeric, 1)) ON CONFLICT (id) DO NOTHING;
    END IF;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-spicy-chicken-slice-t-' || tp.id, 'mg-v-spicy-chicken-slice', tp."ingredientId", round((ts.grams * pt.portions / 8)::numeric, 1)
    FROM "ProductTopping" pt
    JOIN "Topping" tp ON tp.id = pt."toppingId" AND tp."ingredientId" IS NOT NULL
    JOIN "ToppingSize" ts ON ts."toppingId" = tp.id AND ts."sizeId" = s12
    WHERE pt."productId" = (SELECT id FROM "Product" WHERE slug = (SELECT slug FROM "Product" WHERE slug IN ('spicy-chicken') ORDER BY array_position(ARRAY['spicy-chicken']::text[], slug) LIMIT 1)) AND ts.grams > 0
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-spicy-chicken-slice-tray', 'mg-v-spicy-chicken-slice', (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1), 1
    WHERE (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1) IS NOT NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- tandoori-chicken-slice
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-tandoori-chicken-slice', p.name || ' Slice', 'tandoori-chicken-slice', 'A slice of our 12 inch ' || p.name || ', ready to grab and go', c.id, 'ITEM', 'slice:#C8662B', p."isVeg",
         ARRAY(SELECT t FROM unnest(p.tags) t WHERE t IN ('veg', 'spicy')) || ARRAY['new']::text[], false, true, 5, now()
  FROM "Product" p JOIN "Category" c ON c.slug = 'pizza-slices'
  WHERE p.slug = (SELECT slug FROM "Product" WHERE slug IN ('tandoori-chicken') ORDER BY array_position(ARRAY['tandoori-chicken']::text[], slug) LIMIT 1) AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'tandoori-chicken-slice')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-tandoori-chicken-slice', 'mg-p-tandoori-chicken-slice', '1 slice', 550, 25, 12.5, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-tandoori-chicken-slice')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-tandoori-chicken-slice') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-tandoori-chicken-slice') AND s12 IS NOT NULL THEN
    IF dough_ing IS NOT NULL THEN
      INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity) VALUES ('mg-r-tandoori-chicken-slice-dough', 'mg-v-tandoori-chicken-slice', dough_ing, round((dough12 * COALESCE(dough_factor, 1) / 8)::numeric, 1)) ON CONFLICT (id) DO NOTHING;
    END IF;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-tandoori-chicken-slice-t-' || tp.id, 'mg-v-tandoori-chicken-slice', tp."ingredientId", round((ts.grams * pt.portions / 8)::numeric, 1)
    FROM "ProductTopping" pt
    JOIN "Topping" tp ON tp.id = pt."toppingId" AND tp."ingredientId" IS NOT NULL
    JOIN "ToppingSize" ts ON ts."toppingId" = tp.id AND ts."sizeId" = s12
    WHERE pt."productId" = (SELECT id FROM "Product" WHERE slug = (SELECT slug FROM "Product" WHERE slug IN ('tandoori-chicken') ORDER BY array_position(ARRAY['tandoori-chicken']::text[], slug) LIMIT 1)) AND ts.grams > 0
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-tandoori-chicken-slice-tray', 'mg-v-tandoori-chicken-slice', (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1), 1
    WHERE (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1) IS NOT NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- beef-slice
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-beef-slice', p.name || ' Slice', 'beef-slice', 'A slice of our 12 inch ' || p.name || ', ready to grab and go', c.id, 'ITEM', 'slice:#6B3A1F', p."isVeg",
         ARRAY(SELECT t FROM unnest(p.tags) t WHERE t IN ('veg', 'spicy')) || ARRAY['new']::text[], false, true, 6, now()
  FROM "Product" p JOIN "Category" c ON c.slug = 'pizza-slices'
  WHERE p.slug = (SELECT slug FROM "Product" WHERE slug IN ('beef', 'beef-supreme') ORDER BY array_position(ARRAY['beef', 'beef-supreme']::text[], slug) LIMIT 1) AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'beef-slice')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-beef-slice', 'mg-p-beef-slice', '1 slice', 590, 25, 12.5, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-beef-slice')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-beef-slice') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-beef-slice') AND s12 IS NOT NULL THEN
    IF dough_ing IS NOT NULL THEN
      INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity) VALUES ('mg-r-beef-slice-dough', 'mg-v-beef-slice', dough_ing, round((dough12 * COALESCE(dough_factor, 1) / 8)::numeric, 1)) ON CONFLICT (id) DO NOTHING;
    END IF;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-beef-slice-t-' || tp.id, 'mg-v-beef-slice', tp."ingredientId", round((ts.grams * pt.portions / 8)::numeric, 1)
    FROM "ProductTopping" pt
    JOIN "Topping" tp ON tp.id = pt."toppingId" AND tp."ingredientId" IS NOT NULL
    JOIN "ToppingSize" ts ON ts."toppingId" = tp.id AND ts."sizeId" = s12
    WHERE pt."productId" = (SELECT id FROM "Product" WHERE slug = (SELECT slug FROM "Product" WHERE slug IN ('beef', 'beef-supreme') ORDER BY array_position(ARRAY['beef', 'beef-supreme']::text[], slug) LIMIT 1)) AND ts.grams > 0
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-beef-slice-tray', 'mg-v-beef-slice', (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1), 1
    WHERE (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1) IS NOT NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- chicken-pepperoni-slice
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-chicken-pepperoni-slice', p.name || ' Slice', 'chicken-pepperoni-slice', 'A slice of our 12 inch ' || p.name || ', ready to grab and go', c.id, 'ITEM', 'slice:#B5452A', p."isVeg",
         ARRAY(SELECT t FROM unnest(p.tags) t WHERE t IN ('veg', 'spicy')) || ARRAY['new']::text[], false, true, 7, now()
  FROM "Product" p JOIN "Category" c ON c.slug = 'pizza-slices'
  WHERE p.slug = (SELECT slug FROM "Product" WHERE slug IN ('chicken-pepperoni') ORDER BY array_position(ARRAY['chicken-pepperoni']::text[], slug) LIMIT 1) AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'chicken-pepperoni-slice')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-chicken-pepperoni-slice', 'mg-p-chicken-pepperoni-slice', '1 slice', 550, 25, 12.5, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-chicken-pepperoni-slice')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-chicken-pepperoni-slice') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-chicken-pepperoni-slice') AND s12 IS NOT NULL THEN
    IF dough_ing IS NOT NULL THEN
      INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity) VALUES ('mg-r-chicken-pepperoni-slice-dough', 'mg-v-chicken-pepperoni-slice', dough_ing, round((dough12 * COALESCE(dough_factor, 1) / 8)::numeric, 1)) ON CONFLICT (id) DO NOTHING;
    END IF;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-chicken-pepperoni-slice-t-' || tp.id, 'mg-v-chicken-pepperoni-slice', tp."ingredientId", round((ts.grams * pt.portions / 8)::numeric, 1)
    FROM "ProductTopping" pt
    JOIN "Topping" tp ON tp.id = pt."toppingId" AND tp."ingredientId" IS NOT NULL
    JOIN "ToppingSize" ts ON ts."toppingId" = tp.id AND ts."sizeId" = s12
    WHERE pt."productId" = (SELECT id FROM "Product" WHERE slug = (SELECT slug FROM "Product" WHERE slug IN ('chicken-pepperoni') ORDER BY array_position(ARRAY['chicken-pepperoni']::text[], slug) LIMIT 1)) AND ts.grams > 0
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-chicken-pepperoni-slice-tray', 'mg-v-chicken-pepperoni-slice', (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1), 1
    WHERE (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1) IS NOT NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- beef-pepperoni-slice
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-beef-pepperoni-slice', p.name || ' Slice', 'beef-pepperoni-slice', 'A slice of our 12 inch ' || p.name || ', ready to grab and go', c.id, 'ITEM', 'slice:#8E2A1E', p."isVeg",
         ARRAY(SELECT t FROM unnest(p.tags) t WHERE t IN ('veg', 'spicy')) || ARRAY['new']::text[], false, true, 8, now()
  FROM "Product" p JOIN "Category" c ON c.slug = 'pizza-slices'
  WHERE p.slug = (SELECT slug FROM "Product" WHERE slug IN ('beef-pepperoni', 'pepperoni') ORDER BY array_position(ARRAY['beef-pepperoni', 'pepperoni']::text[], slug) LIMIT 1) AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'beef-pepperoni-slice')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-beef-pepperoni-slice', 'mg-p-beef-pepperoni-slice', '1 slice', 590, 25, 12.5, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-beef-pepperoni-slice')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-beef-pepperoni-slice') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-beef-pepperoni-slice') AND s12 IS NOT NULL THEN
    IF dough_ing IS NOT NULL THEN
      INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity) VALUES ('mg-r-beef-pepperoni-slice-dough', 'mg-v-beef-pepperoni-slice', dough_ing, round((dough12 * COALESCE(dough_factor, 1) / 8)::numeric, 1)) ON CONFLICT (id) DO NOTHING;
    END IF;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-beef-pepperoni-slice-t-' || tp.id, 'mg-v-beef-pepperoni-slice', tp."ingredientId", round((ts.grams * pt.portions / 8)::numeric, 1)
    FROM "ProductTopping" pt
    JOIN "Topping" tp ON tp.id = pt."toppingId" AND tp."ingredientId" IS NOT NULL
    JOIN "ToppingSize" ts ON ts."toppingId" = tp.id AND ts."sizeId" = s12
    WHERE pt."productId" = (SELECT id FROM "Product" WHERE slug = (SELECT slug FROM "Product" WHERE slug IN ('beef-pepperoni', 'pepperoni') ORDER BY array_position(ARRAY['beef-pepperoni', 'pepperoni']::text[], slug) LIMIT 1)) AND ts.grams > 0
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT 'mg-r-beef-pepperoni-slice-tray', 'mg-v-beef-pepperoni-slice', (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1), 1
    WHERE (SELECT id FROM "Ingredient" WHERE lower(name) = lower('Pizza Slice Tray') ORDER BY "createdAt" LIMIT 1) IS NOT NULL
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- protein-pizza
  SELECT id, name INTO s7, s7name FROM "PizzaSize" WHERE name = '7 inch' OR short = '7"' ORDER BY (name = '7 inch') DESC LIMIT 1;
  IF s7 IS NOT NULL THEN
    INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
    SELECT 'mg-p-protein-pizza', 'Protein Pizza', 'protein-pizza', 'Gym-friendly 7 inch: double tandoori chicken, mozzarella, green pepper and onion. Best on the thin & crispy crust.', c.id, 'PIZZA', NULL, false, ARRAY['new']::text[], false, true, 10, now()
    FROM "Category" c WHERE c.slug = 'pizzas' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'protein-pizza')
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "ProductVariant" (id, "productId", name, "sizeId", price, royalty, charity, "sortOrder", active)
    SELECT 'mg-v-protein-pizza', 'mg-p-protein-pizza', s7name, s7, 1890, 0, 0, 0, true
    WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-protein-pizza')
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO "ProductTopping" ("productId", "toppingId", portions)
    SELECT 'mg-p-protein-pizza', t.id, v.n
    FROM (VALUES ('Tomato Sauce', 1), ('Mozzarella', 1), ('Tandoori Chicken', 2), ('Green Bell Pepper', 1), ('Onion Wedges', 1)) AS v(name, n)
    JOIN LATERAL (SELECT id FROM "Topping" WHERE name = v.name ORDER BY active DESC, "sortOrder" LIMIT 1) t ON true
    WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-protein-pizza')
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO "Addon" (id, name, price, "categoryId", "ingredientId", quantity, active)
  SELECT 'mg-a-' || v.k, v.name, v.price, c.id, (SELECT id FROM "Ingredient" WHERE lower(name) = lower(v.ing) ORDER BY "createdAt" LIMIT 1), v.qty, true
  FROM (VALUES
    ('milkshakes-whey', 'milkshakes', 'Whey scoop', 500::float8, 'Whey Protein (vanilla)', 30::float8),
    ('milkshakes-boost', 'milkshakes', 'Milk protein boost', 250::float8, 'Skim Milk Powder', 35::float8),
    ('iced-coffee-whey', 'iced-coffee', 'Whey scoop', 500::float8, 'Whey Protein (vanilla)', 30::float8),
    ('iced-coffee-boost', 'iced-coffee', 'Milk protein boost', 250::float8, 'Skim Milk Powder', 35::float8),
    ('protein-shakes-whey', 'protein-shakes', 'Whey scoop', 500::float8, 'Whey Protein (vanilla)', 30::float8),
    ('protein-shakes-boost', 'protein-shakes', 'Milk protein boost', 250::float8, 'Skim Milk Powder', 35::float8),
    ('gym-food-chicken', 'gym-food', 'Extra chicken', 250::float8, 'Tandoori Chicken', 60::float8),
    ('gym-food-egg', 'gym-food', 'Boiled egg', 80::float8, 'Eggs', 1::float8)
  ) AS v(k, cat, name, price, ing, qty)
  JOIN "Category" c ON c.slug = v.cat
  ON CONFLICT (id) DO NOTHING;

  -- slice-mojito-deal
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-slice-mojito-deal', 'Slice & Mojito', 'slice-mojito-deal', '2 chicken or beef slices + a Monin mojito', cat.id, 'COMBO', 'deal', false, ARRAY['save', 'new']::text[], false, true, 9, now()
  FROM "Category" cat WHERE cat.slug = 'pizza-slices' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'slice-mojito-deal')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-slice-mojito-deal', 'mg-p-slice-mojito-deal', 'Deal', 1590, 0, 0, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-slice-mojito-deal')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO "ComboSlot" (id, "productId", label, quantity, "sortOrder", options)
  SELECT 'mg-cs-slice-mojito-deal-1', 'mg-p-slice-mojito-deal', 'Your 2 slices', 2, 0,
         COALESCE((SELECT jsonb_agg(jsonb_build_object('productId', p.id, 'upcharge', o.up) ORDER BY o.n)
                   FROM (VALUES ('tandoori-chicken-slice', 0, 0), ('spicy-chicken-slice', 0, 1), ('chicken-pepperoni-slice', 0, 2), ('beef-slice', 40, 3), ('beef-pepperoni-slice', 40, 4)) AS o(slug, up, n)
                   JOIN "Product" p ON p.slug = o.slug), '[]'::jsonb)
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-slice-mojito-deal')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO "ComboSlot" (id, "productId", label, quantity, "sortOrder", options)
  SELECT 'mg-cs-slice-mojito-deal-2', 'mg-p-slice-mojito-deal', 'Your mojito', 1, 1,
         COALESCE((SELECT jsonb_agg(jsonb_build_object('productId', p.id, 'upcharge', o.up) ORDER BY o.n)
                   FROM (VALUES ('classic-mint-mojito', 0, 0), ('passion-fruit-mojito', 60, 1), ('watermelon-mojito', 60, 2), ('green-apple-mojito', 60, 3), ('strawberry-mojito', 100, 4), ('blue-lagoon-mojito', 100, 5), ('lychee-rose-mojito', 100, 6)) AS o(slug, up, n)
                   JOIN "Product" p ON p.slug = o.slug), '[]'::jsonb)
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-slice-mojito-deal')
  ON CONFLICT (id) DO NOTHING;

  -- gym-power-combo
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
  SELECT 'mg-p-gym-power-combo', 'Gym Power Combo', 'gym-power-combo', 'Gym Breakfast Box + a no-whey protein shake. About 72 g protein.', cat.id, 'COMBO', 'deal', false, ARRAY['save', 'new']::text[], false, true, 5, now()
  FROM "Category" cat WHERE cat.slug = 'gym-food' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'gym-power-combo')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
  SELECT 'mg-v-gym-power-combo', 'mg-p-gym-power-combo', 'Deal', 1890, 0, 0, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-gym-power-combo')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO "ComboSlot" (id, "productId", label, quantity, "sortOrder", options)
  SELECT 'mg-cs-gym-power-combo-1', 'mg-p-gym-power-combo', 'Gym Breakfast Box', 1, 0,
         COALESCE((SELECT jsonb_agg(jsonb_build_object('productId', p.id, 'upcharge', o.up) ORDER BY o.n)
                   FROM (VALUES ('gym-breakfast-box', 0, 0)) AS o(slug, up, n)
                   JOIN "Product" p ON p.slug = o.slug), '[]'::jsonb)
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-gym-power-combo')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO "ComboSlot" (id, "productId", label, quantity, "sortOrder", options)
  SELECT 'mg-cs-gym-power-combo-2', 'mg-p-gym-power-combo', 'Your shake', 1, 1,
         COALESCE((SELECT jsonb_agg(jsonb_build_object('productId', p.id, 'upcharge', o.up) ORDER BY o.n)
                   FROM (VALUES ('lean-chocolate-milk', 0, 0), ('peanut-banana-gainer', 100, 1), ('peanut-coffee-protein', 100, 2)) AS o(slug, up, n)
                   JOIN "Product" p ON p.slug = o.slug), '[]'::jsonb)
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-gym-power-combo')
  ON CONFLICT (id) DO NOTHING;

  SELECT value INTO kv FROM "Setting" WHERE key = 'kitchen';
  IF kv IS NOT NULL AND jsonb_typeof(kv->'stations') = 'array' THEN
    FOR place IN SELECT * FROM (VALUES
      ('pizza-slices', 'pizza', 'pizza%'),
      ('gym-food', 'subs', '%sub%'),
      ('milkshakes', 'bar', '%juice%'), ('iced-coffee', 'bar', '%juice%'), ('falooda', 'bar', '%juice%'), ('protein-shakes', 'bar', '%juice%')
    ) AS t(slug, station, pattern) LOOP
      SELECT id INTO cid FROM "Category" WHERE slug = place.slug;
      CONTINUE WHEN cid IS NULL;
      CONTINUE WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(kv->'stations') st, jsonb_array_elements_text(COALESCE(st->'categoryIds', '[]'::jsonb)) x WHERE x = cid);
      SELECT COALESCE(jsonb_agg(
        CASE WHEN st.n = (
          SELECT MIN(s2.n) FROM jsonb_array_elements(kv->'stations') WITH ORDINALITY s2(v, n)
          WHERE s2.v->>'id' = place.station OR s2.v->>'name' ILIKE place.pattern OR (place.station = 'bar' AND (s2.v->>'name' ILIKE '%mojito%' OR s2.v->>'name' ILIKE '%bar%' OR s2.v->>'name' ILIKE '%drink%'))
        ) THEN jsonb_set(st.v, '{categoryIds}', COALESCE(st.v->'categoryIds', '[]'::jsonb) || to_jsonb(cid)) ELSE st.v END
        ORDER BY st.n), '[]'::jsonb)
      INTO stations FROM jsonb_array_elements(kv->'stations') WITH ORDINALITY st(v, n);
      kv := jsonb_set(kv, '{stations}', stations);
    END LOOP;
    UPDATE "Setting" SET value = kv, "updatedAt" = CURRENT_TIMESTAMP WHERE key = 'kitchen';
  END IF;
END $$;
