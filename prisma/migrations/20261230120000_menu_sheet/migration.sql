-- Menu from the owner's costing sheet (30 Dec 2026). Runs once, on the next deploy.
-- • Pizzas come in 7, 9 and 12 inch: the 1 / 2 / 4 Person sizes are renamed (same rows), so add-on prices,
--   stock, rewards and old orders carry on. Royalty and charity per size from the sheet.
-- • 8 pizzas: Margherita, Double Cheese, Veg Loaded, Spicy Chicken, Tandoori Chicken, Beef (was Beef Supreme),
--   Chicken Pepperoni, Beef Pepperoni (was Pepperoni: the stock item is beef pepperoni). Every meat pizza and
--   Veg Loaded has bell pepper, olives, capsicum and onion. New add-ons: Cheddar, Spicy Chicken, Chicken Pepperoni, Olives.
-- • 4 mini subs and 4 sandwiches: Cheese, Tandoori Chicken, Spicy Chicken, Beef (Rs 20 royalty, Rs 10 charity each).
-- • Hidden, not deleted: Detroit squares, Hungry Deals (and their banner and rewards), Mix Meat Special.
-- • Unchanged: juices, mojitos, garlic bread, lasagna, water, the add-ons already on the menu.
--   The build-your-own pizza / sub / sandwich prices follow the new Margherita and Tandoori Chicken prices.
-- A new database gets the same menu from prisma/seed.ts; on an empty database this file changes nothing.

-- ── New stock items (cost copied from the closest item until the first purchase sets it) ──
INSERT INTO "Ingredient" ("id", "name", "unit", "category", "stock", "lowStock", "costPerUnit", "isPackaging", "active", "supplierId", "createdAt", "updatedAt")
SELECT x.id, x.name, x.unit, x.cat, 0, x.low, COALESCE(x.cost, t."costPerUnit", 0), false, true, t."supplierId", NOW(), NOW()
FROM (VALUES
  ('mp-ing-cheddar', 'Cheddar Cheese', 'g', 'CHEESE', 'Mozzarella Cheese', 2000::float8, NULL::float8),
  ('mp-ing-cheddar-slice', 'Cheddar Cheese Slice', 'pcs', 'CHEESE', 'Mozzarella Cheese', 20::float8, 70::float8),
  ('mp-ing-olives', 'Olives', 'g', 'VEG', 'Green Bell Pepper', 500::float8, NULL::float8),
  ('mp-ing-spicy-chicken', 'Spicy Chicken', 'g', 'MEAT', 'Tandoori Chicken', 1500::float8, NULL::float8),
  ('mp-ing-chicken-pepperoni', 'Pepperoni (chicken)', 'g', 'MEAT', 'Pepperoni (beef)', 1000::float8, NULL::float8)
) AS x(id, name, unit, cat, tmpl, low, cost)
LEFT JOIN "Ingredient" t ON t."name" = x.tmpl
WHERE EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'pizzas')
  AND NOT EXISTS (SELECT 1 FROM "Ingredient" i WHERE lower(i."name") = lower(x.name))
ON CONFLICT DO NOTHING;

-- ── Pizza sizes: 1 / 2 / 4 Person → 7 / 9 / 12 inch ──
UPDATE "PizzaSize" s SET "name" = x.name, "short" = x.short, "royalty" = x.royalty, "charity" = x.charity
FROM (VALUES ('1P', '7 inch', '7"', 100::float8, 50::float8), ('2P', '9 inch', '9"', 150::float8, 70::float8), ('4P', '12 inch', '12"', 200::float8, 100::float8)) AS x(old, name, short, royalty, charity)
WHERE s."short" = x.old;
UPDATE "PizzaSize" SET "active" = false, "inBuilder" = false WHERE "shape" = 'RECT';
UPDATE "ProductVariant" v SET "name" = s."name" FROM "PizzaSize" s WHERE v."sizeId" = s."id" AND s."shape" = 'ROUND' AND v."name" <> s."name";
UPDATE "Ingredient" i SET "name" = x.new, "updatedAt" = NOW()
FROM (VALUES ('Pizza Box 1 Person', 'Pizza Box 7 inch'), ('Pizza Box 2 Person', 'Pizza Box 9 inch'), ('Pizza Box 4 Person', 'Pizza Box 12 inch')) AS x(old, new)
WHERE i."name" = x.old AND NOT EXISTS (SELECT 1 FROM "Ingredient" o WHERE o."name" = x.new);

