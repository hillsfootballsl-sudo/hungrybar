-- The owner's drink changes (31 Dec 2026), from prisma/menuGuide.ts:
-- - Hershey's chocolate syrup replaces the chocolate sauce and cocoa powder.
-- - Chocolate Milk (Ambewela) instead of fresh milk + sugar in the chocolate drinks.
-- - Juices start with no sugar: the builder defaults to "No sugar", the menu juices lose their sugar
--   syrup, and Lime Juice and Kuwwath get a free "Add sugar" add-on.
-- - New: Ice Milo (milkshakes) and Kuwwath (fresh juices: banana, dates, bee honey and milk).
-- Skipped on an empty database (the seed adds the same there); running it twice changes nothing.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Category" WHERE slug = 'pizzas') THEN RETURN; END IF;

  -- Hershey's chocolate syrup is the chocolate sauce: same stock item, new name
  UPDATE "Ingredient" SET name = 'Hershey''s Chocolate Syrup',
    "costPerUnit" = CASE WHEN "costPerUnit" = 3.5 THEN 3.3 ELSE "costPerUnit" END,
    "lowStock" = CASE WHEN "lowStock" = 500 THEN 300 ELSE "lowStock" END, "updatedAt" = now()
  WHERE id = (SELECT id FROM "Ingredient" WHERE lower(name) = 'chocolate sauce' ORDER BY "createdAt" LIMIT 1)
    AND NOT EXISTS (SELECT 1 FROM "Ingredient" WHERE lower(name) = lower('Hershey''s Chocolate Syrup'));
  -- new stock items (start at 0)
  INSERT INTO "Ingredient" (id, name, unit, category, stock, "lowStock", "costPerUnit", "isPackaging", active, "supplierId", "createdAt", "updatedAt")
  SELECT 'mg-ing-' || v.k, v.name, v.unit, v.category, 0, v.low, v.cost, false, true, (SELECT id FROM "Supplier" s WHERE s.name = v.sup ORDER BY s."createdAt" LIMIT 1), now(), now()
  FROM (VALUES
    ('hershey-s-chocolate-syrup', 'Hershey''s Chocolate Syrup', 'g', 'SAUCE', 300::float8, 3.3::float8, NULL),
    ('chocolate-milk-ambewela', 'Chocolate Milk (Ambewela)', 'ml', 'BEVERAGE', 2000::float8, 0.6::float8, 'Cheese & Dairy Supplier'),
    ('milo', 'Milo', 'g', 'OTHER', 400::float8, 2.8::float8, NULL),
    ('dates', 'Dates', 'g', 'FRUIT', 300::float8, 1.8::float8, NULL),
    ('bee-honey', 'Bee Honey', 'g', 'OTHER', 250::float8, 4::float8, NULL)
  ) AS v(k, name, unit, category, low, cost, sup)
  WHERE NOT EXISTS (SELECT 1 FROM "Ingredient" x WHERE lower(x.name) = lower(v.name))
  ON CONFLICT (id) DO NOTHING;

  -- the juice builder starts at "No sugar"; Less / Normal / Extra sweet stay free choices
  IF EXISTS (SELECT 1 FROM "BuildOption" WHERE id = 'bo-juice-sweet-sugar0' AND active) THEN
    UPDATE "BuildOption" SET "isDefault" = (id = 'bo-juice-sweet-sugar0') WHERE builder = 'JUICE' AND "group" = 'SWEET';
  END IF;
  -- the menu juices (both sizes) lose their sugar syrup and kithul lines
  DELETE FROM "RecipeLine" rl USING "ProductVariant" pv, "Product" p, "Ingredient" i
  WHERE rl."variantId" = pv.id AND pv."productId" = p.id AND rl."ingredientId" = i.id
    AND p.slug IN ('watermelon-juice', 'pineapple-juice', 'mango-juice', 'papaya-juice', 'avocado-juice', 'lime-juice')
    AND lower(i.name) IN ('sugar syrup', 'kithul treacle');

  UPDATE "Product" SET description = 'Creamy avocado blended with chilled milk. No sugar unless you choose it' WHERE slug = 'avocado-juice' AND description = 'Creamy avocado blended with milk, with kithul treacle drizzled on top';

  UPDATE "Product" SET description = 'Fresh lime with a little mint and a pinch of salt. No sugar unless you add it' WHERE slug = 'lime-juice' AND description = 'Fresh lime with a little mint and a pinch of salt';

  -- chocolate-fudge-shake
  UPDATE "Product" SET description = 'Vanilla ice cream blended with chocolate milk and Hershey''s chocolate syrup, with more Hershey''s drizzled inside the cup' WHERE slug = 'chocolate-fudge-shake' AND description = 'Vanilla ice cream, milk and chocolate sauce, with sauce drizzled inside the cup';
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-chocolate-fudge-shake') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-chocolate-fudge-shake';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-chocolate-fudge-shake', i.id, r.qty
    FROM (VALUES
      ('mg-r-chocolate-fudge-shake-1', 'Vanilla Ice Cream', 150),
      ('mg-r-chocolate-fudge-shake-2', 'Chocolate Milk (Ambewela)', 200),
      ('mg-r-chocolate-fudge-shake-3', 'Hershey''s Chocolate Syrup', 25),
      ('mg-r-chocolate-fudge-shake-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- iced-mocha
  UPDATE "Product" SET description = 'Cold brew over chocolate milk and coffee ice, with a Hershey''s drizzle' WHERE slug = 'iced-mocha' AND description = 'Cold brew, milk and chocolate sauce over coffee ice';
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-iced-mocha') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-iced-mocha';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-iced-mocha', i.id, r.qty
    FROM (VALUES
      ('mg-r-iced-mocha-1', 'Cold Brew Coffee', 130),
      ('mg-r-iced-mocha-2', 'Chocolate Milk (Ambewela)', 200),
      ('mg-r-iced-mocha-3', 'Hershey''s Chocolate Syrup', 10),
      ('mg-r-iced-mocha-4', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;
  UPDATE "Product" SET art = 'coffee:#4A2C1A:#A0694A' WHERE slug = 'iced-mocha' AND art = 'coffee:#4A2C1A';

  -- lean-choco-protein
  UPDATE "Product" SET description = '1 scoop chocolate whey shaken with chilled low-fat milk. About 34 g protein.' WHERE slug = 'lean-choco-protein' AND description = '1 scoop chocolate whey, low-fat milk and cocoa. About 35 g protein.';
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-lean-choco-protein') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-lean-choco-protein';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-lean-choco-protein', i.id, r.qty
    FROM (VALUES
      ('mg-r-lean-choco-protein-1', 'Whey Protein (chocolate)', 30),
      ('mg-r-lean-choco-protein-2', 'Low-fat Milk', 300),
      ('mg-r-lean-choco-protein-3', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- lean-chocolate-milk
  UPDATE "Product" SET name = 'Chocolate Protein Milk' WHERE slug = 'lean-chocolate-milk' AND name = 'Lean Chocolate Milk';
  UPDATE "Product" SET description = 'No whey: Ambewela chocolate milk boosted with skim milk powder. About 22 g protein.' WHERE slug = 'lean-chocolate-milk' AND description = 'No whey: low-fat milk, skim milk powder and cocoa. About 24 g protein.';
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-lean-chocolate-milk') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-lean-chocolate-milk';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-lean-chocolate-milk', i.id, r.qty
    FROM (VALUES
      ('mg-r-lean-chocolate-milk-1', 'Chocolate Milk (Ambewela)', 300),
      ('mg-r-lean-chocolate-milk-2', 'Skim Milk Powder', 35),
      ('mg-r-lean-chocolate-milk-3', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- cocoa powder is no longer used: switch it off if nothing needs it
  UPDATE "Ingredient" i SET active = false, "updatedAt" = now()
  WHERE lower(i.name) = 'cocoa powder' AND i.active AND i.stock = 0
    AND NOT EXISTS (SELECT 1 FROM "RecipeLine" r WHERE r."ingredientId" = i.id)
    AND NOT EXISTS (SELECT 1 FROM "Addon" a WHERE a."ingredientId" = i.id)
    AND NOT EXISTS (SELECT 1 FROM "BuildOption" o WHERE o."ingredientId" = i.id);

  -- ice-milo (new)
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-ice-milo', 'Ice Milo', 'ice-milo', 'Milo whisked into chocolate milk over ice, with a spoon of Milo powder on top', c.id, 'ITEM', 'coffee:#4E2D1A:#A0694A', true, ARRAY['veg', 'new']::text[], false, true, 0, NULL, now()
  FROM "Category" c WHERE c.slug = 'milkshakes' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'ice-milo')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
  SELECT 'mg-v-ice-milo', 'mg-p-ice-milo', '450 ml', 650, 0, 25, 1, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-ice-milo')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-ice-milo') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-ice-milo') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-ice-milo';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-ice-milo', i.id, r.qty
    FROM (VALUES
      ('mg-r-ice-milo-1', 'Milo', 30),
      ('mg-r-ice-milo-2', 'Chocolate Milk (Ambewela)', 220),
      ('mg-r-ice-milo-3', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- kuwwath (new)
  INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", builder, "createdAt")
  SELECT 'mg-p-kuwwath', 'Kuwwath', 'kuwwath', 'Ripe banana, dates and bee honey blended with chilled fresh milk. Sweetened only by the fruit and honey', c.id, 'ITEM', 'juice:#B98A5E', true, ARRAY['veg', 'new']::text[], false, true, 7, NULL, now()
  FROM "Category" c WHERE c.slug = 'fresh-juices' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'kuwwath')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
  SELECT 'mg-v-kuwwath', 'mg-p-kuwwath', 'Regular 350 ml', 690, 0, 20, 1, 0, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-kuwwath')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-kuwwath') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-kuwwath') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-kuwwath';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-kuwwath', i.id, r.qty
    FROM (VALUES
      ('mg-r-kuwwath-1', 'Banana', 1),
      ('mg-r-kuwwath-2', 'Dates', 20),
      ('mg-r-kuwwath-3', 'Bee Honey', 15),
      ('mg-r-kuwwath-4', 'Fresh Milk', 180),
      ('mg-r-kuwwath-5', 'Cup 350 ml + Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "buildScale", "sortOrder", active)
  SELECT 'mg-v-kuwwath-l', 'mg-p-kuwwath', 'Large 450 ml', 850, 0, 20, 1.3, 1, true
  WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'mg-p-kuwwath')
  ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'mg-v-kuwwath-l') AND NOT EXISTS (SELECT 1 FROM "RecipeLine" WHERE "variantId" = 'mg-v-kuwwath-l') THEN
    DELETE FROM "RecipeLine" WHERE "variantId" = 'mg-v-kuwwath-l';
    INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
    SELECT r.id, 'mg-v-kuwwath-l', i.id, r.qty
    FROM (VALUES
      ('mg-r-kuwwath-l-1', 'Banana', 1.5),
      ('mg-r-kuwwath-l-2', 'Dates', 26),
      ('mg-r-kuwwath-l-3', 'Bee Honey', 20),
      ('mg-r-kuwwath-l-4', 'Fresh Milk', 230),
      ('mg-r-kuwwath-l-5', 'Cup 450 ml + Dome Lid + Straw', 1)
    ) AS r(id, ing, qty)
    JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = lower(r.ing) ORDER BY "createdAt" LIMIT 1) i ON true
    ON CONFLICT (id) DO NOTHING;
  END IF;

  INSERT INTO "Addon" (id, name, price, "categoryId", "ingredientId", quantity, active)
  SELECT 'mg-a-' || v.k, v.name, v.price, c.id, (SELECT id FROM "Ingredient" WHERE lower(name) = lower(v.ing) ORDER BY "createdAt" LIMIT 1), v.qty, true
  FROM (VALUES
    ('fresh-juices-sugar', 'fresh-juices', 'Add sugar', 0::float8, 'Sugar Syrup', 15::float8)
  ) AS v(k, cat, name, price, ing, qty)
  JOIN "Category" c ON c.slug = v.cat
  ON CONFLICT (id) DO NOTHING;
END $$;
