-- The owner's update (Dec 2026): the shop moved to 47A, Anagarika Dharmapala Mawatha, Dehiwala
-- ("HungryBar Dehiwala" on Google Maps), it opens 2pm till midnight (breakfast later), and
-- Uber keeps 33% with Uber prices at menu + 33%. Saved settings are updated here; databases
-- without them use the new defaults in src/lib/settings.ts. Also adds Beef Lasagna (Rs 1,450).
-- Running it twice changes nothing.

-- shop address and map link
UPDATE "Setting"
SET value = value || jsonb_build_object('address', '47A, Anagarika Dharmapala Mawatha, Dehiwala'), "updatedAt" = CURRENT_TIMESTAMP
WHERE key = 'shop';
UPDATE "Setting"
SET value = value || jsonb_build_object('mapUrl', 'https://www.google.com/maps/search/?api=1&query=HungryBar+Dehiwala'), "updatedAt" = CURRENT_TIMESTAMP
WHERE key = 'shop' AND (COALESCE(value->>'mapUrl', '') = '' OR value->>'mapUrl' ILIKE '%hill%');

-- opening hours: 2pm till midnight
UPDATE "Setting"
SET value = value || '{"open": "14:00", "close": "24:00", "note": "Open daily, 2pm till midnight"}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP
WHERE key = 'hours';
UPDATE "Category" SET "availableFrom" = '14:00' WHERE "availableFrom" = '16:00';

-- Uber: keeps 33%, our Uber prices are menu + 33% (PickMe unchanged)
UPDATE "Setting"
SET value = value || jsonb_build_object(
      'platformMarkup', COALESCE(value->'platformMarkup', '{"UBER": 23, "PICKME": 25}'::jsonb) || '{"UBER": 33}'::jsonb,
      'platformCommission', COALESCE(value->'platformCommission', '{"UBER": 33, "PICKME": 33}'::jsonb) || '{"UBER": 33}'::jsonb),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE key = 'orders';

-- the Uber / PickMe menu PDF cover
UPDATE "Setting"
SET value = value || jsonb_build_object('address', '47A, Anagarika Dharmapala Mawatha, Dehiwala', 'hours', E'Every day\n2pm – 12 midnight'), "updatedAt" = CURRENT_TIMESTAMP
WHERE key = 'menuPdf';
-- lasagna stays off the delivery-app menu, like the chicken one
UPDATE "Setting"
SET value = jsonb_set(value, '{hideItems}', value->'hideItems' || '["beef-lasagna"]'::jsonb), "updatedAt" = CURRENT_TIMESTAMP
WHERE key = 'menuPdf' AND jsonb_typeof(value->'hideItems') = 'array'
  AND value->'hideItems' ? 'chicken-lasagna' AND NOT value->'hideItems' ? 'beef-lasagna';

-- Beef Lasagna, Rs 1,450, next to the chicken one in Sides (a ready portion + a tray, like the chicken one;
-- the portion's Rs 600 cost is a guess). Skipped on an empty database: the seed adds it there.
INSERT INTO "Ingredient" (id, name, unit, category, stock, "lowStock", "costPerUnit", "isPackaging", active, "supplierId", "createdAt", "updatedAt")
SELECT 'sd-ing-lasagna-beef', 'Lasagna Portion (beef)', 'pcs', 'OTHER', 0, 5, 600, false, true, NULL, now(), now()
WHERE EXISTS (SELECT 1 FROM "Category" WHERE slug = 'sides')
  AND NOT EXISTS (SELECT 1 FROM "Ingredient" WHERE lower(name) = 'lasagna portion (beef)')
ON CONFLICT (id) DO NOTHING;
INSERT INTO "Product" (id, name, slug, description, "categoryId", kind, art, "isVeg", tags, featured, active, "sortOrder", "createdAt")
SELECT 'sd-p-beef-lasagna', 'Beef Lasagna', 'beef-lasagna', 'Layered, cheesy, freshly made at home with minced beef. Personal portion.', c.id, 'ITEM', 'lasagna', false, ARRAY['new']::text[], false, true,
       COALESCE((SELECT "sortOrder" FROM "Product" WHERE slug = 'chicken-lasagna'), 2) + 1, now()
FROM "Category" c WHERE c.slug = 'sides' AND NOT EXISTS (SELECT 1 FROM "Product" WHERE slug = 'beef-lasagna')
ON CONFLICT (id) DO NOTHING;
INSERT INTO "ProductVariant" (id, "productId", name, price, royalty, charity, "sortOrder", active)
SELECT 'sd-v-beef-lasagna', 'sd-p-beef-lasagna', 'Personal', 1450, 0, 55, 0, true
WHERE EXISTS (SELECT 1 FROM "Product" WHERE id = 'sd-p-beef-lasagna')
ON CONFLICT (id) DO NOTHING;
INSERT INTO "RecipeLine" (id, "variantId", "ingredientId", quantity)
SELECT r.id, 'sd-v-beef-lasagna', i.id, 1
FROM (VALUES ('sd-r-beef-lasagna-1', 'lasagna portion (beef)'), ('sd-r-beef-lasagna-2', 'lasagna tray')) AS r(id, ing)
JOIN LATERAL (SELECT id FROM "Ingredient" WHERE lower(name) = r.ing ORDER BY "createdAt" LIMIT 1) i ON true
WHERE EXISTS (SELECT 1 FROM "ProductVariant" WHERE id = 'sd-v-beef-lasagna')
ON CONFLICT (id) DO NOTHING;