-- ── Pizza add-ons: Pepperoni is beef pepperoni; new Cheddar, Spicy Chicken, Chicken Pepperoni, Olives ──
UPDATE "Topping" SET "name" = 'Beef Pepperoni' WHERE "name" = 'Pepperoni' AND NOT EXISTS (SELECT 1 FROM "Topping" WHERE "name" = 'Beef Pepperoni');
INSERT INTO "Topping" ("id", "name", "group", "visual", "ingredientId", "maxPortions", "unitLabel", "isVeg", "sortOrder", "active")
SELECT x.id, x.name, x.grp::"ToppingGroup", x.visual, i."id", t."maxPortions", t."unitLabel", x.veg, 0, true
FROM (VALUES
  ('mp-top-cheddar', 'Cheddar', 'CHEESE', 'cheese', 'Cheddar Cheese', 'Mozzarella', true),
  ('mp-top-spicy-chicken', 'Spicy Chicken', 'MEAT', 'chicken', 'Spicy Chicken', 'Tandoori Chicken', false),
  ('mp-top-chicken-pepperoni', 'Chicken Pepperoni', 'MEAT', 'pepperoni', 'Pepperoni (chicken)', 'Beef Pepperoni', false),
  ('mp-top-olives', 'Olives', 'VEG', 'olive', 'Olives', 'Green Bell Pepper', true)
) AS x(id, name, grp, visual, ing, tmpl, veg)
JOIN "Topping" t ON t."name" = x.tmpl
JOIN "Ingredient" i ON i."name" = x.ing
WHERE NOT EXISTS (SELECT 1 FROM "Topping" o WHERE lower(o."name") = lower(x.name))
ON CONFLICT DO NOTHING;
-- grams and add-on price per size: the same as the closest add-on
INSERT INTO "ToppingSize" ("toppingId", "sizeId", "grams", "price")
SELECT n."id", ts."sizeId", ts."grams", ts."price"
FROM (VALUES ('Cheddar', 'Mozzarella'), ('Spicy Chicken', 'Tandoori Chicken'), ('Chicken Pepperoni', 'Beef Pepperoni'), ('Olives', 'Green Bell Pepper')) AS x(name, tmpl)
JOIN "Topping" n ON n."name" = x.name
JOIN "Topping" t ON t."name" = x.tmpl
JOIN "ToppingSize" ts ON ts."toppingId" = t."id"
ON CONFLICT DO NOTHING;
UPDATE "Topping" t SET "sortOrder" = x.so
FROM (VALUES ('Tomato Sauce', 0), ('Mozzarella', 1), ('Cheddar', 2), ('Tandoori Chicken', 3), ('Spicy Chicken', 4), ('Beef', 5), ('Chicken Pepperoni', 6), ('Beef Pepperoni', 7),
  ('Green Bell Pepper', 8), ('Red Bell Pepper', 9), ('Capsicum', 10), ('Olives', 11), ('Onion Wedges', 12)) AS x(name, so)
WHERE t."name" = x.name;

-- ── The 8 pizzas ──
UPDATE "Product" p SET "name" = x.name, "description" = COALESCE(x.descr, p."description"), "sortOrder" = x.so, "active" = true
FROM (VALUES
  ('margherita', 'Margherita', NULL, 1),
  ('tandoori-chicken', 'Tandoori Chicken', 'Made with fresh dough, home-made tomato sauce, mozzarella cheese, tandoori chicken, bell pepper, olives, capsicum, onion', 5),
  ('beef-supreme', 'Beef', 'Made with fresh dough, home-made tomato sauce, mozzarella cheese, beef, bell pepper, olives, capsicum, onion', 6),
  ('pepperoni', 'Beef Pepperoni', 'Made with fresh dough, home-made tomato sauce, mozzarella cheese, beef pepperoni, bell pepper, olives, capsicum, onion', 8)
) AS x(slug, name, descr, so)
WHERE p."slug" = x.slug AND p."kind" = 'PIZZA';
INSERT INTO "Product" ("id", "name", "slug", "description", "categoryId", "kind", "isVeg", "tags", "featured", "active", "sortOrder", "createdAt")
SELECT x.id, x.name, x.slug, x.descr, c."id", 'PIZZA'::"ProductKind", x.veg, x.tags, false, true, x.so, NOW()
FROM (VALUES
  ('mp-p-double-cheese', 'Double Cheese', 'double-cheese', 'Made with fresh dough, home-made tomato sauce, mozzarella and cheddar cheese', true, ARRAY['new', 'veg']::TEXT[], 2),
  ('mp-p-veg-loaded', 'Veg Loaded', 'veg-loaded', 'Made with fresh dough, home-made tomato sauce, mozzarella cheese, bell pepper, olives, capsicum, onion', true, ARRAY['new', 'veg']::TEXT[], 3),
  ('mp-p-spicy-chicken', 'Spicy Chicken', 'spicy-chicken', 'Made with fresh dough, home-made tomato sauce, mozzarella cheese, spicy chicken, bell pepper, olives, capsicum, onion', false, ARRAY['new', 'spicy']::TEXT[], 4),
  ('mp-p-chicken-pepperoni', 'Chicken Pepperoni', 'chicken-pepperoni', 'Made with fresh dough, home-made tomato sauce, mozzarella cheese, chicken pepperoni, bell pepper, olives, capsicum, onion', false, ARRAY['new']::TEXT[], 7)
) AS x(id, name, slug, descr, veg, tags, so)
JOIN "Category" c ON c."slug" = 'pizzas'
ON CONFLICT DO NOTHING;
-- every pizza in all three sizes
INSERT INTO "ProductVariant" ("id", "productId", "name", "sizeId", "price", "royalty", "charity", "sortOrder", "active")
SELECT 'mp-v-' || p."slug" || '-' || s."sortOrder", p."id", s."name", s."id", 0, 0, 0, s."sortOrder", true
FROM "Product" p CROSS JOIN "PizzaSize" s
WHERE p."slug" IN ('margherita', 'double-cheese', 'veg-loaded', 'spicy-chicken', 'tandoori-chicken', 'beef-supreme', 'chicken-pepperoni', 'pepperoni') AND p."kind" = 'PIZZA' AND s."short" IN ('7"', '9"', '12"')
  AND NOT EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p."id" AND v."sizeId" = s."id")
ON CONFLICT DO NOTHING;
UPDATE "ProductVariant" v SET "price" = x.price, "active" = true
FROM (VALUES
  ('margherita', '7"', 1100::float8),
  ('margherita', '9"', 1650::float8),
  ('margherita', '12"', 2300::float8),
  ('double-cheese', '7"', 1350::float8),
  ('double-cheese', '9"', 1950::float8),
  ('double-cheese', '12"', 2950::float8),
  ('veg-loaded', '7"', 1250::float8),
  ('veg-loaded', '9"', 1900::float8),
  ('veg-loaded', '12"', 2800::float8),
  ('spicy-chicken', '7"', 1550::float8),
  ('spicy-chicken', '9"', 2550::float8),
  ('spicy-chicken', '12"', 3250::float8),
  ('tandoori-chicken', '7"', 1650::float8),
  ('tandoori-chicken', '9"', 2650::float8),
  ('tandoori-chicken', '12"', 3350::float8),
  ('beef-supreme', '7"', 1850::float8),
  ('beef-supreme', '9"', 2850::float8),
  ('beef-supreme', '12"', 3650::float8),
  ('chicken-pepperoni', '7"', 1650::float8),
  ('chicken-pepperoni', '9"', 2650::float8),
  ('chicken-pepperoni', '12"', 3350::float8),
  ('pepperoni', '7"', 1850::float8),
  ('pepperoni', '9"', 2850::float8),
  ('pepperoni', '12"', 3650::float8)
) AS x(slug, short, price)
JOIN "Product" p ON p."slug" = x.slug AND p."kind" = 'PIZZA'
JOIN "PizzaSize" s ON s."short" = x.short
WHERE v."productId" = p."id" AND v."sizeId" = s."id";
-- what's on each pizza (one portion of each)
DELETE FROM "ProductTopping" pt USING "Product" p WHERE pt."productId" = p."id" AND p."slug" IN ('margherita', 'double-cheese', 'veg-loaded', 'spicy-chicken', 'tandoori-chicken', 'beef-supreme', 'chicken-pepperoni', 'pepperoni') AND p."kind" = 'PIZZA';
INSERT INTO "ProductTopping" ("productId", "toppingId", "portions")
SELECT p."id", t."id", 1
FROM (VALUES
  ('margherita', 'Tomato Sauce'),
  ('margherita', 'Mozzarella'),
  ('double-cheese', 'Tomato Sauce'),
  ('double-cheese', 'Mozzarella'),
  ('double-cheese', 'Cheddar'),
  ('veg-loaded', 'Tomato Sauce'),
  ('veg-loaded', 'Mozzarella'),
  ('veg-loaded', 'Green Bell Pepper'),
  ('veg-loaded', 'Olives'),
  ('veg-loaded', 'Capsicum'),
  ('veg-loaded', 'Onion Wedges'),
  ('spicy-chicken', 'Tomato Sauce'),
  ('spicy-chicken', 'Mozzarella'),
  ('spicy-chicken', 'Spicy Chicken'),
  ('spicy-chicken', 'Green Bell Pepper'),
  ('spicy-chicken', 'Olives'),
  ('spicy-chicken', 'Capsicum'),
  ('spicy-chicken', 'Onion Wedges'),
  ('tandoori-chicken', 'Tomato Sauce'),
  ('tandoori-chicken', 'Mozzarella'),
  ('tandoori-chicken', 'Tandoori Chicken'),
  ('tandoori-chicken', 'Green Bell Pepper'),
  ('tandoori-chicken', 'Olives'),
  ('tandoori-chicken', 'Capsicum'),
  ('tandoori-chicken', 'Onion Wedges'),
  ('beef-supreme', 'Tomato Sauce'),
  ('beef-supreme', 'Mozzarella'),
  ('beef-supreme', 'Beef'),
  ('beef-supreme', 'Green Bell Pepper'),
  ('beef-supreme', 'Olives'),
  ('beef-supreme', 'Capsicum'),
  ('beef-supreme', 'Onion Wedges'),
  ('chicken-pepperoni', 'Tomato Sauce'),
  ('chicken-pepperoni', 'Mozzarella'),
  ('chicken-pepperoni', 'Chicken Pepperoni'),
  ('chicken-pepperoni', 'Green Bell Pepper'),
  ('chicken-pepperoni', 'Olives'),
  ('chicken-pepperoni', 'Capsicum'),
  ('chicken-pepperoni', 'Onion Wedges'),
  ('pepperoni', 'Tomato Sauce'),
  ('pepperoni', 'Mozzarella'),
  ('pepperoni', 'Beef Pepperoni'),
  ('pepperoni', 'Green Bell Pepper'),
  ('pepperoni', 'Olives'),
  ('pepperoni', 'Capsicum'),
  ('pepperoni', 'Onion Wedges')
) AS x(slug, topping)
JOIN "Product" p ON p."slug" = x.slug AND p."kind" = 'PIZZA'
JOIN "Topping" t ON t."name" = x.topping
ON CONFLICT DO NOTHING;
-- build your own pizza: plain base + sauce + mozzarella = the Margherita price
UPDATE "PizzaSize" s SET "basePrice" = GREATEST(0, x.marg
    - COALESCE((SELECT ts."price" FROM "ToppingSize" ts JOIN "Topping" t ON t."id" = ts."toppingId" WHERE t."name" = 'Tomato Sauce' AND ts."sizeId" = s."id"), 0)
    - COALESCE((SELECT ts."price" FROM "ToppingSize" ts JOIN "Topping" t ON t."id" = ts."toppingId" WHERE t."name" = 'Mozzarella' AND ts."sizeId" = s."id"), 0))
FROM (VALUES ('7"', 1100::float8), ('9"', 1650::float8), ('12"', 2300::float8)) AS x(short, marg)
WHERE s."short" = x.short;

-- ── Sub & sandwich builder: Pepperoni is beef pepperoni; new Spicy Chicken and Cheddar Slice ──
UPDATE "BuildOption" SET "name" = 'Beef Pepperoni' WHERE "builder" IN ('SUB', 'SANDWICH') AND "name" = 'Pepperoni';
INSERT INTO "BuildOption" ("id", "builder", "group", "name", "visual", "ingredientId", "quantity", "price", "maxPortions", "isDefault", "isVeg", "sortOrder", "active")
SELECT x.id, t."builder", t."group", x.name, x.visual, i."id", COALESCE(x.qty, t."quantity"), t."price", t."maxPortions", false, x.veg, t."sortOrder", true
FROM (VALUES
  ('bo-sub-meat-spicy_chicken', 'bo-sub-meat-chicken', 'Spicy Chicken', 'chicken', 'Spicy Chicken', NULL::float8, false),
  ('bo-sandwich-meat-spicy_chicken', 'bo-sandwich-meat-chicken', 'Spicy Chicken', 'chicken', 'Spicy Chicken', NULL::float8, false),
  ('bo-sub-cheese-cheddar', 'bo-sub-cheese-cheese', 'Cheddar Slice', 'cheese', 'Cheddar Cheese Slice', 1::float8, true),
  ('bo-sandwich-cheese-cheddar', 'bo-sandwich-cheese-cheese', 'Cheddar Slice', 'cheese', 'Cheddar Cheese Slice', 1::float8, true)
) AS x(id, tmpl, name, visual, ing, qty, veg)
JOIN "BuildOption" t ON t."id" = x.tmpl
JOIN "Ingredient" i ON i."name" = x.ing
ON CONFLICT DO NOTHING;

-- keep a fixed order: Tandoori Chicken, Spicy Chicken, Beef, … and Mozzarella, Cheddar Slice
UPDATE "BuildOption" b SET "sortOrder" = x.rn
FROM (SELECT "id", (row_number() OVER (PARTITION BY "builder" ORDER BY "sortOrder", "id" LIKE '%spicy_chicken' OR "id" LIKE '%cheese-cheddar', "id"))::int - 1 AS rn
      FROM "BuildOption" WHERE "builder" IN ('SUB', 'SANDWICH')) x
WHERE b."id" = x."id";

-- ── Mini subs and sandwiches ──
INSERT INTO "Product" ("id", "name", "slug", "description", "categoryId", "kind", "art", "isVeg", "tags", "featured", "active", "sortOrder", "builder", "createdAt")
SELECT x.id, x.name, x.slug, x.descr, c."id", 'ITEM'::"ProductKind", x.art, x.veg, x.tags, false, true, x.so, x.builder, NOW()
FROM (VALUES
  ('mp-p-cheese-mini-sub', 'Cheese Mini Sub', 'cheese-mini-sub', '8 inch sub with cheddar cheese, tomato sauce and mayonnaise', 'sub', true, ARRAY['new', 'veg']::TEXT[], 1, 'SUB'),
  ('mp-p-spicy-chicken-mini-sub', 'Spicy Chicken Mini Sub', 'spicy-chicken-mini-sub', '8 inch sub with spicy chicken, tomato sauce and mayonnaise', 'sub', false, ARRAY['new', 'spicy']::TEXT[], 3, 'SUB'),
  ('mp-p-grilled-cheese-sandwich', 'Grilled Cheese Sandwich', 'grilled-cheese-sandwich', 'Toasted sandwich bread with melted cheddar cheese, tomato sauce and mayonnaise', 'sandwich', true, ARRAY['new', 'veg']::TEXT[], 5, 'SANDWICH'),
  ('mp-p-spicy-chicken-sandwich', 'Spicy Chicken Sandwich', 'spicy-chicken-sandwich', 'Fresh sandwich bread with spicy chicken, tomato sauce and mayonnaise', 'sandwich', false, ARRAY['new', 'spicy']::TEXT[], 7, 'SANDWICH')
) AS x(id, name, slug, descr, art, veg, tags, so, builder)
JOIN "Category" c ON c."slug" = 'subs-sandwiches'
ON CONFLICT DO NOTHING;
INSERT INTO "ProductVariant" ("id", "productId", "name", "price", "royalty", "charity", "sortOrder", "active")
SELECT 'mp-v-' || p."slug", p."id", x.vname, x.price, 20, 10, 0, true
FROM (VALUES
  ('cheese-mini-sub', '8 inch', 510::float8),
  ('spicy-chicken-mini-sub', '8 inch', 560::float8),
  ('grilled-cheese-sandwich', 'Regular', 490::float8),
  ('spicy-chicken-sandwich', 'Regular', 540::float8)
) AS x(slug, vname, price)
JOIN "Product" p ON p."slug" = x.slug
WHERE NOT EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p."id")
ON CONFLICT DO NOTHING;
INSERT INTO "RecipeLine" ("id", "variantId", "ingredientId", "quantity")
SELECT 'mp-r-' || p."slug" || '-' || x.n, v."id", i."id", x.qty
FROM (VALUES
  ('cheese-mini-sub', 1, 'Sub Roll 8 inch', 1::float8),
  ('cheese-mini-sub', 2, 'Cheddar Cheese Slice', 1::float8),
  ('cheese-mini-sub', 3, 'Tomato Sauce (home-made)', 15::float8),
  ('cheese-mini-sub', 4, 'Mayonnaise', 20::float8),
  ('cheese-mini-sub', 5, 'Onion', 10::float8),
  ('cheese-mini-sub', 6, 'Sandwich Wrap Paper', 1::float8),
  ('spicy-chicken-mini-sub', 1, 'Sub Roll 8 inch', 1::float8),
  ('spicy-chicken-mini-sub', 2, 'Spicy Chicken', 70::float8),
  ('spicy-chicken-mini-sub', 3, 'Tomato Sauce (home-made)', 15::float8),
  ('spicy-chicken-mini-sub', 4, 'Mayonnaise', 20::float8),
  ('spicy-chicken-mini-sub', 5, 'Onion', 10::float8),
  ('spicy-chicken-mini-sub', 6, 'Sandwich Wrap Paper', 1::float8),
  ('grilled-cheese-sandwich', 1, 'Sandwich Bread Slice', 2::float8),
  ('grilled-cheese-sandwich', 2, 'Cheddar Cheese Slice', 1::float8),
  ('grilled-cheese-sandwich', 3, 'Tomato Sauce (home-made)', 10::float8),
  ('grilled-cheese-sandwich', 4, 'Mayonnaise', 15::float8),
  ('grilled-cheese-sandwich', 5, 'Sandwich Wrap Paper', 1::float8),
  ('spicy-chicken-sandwich', 1, 'Sandwich Bread Slice', 2::float8),
  ('spicy-chicken-sandwich', 2, 'Spicy Chicken', 60::float8),
  ('spicy-chicken-sandwich', 3, 'Tomato Sauce (home-made)', 10::float8),
  ('spicy-chicken-sandwich', 4, 'Mayonnaise', 15::float8),
  ('spicy-chicken-sandwich', 5, 'Sandwich Wrap Paper', 1::float8)
) AS x(slug, n, ing, qty)
JOIN "Product" p ON p."slug" = x.slug
JOIN "ProductVariant" v ON v."productId" = p."id"
JOIN "Ingredient" i ON i."name" = x.ing
WHERE NOT EXISTS (SELECT 1 FROM "RecipeLine" r WHERE r."variantId" = v."id" AND r."ingredientId" = i."id")
ON CONFLICT DO NOTHING;
UPDATE "Product" p SET "sortOrder" = x.so, "active" = true
FROM (VALUES ('cheese-mini-sub', 1), ('tandoori-chicken-mini-sub', 2), ('spicy-chicken-mini-sub', 3), ('beef-mini-sub', 4), ('grilled-cheese-sandwich', 5), ('tandoori-chicken-sandwich', 6), ('spicy-chicken-sandwich', 7), ('beef-sandwich', 8)) AS x(slug, so)
WHERE p."slug" = x.slug;
UPDATE "ProductVariant" v SET "price" = x.price, "royalty" = 20, "charity" = 10
FROM (VALUES ('cheese-mini-sub', 510::float8), ('tandoori-chicken-mini-sub', 560::float8), ('spicy-chicken-mini-sub', 560::float8), ('beef-mini-sub', 740::float8), ('grilled-cheese-sandwich', 490::float8), ('tandoori-chicken-sandwich', 540::float8), ('spicy-chicken-sandwich', 540::float8), ('beef-sandwich', 720::float8)) AS x(slug, price)
JOIN "Product" p ON p."slug" = x.slug
WHERE v."productId" = p."id";
-- build your own mini sub / sandwich: roll + tandoori chicken = the Tandoori Chicken item's price
UPDATE "ProductVariant" v SET "price" = GREATEST(0, x.menu - COALESCE((SELECT o."price" FROM "BuildOption" o WHERE o."id" = x.opt), 0)), "royalty" = 20, "charity" = 10
FROM (VALUES ('byo-sub-v', 560::float8, 'bo-sub-meat-chicken'), ('byo-sandwich-v', 540::float8, 'bo-sandwich-meat-chicken')) AS x(vid, menu, opt)
WHERE v."id" = x.vid;

-- ── Hidden (not deleted): Detroit squares, Hungry Deals, Mix Meat Special, and what points at them ──
UPDATE "Product" p SET "active" = false FROM "Category" c WHERE p."categoryId" = c."id" AND c."slug" IN ('detroit', 'deals');
UPDATE "Product" SET "active" = false WHERE "slug" = 'mix-meat-special';
UPDATE "Category" SET "active" = false WHERE "slug" IN ('detroit', 'deals');
UPDATE "RewardItem" r SET "active" = false
FROM "Product" p LEFT JOIN "Category" c ON c."id" = p."categoryId"
WHERE r."productId" = p."id" AND (c."slug" IN ('detroit', 'deals') OR p."slug" = 'mix-meat-special');
UPDATE "Banner" SET "active" = false WHERE "link" LIKE '%c=deals%' OR "link" LIKE '%c=detroit%';
-- "Free 1-person margherita" → "Free 7 inch margherita"
UPDATE "RewardItem" r SET "name" = 'Free ' || s."name" || ' margherita'
FROM "ProductVariant" v JOIN "PizzaSize" s ON s."id" = v."sizeId" JOIN "Product" p ON p."id" = v."productId"
WHERE r."variantId" = v."id" AND p."slug" = 'margherita' AND r."name" ILIKE 'free %person margherita';
-- the stamp card's default level 3 name, if the owner saved it unchanged
UPDATE "Setting" SET "value" = replace("value"::text, 'Free 1-Person Margherita', 'Free 7 inch Margherita')::jsonb
WHERE "key" = 'stamps' AND "value"::text LIKE '%Free 1-Person Margherita%';
